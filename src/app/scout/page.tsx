import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { dbConfigured } from "@/lib/db";
import { aiConfigured } from "@/lib/ai";
import { latestProfile, rankedLeads, type RankedLead } from "@/lib/scout";
import { rescore, saveProfileAndScout } from "./actions";
import { SubmitButton } from "@/components/submit-button";
import { isOwner } from "@/lib/auth";

// Scoring a fresh profile can take a minute.
export const maxDuration = 300;

export default function ScoutPage({ searchParams }: PageProps<"/scout">) {
  return (
    <main className="mx-auto w-full max-w-5xl px-6 py-12">
      <Link href="/" className="text-sm font-semibold uppercase tracking-wide text-emerald-600">
        SamScout
      </Link>
      <h1 className="mt-2 text-3xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">Your leads</h1>
      <Suspense fallback={<p className="mt-6 text-zinc-500">Loading…</p>}>
        <ScoutBody searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function ScoutBody({ searchParams }: { searchParams: PageProps<"/scout">["searchParams"] }) {
  await connection();
  const { error } = await searchParams;

  if (!dbConfigured() || !aiConfigured()) {
    return <Callout>Setup needed: set the Supabase and Anthropic keys (see .env.example).</Callout>;
  }

  const [profile, owner] = await Promise.all([latestProfile(), isOwner()]);
  const leads = profile ? await rankedLeads(profile.id) : [];

  return (
    <div className="mt-6 space-y-8">
      {typeof error === "string" && <Callout>{error}</Callout>}

      {!owner && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-100">
          <strong>Live demo.</strong> These are real federal solicitations from SAM.gov, ranked by Claude for 712 Federal
          Supply. Click any lead to see the brief.
        </div>
      )}

      {profile && (
        <section className="rounded-lg border border-zinc-200 p-5 dark:border-zinc-800">
          <p className="text-sm text-zinc-500">Scouting for</p>
          <p className="mt-1 font-medium text-zinc-900 dark:text-zinc-100">{profile.summary ?? profile.description}</p>
          <div className="mt-3 flex flex-wrap gap-2 text-xs">
            {profile.naics_codes.map((c) => (
              <Tag key={c}>NAICS {c}</Tag>
            ))}
            {profile.keywords.map((k) => (
              <Tag key={k}>{k}</Tag>
            ))}
          </div>
          {owner && (
            <form action={rescore} className="mt-4">
              <SubmitButton pendingText="Scoring new notices…">Score new notices</SubmitButton>
            </form>
          )}
        </section>
      )}

      {profile && <LeadList leads={leads} />}

      {(owner || !profile) && (
      <section>
        <h2 className="mb-2 text-lg font-semibold text-zinc-900 dark:text-zinc-50">
          {profile ? "Change what you sell" : "Tell SamScout what you sell"}
        </h2>
        <form action={saveProfileAndScout} className="space-y-3">
          <textarea
            name="description"
            rows={4}
            required
            defaultValue={profile?.description}
            placeholder="We're a small business in Pennsylvania that resells janitorial supplies, safety gloves and hand tools."
            className="w-full rounded-lg border border-zinc-300 p-3 text-sm dark:border-zinc-700 dark:bg-zinc-900"
          />
          <SubmitButton pendingText="Claude is ranking your leads… (1–2 min)">Find my leads</SubmitButton>
          <p className="text-xs text-zinc-500">Claude builds your search profile and scores matching notices. Takes about a minute.</p>
        </form>
      </section>
      )}
    </div>
  );
}

function LeadList({ leads }: { leads: RankedLead[] }) {
  if (leads.length === 0) {
    return <Callout>No scored leads yet. New notices arrive nightly; try &quot;Score new notices&quot; after the next pull.</Callout>;
  }
  return (
    <ul className="space-y-3">
      {leads.map((l) => (
        <li key={l.notice_id} className="flex gap-4 rounded-lg border border-zinc-200 p-4 dark:border-zinc-800">
          <ScoreBadge score={l.score} />
          <div className="min-w-0">
            <Link
              href={`/lead/${encodeURIComponent(l.notice_id)}`}
              className="font-medium text-zinc-900 hover:underline dark:text-zinc-100"
            >
              {l.notices.title}
            </Link>
            <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">{l.reason}</p>
            <div className="mt-2 flex flex-wrap gap-2 text-xs">
              {l.status !== "new" && (
                <span className="rounded-full bg-emerald-50 px-2 py-0.5 font-medium text-emerald-800">{l.status}</span>
              )}
              {l.notices.set_aside && <Tag>{l.notices.set_aside}</Tag>}
              {l.notices.response_deadline && <Tag>Due {formatDate(l.notices.response_deadline)}</Tag>}
              {l.red_flags.map((f) => (
                <span key={f} className="rounded-full bg-red-50 px-2 py-0.5 text-red-700">
                  {f}
                </span>
              ))}
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}

function ScoreBadge({ score }: { score: number }) {
  const color = score >= 70 ? "bg-emerald-600" : score >= 40 ? "bg-amber-500" : "bg-zinc-400";
  return (
    <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-lg font-bold text-white ${color}`}>
      {score}
    </div>
  );
}


function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function Tag({ children }: { children: React.ReactNode }) {
  return (
    <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">{children}</span>
  );
}

function Callout({ children }: { children: React.ReactNode }) {
  return <div className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">{children}</div>;
}
