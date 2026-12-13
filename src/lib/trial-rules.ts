// Rules for the public "Try it" form. Kept free of database and Claude code so they can be tested.

export const TRIES_PER_VISITOR = 3; // per rolling 24 hours
export const TRIES_PER_DAY = 50; // whole site, per rolling 24 hours
export const MIN_LENGTH = 20;
export const MAX_LENGTH = 600;

export type TrialCheck = { ok: true; description: string } | { ok: false; message: string };

export type TrialCounts = { visitor: number; site: number };

export function checkTrial(fd: FormData, counts: TrialCounts): TrialCheck {
  // Only bots fill in the hidden field.
  if (String(fd.get("website") ?? "")) return { ok: false, message: "Something went wrong. Please try again." };

  const description = String(fd.get("description") ?? "").replace(/\s+/g, " ").trim();
  if (description.length < MIN_LENGTH) return { ok: false, message: "Describe what you sell in at least a sentence." };
  if (description.length > MAX_LENGTH) return { ok: false, message: `Keep it under ${MAX_LENGTH} characters.` };

  if (counts.visitor >= TRIES_PER_VISITOR) {
    return { ok: false, message: `You've used your ${TRIES_PER_VISITOR} free tries for today. Come back tomorrow, or request access.` };
  }
  if (counts.site >= TRIES_PER_DAY) {
    return { ok: false, message: "SamScout has hit its free tries for today. Please come back tomorrow, or request access." };
  }
  return { ok: true, description };
}
