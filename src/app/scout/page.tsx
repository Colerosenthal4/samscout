import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { Building2, CalendarClock, Info } from "lucide-react";
import { dbConfigured } from "@/lib/db";
import { aiConfigured } from "@/lib/ai";
import { isOwner } from "@/lib/auth";
import { latestProfile, rankedLeads, type RankedLead } from "@/lib/scout";
import { rescore, saveProfileAndScout } from "./actions";
import { SubmitButton } from "@/components/submit-button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScoreRing } from "@/components/score-ring";
import { daysUntil, formatDate, shortAgency } from "@/lib/utils";

// Scoring a fresh profile can take a minute.
export const maxDuration = 300;

export default function ScoutPage({ searchParams }: PageProps<"/scout">) {
  return (
    <main className="mx-auto w-full max-w-6xl px-5 py-10">
      <h1 className="text-3xl font-bold tracking-tight">Live leads</h1>
      <p className="mt-1 text-muted">Real solicitations from SAM.gov, ranked by Claude for one business.</p>
      <Suspense fallback={<p className="mt-8 text-muted">Loading…</p>}>
        <ScoutBody searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function ScoutBody({ searchParams }: { searchParams: PageProps<"/scout">["searchParams"] }) {
  await connection();
  const { error } = await searchParams;

  if (!dbConfigured() || !aiConfigured()) {
    return <Notice tone="warn">Setup needed: set the Supabase and Anthropic keys (see .env.example).</Notice>;
  }

  const [profile, owner] = await Promise.all([latestProfile(), isOwner()]);
  const leads = profile ? await rankedLeads(profile.id) : [];

  return (
    <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_320px]">
      <div className="space-y-3 lg:order-1">
        {typeof error === "string" && <Notice tone="warn">{error}</Notice>}
        {profile && <LeadList leads={leads} />}
      </div>

      <aside className="space-y-4 lg:order-2">
        {!owner && (
          <Notice>
            <strong className="text-foreground">Live demo.</strong> Ranked for 712 Federal Supply. Click any lead to see
            Claude&apos;s brief.
          </Notice>
        )}
        {profile && (
          <Card className="p-5">
            <p className="text-xs uppercase tracking-wide text-muted">Scouting for</p>
            <p className="mt-2 text-sm leading-relaxed">{profile.summary ?? profile.description}</p>
            <p className="mt-4 text-xs uppercase tracking-wide text-muted">Keywords</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {profile.keywords.slice(0, 14).map((k) => (
                <Badge key={k}>{k}</Badge>
              ))}
            </div>
            <p className="mt-4 text-xs uppercase tracking-wide text-muted">NAICS</p>
            <p className="mt-1 font-mono text-xs text-muted">{profile.naics_codes.join(" · ")}</p>
            {owner && (
              <form action={rescore} className="mt-5">
                <SubmitButton variant="secondary" size="sm" pendingText="Scoring…" className="w-full">
                  Score new notices
                </SubmitButton>
              </form>
            )}
          </Card>
        )}
        {(owner || !profile) && (
          <Card className="p-5">
            <h2 className="font-semibold">{profile ? "Change what you sell" : "Tell SamScout what you sell"}</h2>
            <form action={saveProfileAndScout} className="mt-3 space-y-3">
              <textarea
                name="description"
                rows={5}
                required
                defaultValue={profile?.description}
                placeholder="We're a small business in Pennsylvania that resells batteries and shipping containers…"
                className="w-full rounded-lg border border-border bg-background p-3 text-sm placeholder:text-muted/60 focus:outline-2 focus:outline-brand"
              />
              <SubmitButton pendingText="Ranking leads… (1–2 min)" className="w-full">
                Find my leads
              </SubmitButton>
            </form>
          </Card>
        )}
      </aside>
    </div>
  );
}

function LeadList({ leads }: { leads: RankedLead[] }) {
  if (leads.length === 0) {
    return <Notice>No scored leads yet. New notices arrive nightly.</Notice>;
  }
  return (
    <>
      {leads.map((l) => {
        const days = l.notices.response_deadline ? daysUntil(l.notices.response_deadline) : null;
        return (
          <Link key={l.notice_id} href={`/lead/${encodeURIComponent(l.notice_id)}`} className="block">
            <Card className="flex gap-4 p-5 transition-colors hover:border-brand/40 hover:bg-surface-2">
              <ScoreRing score={l.score} />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <h3 className="font-semibold leading-snug">{l.notices.title}</h3>
                  {l.status !== "new" && <Badge tone="brand" className="capitalize">{l.status}</Badge>}
                </div>
                <p className="mt-1 flex items-center gap-1.5 text-xs text-muted">
                  <Building2 className="h-3.5 w-3.5" /> {shortAgency(l.notices.agency, 3)}
                </p>
                <p className="mt-3 text-sm leading-relaxed text-muted">{l.reason}</p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {l.notices.response_deadline && (
                    <Badge tone={days !== null && days <= 7 ? "warn" : "neutral"}>
                      <CalendarClock className="h-3 w-3" /> Due {formatDate(l.notices.response_deadline)}
                    </Badge>
                  )}
                  {l.notices.set_aside && <Badge>{l.notices.set_aside.replace(" (FAR 19.5)", "")}</Badge>}
                  {l.red_flags.map((f) => (
                    <Badge key={f} tone="bad">
                      {f}
                    </Badge>
                  ))}
                </div>
              </div>
            </Card>
          </Link>
        );
      })}
    </>
  );
}

function Notice({ children, tone }: { children: React.ReactNode; tone?: "warn" }) {
  return (
    <div
      className={
        tone === "warn"
          ? "flex gap-2 rounded-lg border border-warn/30 bg-warn/10 p-4 text-sm text-warn"
          : "flex gap-2 rounded-lg border border-border bg-surface p-4 text-sm text-muted"
      }
    >
      <Info className="mt-0.5 h-4 w-4 shrink-0" />
      <div>{children}</div>
    </div>
  );
}
