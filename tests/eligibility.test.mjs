import test from "node:test";
import assert from "node:assert/strict";
import { checkEligibility, homeState } from "../src/lib/eligibility.ts";

const notice = (set_aside_code, extra = {}) => ({ set_aside_code, set_aside: null, place_state: null, place_country: "USA", ...extra });
const business = (set_asides = [], description = "We resell batteries in Pennsylvania.") => ({ set_asides, description });
const status = (n, p = business()) => checkEligibility(n, p).status;

test("open and small business notices are fine", () => {
  for (const code of [null, "", "NONE", "SBA", "SBP"]) assert.equal(status(notice(code)), "ok", String(code));
});

test("every certification set-aside is ruled out without the certification", () => {
  const codes = ["8A", "8AN", "HZC", "HZS", "SDVOSBC", "SDVOSBS", "WOSB", "WOSBSS", "EDWOSB", "EDWOSBSS", "VSA", "VSS", "IEE", "ISBEE", "BICiv"];
  for (const code of codes) assert.equal(status(notice(code), business(["SBA"])), "out", code);
});

test("holding the certification clears it, however it is spelled", () => {
  assert.equal(status(notice("8A"), business(["8(a)"])), "ok");
  assert.equal(status(notice("HZC"), business(["HUBZone"])), "ok");
  assert.equal(status(notice("SDVOSBC"), business(["SDVOSB"])), "ok");
});

test("a stronger certification covers the wider one, not the other way round", () => {
  assert.equal(status(notice("WOSB"), business(["EDWOSB"])), "ok");
  assert.equal(status(notice("EDWOSB"), business(["WOSB"])), "out");
  assert.equal(status(notice("VSA"), business(["SDVOSBC"])), "ok");
  assert.equal(status(notice("SDVOSBC"), business(["VSA"])), "out");
});

test("sole source needs a check even with the certification", () => {
  assert.equal(status(notice("8AN"), business(["8A"])), "check");
});

test("local area set-asides compare states", () => {
  assert.equal(status(notice("LAS", { place_state: "LA" })), "out");
  assert.equal(status(notice("LAS", { place_state: "PA" })), "check");
  assert.equal(status(notice("LAS", { place_state: "LA" }), business([], "We resell batteries.")), "check");
});

test("overseas and unknown set-asides are flagged, not hidden", () => {
  assert.equal(status(notice("SBA", { place_country: "DEU" })), "check");
  assert.equal(status(notice("SBA", { place_country: null })), "ok");
  assert.equal(status(notice("NEWCODE")), "check");
});

test("homeState finds one clear state", () => {
  assert.equal(homeState("Based in Altoona, PA."), "PA");
  assert.equal(homeState("A West Virginia supplier"), "WV");
  assert.equal(homeState("We ship to Washington, DC"), null);
  assert.equal(homeState("In Ohio, selling to Texas"), null);
});
