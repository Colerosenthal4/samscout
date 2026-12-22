import test from "node:test";
import assert from "node:assert/strict";
import { forVisitor, rankedForVisitor } from "../src/lib/visitor.ts";

const brief = {
  plain_summary: "Buying 200 containers. Contact jane.doe@dla.mil or (215) 555-0100.",
  line_items: [{ item: "Container", quantity: "200 EA", specs: "Ask jane.doe@dla.mil" }],
  key_dates: [{ label: "Quotes due", date: "Jan 7" }, { label: "Questions to buyer Jane Doe", date: "Dec 20" }],
  requirements: ["CMMC Level 2", "Email the quote to jane.doe@dla.mil", "Contact Jane Doe for drawings"],
  bid_recommendation: "pass",
  bid_reasoning: "Call 215-555-0100 first.",
  supplier_email: { subject: "Secret subject", body: "Secret supplier text" },
  files_read: ["jane.doe@dla.mil.pdf"],
  evidence: [
    { quote: "First Article Testing is required.", file: "sol.pdf", page: 3, why: "Slow and costly.", verified: true },
    { quote: "Send questions to jane.doe@dla.mil today.", file: "sol.pdf", page: 1, why: "", verified: true },
  ],
  incumbent: { name: "Acme", evidence: { quote: "Acme holds it", file: "sol.pdf", page: 1, why: "", verified: true } },
  score_before: 85,
};
const lead = (solicitation_number, b = brief) => ({
  notice: { notice_id: "n1", title: "T", solicitation_number, description_text: "Jane Doe raw text" },
  score: { score: 80, reason: "After reading the solicitation: our margin is thin", red_flags: [], status: "quoting" },
  brief: b,
  eligibility: { status: "ok", reason: "" },
});

test("other leads hide the brief, status, raw text and brief-based reason", () => {
  const v = forVisitor(lead("SOMETHING-ELSE"));
  assert.equal(v.brief, null);
  assert.equal(v.score.status, "new");
  assert.equal(v.score.reason, null);
  assert.equal(v.notice.description_text, null);
  assert.equal(v.score.score, 80);
});

test("the example keeps its brief without supplier email or contacts", () => {
  const v = forVisitor(lead("SPRDL1-27-R-A054"));
  assert.equal(v.brief.bid_recommendation, "pass");
  assert.deepEqual(v.brief.requirements, ["CMMC Level 2"]);
  assert.doesNotMatch(JSON.stringify(v), /Secret|@|555-0100|Jane/);
});

test("missing pieces don't crash", () => {
  assert.equal(forVisitor({ ...lead(null, null), score: null }).score, null);
  assert.equal(forVisitor(lead("SPRDL127RA054", null)).brief, null);
});

test("the ranked list hides status and brief-based reasons, and keeps normal reasons", () => {
  const [a, b] = rankedForVisitor([
    { notice_id: "1", score: 25, reason: "After reading the solicitation: no", red_flags: [], status: "passed", notices: {} },
    { notice_id: "2", score: 80, reason: "A battery match.", red_flags: [], status: "won", notices: {} },
  ]);
  assert.deepEqual([a.status, a.reason, b.status, b.reason], ["new", null, "new", "A battery match."]);
});

test("the example shows its PDF quotes, except ones with contacts", () => {
  const v = forVisitor(lead("SPRDL1-27-R-A054"));
  assert.deepEqual(v.brief.evidence.map((e) => e.quote), ["First Article Testing is required."]);
  assert.equal(v.brief.score_before, 85);
});

test("a ruled-out lead gives visitors no score and no reason", () => {
  const v = forVisitor({ ...lead("SOMETHING-ELSE"), eligibility: { status: "out", reason: "Needs HUBZone" } });
  assert.equal(v.score, null);
  assert.doesNotMatch(JSON.stringify(v), /HUBZone/);
});

test("the ranked list shows PDF quotes and eligibility notes only where allowed", () => {
  const base = {
    score: 25, reason: null, red_flags: [], status: "new", score_before: 85,
    evidence: brief.evidence[0], eligibility: { status: "check", reason: "Private note" },
  };
  const [ex, other] = rankedForVisitor([
    { ...base, notice_id: "1", notices: { solicitation_number: "SPRDL127RA054" } },
    { ...base, notice_id: "2", notices: { solicitation_number: "X" } },
  ]);
  assert.equal(ex.evidence.page, 3);
  assert.equal(other.evidence, null);
  assert.equal(other.score_before, null);
  assert.doesNotMatch(JSON.stringify([ex, other]), /Private note/);
});
