import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { getLead, latestProfile, PIPELINE_STATUSES } from "@/lib/scout";
import { dbConfigured } from "@/lib/db";
import { isOwner } from "@/lib/auth";
import type { LeadBrief } from "@/lib/ai";
import { changeStatus, makeBrief } from "./actions";
import { CopyButton } from "./copy-button";
import { SubmitButton } from "@/components/submit-button";

// Downloading attachments and reading them with Claude can take a minute or two.
export const maxDuration = 300;

export default function LeadPage(props: PageProps<"/lead/[id]">) {
  return (
    <main className="mx-auto w-full max-w-4xl px-6 py-12">
      <Link href="/scout" className="text-sm font-semibold text-emerald-600 hover:underline">
        ← All leads
      </Link>
      <Suspense fallback={<p className="mt-6 text-zinc-500">Loading…</p>}>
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
  const [lead, owner] = await Promise.all([getLead(profile.id, noticeId), isOwner()]);
  if (!lead) notFound();
  const { notice: n, score, brief } = lead;

  return (
    <article className="mt-4 space-y-8">
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">{n.title}</h1>
        <p className="mt-1 text-sm text-zinc-500">
          {n.agency?.split(".").slice(0, 3).join(" · ")} {n.solicitation_number && `· ${n.solicitation_number}`}
        </p>
        <div className="mt-3 flex flex-wrap gap-2 text-xs">
          {n.naics_code && <Tag>NAICS {n.naics_code}</Tag>}
          {n.set_aside && <Tag>{n.set_aside}</Tag>}
          {n.response_deadline && <Tag>Due {fmt(n.response_deadline)}</Tag>}
          {n.place_state && <Tag>{n.place_state}</Tag>}
        </div>
        <a
          href={n.ui_link ?? `https://sam.gov/opp/${n.notice_id}/view`}
          target="_blank"
          rel="noreferrer"
          className="mt-3 inline-block text-sm text-emerald-700 hover:underline"
        >
          Open on SAM.gov ↗
        </a>
      </header>

      {typeof error === "string" && (
        <div className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">{error}</div>
      )}

      {score && (
        <section className="flex flex-wrap items-center gap-6 rounded-lg border border-zinc-200 p-5 dark:border-zinc-800">
          <div>
            <p className="text-sm text-zinc-500">Fit score</p>
            <p className="text-3xl font-bold text-zinc-900 dark:text-zinc-50">{score.score}</p>
          </div>
          <p className="min-w-0 flex-1 text-sm text-zinc-700 dark:text-zinc-300">{score.reason}</p>
          {owner && (
          <form action={changeStatus.bind(null, n.notice_id)} className="flex items-center gap-2">
            <select
              name="status"
              defaultValue={score.status}
              className="rounded-lg border border-zinc-300 px-2 py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-900"
            >
              {PIPELINE_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s[0].toUpperCase() + s.slice(1)}
                </option>
              ))}
            </select>
            <SubmitButton pendingText="Saving…" className="rounded-lg border border-zinc-300 px-3 py-1.5 text-sm dark:border-zinc-700">Save</SubmitButton>
          </form>
          )}
        </section>
      )}

      {brief ? (
        <>
          <Brief brief={brief} />
          {owner && (
          <form action={makeBrief.bind(null, n.notice_id)} className="border-t border-zinc-200 pt-6 dark:border-zinc-800">
            <SubmitButton
              pendingText="Rereading the solicitation…"
              className="rounded-lg border border-zinc-300 px-3 py-1.5 text-sm dark:border-zinc-700"
            >
              Rewrite the brief
            </SubmitButton>
          </form>
          )}
        </>
      ) : !owner ? (
        <p className="rounded-lg border border-dashed border-zinc-300 p-6 text-center text-sm text-zinc-500 dark:border-zinc-700">
          No brief has been written for this lead yet.
        </p>
      ) : (
        <form action={makeBrief.bind(null, n.notice_id)} className="rounded-lg border border-dashed border-zinc-300 p-6 text-center dark:border-zinc-700">
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            Claude will read the notice and its PDF attachments, list what to buy, and draft the email to your supplier.
          </p>
          <div className="mt-4">
            <SubmitButton pendingText="Reading the solicitation and attachments… (up to 2 min)">Write the brief</SubmitButton>
          </div>
        </form>
      )}
    </article>
  );
}

function Brief({ brief }: { brief: LeadBrief }) {
  const verdict = { bid: "bg-emerald-600", maybe: "bg-amber-500", pass: "bg-zinc-500" }[brief.bid_recommendation];
  return (
    <div className="space-y-8">
      <section>
        <H2>Summary</H2>
        <p className="text-zinc-700 dark:text-zinc-300">{brief.plain_summary}</p>
        <p className="mt-2 text-xs text-zinc-500">
          {brief.files_read?.length
            ? `Read ${brief.files_read.length} attachment${brief.files_read.length > 1 ? "s" : ""}: ${brief.files_read.join(", ")}`
            : "Based on the notice text only; no attachments were read."}
        </p>
        <p className="mt-3 flex items-start gap-2 text-sm">
          <span className={`rounded-full px-2 py-0.5 font-semibold uppercase text-white ${verdict}`}>{brief.bid_recommendation}</span>
          <span className="text-zinc-700 dark:text-zinc-300">{brief.bid_reasoning}</span>
        </p>
      </section>

      {brief.line_items.length > 0 && (
        <section>
          <H2>What to buy</H2>
          <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] text-left text-sm">
            <thead className="text-zinc-500">
              <tr>
                <th className="py-1 pr-4 font-medium">Item</th>
                <th className="py-1 pr-4 font-medium">Qty</th>
                <th className="py-1 font-medium">Specs</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
              {brief.line_items.map((li, i) => (
                <tr key={i}>
                  <td className="py-2 pr-4 text-zinc-900 dark:text-zinc-100">{li.item}</td>
                  <td className="py-2 pr-4">{li.quantity}</td>
                  <td className="py-2 text-zinc-600 dark:text-zinc-400">{li.specs}</td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        </section>
      )}

      <div className="grid gap-8 sm:grid-cols-2">
        <section>
          <H2>Key dates</H2>
          <ul className="space-y-1 text-sm">
            {brief.key_dates.map((d, i) => (
              <li key={i}>
                <span className="text-zinc-500">{d.label}:</span> {d.date}
              </li>
            ))}
          </ul>
        </section>
        <section>
          <H2>To submit a valid quote</H2>
          <ul className="list-disc space-y-1 pl-5 text-sm">
            {brief.requirements.map((r, i) => (
              <li key={i}>{r}</li>
            ))}
          </ul>
        </section>
      </div>

      <section>
        <div className="flex items-center justify-between">
          <H2>Email to your supplier</H2>
          <CopyButton text={`Subject: ${brief.supplier_email.subject}\n\n${brief.supplier_email.body}`} />
        </div>
        <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-4 text-sm dark:border-zinc-800 dark:bg-zinc-900">
          <p className="font-medium">Subject: {brief.supplier_email.subject}</p>
          <p className="mt-3 whitespace-pre-wrap text-zinc-700 dark:text-zinc-300">{brief.supplier_email.body}</p>
        </div>
      </section>
    </div>
  );
}

function H2({ children }: { children: React.ReactNode }) {
  return <h2 className="mb-2 text-lg font-semibold text-zinc-900 dark:text-zinc-50">{children}</h2>;
}

function Tag({ children }: { children: React.ReactNode }) {
  return <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">{children}</span>;
}

function fmt(iso: string) {
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}
