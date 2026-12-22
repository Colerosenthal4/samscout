import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ArrowLeft, Building2, CalendarClock, ExternalLink, Info } from "lucide-react";
import { dbConfigured } from "@/lib/db";
import { getTrial } from "@/lib/trial";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { ScoreRing } from "@/components/score-ring";
import { RuledOutList } from "@/components/evidence";
import { daysUntil, formatDate, shortAgency } from "@/lib/utils";

export const metadata = { title: "Your SamScout leads" };

export default function TrialPage(props: PageProps<"/try/[id]">) {
  return (
    <main className="mx-auto w-full max-w-[1080px] px-[22px] pt-10 pb-24 min-[901px]:px-10">
      <Link href="/try" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> Try another description
      </Link>
      <Suspense fallback={<p className="mt-8 text-muted">Loading…</p>}>
        <TrialBody {...props} />
      </Suspense>
    </main>
  );
}

async function TrialBody({ params }: PageProps<"/try/[id]">) {
  await connection();
  const { id } = await params;
  if (!dbConfigured()) notFound();
  const trial = await getTrial(id);
  if (!trial) notFound();

  if (trial.status !== "done" || !trial.results) {
    return (
      <Note>
        {trial.status === "running"
          ? "Still ranking your leads. Refresh in a minute."
          : `This try didn't finish: ${trial.results?.error ?? "something went wrong"}. Try describing what you sell more plainly.`}
      </Note>
    );
  }

  const { leads, candidates, ruledOut } = trial.results;
  const good = leads.filter((l) => l.score >= 40);

  return (
    <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_320px]">
      <div className="space-y-3">
        <h1 className="text-5xl">Your leads</h1>
        <p className="text-muted">
          Claude checked {candidates} open solicitations that match your profile and that you may be able to win, and ranked the best {leads.length}.
          {good.length === 0 && " None look like a strong fit this week. New notices arrive every night."}
        </p>
        {leads.map((l) => {
          const days = l.response_deadline ? daysUntil(l.response_deadline) : null;
          return (
            <Card key={l.notice_id} className="flex gap-4 p-5">
              <ScoreRing score={l.score} />
              <div className="min-w-0 flex-1">
                <h2 className="text-2xl leading-tight">{l.title}</h2>
                <p className="mt-1 flex items-center gap-1.5 text-sm text-muted">
                  <Building2 className="h-3.5 w-3.5" /> {shortAgency(l.agency, 3)}
                </p>
                <p className="mt-3 leading-relaxed text-muted">{l.reason}</p>
                <div className="mt-3 flex flex-wrap items-center gap-1.5">
                  {l.eligibility_note && <Badge tone="warn">{l.eligibility_note}</Badge>}
                  {l.response_deadline && (
                    <Badge tone={days !== null && days <= 7 ? "warn" : "neutral"}>
                      <CalendarClock className="h-3 w-3" /> Due {formatDate(l.response_deadline)}
                    </Badge>
                  )}
                  {l.set_aside && <Badge>{l.set_aside.replace(" (FAR 19.5)", "")}</Badge>}
                  {l.red_flags.map((f) => (
                    <Badge key={f} tone="bad">
                      {f}
                    </Badge>
                  ))}
                  {l.ui_link && (
                    <a
                      href={l.ui_link}
                      target="_blank"
                      rel="noreferrer"
                      className="ml-auto inline-flex items-center gap-1 text-sm text-muted underline underline-offset-4 hover:text-foreground"
                    >
                      SAM.gov <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              </div>
            </Card>
          );
        })}
        {ruledOut && <RuledOutList count={ruledOut.count} notices={ruledOut.notices} />}
      </div>

      <aside className="space-y-4">
        {trial.profile && (
          <Card className="p-5">
            <p className="text-sm uppercase tracking-wide text-muted">Claude read your business as</p>
            <p className="mt-2 text-sm leading-relaxed">{trial.profile.summary}</p>
            <p className="mt-4 text-sm uppercase tracking-wide text-muted">Keywords</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {trial.profile.keywords.slice(0, 14).map((k) => (
                <Badge key={k}>{k}</Badge>
              ))}
            </div>
            <p className="mt-4 text-sm uppercase tracking-wide text-muted">NAICS</p>
            <p className="mt-1 text-sm text-muted">{trial.profile.naics_codes.join(" · ")}</p>
          </Card>
        )}
        <Card className="p-5">
          <h2 className="font-semibold">Want the full brief?</h2>
          <p className="mt-2 text-sm text-muted">
            Approved users get nightly leads, and briefs that read the solicitation PDFs and draft the supplier quote email.
          </p>
          <Link href="/#access" className={buttonVariants({ className: "mt-4 w-full" })}>
            Request access
          </Link>
        </Card>
      </aside>
    </div>
  );
}

function Note({ children }: { children: React.ReactNode }) {
  return (
    <div className="mt-6 flex gap-2 rounded border border-border bg-surface p-4 text-sm text-muted">
      <Info className="mt-0.5 h-4 w-4 shrink-0" />
      <div>{children}</div>
    </div>
  );
}
