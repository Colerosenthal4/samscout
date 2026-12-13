import test from "node:test";
import assert from "node:assert/strict";
import { checkTrial, TRIES_PER_DAY, TRIES_PER_VISITOR } from "../src/lib/trial-rules.ts";

const form = (fields) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(fields)) f.set(k, v);
  return f;
};
const none = { visitor: 0, site: 0 };
const good = "We resell industrial batteries and shipping containers to government buyers.";

test("accepts a real description and tidies whitespace", () => {
  const r = checkTrial(form({ description: `  ${good.replace(" ", "\n\n ")}  ` }), none);
  assert.deepEqual(r, { ok: true, description: good });
});

test("rejects a description that is too short or too long", () => {
  assert.equal(checkTrial(form({ description: "batteries" }), none).ok, false);
  assert.equal(checkTrial(form({ description: "x".repeat(601) }), none).ok, false);
});

test("bots that fill the hidden field are turned away", () => {
  assert.equal(checkTrial(form({ description: good, website: "spam.com" }), none).ok, false);
});

test("stops a visitor after their daily tries", () => {
  const r = checkTrial(form({ description: good }), { visitor: TRIES_PER_VISITOR, site: 0 });
  assert.equal(r.ok, false);
  assert.match(r.message, /free tries/);
});

test("stops everyone once the site's daily cap is hit", () => {
  const r = checkTrial(form({ description: good }), { visitor: 0, site: TRIES_PER_DAY });
  assert.equal(r.ok, false);
});
