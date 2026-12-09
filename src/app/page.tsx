import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { db, dbConfigured } from "@/lib/db";

export default function Home() {
  return (
    <main className="mx-auto w-full max-w-5xl px-6 py-12">
      <header className="mb-10">
        <p className="text-sm font-semibold uppercase tracking-wide text-emerald-600">SamScout</p>
        <h1 className="mt-2 text-4xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
          Find federal bids you can actually win.
        </h1>
        <p className="mt-3 max-w-2xl text-lg text-zinc-600 dark:text-zinc-400">
          Every night SamScout pulls new solicitations from SAM.gov, and Claude ranks them for your business
          with a plain-English reason for each one.
        </p>
        <Link
          href="/scout"
          className="mt-6 inline-block rounded-lg bg-emerald-600 px-5 py-2.5 font-semibold text-white hover:bg-emerald-700"
        >
          Find my leads
        </Link>
      </header>

      <section>
        <h2 className="mb-4 text-xl font-semibold text-zinc-900 dark:text-zinc-50">Latest solicitations</h2>
        <Suspense fallback={<p className="text-zinc-500">Loading notices…</p>}>
          <LatestNotices />
        </Suspense>
      </section>
    </main>
  );
}

type NoticeRow = {
  notice_id: string;
  title: string;
  agency: string | null;
  naics_code: string | null;
  set_aside: string | null;
  posted_date: string | null;
  response_deadline: string | null;
  ui_link: string | null;
};

async function LatestNotices() {
  await connection(); // always read fresh data at request time

  if (!dbConfigured()) {
    return <Callout>Database not connected yet. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.</Callout>;
  }

  const { data, error } = await db()
    .from("notices")
    .select("notice_id,title,agency,naics_code,set_aside,posted_date,response_deadline,ui_link")
    .order("posted_date", { ascending: false })
    .limit(50);

  if (error) return <Callout>Could not load notices: {error.message}</Callout>;
  const notices = (data ?? []) as NoticeRow[];
  if (notices.length === 0) {
    return <Callout>No notices yet. The nightly SAM.gov pull hasn&apos;t run.</Callout>;
  }

  return (
    <ul className="divide-y divide-zinc-200 rounded-lg border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
      {notices.map((n) => (
        <li key={n.notice_id} className="p-4">
          <a
            href={n.ui_link ?? `https://sam.gov/opp/${n.notice_id}/view`}
            target="_blank"
            rel="noreferrer"
            className="font-medium text-zinc-900 hover:underline dark:text-zinc-100"
          >
            {n.title}
          </a>
          <p className="mt-1 text-sm text-zinc-500">{shortAgency(n.agency)}</p>
          <div className="mt-2 flex flex-wrap gap-2 text-xs">
            {n.naics_code && <Tag>NAICS {n.naics_code}</Tag>}
            {n.set_aside && <Tag>{n.set_aside}</Tag>}
            {n.response_deadline && <Tag>Due {formatDate(n.response_deadline)}</Tag>}
          </div>
        </li>
      ))}
    </ul>
  );
}

function shortAgency(path: string | null) {
  if (!path) return "Unknown agency";
  const parts = path.split(".");
  return parts.slice(0, 2).join(" · ");
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function Tag({ children }: { children: React.ReactNode }) {
  return (
    <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
      {children}
    </span>
  );
}

function Callout({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">{children}</div>
  );
}
