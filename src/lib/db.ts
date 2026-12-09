import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let client: SupabaseClient | null = null;

/** True once the Supabase env vars are set, so pages can show setup help instead of crashing. */
export function dbConfigured(): boolean {
  return Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
}

/** Server-only Supabase client. Uses the service role key, so never import this in client code. */
export function db(): SupabaseClient {
  if (!client) {
    const url = process.env.SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key) throw new Error("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set");
    if (isPublicKey(key)) {
      throw new Error(
        "SUPABASE_SERVICE_ROLE_KEY holds Supabase's publishable (anon) key. Use the secret key (starts with sb_secret_) instead, then redeploy.",
      );
    }
    client = createClient(url, key, { auth: { persistSession: false } });
  }
  return client;
}

/** Detects the publishable key, or a legacy JWT key whose role is anon, pasted where the secret key belongs. */
function isPublicKey(key: string): boolean {
  if (key.startsWith("sb_publishable_")) return true;
  const parts = key.split(".");
  if (parts.length !== 3) return false;
  try {
    const payload = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8")) as { role?: string };
    return payload.role === "anon";
  } catch {
    return false;
  }
}
