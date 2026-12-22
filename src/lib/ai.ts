import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { NOTICE_TEXT, type Evidence } from "@/lib/quotes";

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
    .describe(
      "SAM.gov set-aside codes for certifications the description says the business holds: SDVOSBC, VSA, WOSB, EDWOSB, HZC, 8A, IEE, ISBEE. " +
        "Never guess one: notices are ruled out based on this list. Add SBA unless the business says it is large.",
    ),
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
  /** Something about eligibility the owner still has to confirm. */
  eligibility_note?: string;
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

Eligibility was already checked in code, so every notice here is one the business may be able to win. If a notice has an eligibility_note, treat it as a concern.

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

// ---------- 3. Lead brief: summary, what to buy, supplier quote request ----------

const BriefSchema = z.object({
  plain_summary: z.string().describe("2 to 4 sentences: what the government is buying, how much, where, and by when."),
  line_items: z.array(
    z.object({
      item: z.string(),
      quantity: z.string().describe("Quantity with unit, or 'not stated'."),
      specs: z.string().describe("Part numbers, NSN, brand/'or equal', key specs. Short."),
    }),
  ),
  key_dates: z.array(z.object({ label: z.string(), date: z.string() })),
  requirements: z.array(z.string()).describe("Must-dos to submit a valid quote: registrations, forms, delivery terms, certifications."),
  bid_recommendation: z.enum(["bid", "maybe", "pass"]),
  bid_reasoning: z.string().describe("2 or 3 sentences on why, written for the business owner."),
  blockers: z
    .array(
      z.object({
        quote: z
          .string()
          .describe("The full sentence copied character for character from the file. Never paraphrase, shorten with '...', or join separate sentences."),
        file: z.string().describe(`The title of the PDF it came from, or '${NOTICE_TEXT}'.`),
        why: z.string().describe("One short plain sentence: why this hurts this business's chances."),
      }),
    )
    .describe("The 1 to 3 sentences that most hurt the bid, worst first. Required for maybe and pass when the text has them. Empty for a clean bid."),
  incumbent: z
    .object({
      name: z.string().describe("Company name exactly as written in the solicitation."),
      quote: z.string().describe("The full sentence that names them, copied character for character."),
      file: z.string(),
    })
    .nullable()
    .describe("The company that holds the current or previous contract, only if the solicitation names it as such. Otherwise null. Never guess."),
  supplier_email: z.object({
    subject: z.string(),
    body: z
      .string()
      .describe("A short email to a distributor or manufacturer asking for a price quote on these items, with quantities, specs, delivery location and the date the quote is needed by. Sign off as [Your name], [Company]."),
  }),
});
export type BriefDraft = z.infer<typeof BriefSchema>;

/** What we save. The fields added here are filled in by our code, not Claude. Older briefs don't have them. */
export type LeadBrief = Omit<BriefDraft, "blockers" | "incumbent"> & {
  /** Attachment names that were actually read. */
  files_read?: string[];
  /** The blockers whose quotes were found in the files. */
  evidence?: Evidence[];
  incumbent?: { name: string; evidence: Evidence } | null;
  /** The score from the title and metadata, before the solicitation was read. */
  score_before?: number;
};

export async function writeBrief(input: {
  businessDescription: string;
  notice: Record<string, unknown>;
  descriptionText: string | null;
  pdfs?: { name: string; base64: string }[];
  skippedFiles?: string[];
}): Promise<BriefDraft> {
  const pdfs = input.pdfs ?? [];
  const attachmentNote = pdfs.length
    ? `The ${pdfs.length} attached PDF(s) are the solicitation files. Read them closely: they usually hold the delivery location, ` +
      "required delivery date, packaging/marking, inspection terms, and any approved-source, drawing or technical-data restrictions. " +
      "Prefer what the PDFs say over the notice text when they differ."
    : "No attachments could be read, so work from the notice text and say that the attachments should be checked.";
  const skipped = input.skippedFiles?.length
    ? `\nOther attachments that could not be read (mention if they matter): ${input.skippedFiles.join(", ")}`
    : "";
  const res = await claude().beta.messages.parse({
    model: MODEL,
    max_tokens: 16000,
    ...FALLBACK(),
    output_config: { effort: "medium", format: betaZodOutputFormat(BriefSchema) },
    system:
      "You are a federal contracting assistant for a small supplier. Read the solicitation and produce a brief the owner can act on in two minutes. " +
      "Only state facts found in the solicitation; write 'not stated' when something is missing. Never invent part numbers, quantities or dates. " +
      "Quotes are checked against the files by a program and thrown away if they don't match word for word. " +
      "The supplier email must not mention that the buyer is the federal government unless the business would need to (e.g. TAA compliance).",
    messages: [
      {
        role: "user",
        content: [
          ...pdfs.map((f) => ({
            type: "document" as const,
            title: f.name,
            source: { type: "base64" as const, media_type: "application/pdf" as const, data: f.base64 },
          })),
          {
            type: "text" as const,
            text:
              `Business:\n${input.businessDescription}\n\nNotice metadata:\n${JSON.stringify(input.notice)}\n\n` +
              `${NOTICE_TEXT}:\n${input.descriptionText ?? "(not available)"}\n\n${attachmentNote}${skipped}`,
          },
        ],
      },
    ],
  });
  if (res.stop_reason === "refusal" || !res.parsed_output) throw new Error("Claude could not write a brief for this notice.");
  return res.parsed_output;
}
