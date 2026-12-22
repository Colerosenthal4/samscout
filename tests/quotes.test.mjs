import test from "node:test";
import assert from "node:assert/strict";
import { NOTICE_TEXT, verifyQuotes } from "../src/lib/quotes.ts";

const sol = {
  name: "sol.pdf",
  pages: ["SECTION A\nDeliver 200 units.", "First Article\nTest-\ning is required before   production. The tolerance is 5.0 mm on every edge.", "The contractor must hold", "CMMC Level 2 certification at award."],
};
const scan = { name: "scan.pdf", pages: ["", ""] };
const claim = (quote, file = "sol.pdf") => ({ quote, file, why: "w" });

test("a real sentence is kept with its page, despite line breaks", () => {
  const [e] = verifyQuotes([claim("“First Article Testing is required before production.”")], [sol]);
  assert.deepEqual([e.page, e.verified, e.quote], [2, true, "First Article Testing is required before production."]);
});

test("invented, reworded and too-short quotes are dropped", () => {
  const claims = ["Bidders must own a factory in Ohio.", "First Article Testing is not required before production.", "The tolerance is 50 mm on every edge.", "SECTION A"];
  assert.deepEqual(verifyQuotes(claims.map((c) => claim(c)), [sol]), []);
});

test("a sentence across a page break is found", () => {
  assert.equal(verifyQuotes([claim("The contractor must hold CMMC Level 2 certification at award.")], [sol])[0].page, 3);
});

test("a wrong file name is corrected, and notice text has no page", () => {
  const text = { name: NOTICE_TEXT, pages: ["Quotes from distributors will not be accepted."] };
  const [a, b] = verifyQuotes([claim("First Article Testing is required", "other.pdf"), claim("Quotes from distributors will not be accepted.", NOTICE_TEXT)], [text, sol]);
  assert.equal(a.file, "sol.pdf");
  assert.equal(b.page, null);
});

test("quotes from a scan are kept but marked unchecked", () => {
  const [e] = verifyQuotes([claim("Approved sources only, no substitutes.", "scan.pdf")], [scan, sol]);
  assert.deepEqual([e.verified, e.page, e.file], [false, null, "scan.pdf"]);
});
