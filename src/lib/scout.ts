import "server-only";
import { db } from "@/lib/db";
import { buildProfile, scoreNotices, type NoticeForScoring } from "@/lib/ai";

const MAX_CANDIDATES = 150; // caps Claude cost per run
const BATCH_SIZE = 25;
const PARALLEL = 3;
const MIN_DAYS_TO_RESPOND = 3;

export type Profile = {
  id: number;
  name: string | null;
  description: string;
  summary: string | null;
  naics_codes: string[];
  keywords: string[];
  set_asides: string[];
};

export async function createProfile(description: string, name?: string): Promise<Profile> {
  const p = await buildProfile(description);
  const { data, error } = await db()
    .from("profiles")
    .insert({ name: name ?? null, description, ...p })
    .select("*")
    .single();
  if (error) throw new Error(`Saving profile failed: ${error.message}`);
  return data as Profile;
}

export async function latestProfile(): Promise<Profile | null> {
  const { data } = await db().from("profiles").select("*").order("id", { ascending: false }).limit(1);
  return (data?.[0] as Profile) ?? null;
}

/**
 * Step 1 (code): cut thousands of notices down to the ones that mention the profile's NAICS codes or keywords
 * and still have time to respond. Step 2 (Claude): score what is left, in parallel batches.
 */
export async function scoreProfile(profile: Profile): Promise<{ candidates: number; scored: number }> {
  const cutoff = new Date(Date.now() + MIN_DAYS_TO_RESPOND * 86_400_000).toISOString();
  const keywordFilters = profile.keywords
    .map((k) => k.replace(/[^a-zA-Z0-9 \-]/g, "").trim())
    .filter((k) => k.length >= 3)
    .map((k) => `title.ilike.%${k}%`);
  const naics = profile.naics_codes.filter((c) => /^\d{2,6}$/.test(c));
  const orFilter = [...(naics.length ? [`naics_code.in.(${naics.join(",")})`] : []), ...keywordFilters].join(",");
  if (!orFilter) return { candidates: 0, scored: 0 };

  const { data: already } = await db().from("scores").select("notice_id").eq("profile_id", profile.id);
  const done = new Set((already ?? []).map((r) => r.notice_id as string));

  const { data, error } = await db()
    .from("notices")
    .select("notice_id,title,agency,naics_code,set_aside,response_deadline,place_state")
    .or(orFilter)
    .gte("response_deadline", cutoff)
    .order("posted_date", { ascending: false })
    .limit(MAX_CANDIDATES + done.size);
  if (error) throw new Error(`Loading candidates failed: ${error.message}`);

  const candidates = ((data ?? []) as NoticeForScoring[])
    .filter((n) => !done.has(n.notice_id))
    .slice(0, MAX_CANDIDATES)
    .map((n) => ({ ...n, agency: n.agency?.split(".").slice(0, 3).join(" / ") ?? null }));

  const batches: NoticeForScoring[][] = [];
  for (let i = 0; i < candidates.length; i += BATCH_SIZE) batches.push(candidates.slice(i, i + BATCH_SIZE));

  let scored = 0;
  for (let i = 0; i < batches.length; i += PARALLEL) {
    const results = await Promise.all(batches.slice(i, i + PARALLEL).map((b) => scoreNotices(profile, b)));
    const rows = results.flat().map((s) => ({ profile_id: profile.id, ...s }));
    if (rows.length) {
      const { error: upErr } = await db().from("scores").upsert(rows, { onConflict: "profile_id,notice_id" });
      if (upErr) throw new Error(`Saving scores failed: ${upErr.message}`);
      scored += rows.length;
    }
  }
  return { candidates: candidates.length, scored };
}

export type RankedLead = {
  notice_id: string;
  score: number;
  reason: string | null;
  red_flags: string[];
  notices: {
    title: string;
    agency: string | null;
    naics_code: string | null;
    set_aside: string | null;
    response_deadline: string | null;
    ui_link: string | null;
  };
};

export async function rankedLeads(profileId: number, limit = 50): Promise<RankedLead[]> {
  const { data, error } = await db()
    .from("scores")
    .select("notice_id,score,reason,red_flags,notices!inner(title,agency,naics_code,set_aside,response_deadline,ui_link)")
    .eq("profile_id", profileId)
    .gte("notices.response_deadline", new Date().toISOString())
    .order("score", { ascending: false })
    .limit(limit);
  if (error) throw new Error(`Loading leads failed: ${error.message}`);
  return (data ?? []) as unknown as RankedLead[];
}
