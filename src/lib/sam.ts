// Client for the SAM.gov Get Opportunities Public API (v2).
// Docs: https://open.gsa.gov/api/get-opportunities-public-api/
//
// A personal API key gets only ~10 calls a day, so every call here is counted
// and the nightly job caps how many it makes. Users never hit SAM.gov directly;
// they read our copy in the database.

const SAM_URL = "https://api.sam.gov/opportunities/v2/search";
const PAGE_SIZE = 1000; // the API maximum

// Notice types worth quoting for a supplier: solicitations and combined synopsis/solicitations.
export const SUPPLY_NOTICE_TYPES = ["o", "k"] as const;

export type SamOpportunity = {
  noticeId: string;
  title: string;
  solicitationNumber?: string | null;
  fullParentPathName?: string | null;
  postedDate?: string | null;
  type?: string | null;
  baseType?: string | null;
  responseDeadLine?: string | null;
  naicsCode?: string | null;
  classificationCode?: string | null;
  typeOfSetAside?: string | null;
  typeOfSetAsideDescription?: string | null;
  active?: string | boolean | null;
  description?: string | null;
  uiLink?: string | null;
  placeOfPerformance?: { state?: { code?: string | null } | null } | null;
  [key: string]: unknown;
};

type SamSearchResponse = {
  totalRecords: number;
  opportunitiesData?: SamOpportunity[];
};

/** Formats a date the way SAM.gov wants it: MM/dd/yyyy. */
export function samDate(d: Date): string {
  const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(d.getUTCDate()).padStart(2, "0");
  return `${mm}/${dd}/${d.getUTCFullYear()}`;
}

export class SamBudgetExceeded extends Error {}

/**
 * Fetches every notice of the given types posted between two dates,
 * stopping once `maxCalls` API calls have been spent.
 */
export async function fetchOpportunities(opts: {
  apiKey: string;
  postedFrom: Date;
  postedTo: Date;
  types?: readonly string[];
  maxCalls: number;
}): Promise<{ notices: SamOpportunity[]; calls: number; truncated: boolean }> {
  const types = opts.types ?? SUPPLY_NOTICE_TYPES;
  const notices: SamOpportunity[] = [];
  let calls = 0;
  let truncated = false;

  for (const ptype of types) {
    let offset = 0;
    while (true) {
      if (calls >= opts.maxCalls) {
        truncated = true;
        return { notices, calls, truncated };
      }
      const params = new URLSearchParams({
        api_key: opts.apiKey,
        postedFrom: samDate(opts.postedFrom),
        postedTo: samDate(opts.postedTo),
        ptype,
        limit: String(PAGE_SIZE),
        offset: String(offset),
      });
      const res = await fetch(`${SAM_URL}?${params}`, { cache: "no-store" });
      calls++;
      if (res.status === 429) {
        throw new SamBudgetExceeded("SAM.gov daily API limit reached (HTTP 429). Try again tomorrow.");
      }
      if (!res.ok) {
        const body = (await res.text()).slice(0, 300);
        throw new Error(`SAM.gov returned HTTP ${res.status}: ${body}`);
      }
      const data = (await res.json()) as SamSearchResponse;
      const page = data.opportunitiesData ?? [];
      notices.push(...page);
      offset += PAGE_SIZE;
      if (page.length < PAGE_SIZE || offset >= data.totalRecords) break;
    }
  }
  return { notices, calls, truncated };
}

/** Maps a SAM.gov record onto our `notices` table row. */
export function toNoticeRow(o: SamOpportunity) {
  const deadline = o.responseDeadLine ? new Date(o.responseDeadLine) : null;
  return {
    notice_id: o.noticeId,
    title: o.title,
    solicitation_number: o.solicitationNumber ?? null,
    agency: o.fullParentPathName ?? null,
    notice_type: o.type ?? o.baseType ?? null,
    posted_date: o.postedDate ? o.postedDate.slice(0, 10) : null,
    response_deadline: deadline && !isNaN(deadline.getTime()) ? deadline.toISOString() : null,
    naics_code: o.naicsCode ?? null,
    psc_code: o.classificationCode ?? null,
    set_aside: o.typeOfSetAsideDescription ?? null,
    set_aside_code: o.typeOfSetAside ?? null,
    place_state: o.placeOfPerformance?.state?.code ?? null,
    description_url: o.description ?? null,
    ui_link: o.uiLink ?? null,
    active: o.active === true || o.active === "Yes",
    raw: o,
  };
}

/**
 * Downloads the full description for one notice. Costs one API call, so callers cache the result.
 * SAM.gov returns either JSON ({ description: "<html>" }) or plain text depending on the notice.
 */
export async function fetchDescription(descriptionUrl: string, apiKey: string): Promise<string | null> {
  const url = new URL(descriptionUrl);
  url.searchParams.set("api_key", apiKey);
  const res = await fetch(url, { cache: "no-store" });
  if (res.status === 404) return null;
  if (res.status === 429) throw new SamBudgetExceeded("SAM.gov daily API limit reached. Try again tomorrow.");
  if (!res.ok) throw new Error(`SAM.gov description returned HTTP ${res.status}`);
  const body = await res.text();
  let text = body;
  try {
    const parsed = JSON.parse(body) as { description?: string };
    if (typeof parsed.description === "string") text = parsed.description;
  } catch {
    // plain text body
  }
  return htmlToText(text).slice(0, 60_000) || null;
}

function htmlToText(html: string): string {
  return html
    .replace(/<(br|\/p|\/div|\/li|\/h\d)>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n+/g, "\n\n")
    .trim();
}

export type Attachment = { name: string; base64: string; bytes: number };

const MAX_ATTACHMENTS = 4;
const MAX_ATTACHMENT_BYTES = 8 * 1024 * 1024;
const MAX_TOTAL_BYTES = 20 * 1024 * 1024;

/**
 * Downloads a notice's PDF attachments (the solicitation, SF-18/1449, drawings list…).
 * These links are on sam.gov, not the rate-limited api.sam.gov, so they don't use the daily API budget.
 * Non-PDF files are skipped and returned by name so the brief can mention them.
 */
export async function fetchPdfAttachments(links: string[]): Promise<{ pdfs: Attachment[]; skipped: string[] }> {
  const pdfs: Attachment[] = [];
  const skipped: string[] = [];
  let total = 0;
  for (const link of links.slice(0, 10)) {
    if (pdfs.length >= MAX_ATTACHMENTS) break;
    try {
      const res = await fetch(link, { cache: "no-store", redirect: "follow", signal: AbortSignal.timeout(20_000) });
      if (!res.ok) continue;
      const name = fileName(res, link);
      const buf = Buffer.from(await res.arrayBuffer());
      const isPdf = buf.subarray(0, 5).toString("latin1") === "%PDF-";
      if (!isPdf || buf.length > MAX_ATTACHMENT_BYTES || total + buf.length > MAX_TOTAL_BYTES) {
        skipped.push(name);
        continue;
      }
      total += buf.length;
      pdfs.push({ name, base64: buf.toString("base64"), bytes: buf.length });
    } catch {
      // A slow or broken attachment shouldn't sink the whole brief.
    }
  }
  return { pdfs, skipped };
}

function fileName(res: Response, link: string): string {
  const cd = res.headers.get("content-disposition") ?? "";
  const m = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(cd);
  if (m) return decodeURIComponent(m[1]);
  const path = new URL(res.url || link).pathname.split("/").filter(Boolean);
  return path.at(-1) === "download" ? (path.at(-2) ?? "attachment") : (path.at(-1) ?? "attachment");
}
