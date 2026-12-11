import { Suspense } from "react";
import { connection } from "next/server";
import { db, dbConfigured } from "@/lib/db";
import { formatDate } from "@/lib/utils";
import { isOwner } from "@/lib/auth";
import { manualPull, ownerSignIn, ownerSignOut } from "./actions";
import { SubmitButton } from "@/components/submit-button";

export const maxDuration = 300;

const input = "mt-1 w-full rounded border border-border bg-background p-2 focus:outline-2 focus:outline-brand";
const primary = "w-full";

export default function AdminPage(props: PageProps<"/admin">) {
  return (
    <main className="mx-auto w-full max-w-3xl px-[22px] pt-12 pb-24">
      <h1 className="text-5xl">Owner tools</h1>
      <Suspense fallback={null}>
        <Body searchParams={props.searchParams} />
      </Suspense>
    </main>
  );
}

async function Body({ searchParams }: { searchParams: PageProps<"/admin">["searchParams"] }) {
  await connection();
  const { msg } = await searchParams;
  const owner = await isOwner();

  return (
    <>
      {typeof msg === "string" && (
        <div className="mt-4 rounded border border-border bg-surface p-3 text-base">{msg}</div>
      )}

      {!owner ? (
        <form action={ownerSignIn} className="mt-6 max-w-md space-y-3">
          <p className="text-base text-muted">
            Sign in to edit the profile, write briefs, update leads and pull contracts.
          </p>
          <label className="block text-base">
            Password (your CRON_SECRET)
            <input name="secret" type="password" required className={input} />
          </label>
          <SubmitButton pendingText="Signing in…" className={primary}>
            Sign in
          </SubmitButton>
        </form>
      ) : (
        <>
          <AccessRequests />
          <form action={manualPull} className="mt-10 max-w-md space-y-3">
            <h2 className="text-2xl">Pull contracts now</h2>
            <p className="text-base text-muted">
              Runs the nightly SAM.gov pull on demand. Each run uses up to 6 of your ~10 daily SAM.gov API calls.
            </p>
            <label className="block text-base">
              Days back
              <input name="days" type="number" defaultValue={7} min={1} max={30} className={input} />
            </label>
            <SubmitButton pendingText="Pulling from SAM.gov…" className={primary}>
              Pull now
            </SubmitButton>
          </form>
          <form action={ownerSignOut} className="mt-8">
            <SubmitButton pendingText="Signing out…" variant="ghost" size="sm">
              Sign out
            </SubmitButton>
          </form>
        </>
      )}
    </>
  );
}

async function AccessRequests() {
  const { data, error } = dbConfigured()
    ? await db().from("access_requests").select("*").order("created_at", { ascending: false }).limit(200)
    : { data: [], error: null };
  return (
    <section className="mt-8">
      <h2 className="text-2xl">Access requests</h2>
      {error ? (
        <p className="mt-2 text-bad">
          Couldn&apos;t load requests. Run the access_requests section of supabase/schema.sql in Supabase.
        </p>
      ) : !data?.length ? (
        <p className="mt-2 text-muted">No requests yet.</p>
      ) : (
        <ul className="mt-3 divide-y divide-border border-y border-border">
          {data.map((r) => (
            <li key={r.id} className="py-4">
              <p className="font-semibold">
                {r.name}, {r.company}
              </p>
              <p>
                <a href={`mailto:${encodeURIComponent(r.email)}`} className="underline underline-offset-4">
                  {r.email}
                </a>{" "}
                <span className="text-muted">on {formatDate(r.created_at)}</span>
              </p>
              <p className="mt-1 break-words text-muted">{r.sells}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
