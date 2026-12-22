import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ArrowLeft, Ban, Building2, CalendarClock, CheckCircle2, ExternalLink, FileText, Mail, MapPin, ShieldAlert, HelpCircle } from "lucide-react";
import { getLead, latestProfile, PIPELINE_STATUSES } from "@/lib/scout";
import { dbConfigured } from "@/lib/db";
import { isOwner } from "@/lib/auth";
import type { LeadBrief } from "@/lib/ai";
import { changeStatus, makeBrief } from "./actions";
import { CopyButton } from "./copy-button";
import { SubmitButton } from "@/components/submit-button";
import { Card } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScoreRing } from "@/components/score-ring";
import { EvidenceQuote } from "@/components/evidence";
import { forVisitor } from "@/lib/visitor";
import { formatDate, shortAgency } from "@/lib/utils";

// Downloading attachments and reading them with Claude can take a minute or two.
export const maxDuration = 300;

export default function LeadPage(props: PageProps<"/lead/[id]">) {
  return (
    <main className="mx-auto w-full max-w-[1080px] px-[22px] pt-10 pb-24 min-[901px]:px-10">
      <Link href="/scout" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> All leads
      </Link>
      <Suspense fallback={<p className="mt-8 text-muted">Loading…</p>}>
        <LeadBody {...props} />
      </Suspense>
    </main>
  );
}

async function LeadBody({ params, searchParams }: PageProps<"/lead/[id]">) {
  await connection();
  const { id } = await params;
  const { error } = await searchParams;
  const noticeId = decodeURIComponent(id);

  if (!dbConfigured()) notFound();
  const profile = await latestProfile();
  if (!profile) notFound();
  const [lead, owner] = await Promise.all([getLead(profile, noticeId), isOwner()]);
  if (!lead) notFound();
  const { notice: n, score, brief, eligibility } = owner ? lead : forVisitor(lead);
  const out = eligibility?.status === "out";
  const before = brief?.score_before;
  const lowered = score && before !== undefined && before > score.score;

  return (
    <article className="mt-6 space-y-6">
      <header className="flex flex-col gap-5 sm:flex-row sm:items-start">
        {score && !out && (
          <div className="w-fit shrink-0 text-center">
            <ScoreRing score={score.score} size={72} />
            {before !== undefined && before !== score.score && (
              <p className="mt-1 text-sm text-muted tabular-nums">was {before}</p>
            )}
          </div>
        )}
        <div className="min-w-0 flex-1">
          <h1 className="text-4xl text-balance sm:text-5xl">{n.title}</h1>
          <p className="mt-2 flex items-center gap-1.5 text-sm text-muted">
            <Building2 className="h-4 w-4" /> {shortAgency(n.agency, 3)}
            {n.solicitation_number && <span className="text-sm">· {n.solicitation_number}</span>}
          </p>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {n.response_deadline && (
              <Badge>
                <CalendarClock className="h-3 w-3" /> Due {formatDate(n.response_deadline)}
              </Badge>
            )}
            {n.set_aside && <Badge>{n.set_aside}</Badge>}
            {n.naics_code && <Badge>NAICS {n.naics_code}</Badge>}
            <a href={n.ui_link ?? `https://sam.gov/opp/${n.notice_id}/view`} target="_blank" rel="noreferrer">
              <Badge tone="brand">
                SAM.gov <ExternalLink className="h-3 w-3" />
              </Badge>
            </a>
          </div>
        </div>
        {owner && score && (
          <form action={changeStatus.bind(null, n.notice_id)} className="flex items-center gap-2">
            <select
              name="status"
              defaultValue={score.status}
              className="h-8 rounded border border-border bg-surface-2 px-2 text-sm capitalize"
            >
              {PIPELINE_STATUSES.map((s) => (
                <option key={s} value={s} className="capitalize">
                  {s}
                </option>
              ))}
            </select>
            <SubmitButton variant="secondary" size="sm" pendingText="Saving…">
              Save
            </SubmitButton>
          </form>
        )}
      </header>

      {typeof error === "string" && (
        <div className="rounded border border-warn/30 bg-warn/10 p-4 text-sm text-warn">{error}</div>
      )}

      {eligibility && eligibility.status !== "ok" && (
        <div
          className={`flex gap-2 rounded border p-4 text-sm ${out ? "border-bad/30 bg-bad/10 text-bad" : "border-warn/30 bg-warn/10 text-warn"}`}
        >
          {out ? <Ban className="mt-0.5 h-4 w-4 shrink-0" /> : <HelpCircle className="mt-0.5 h-4 w-4 shrink-0" />}
          <p>
            <span className="font-semibold">{out ? "Not eligible, so not scored. " : "Check before you bid. "}</span>
            {eligibility.reason}
          </p>
        </div>
      )}

      {brief?.evidence && brief.evidence.length > 0 && (
        <Card className="space-y-4 p-5">
          <H2>{lowered ? "What lowered the score" : "What to watch for"}</H2>
          {brief.evidence.map((e, i) => (
            <EvidenceQuote key={i} evidence={e} />
          ))}
        </Card>
      )}
      {brief?.evidence?.length === 0 && brief.bid_recommendation !== "bid" && (
        <div className="rounded border border-warn/30 bg-warn/10 p-4 text-sm text-warn">
          SamScout couldn&apos;t match this call to an exact sentence in the solicitation. Read it yourself before you rule it out.
        </div>
      )}

      {score?.reason && !brief && !out && (
        <Card className="p-5 text-sm leading-relaxed text-muted">
          <span className="font-semibold text-foreground">Why it matched: </span>
          {score.reason}
        </Card>
      )}

      {brief ? (
        <>
          <Brief brief={brief} />
          {owner && (
            <form action={makeBrief.bind(null, n.notice_id)}>
              <SubmitButton variant="secondary" size="sm" pendingText="Rereading the solicitation…">
                Rewrite the brief
              </SubmitButton>
            </form>
          )}
        </>
      ) : owner ? (
        <Card className="border-dashed p-8 text-center">
          <FileText className="mx-auto h-8 w-8 text-brand" />
          <p className="mx-auto mt-3 max-w-md text-sm text-muted">
            Claude will read the notice and its PDF attachments, list what to buy, make a go or no-go call, and draft the
            email to your supplier.
          </p>
          <form action={makeBrief.bind(null, n.notice_id)} className="mt-5">
            <SubmitButton pendingText="Reading the solicitation… (up to 2 min)">Write the brief</SubmitButton>
          </form>
        </Card>
      ) : (
        <Card className="p-8 text-center">
          <p className="mx-auto max-w-md text-muted">
            SamScout&apos;s go or no-go call on this lead is private to 712 Federal Supply.
          </p>
          <Link href="/#access" className={buttonVariants({ className: "mt-5" })}>
            Request access
          </Link>
        </Card>
      )}
    </article>
  );
}

const VERDICT = {
  bid: { tone: "good" as const, label: "GO", icon: CheckCircle2 },
  maybe: { tone: "warn" as const, label: "MAYBE", icon: HelpCircle },
  pass: { tone: "bad" as const, label: "NO-GO", icon: ShieldAlert },
};

function Brief({ brief }: { brief: LeadBrief }) {
  const v = VERDICT[brief.bid_recommendation];
  return (
    <div className="space-y-6">
      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center gap-3 border-b border-border bg-surface-2 px-5 py-3">
          <Badge tone={v.tone} className="px-2.5 py-1 text-sm font-bold">
            <v.icon className="h-4 w-4" /> {v.label}
          </Badge>
          <span className="text-sm text-muted">
            {brief.files_read?.length
              ? `Claude read ${brief.files_read.length} attachment${brief.files_read.length > 1 ? "s" : ""}: ${brief.files_read.join(", ")}`
              : "Based on the notice text only"}
          </span>
        </div>
        <div className="space-y-4 p-5">
          <p className="leading-relaxed">{brief.plain_summary}</p>
          <p className="text-sm leading-relaxed text-muted">{brief.bid_reasoning}</p>
        </div>
      </Card>

      {brief.incumbent && (
        <Card className="space-y-3 p-5">
          <H2>Current contract holder: {brief.incumbent.name}</H2>
          <EvidenceQuote evidence={brief.incumbent.evidence} />
        </Card>
      )}

      {brief.line_items.length > 0 && (
        <Card className="p-5">
          <H2>What to buy</H2>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[520px] text-left text-sm">
              <thead className="text-sm uppercase tracking-wide text-muted">
                <tr>
                  <th className="py-2 pr-4 font-medium">Item</th>
                  <th className="py-2 pr-4 font-medium">Qty</th>
                  <th className="py-2 font-medium">Specs</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {brief.line_items.map((li, i) => (
                  <tr key={i} className="align-top">
                    <td className="py-3 pr-4 font-medium">{li.item}</td>
                    <td className="py-3 pr-4 whitespace-nowrap tabular-nums">{li.quantity}</td>
                    <td className="py-3 text-muted">{li.specs}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <div className="grid gap-6 md:grid-cols-2">
        <Card className="p-5">
          <H2>Key dates</H2>
          <dl className="mt-3 space-y-2 text-sm">
            {brief.key_dates.map((d, i) => (
              <div key={i} className="flex justify-between gap-4">
                <dt className="text-muted">{d.label}</dt>
                <dd className="text-right font-medium">{d.date}</dd>
              </div>
            ))}
          </dl>
        </Card>
        <Card className="p-5">
          <H2>To submit a valid quote</H2>
          <ul className="mt-3 space-y-2 text-sm">
            {brief.requirements.map((r, i) => (
              <li key={i} className="flex gap-2">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand" />
                <span className="text-muted">{r}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      {brief.supplier_email.body && (
        <Card className="p-5">
          <div className="flex items-center justify-between gap-4">
            <H2>
              <Mail className="mr-2 inline h-4 w-4 text-brand" />
              Email to your supplier
            </H2>
            <CopyButton text={`Subject: ${brief.supplier_email.subject}\n\n${brief.supplier_email.body}`} />
          </div>
          <div className="mt-3 rounded border border-border bg-background p-4 text-sm">
            <p className="font-medium">Subject: {brief.supplier_email.subject}</p>
            <p className="mt-3 whitespace-pre-wrap leading-relaxed text-muted">{brief.supplier_email.body}</p>
          </div>
        </Card>
      )}
    </div>
  );
}

function H2({ children }: { children: React.ReactNode }) {
  return <h2 className="text-2xl">{children}</h2>;
}
