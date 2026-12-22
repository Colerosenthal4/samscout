import "server-only";
import { createHmac } from "node:crypto";
import { headers } from "next/headers";
import { db } from "@/lib/db";
import { buildProfile, scoreNotices, type NoticeForScoring, type NoticeScore, type SearchProfile } from "@/lib/ai";
import { findCandidates, type RuledOut } from "@/lib/scout";
import type { TrialCounts } from "@/lib/trial-rules";

// "Try it": a visitor describes their business and gets a one-off ranking from the notices already in our DB.
// No SAM.gov calls. Smaller than the owner's run (75 candidates, top 15 kept) to keep the Claude cost per try low.
const CANDIDATES = 75;
const BATCH_SIZE = 25;
const KEEP = 15;
const KEEP_RULED_OUT = 20;

export type TrialLead = NoticeScore & {
  title: string;
  agency: string | null;
  set_aside: string | null;
  response_deadline: string | null;
  ui_link: string | null;
  eligibility_note?: string;
};

export type Trial = {
  id: string;
  description: string;
  status: "running" | "done" | "failed";
  profile: SearchProfile | null;
  /** ruledOut is missing on tries made before the eligibility check existed. */
  results: {
    candidates: number;
    leads: TrialLead[];
    ruledOut?: { count: number; notices: RuledOut[] };
    error?: string;
  } | null;
  created_at: string;
};

/** A stable, non-reversible id for the visitor, from their IP. */
export async function visitorId(): Promise<string> {
  const h = await headers();
  const ip = (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || h.get("x-real-ip") || "unknown";
  return createHmac("sha256", (process.env.CRON_SECRET ?? "samscout").trim()).update(`trial:${ip}`).digest("hex").slice(0, 32);
}

export async function trialCounts(visitor: string): Promise<TrialCounts> {
  const dayAgo = new Date(Date.now() - 86_400_000).toISOString();
  const count = async (mine: boolean) => {
    let q = db().from("trials").select("id", { count: "exact", head: true }).gte("created_at", dayAgo);
    if (mine) q = q.eq("visitor", visitor);
    const { count: n, error } = await q;
    if (error) throw new Error(`Checking tries failed: ${error.message}`);
    return n ?? 0;
  };
  const [visitorCount, site] = await Promise.all([count(true), count(false)]);
  return { visitor: visitorCount, site };
}

/** Saves the row first (so it counts toward the caps), then builds the profile and scores. Returns the trial id. */
export async function runTrial(visitor: string, description: string): Promise<string> {
  const { data, error } = await db().from("trials").insert({ visitor, description }).select("id").single();
  if (error) throw new Error(`Starting your try failed: ${error.message}`);
  const id = data.id as string;

  try {
    const profile = await buildProfile(description);
    const { candidates, ruledOut } = await findCandidates({ ...profile, description }, CANDIDATES);
    const byId = new Map(candidates.map((c) => [c.notice_id, c]));

    const batches: NoticeForScoring[][] = [];
    for (let i = 0; i < candidates.length; i += BATCH_SIZE) batches.push(candidates.slice(i, i + BATCH_SIZE));
    const scores = (await Promise.all(batches.map((b) => scoreNotices({ ...profile, description }, b)))).flat();

    const top = scores
      .filter((s) => byId.has(s.notice_id))
      .sort((a, b) => b.score - a.score)
      .slice(0, KEEP);
    const { data: links } = await db()
      .from("notices")
      .select("notice_id,ui_link")
      .in("notice_id", top.length ? top.map((s) => s.notice_id) : ["-"]);
    const linkOf = new Map((links ?? []).map((l) => [l.notice_id as string, l.ui_link as string | null]));

    const leads: TrialLead[] = top.map((s) => {
      const n = byId.get(s.notice_id)!;
      return {
        ...s,
        title: n.title,
        agency: n.agency,
        set_aside: n.set_aside,
        eligibility_note: n.eligibility_note,
        response_deadline: n.response_deadline,
        ui_link: linkOf.get(s.notice_id) ?? null,
      };
    });
    await db()
      .from("trials")
      .update({
        status: "done",
        profile,
        results: {
          candidates: candidates.length,
          leads,
          ruledOut: { count: ruledOut.length, notices: ruledOut.slice(0, KEEP_RULED_OUT) },
        },
      })
      .eq("id", id);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Something went wrong.";
    console.error("Trial failed:", err);
    await db().from("trials").update({ status: "failed", results: { candidates: 0, leads: [], error: message } }).eq("id", id);
  }
  return id;
}

export async function getTrial(id: string): Promise<Trial | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const { data } = await db().from("trials").select("id,description,status,profile,results,created_at").eq("id", id).maybeSingle();
  return (data as Trial) ?? null;
}
