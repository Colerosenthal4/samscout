// What people who aren't signed in may see of 712's leads. Applied on the server, so private
// fields never reach the browser.
import type { LeadBrief } from "./ai";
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
  };
}

export function forVisitor(lead: LeadDetail): LeadDetail {
  const number = (lead.notice.solicitation_number ?? "").replace(/[^a-z0-9]/gi, "").toUpperCase();
  return {
    notice: { ...lead.notice, description_text: null },
    score: lead.score && { ...lead.score, status: "new", reason: publicReason(lead.score.reason) },
    brief: lead.brief && number === EXAMPLE_SOLICITATION ? publicBrief(lead.brief) : null,
  };
}

export function rankedForVisitor(leads: RankedLead[]): RankedLead[] {
  return leads.map((l) => ({ ...l, status: "new", reason: publicReason(l.reason) }));
}
