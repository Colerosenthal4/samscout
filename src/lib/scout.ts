import "server-only";
import { db } from "@/lib/db";
import { buildProfile, scoreNotices, writeBrief, type LeadBrief, type NoticeForScoring } from "@/lib/ai";
import { fetchDescription, fetchPdfAttachments } from "@/lib/sam";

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

type ProfileFilter = Pick<Profile, "naics_codes" | "keywords">;

/** Notices that mention the profile's NAICS codes or keywords and still have time to respond. Code only, no Claude. */
export async function findCandidates(
  profile: ProfileFilter,
  limit: number,
  exclude: Set<string> = new Set(),
): Promise<NoticeForScoring[]> {
  const cutoff = new Date(Date.now() + MIN_DAYS_TO_RESPOND * 86_400_000).toISOString();
  const keywordFilters = profile.keywords
    .map((k) => k.replace(/[^a-zA-Z0-9 \-]/g, "").trim())
    .filter((k) => k.length >= 3)
    .map((k) => `title.ilike.%${k}%`);
  const naics = profile.naics_codes.filter((c) => /^\d{2,6}$/.test(c));
  const orFilter = [...(naics.length ? [`naics_code.in.(${naics.join(",")})`] : []), ...keywordFilters].join(",");
  if (!orFilter) return [];

  const { data, error } = await db()
    .from("notices")
    .select("notice_id,title,agency,naics_code,set_aside,response_deadline,place_state")
    .or(orFilter)
    .gte("response_deadline", cutoff)
    .order("posted_date", { ascending: false })
    .limit(limit + exclude.size);
  if (error) throw new Error(`Loading candidates failed: ${error.message}`);

  return ((data ?? []) as NoticeForScoring[])
    .filter((n) => !exclude.has(n.notice_id))
    .slice(0, limit)
    .map((n) => ({ ...n, agency: n.agency?.split(".").slice(0, 3).join(" / ") ?? null }));
}

/**
 * Step 1 (code): cut thousands of notices down to the ones that mention the profile's NAICS codes or keywords
 * and still have time to respond. Step 2 (Claude): score what is left, in parallel batches.
 */
export async function scoreProfile(profile: Profile): Promise<{ candidates: number; scored: number }> {
  const { data: already } = await db().from("scores").select("notice_id").eq("profile_id", profile.id);
  const done = new Set((already ?? []).map((r) => r.notice_id as string));
  const candidates = await findCandidates(profile, MAX_CANDIDATES, done);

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
  status: string;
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
    .select("notice_id,score,reason,red_flags,status,notices!inner(title,agency,naics_code,set_aside,response_deadline,ui_link)")
    .eq("profile_id", profileId)
    .gte("notices.response_deadline", new Date().toISOString())
    .order("score", { ascending: false })
    .limit(limit);
  if (error) throw new Error(`Loading leads failed: ${error.message}`);
  return (data ?? []) as unknown as RankedLead[];
}

export const PIPELINE_STATUSES = ["new", "quoting", "submitted", "won", "lost", "passed"] as const;
export type PipelineStatus = (typeof PIPELINE_STATUSES)[number];

export type LeadDetail = {
  notice: {
    notice_id: string;
    title: string;
    solicitation_number: string | null;
    agency: string | null;
    notice_type: string | null;
    posted_date: string | null;
    response_deadline: string | null;
    naics_code: string | null;
    psc_code: string | null;
    set_aside: string | null;
    place_state: string | null;
    description_url: string | null;
    description_text: string | null;
    ui_link: string | null;
  };
  score: { score: number; reason: string | null; red_flags: string[]; status: PipelineStatus } | null;
  brief: LeadBrief | null;
};

export async function getLead(profileId: number, noticeId: string): Promise<LeadDetail | null> {
  const [{ data: notice }, { data: score }, { data: brief }] = await Promise.all([
    db().from("notices").select("*").eq("notice_id", noticeId).maybeSingle(),
    db().from("scores").select("score,reason,red_flags,status").eq("profile_id", profileId).eq("notice_id", noticeId).maybeSingle(),
    db().from("lead_briefs").select("brief").eq("profile_id", profileId).eq("notice_id", noticeId).maybeSingle(),
  ]);
  if (!notice) return null;
  return { notice, score, brief: (brief?.brief as LeadBrief) ?? null } as LeadDetail;
}

/** Fetches the full solicitation (once, cached) and asks Claude for the brief and supplier email. */
export async function generateBrief(profile: Profile, noticeId: string): Promise<LeadBrief> {
  const lead = await getLead(profile.id, noticeId);
  if (!lead) throw new Error("Notice not found.");
  const n = lead.notice;

  let descriptionText = n.description_text;
  const apiKey = process.env.SAM_API_KEY;
  if (!descriptionText && n.description_url && apiKey) {
    descriptionText = await fetchDescription(n.description_url, apiKey);
    if (descriptionText) await db().from("notices").update({ description_text: descriptionText }).eq("notice_id", noticeId);
  }

  // Solicitation PDFs: where delivery terms and approved-source / drawing restrictions actually live.
  const raw = (n as { raw?: { resourceLinks?: unknown } | null }).raw;
  const links = Array.isArray(raw?.resourceLinks) ? (raw.resourceLinks as unknown[]) : [];
  const { pdfs, skipped } = await fetchPdfAttachments(links.filter((l): l is string => typeof l === "string"));

  // Send Claude the clean fields only, not the raw SAM.gov record.
  const { description_text: _omit, description_url: _url, raw: _raw, ...meta } = n as typeof n & { raw?: unknown };
  void _omit;
  void _url;
  void _raw;
  const brief = await writeBrief({
    businessDescription: profile.description,
    notice: meta,
    descriptionText,
    pdfs,
    skippedFiles: skipped,
  });
  brief.files_read = pdfs.map((f) => f.name);

  // Let the deeper read move the lead in the ranking: a PASS sinks, a BID rises.
  if (lead.score) {
    const cap = { bid: 100, maybe: 60, pass: 25 }[brief.bid_recommendation];
    const floor = { bid: 70, maybe: 0, pass: 0 }[brief.bid_recommendation];
    const newScore = Math.max(floor, Math.min(cap, lead.score.score));
    if (newScore !== lead.score.score) {
      await db()
        .from("scores")
        .update({ score: newScore, reason: `After reading the solicitation: ${brief.bid_reasoning}`.slice(0, 400) })
        .eq("profile_id", profile.id)
        .eq("notice_id", noticeId);
    }
  }
  const { error } = await db()
    .from("lead_briefs")
    .upsert({ profile_id: profile.id, notice_id: noticeId, brief }, { onConflict: "profile_id,notice_id" });
  if (error) throw new Error(`Saving brief failed: ${error.message}`);
  return brief;
}

export async function setStatus(profileId: number, noticeId: string, status: PipelineStatus) {
  const { error } = await db().from("scores").update({ status }).eq("profile_id", profileId).eq("notice_id", noticeId);
  if (error) throw new Error(`Updating status failed: ${error.message}`);
}
