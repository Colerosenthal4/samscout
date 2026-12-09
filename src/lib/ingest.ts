import "server-only";
import { db } from "@/lib/db";
import { fetchOpportunities, toNoticeRow } from "@/lib/sam";
import { latestProfile, scoreProfile } from "@/lib/scout";

/** Pulls notices posted in the last `days` days into the database, then scores them for the current profile. */
export async function runIngest(days: number, maxCalls: number) {
  const apiKey = process.env.SAM_API_KEY;
  if (!apiKey) throw new Error("SAM_API_KEY is not set");

  const postedTo = new Date();
  const postedFrom = new Date(postedTo.getTime() - days * 86_400_000);
  const { data: run } = await db()
    .from("ingest_runs")
    .insert({ posted_from: postedFrom.toISOString().slice(0, 10), posted_to: postedTo.toISOString().slice(0, 10) })
    .select("id")
    .single();

  try {
    const { notices, calls, truncated } = await fetchOpportunities({ apiKey, postedFrom, postedTo, maxCalls });
    // SAM.gov can return the same notice twice across pages; keep the last copy.
    const rows = [...new Map(notices.map((n) => [n.noticeId, toNoticeRow(n)])).values()];
    let saved = 0;
    for (let i = 0; i < rows.length; i += 500) {
      const chunk = rows.slice(i, i + 500);
      const { error } = await db().from("notices").upsert(chunk, { onConflict: "notice_id" });
      if (error) throw new Error(`Saving notices failed: ${error.message}`);
      saved += chunk.length;
    }
    if (run) await db().from("ingest_runs").update({ api_calls: calls, fetched: notices.length, saved }).eq("id", run.id);

    const profile = process.env.ANTHROPIC_API_KEY ? await latestProfile() : null;
    const scoring = profile ? await scoreProfile(profile) : null;
    return { apiCalls: calls, fetched: notices.length, saved, truncated, scoring };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    if (run) await db().from("ingest_runs").update({ error: message }).eq("id", run.id);
    throw err;
  }
}
