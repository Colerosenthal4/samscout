import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { isOwner } from "@/lib/auth";
import { manualPull, ownerSignIn, ownerSignOut } from "./actions";
import { SubmitButton } from "@/components/submit-button";

export const maxDuration = 300;

const input = "mt-1 w-full rounded-lg border border-zinc-300 p-2 dark:border-zinc-700 dark:bg-zinc-900";
const primary = "w-full rounded-lg bg-emerald-600 px-4 py-2 font-semibold text-white hover:bg-emerald-700";

export default function AdminPage(props: PageProps<"/admin">) {
  return (
    <main className="mx-auto w-full max-w-md px-6 py-12">
      <Link href="/" className="text-sm font-semibold uppercase tracking-wide text-emerald-600">
        SamScout
      </Link>
      <h1 className="mt-2 text-2xl font-bold text-zinc-900 dark:text-zinc-50">Owner tools</h1>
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
        <div className="mt-4 rounded-lg border border-zinc-200 bg-zinc-50 p-3 text-sm dark:border-zinc-800 dark:bg-zinc-900">{msg}</div>
      )}

      {!owner ? (
        <form action={ownerSignIn} className="mt-6 space-y-3">
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            Visitors see a read-only demo. Sign in to edit the profile, write briefs, update leads and pull contracts.
          </p>
          <label className="block text-sm">
            Password (your CRON_SECRET)
            <input name="secret" type="password" required className={input} />
          </label>
          <SubmitButton pendingText="Signing in…" className={primary}>
            Sign in
          </SubmitButton>
        </form>
      ) : (
        <>
          <form action={manualPull} className="mt-6 space-y-3">
            <h2 className="font-semibold text-zinc-900 dark:text-zinc-50">Pull contracts now</h2>
            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              Runs the nightly SAM.gov pull on demand. Each run uses up to 6 of your ~10 daily SAM.gov API calls.
            </p>
            <label className="block text-sm">
              Days back
              <input name="days" type="number" defaultValue={7} min={1} max={30} className={input} />
            </label>
            <SubmitButton pendingText="Pulling from SAM.gov…" className={primary}>
              Pull now
            </SubmitButton>
          </form>
          <form action={ownerSignOut} className="mt-8">
            <SubmitButton pendingText="Signing out…" className="text-sm text-zinc-500 underline">
              Sign out
            </SubmitButton>
          </form>
        </>
      )}
    </>
  );
}
