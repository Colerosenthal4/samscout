import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { connection } from "next/server";
import { ArrowRight, FileSearch, MessageSquareText, Radar, ShieldAlert } from "lucide-react";
import { db, dbConfigured } from "@/lib/db";
import { latestProfile, rankedLeads } from "@/lib/scout";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScoreRing } from "@/components/score-ring";
import { cn, daysUntil, shortAgency } from "@/lib/utils";

const STEPS = [
  {
    icon: MessageSquareText,
    title: "Tell it what you sell",
    body: "Describe your business in plain English. Claude turns it into NAICS codes, product keywords and set-asides.",
  },
  {
    icon: Radar,
    title: "It scans SAM.gov every night",
    body: "Every new federal solicitation is pulled in, filtered, and scored 0–100 by Claude with a one-line reason you can actually read.",
  },
  {
    icon: FileSearch,
    title: "It reads the fine print",
    body: "Open a lead and Claude reads the solicitation PDFs: what to buy, delivery terms, red flags, a bid or pass call, and your supplier email.",
  },
];

export default function Home() {
  return (
    <main>
      <section className="relative overflow-hidden">
        <div className="bg-grid absolute inset-0" />
        <div className="glow absolute inset-0" />
        <div className="relative mx-auto grid w-full max-w-6xl items-center gap-12 px-5 pt-16 pb-20 lg:grid-cols-[1.1fr_1fr] lg:pt-24">
          <div>
            <Badge tone="brand">AI agent for federal suppliers</Badge>
            <h1 className="mt-5 text-4xl font-bold tracking-tight text-balance sm:text-6xl">
              Find federal bids you can <span className="text-brand">actually win.</span>
            </h1>
            <p className="mt-5 max-w-xl text-lg text-muted text-pretty">
              The government posts thousands of solicitations a week. SamScout finds the few worth quoting, reads the
              paperwork, and drafts the email to your supplier.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link href="/scout" className={buttonVariants({ size: "lg" })}>
                See live leads <ArrowRight className="h-4 w-4" />
              </Link>
              <Link href="#how" className={buttonVariants({ variant: "secondary", size: "lg" })}>
                How it works
              </Link>
            </div>
            <Suspense fallback={<div className="mt-10 h-14" />}>
              <Stats />
            </Suspense>
          </div>
          <Suspense fallback={<Card className="h-80 animate-pulse" />}>
            <LivePreview />
          </Suspense>
        </div>
      </section>

      <section id="how" className="mx-auto w-full max-w-6xl scroll-mt-20 px-5 py-16">
        <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">How it works</h2>
        <div className="mt-8 grid gap-5 md:grid-cols-3">
          {STEPS.map((s, i) => (
            <Card key={s.title} className="p-6">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-navy text-brand">
                  <s.icon className="h-5 w-5" />
                </span>
                <span className="font-mono text-xs text-muted">0{i + 1}</span>
              </div>
              <h3 className="mt-4 font-semibold">{s.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">{s.body}</p>
            </Card>
          ))}
        </div>
      </section>

      <section className="mx-auto w-full max-w-6xl px-5 py-8">
        <Card className="grid gap-8 overflow-hidden p-8 md:grid-cols-[auto_1fr] md:items-center">
          <div className="flex items-center gap-4">
            <ScoreRing score={85} size={72} />
            <ArrowRight className="h-5 w-5 text-muted" />
            <div className="flex h-[72px] items-center">
              <Badge tone="bad" className="px-3 py-1 text-sm">
                <ShieldAlert className="h-4 w-4" /> PASS
              </Badge>
            </div>
          </div>
          <div>
            <h3 className="text-lg font-semibold">It knows when to say no.</h3>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              A DLA container contract scored 85 on fit. Then SamScout read the full solicitation PDF: build-to-print,
              export-controlled drawings that take 6–10 weeks to access, First Article Testing and CMMC Level 2. Verdict:
              pass, with the reasons, in about a minute instead of a long read.
            </p>
          </div>
        </Card>
      </section>

      <section className="mx-auto grid w-full max-w-6xl items-center gap-10 px-5 py-16 md:grid-cols-[1fr_320px]">
        <div className="max-w-2xl">
          <h2 className="text-2xl font-bold tracking-tight">Why I built it</h2>
          <p className="mt-4 leading-relaxed text-muted">
            I run 712 Federal Supply, a small business that bids on federal supply contracts. Finding bids worth quoting
            used to take me hours a day of scrolling SAM.gov and reading solicitations. SamScout does that first pass for
            me, so I spend my time quoting instead of searching.
          </p>
          <p className="mt-4 text-sm text-muted">
            Next.js · Supabase · SAM.gov API · Claude —{" "}
            <a href="https://github.com/Colerosenthal4/samscout" className="text-brand hover:underline" target="_blank" rel="noreferrer">
              source on GitHub
            </a>
          </p>
        </div>
        <a
          href="https://712federalsupply.com"
          target="_blank"
          rel="noreferrer"
          className="flex flex-col items-center gap-3 rounded-xl bg-white p-8 transition-transform hover:-translate-y-0.5"
        >
          <Image src="/712-logo.png" alt="712 Federal Supply" width={240} height={99} />
          <span className="text-xs font-medium tracking-wide text-[#073b6b]">Reliable Supply. Exact Requirements.</span>
        </a>
      </section>
    </main>
  );
}

async function Stats() {
  await connection();
  if (!dbConfigured()) return null;
  const [{ count }, { data: runs }, profile] = await Promise.all([
    db().from("notices").select("notice_id", { count: "exact", head: true }),
    db().from("ingest_runs").select("started_at").is("error", null).order("started_at", { ascending: false }).limit(1),
    latestProfile(),
  ]);
  const { count: hot } = profile
    ? await db().from("scores").select("notice_id", { count: "exact", head: true }).eq("profile_id", profile.id).gte("score", 70)
    : { count: 0 };
  const last = runs?.[0]?.started_at as string | undefined;
  const items = [
    { value: (count ?? 0).toLocaleString(), label: "solicitations scanned" },
    { value: String(hot ?? 0), label: "strong matches" },
    { value: last ? new Date(last).toLocaleDateString("en-US", { month: "short", day: "numeric" }) : "—", label: "last scan" },
  ];
  return (
    <dl className="mt-10 flex flex-wrap gap-x-10 gap-y-4">
      {items.map((i) => (
        <div key={i.label}>
          <dt className="text-xs uppercase tracking-wide text-muted">{i.label}</dt>
          <dd className="mt-1 text-2xl font-bold tabular-nums">{i.value}</dd>
        </div>
      ))}
    </dl>
  );
}

async function LivePreview() {
  await connection();
  const profile = dbConfigured() ? await latestProfile() : null;
  const leads = profile ? (await rankedLeads(profile.id, 4)) : [];
  return (
    <Card className="relative p-1 shadow-2xl shadow-black/40">
      <div className="flex items-center justify-between rounded-t-lg border-b border-border px-4 py-3">
        <div className="flex items-center gap-2 text-sm font-medium">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-good opacity-60" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-good" />
          </span>
          Live leads
        </div>
        <span className="text-xs text-muted">ranked by Claude</span>
      </div>
      {leads.length === 0 ? (
        <p className="p-6 text-sm text-muted">Leads appear here after the first scan.</p>
      ) : (
        <ul className="divide-y divide-border">
          {leads.map((l) => (
            <li key={l.notice_id}>
              <Link href={`/lead/${encodeURIComponent(l.notice_id)}`} className="flex gap-4 p-4 hover:bg-surface-2">
                <ScoreRing score={l.score} size={44} />
                <div className="min-w-0">
                  <p className="truncate font-medium">{l.notices.title}</p>
                  <p className="mt-0.5 truncate text-xs text-muted">{shortAgency(l.notices.agency)}</p>
                  {l.notices.response_deadline && (
                    <p className="mt-1 text-xs text-muted">Due in {daysUntil(l.notices.response_deadline)} days</p>
                  )}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <Link href="/scout" className={cn("flex items-center justify-center gap-1 border-t border-border py-3 text-sm text-brand hover:underline")}>
        See all leads <ArrowRight className="h-3.5 w-3.5" />
      </Link>
    </Card>
  );
}
