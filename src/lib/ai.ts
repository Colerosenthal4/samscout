import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";

// One model everywhere; override with CLAUDE_MODEL if you want a cheaper one for bulk scoring.
const MODEL = process.env.CLAUDE_MODEL ?? "claude-opus-5-5";

// If the model declines a request, the API retries it on a fallback model inside the same call.
const FALLBACK = () => ({
  betas: ["server-side-fallback-2026-07-01" as const],
  fallbacks: "default" as const,
});

let client: Anthropic | null = null;
function claude() {
  client ??= new Anthropic();
  return client;
}

export function aiConfigured() {
  return Boolean(process.env.ANTHROPIC_API_KEY);
}

// ---------- 1. Plain-English business description -> search profile ----------

const ProfileSchema = z.object({
  summary: z.string().describe("One sentence describing what the business sells and to whom."),
  naics_codes: z.array(z.string()).describe("4 to 10 six-digit NAICS codes the business could bid under."),
  keywords: z.array(z.string()).describe("8 to 20 short product keywords that would appear in solicitation titles."),
  set_asides: z
    .array(z.string())
    .describe("SAM.gov set-aside codes the business likely qualifies for, e.g. SBA, SDVOSBC, WOSB, HZC, 8A. Empty if unknown."),
});
export type SearchProfile = z.infer<typeof ProfileSchema>;

export async function buildProfile(description: string): Promise<SearchProfile> {
  const res = await claude().beta.messages.parse({
    model: MODEL,
    max_tokens: 4000,
    ...FALLBACK(),
    output_config: { effort: "low", format: betaZodOutputFormat(ProfileSchema) },
    system:
      "You help small federal suppliers search SAM.gov. Turn the user's description of their business into a search profile. " +
      "Prefer NAICS codes for wholesale and manufacturing of the products they named. Keywords should be the plain words a contracting " +
      "officer would put in an RFQ title (e.g. 'gloves', 'toner', 'hand truck'), not marketing language.",
    messages: [{ role: "user", content: description }],
  });
  if (res.stop_reason === "refusal" || !res.parsed_output) {
    throw new Error("Claude could not build a profile from that description. Try describing what you sell more plainly.");
  }
  return res.parsed_output;
}

// ---------- 2. Score candidate notices for a profile ----------

export type NoticeForScoring = {
  notice_id: string;
  title: string;
  agency: string | null;
  naics_code: string | null;
  set_aside: string | null;
  response_deadline: string | null;
  place_state: string | null;
};

const ScoresSchema = z.object({
  scores: z.array(
    z.object({
      notice_id: z.string(),
      score: z.number().int().describe("0 to 100. How winnable and worthwhile this is for this business."),
      reason: z.string().describe("One plain sentence a business owner can read: why this score."),
      red_flags: z.array(z.string()).describe("Short warnings, e.g. 'brand name only', 'tight deadline', 'construction not supply'. Empty if none."),
    }),
  ),
});
export type NoticeScore = z.infer<typeof ScoresSchema>["scores"][number];

const SCORING_RUBRIC = `You score federal solicitations for a small supplier that resells or makes physical products.

High scores (70-100): a clear product match, a supply buy (not services or construction), a set-aside the business qualifies for or full and open, at least 5 days to respond, and an item a small reseller can source.
Middle (40-69): partial match, or a real match with a concern such as a short deadline or unclear specs.
Low (0-39): services, construction, R&D, large systems, brand-name-only items the business can't get, or no product match.

Be strict. Most notices should score low. Score every notice you are given, keeping its notice_id exactly.`;

export async function scoreNotices(
  profile: Pick<SearchProfile, "naics_codes" | "keywords" | "set_asides"> & { description: string },
  notices: NoticeForScoring[]) {
  if (notices.length === 0) return [];
  const today = new Date().toISOString().slice(0, 10);
  const res = await claude().beta.messages.parse({
    model: MODEL,
    max_tokens: 16000,
    ...FALLBACK(),
    output_config: { effort: "low", format: betaZodOutputFormat(ScoresSchema) },
    // The rubric is identical on every call, so cache it.
    system: [{ type: "text", text: SCORING_RUBRIC, cache_control: { type: "ephemeral" } }],
    messages: [
      {
        role: "user",
        content:
          `Today is ${today}.\n\nBusiness:\n${profile.description}\n\nProfile: ${JSON.stringify({
            naics_codes: profile.naics_codes,
            keywords: profile.keywords,
            set_asides: profile.set_asides,
          })}\n\nNotices:\n${JSON.stringify(notices)}`,
      },
    ],
  });
  if (res.stop_reason === "refusal" || !res.parsed_output) {
    throw new Error("Claude did not return scores for this batch.");
  }
  const wanted = new Set(notices.map((n) => n.notice_id));
  return res.parsed_output.scores
    .filter((s) => wanted.has(s.notice_id))
    .map((s) => ({ ...s, score: Math.max(0, Math.min(100, s.score)) }));
}
