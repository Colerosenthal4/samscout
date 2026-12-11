import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { db, dbConfigured } from "@/lib/db";

const STEPS = [
  {
    title: "Tell it what you sell",
    body: "Describe your business in plain English. Claude turns it into NAICS codes, product keywords and set-asides.",
  },
  {
    title: "It reads SAM.gov every night",
    body: "SamScout pulls every new federal solicitation, filters out services and construction, and has Claude score what's left with a plain reason.",
  },
  {
    title: "It reads the fine print for you",
    body: "Open a lead and Claude reads the full solicitation PDF: what to buy, delivery terms, red flags like drawing-only parts, a bid or pass call, and the email to your supplier.",
  },
];

export default function Home() {
  return (
    <main className="mx-auto w-full max-w-5xl px-5 py-10 sm:px-6 sm:py-16">
      <header>
        <p className="text-sm font-semibold uppercase tracking-wide text-emerald-600">SamScout</p>
        <h1 className="mt-3 max-w-3xl text-4xl font-bold tracking-tight text-zinc-900 sm:text-5xl dark:text-zinc-50">
          Find federal bids you can actually win.
        </h1>
        <p className="mt-4 max-w-2xl text-lg text-zinc-600 dark:text-zinc-400">
          The government posts thousands of solicitations a week. Most are useless to a small supplier. SamScout is an
          AI agent that finds the few worth quoting, reads the paperwork, and drafts the email to your supplier.
        </p>
        <div className="mt-8 flex flex-wrap items-center gap-4">
          <Link
            href="/scout"
            className="rounded-lg bg-emerald-600 px-5 py-3 font-semibold text-white hover:bg-emerald-700"
          >
            See live leads
          </Link>
          <Suspense fallback={null}>
            <Stats />
          </Suspense>
        </div>
      </header>

      <section className="mt-16 grid gap-6 sm:grid-cols-3">
        {STEPS.map((s, i) => (
          <div key={s.title} className="rounded-xl border border-zinc-200 p-5 dark:border-zinc-800">
            <p className="text-sm font-semibold text-emerald-600">Step {i + 1}</p>
            <h2 className="mt-1 font-semibold text-zinc-900 dark:text-zinc-50">{s.title}</h2>
            <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">{s.body}</p>
          </div>
        ))}
      </section>

      <section className="mt-16 rounded-xl bg-zinc-50 p-6 dark:bg-zinc-900">
        <h2 className="font-semibold text-zinc-900 dark:text-zinc-50">Why I built it</h2>
        <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
          I run 712 Federal Supply, a small business that bids on federal supply contracts. Finding bids worth quoting
          used to take me hours a day of scrolling SAM.gov and reading solicitations. SamScout does that first pass for
          me. Built with Next.js, Supabase, the SAM.gov API and Claude. — Cole Rosenthal
        </p>
      </section>

      <section className="mt-16">
        <h2 className="mb-4 text-xl font-semibold text-zinc-900 dark:text-zinc-50">Latest solicitations</h2>
        <Suspense fallback={<p className="text-zinc-500">Loading notices…</p>}>
          <LatestNotices />
        </Suspense>
      </section>
    </main>
  );
}

async function Stats() {
  await connection();
  if (!dbConfigured()) return null;
  const [{ count }, { data: runs }] = await Promise.all([
    db().from("notices").select("notice_id", { count: "exact", head: true }),
    db().from("ingest_runs").select("started_at").is("error", null).order("started_at", { ascending: false }).limit(1),
  ]);
  const last = runs?.[0]?.started_at as string | undefined;
  return (
    <p className="text-sm text-zinc-500">
      {(count ?? 0).toLocaleString()} solicitations tracked
      {last && ` · updated ${new Date(last).toLocaleDateString("en-US", { month: "short", day: "numeric" })}`}
    </p>
  );
}

type NoticeRow = {
  notice_id: string;
  title: string;
  agency: string | null;
  naics_code: string | null;
  set_aside: string | null;
  response_deadline: string | null;
  ui_link: string | null;
};

async function LatestNotices() {
  await connection();
  if (!dbConfigured()) {
    return <Callout>Database not connected yet. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.</Callout>;
  }
  const { data, error } = await db()
    .from("notices")
    .select("notice_id,title,agency,naics_code,set_aside,response_deadline,ui_link")
    .order("posted_date", { ascending: false })
    .limit(10);
  if (error) return <Callout>Could not load notices: {error.message}</Callout>;
  const notices = (data ?? []) as NoticeRow[];
  if (notices.length === 0) return <Callout>No notices yet. The nightly SAM.gov pull hasn&apos;t run.</Callout>;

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
          <p className="mt-1 text-sm text-zinc-500">{n.agency?.split(".").slice(0, 2).join(" · ") ?? "Unknown agency"}</p>
          <div className="mt-2 flex flex-wrap gap-2 text-xs">
            {n.naics_code && <Tag>NAICS {n.naics_code}</Tag>}
            {n.set_aside && <Tag>{n.set_aside}</Tag>}
            {n.response_deadline && (
              <Tag>
                Due{" "}
                {new Date(n.response_deadline).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
              </Tag>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}

function Tag({ children }: { children: React.ReactNode }) {
  return <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">{children}</span>;
}

function Callout({ children }: { children: React.ReactNode }) {
  return <div className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">{children}</div>;
}
