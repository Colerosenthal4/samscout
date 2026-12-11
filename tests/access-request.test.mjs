import test from "node:test";
import assert from "node:assert/strict";
import { submitAccessRequest } from "../src/lib/access-request.ts";

const good = { name: "Pat Lee", email: "Pat@Shop.com ", company: "Lee Machine", sells: "Brackets" };
const form = (over = {}) => {
  const f = new FormData();
  for (const [k, v] of Object.entries({ ...good, ...over })) f.set(k, v);
  return f;
};
const store = (over = {}) => {
  const saved = [];
  return { saved, countSince: async () => 0, insert: async (r) => (saved.push(r), "saved"), ...over };
};

test("saves a valid request with a lowercased email", async () => {
  const s = store();
  assert.equal((await submitAccessRequest(form(), s)).status, "saved");
  assert.deepEqual(s.saved, [{ ...good, email: "pat@shop.com" }]);
});

test("a bad email points at the field and keeps what was typed", async () => {
  const s = store();
  const r = await submitAccessRequest(form({ email: "nope" }), s);
  assert.equal(r.status, "error");
  assert.ok(r.errors.email);
  assert.equal(r.values.company, "Lee Machine");
  assert.equal(s.saved.length, 0);
});

test("blank and over-long fields are refused", async () => {
  const r = await submitAccessRequest(form({ name: "  ", sells: "x".repeat(1001) }), store());
  assert.ok(r.errors.name);
  assert.ok(r.errors.sells);
});

test("a repeat email is refused", async () => {
  const r = await submitAccessRequest(form(), store({ insert: async () => "repeat" }));
  assert.ok(r.errors.email);
});

test("a filled trap field looks successful but saves nothing", async () => {
  const s = store();
  assert.equal((await submitAccessRequest(form({ website: "spam" }), s)).status, "saved");
  assert.equal(s.saved.length, 0);
});

test("stops after 50 requests a day", async () => {
  const s = store({ countSince: async () => 50 });
  const r = await submitAccessRequest(form(), s);
  assert.equal(r.status, "error");
  assert.equal(s.saved.length, 0);
});

test("a save failure keeps what was typed", async () => {
  const r = await submitAccessRequest(form(), store({ insert: async () => { throw new Error("db"); } }));
  assert.equal(r.status, "error");
  assert.ok(r.message);
  assert.equal(r.values.email, "Pat@Shop.com ");
});
