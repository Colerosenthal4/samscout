import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

// Owner mode: the site is a public demo running on one business profile. Only the owner
// (who knows CRON_SECRET) can change the profile, rescore, write briefs or move leads,
// so visitors can't overwrite the profile or spend the Claude credit.

const COOKIE = "samscout_owner";

function secret() {
  return (process.env.CRON_SECRET ?? "").trim();
}

function token() {
  return createHmac("sha256", secret()).update("samscout-owner-v1").digest("hex");
}

export function passwordMatches(input: string): boolean {
  const expected = Buffer.from(secret());
  const given = Buffer.from(input.trim());
  return expected.length > 0 && given.length === expected.length && timingSafeEqual(given, expected);
}

export async function isOwner(): Promise<boolean> {
  if (!secret()) return false;
  const value = (await cookies()).get(COOKIE)?.value;
  return Boolean(value) && value === token();
}

export async function signIn() {
  (await cookies()).set(COOKIE, token(), {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 90,
  });
}

export async function signOut() {
  (await cookies()).delete(COOKIE);
}
