"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { generateBrief, latestProfile, PIPELINE_STATUSES, setStatus, type PipelineStatus } from "@/lib/scout";

export async function makeBrief(noticeId: string) {
  const profile = await latestProfile();
  if (!profile) redirect("/scout");
  let failed: string | null = null;
  try {
    await generateBrief(profile, noticeId);
  } catch (err) {
    failed = err instanceof Error ? err.message : "Something went wrong.";
  }
  if (failed) redirect(`/lead/${encodeURIComponent(noticeId)}?error=${encodeURIComponent(failed)}`);
  refresh();
}

export async function changeStatus(noticeId: string, formData: FormData) {
  const status = String(formData.get("status")) as PipelineStatus;
  if (!PIPELINE_STATUSES.includes(status)) return;
  const profile = await latestProfile();
  if (!profile) return;
  await setStatus(profile.id, noticeId, status);
  refresh();
}
