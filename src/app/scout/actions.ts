"use server";

import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { createProfile, latestProfile, scoreProfile } from "@/lib/scout";
import { isOwner } from "@/lib/auth";

export async function saveProfileAndScout(formData: FormData) {
  if (!(await isOwner())) redirect("/scout?error=This+is+a+read-only+demo.");
  const description = String(formData.get("description") ?? "").trim();
  if (description.length < 20) redirect("/scout?error=Describe+your+business+in+at+least+a+sentence.");
  let failed: string | null = null;
  try {
    const profile = await createProfile(description);
    await scoreProfile(profile);
  } catch (err) {
    failed = err instanceof Error ? err.message : "Something went wrong.";
  }
  redirect(failed ? `/scout?error=${encodeURIComponent(failed)}` : "/scout");
}

export async function rescore() {
  if (!(await isOwner())) return;
  const profile = await latestProfile();
  if (profile) await scoreProfile(profile);
  refresh();
}
