"use server";

import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { createProfile, latestProfile, scoreProfile } from "@/lib/scout";

export async function saveProfileAndScout(formData: FormData) {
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
  const profile = await latestProfile();
  if (profile) await scoreProfile(profile);
  refresh();
}
