// What people who aren't signed in may see of 712's leads. Applied on the server, so private
// fields never reach the browser.
import type { LeadBrief } from "./ai";
import type { Evidence } from "./quotes";
import type { LeadDetail, RankedLead } from "./scout";

/** The one lead whose brief is public, as the worked example. */
const EXAMPLE_SOLICITATION = "SPRDL127RA054";

const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g;
const PHONE = /\(?\b\d{3}\)?[-. ]\d{3}[-. ]\d{4}\b/g;
const CONTACT = /@|\b(contact|buyer|poc|point of contact|contracting officer|contract specialist)\b/i;

const isContact = (s: string) => CONTACT.test(s) || s.search(PHONE) !== -1;
const redact = (s: string) => s.replace(EMAIL, "[removed]").replace(PHONE, "[removed]");

/** Reasons rewritten after a deep read quote the private brief. */
function publicReason(reason: string | null) {
  return reason?.startsWith("After reading the solicitation") ? null : reason;
}

/** A quote with contact details is dropped, not redacted, because it would no longer be word for word. */
function publicEvidence(e: Evidence): Evidence | null {
  return isContact(e.quote) ? null : { ...e, file: redact(e.file), why: redact(e.why) };
}

/** Undefined, not empty, when every quote was dropped, so the page doesn't claim there were none. */
function publicEvidenceList(list: Evidence[] | undefined) {
  const kept = list?.map(publicEvidence).filter((e) => e !== null);
  return list?.length && !kept?.length ? undefined : kept;
}

const isExample = (solicitationNumber: string | null) =>
  (solicitationNumber ?? "").replace(/[^a-z0-9]/gi, "").toUpperCase() === EXAMPLE_SOLICITATION;

function publicBrief(b: LeadBrief): LeadBrief {
  return {
    plain_summary: redact(b.plain_summary),
    line_items: b.line_items.map((i) => ({ item: redact(i.item), quantity: redact(i.quantity), specs: redact(i.specs) })),
    key_dates: b.key_dates.filter((d) => !isContact(`${d.label} ${d.date}`)),
    requirements: b.requirements.filter((r) => !isContact(r)),
    bid_recommendation: b.bid_recommendation,
    bid_reasoning: redact(b.bid_reasoning),
    supplier_email: { subject: "", body: "" },
    files_read: b.files_read?.map(redact),
    evidence: publicEvidenceList(b.evidence),
    score_before: b.score_before,
  };
}

export function forVisitor(lead: LeadDetail): LeadDetail {
  // Why a lead is ruled out says what certifications 712 has, so visitors get neither the reason nor a score.
  const out = lead.eligibility?.status === "out";
  return {
    notice: { ...lead.notice, description_text: null },
    score: lead.score && !out ? { ...lead.score, status: "new", reason: publicReason(lead.score.reason) } : null,
    brief: lead.brief && isExample(lead.notice.solicitation_number) ? publicBrief(lead.brief) : null,
    eligibility: null,
  };
}

export function rankedForVisitor(leads: RankedLead[]): RankedLead[] {
  return leads.map((l) => {
    const example = isExample(l.notices.solicitation_number);
    return {
      ...l,
      status: "new",
      reason: publicReason(l.reason),
      eligibility: { status: "ok", reason: "" },
      evidence: example && l.evidence ? publicEvidence(l.evidence) : null,
      score_before: example ? l.score_before : null,
    };
  });
}
