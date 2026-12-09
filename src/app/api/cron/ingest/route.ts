import { runIngest } from "@/lib/ingest";
import { SamBudgetExceeded } from "@/lib/sam";

// Nightly job: pull newly posted SAM.gov solicitations and score them.
// Vercel Cron calls this with `Authorization: Bearer $CRON_SECRET`.

export const maxDuration = 300;

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret.trim()}`) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  try {
    return Response.json({ ok: true, ...(await runIngest(1, 4)) });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return Response.json({ ok: false, error: message }, { status: err instanceof SamBudgetExceeded ? 429 : 500 });
  }
}
