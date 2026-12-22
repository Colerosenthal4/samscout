// Checks that a sentence Claude says it copied from a solicitation is really in the file.
// Kept free of database and Claude code so it can be tested.

export type Source = {
  name: string;
  /** Text of each page. Empty strings when the PDF is a scan with no text layer. */
  pages: string[];
};

export type ClaimedQuote = { quote: string; file: string; why: string };

export type Evidence = {
  quote: string;
  file: string;
  /** 1-based page, or null when unknown (scans, and the notice text, which has no pages). */
  page: number | null;
  why: string;
  /** False only for scans, where there is no text to check the quote against. */
  verified: boolean;
};

export const NOTICE_TEXT = "SAM.gov notice text";

const MIN_CHARS = 15; // shorter than this matches by accident

/** Letters and digits only, so line breaks, odd spacing and curly quotes don't matter. Decimal points are kept. */
function squash(s: string): string {
  return s
    .normalize("NFKC")
    .toLowerCase()
    .replace(/(\d)\.(?=\d)/g, "$1point")
    .replace(/[^\p{L}\p{N}]/gu, "");
}

/** Keeps quotes found word for word in a source, with the page they are on. Drops the ones that aren't there. */
export function verifyQuotes(claims: ClaimedQuote[], sources: Source[]): Evidence[] {
  const squashed = sources.map((s) => ({ ...s, text: s.pages.map(squash) }));
  const out: Evidence[] = [];
  for (const c of claims) {
    const needle = squash(c.quote);
    if (needle.length < MIN_CHARS) continue;
    const quote = c.quote.trim().replace(/^["“”]+|["“”]+$/g, "");

    // Look in the file Claude named first, then the rest.
    const ordered = [...squashed].sort((a, b) => Number(b.name === c.file) - Number(a.name === c.file));
    let hit: { file: string; page: number | null } | null = null;
    for (const s of ordered) {
      const page = findPage(s.text, needle);
      if (page !== null) {
        hit = { file: s.name, page: s.name === NOTICE_TEXT ? null : page };
        break;
      }
    }
    if (hit) {
      out.push({ quote, ...hit, why: c.why, verified: true });
      continue;
    }
    const named = squashed.find((s) => s.name === c.file);
    if (named && named.text.every((t) => t === "")) {
      out.push({ quote, file: named.name, page: null, why: c.why, verified: false });
    }
  }
  return out;
}

/** 1-based page where the text starts. Also finds sentences that run over a page break. */
function findPage(pages: string[], needle: string): number | null {
  for (let i = 0; i < pages.length; i++) if (pages[i].includes(needle)) return i + 1;
  for (let i = 0; i + 1 < pages.length; i++) if ((pages[i] + pages[i + 1]).includes(needle)) return i + 1;
  return null;
}
