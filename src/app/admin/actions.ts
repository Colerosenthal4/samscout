"use server";

import { redirect } from "next/navigation";
import { runIngest } from "@/lib/ingest";
import { isOwner, passwordMatches, signIn, signOut } from "@/lib/auth";

export async function ownerSignIn(formData: FormData) {
  if (!(process.env.CRON_SECRET ?? "").trim()) {
    redirect("/admin?msg=" + encodeURIComponent("CRON_SECRET isn't set on this deployment. Add it in Vercel (Settings, Environment Variables), then Redeploy."));
  }
  if (!passwordMatches(String(formData.get("secret") ?? ""))) redirect("/admin?msg=Wrong+password.");
  await signIn();
  redirect("/admin?msg=" + encodeURIComponent("Signed in. You can now edit your profile, write briefs and update leads."));
}

export async function ownerSignOut() {
  await signOut();
  redirect("/admin?msg=Signed+out.");
}

export async function manualPull(formData: FormData) {
  if (!(await isOwner())) redirect("/admin?msg=Sign+in+first.");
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
