import { db } from "@/lib/db";
import { fetchOpportunities, SamBudgetExceeded, toNoticeRow } from "@/lib/sam";
import { latestProfile, scoreProfile } from "@/lib/scout";

// Nightly job: pull newly posted SAM.gov solicitations into our database.
// Vercel Cron calls this with `Authorization: Bearer $CRON_SECRET`.
// Manual backfill: GET /api/cron/ingest?days=7&maxCalls=6 with the same header.

export const maxDuration = 300;

const DEFAULT_MAX_CALLS = 4; // leaves headroom under the ~10/day personal key limit
const HARD_MAX_CALLS = 8;

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  const apiKey = process.env.SAM_API_KEY;
  if (!apiKey) return Response.json({ error: "SAM_API_KEY is not set" }, { status: 500 });

  const url = new URL(request.url);
  const days = clamp(Number(url.searchParams.get("days") ?? 1), 1, 30);
  const maxCalls = clamp(Number(url.searchParams.get("maxCalls") ?? DEFAULT_MAX_CALLS), 1, HARD_MAX_CALLS);

  const postedTo = new Date();
  const postedFrom = new Date(postedTo.getTime() - days * 24 * 60 * 60 * 1000);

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

    await finishRun(run?.id, { api_calls: calls, fetched: notices.length, saved });

    // Score the new notices for the current profile so leads are ready in the morning.
    const profile = process.env.ANTHROPIC_API_KEY ? await latestProfile() : null;
    const scoring = profile ? await scoreProfile(profile) : null;

    return Response.json({ ok: true, days, apiCalls: calls, fetched: notices.length, saved, truncated, scoring });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    await finishRun(run?.id, { error: message });
    const status = err instanceof SamBudgetExceeded ? 429 : 500;
    return Response.json({ ok: false, error: message }, { status });
  }
}

async function finishRun(id: number | undefined, fields: Record<string, unknown>) {
  if (id) await db().from("ingest_runs").update(fields).eq("id", id);
}

function clamp(n: number, lo: number, hi: number) {
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, Math.floor(n))) : lo;
}
