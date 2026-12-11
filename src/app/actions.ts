"use server";

import { db } from "@/lib/db";
import { submitAccessRequest, type AccessState } from "@/lib/access-request";

/** The one public action that writes data. It only adds a row to access_requests. */
export async function requestAccess(_prev: AccessState, formData: FormData): Promise<AccessState> {
  return submitAccessRequest(formData, {
    async countSince(iso) {
      const { count, error } = await db()
        .from("access_requests")
        .select("id", { count: "exact" })
        .gte("created_at", iso)
        .limit(1);
      if (error) throw new Error(error.message);
      return count ?? 0;
    },
    async insert(row) {
      const { error } = await db().from("access_requests").insert(row);
      if (error?.code === "23505") return "repeat";
      if (error) throw new Error(error.message);
      return "saved";
    },
  });
}
