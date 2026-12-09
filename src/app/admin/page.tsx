import { Suspense } from "react";
import Link from "next/link";
import { manualPull } from "./actions";
import { SubmitButton } from "@/components/submit-button";

export const maxDuration = 300;

export default function AdminPage(props: PageProps<"/admin">) {
  return (
    <main className="mx-auto w-full max-w-md px-6 py-12">
      <Link href="/" className="text-sm font-semibold uppercase tracking-wide text-emerald-600">
        SamScout
      </Link>
      <h1 className="mt-2 text-2xl font-bold text-zinc-900 dark:text-zinc-50">Pull contracts now</h1>
      <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
        Runs the nightly SAM.gov pull on demand. Each run uses up to 6 of your ~10 daily SAM.gov API calls.
      </p>
      <Suspense>
        <Message searchParams={props.searchParams} />
      </Suspense>
      <form action={manualPull} className="mt-6 space-y-3">
        <label className="block text-sm">
          Days back
          <input name="days" type="number" defaultValue={7} min={1} max={30} className="mt-1 w-full rounded-lg border border-zinc-300 p-2 dark:border-zinc-700 dark:bg-zinc-900" />
        </label>
        <label className="block text-sm">
          Password (your CRON_SECRET)
          <input name="secret" type="password" required className="mt-1 w-full rounded-lg border border-zinc-300 p-2 dark:border-zinc-700 dark:bg-zinc-900" />
        </label>
        <SubmitButton pendingText="Pulling from SAM.gov…" className="w-full rounded-lg bg-emerald-600 px-4 py-2 font-semibold text-white hover:bg-emerald-700">Pull now</SubmitButton>
      </form>
    </main>
  );
}

async function Message({ searchParams }: { searchParams: PageProps<"/admin">["searchParams"] }) {
  const { msg } = await searchParams;
  if (typeof msg !== "string") return null;
  return <div className="mt-4 rounded-lg border border-zinc-200 bg-zinc-50 p-3 text-sm dark:border-zinc-800 dark:bg-zinc-900">{msg}</div>;
}
