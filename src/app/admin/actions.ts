"use server";

import { redirect } from "next/navigation";
import { timingSafeEqual } from "node:crypto";
import { runIngest } from "@/lib/ingest";

export async function manualPull(formData: FormData) {
  const expected = (process.env.CRON_SECRET ?? "").trim();
  if (!expected) {
    redirect("/admin?msg=" + encodeURIComponent("CRON_SECRET isn't set on this deployment. Add it in Vercel (Settings, Environment Variables), then Redeploy."));
  }
  // Trim so a stray space or newline copied into Vercel or the form doesn't break the match.
  const given = Buffer.from(String(formData.get("secret") ?? "").trim());
  const secret = Buffer.from(expected);
  if (given.length !== secret.length || !timingSafeEqual(given, secret)) {
    redirect("/admin?msg=Wrong+password.");
  }
  const days = Math.min(30, Math.max(1, Number(formData.get("days")) || 7));
  let msg: string;
  try {
    const r = await runIngest(days, 6);
    msg = `Pulled ${r.saved} notices using ${r.apiCalls} SAM.gov calls${r.truncated ? " (stopped early to save API calls)" : ""}.` +
      (r.scoring ? ` Claude scored ${r.scoring.scored} matches.` : "");
  } catch (err) {
    msg = err instanceof Error ? err.message : "Pull failed.";
  }
  redirect(`/admin?msg=${encodeURIComponent(msg)}`);
}
