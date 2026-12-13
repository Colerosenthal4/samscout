"use server";

import { redirect } from "next/navigation";
import { aiConfigured } from "@/lib/ai";
import { dbConfigured } from "@/lib/db";
import { checkTrial } from "@/lib/trial-rules";
import { runTrial, trialCounts, visitorId } from "@/lib/trial";

const fail = (message: string) => `/try?error=${encodeURIComponent(message)}`;

/** Public action: scores the notices already in our DB for a visitor's business. Capped per visitor and per day. */
export async function startTrial(formData: FormData) {
  if (!dbConfigured() || !aiConfigured()) redirect(fail("SamScout isn't set up yet."));
  let target: string;
  try {
    const visitor = await visitorId();
    const check = checkTrial(formData, await trialCounts(visitor));
    target = check.ok ? `/try/${await runTrial(visitor, check.description)}` : fail(check.message);
  } catch (err) {
    console.error("startTrial failed:", err);
    target = fail("Something went wrong. Please try again in a minute.");
  }
  redirect(target);
}
