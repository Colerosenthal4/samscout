import { Ban, Quote } from "lucide-react";
import type { Evidence } from "@/lib/quotes";
import type { RuledOut } from "@/lib/scout";
import { Card } from "@/components/ui/card";
import { shortAgency } from "@/lib/utils";

/** The exact sentence from the solicitation, with where to find it. */
export function EvidenceQuote({ evidence: e }: { evidence: Evidence }) {
  return (
    <figure className="border-l-2 border-bad/60 pl-4">
      <blockquote className="leading-relaxed">
        <Quote className="mr-1.5 inline h-3.5 w-3.5 text-bad" aria-hidden />
        {e.quote}
      </blockquote>
      <figcaption className="mt-1.5 text-sm text-muted">
        {e.why && <>{e.why} </>}
        <span className="break-words">
          {e.file}
          {e.page !== null && `, page ${e.page}`}
        </span>
        {!e.verified && <span className="text-warn"> · Couldn&apos;t check this wording against the file. Compare it yourself.</span>}
      </figcaption>
    </figure>
  );
}

/** Matches the business can't legally win, closed by default, each with its reason. */
export function RuledOutList({ count, notices }: { count: number; notices: RuledOut[] }) {
  if (count === 0) return null;
  return (
    <Card className="p-5">
      <details>
        <summary className="cursor-pointer font-semibold">
          <Ban className="mr-2 inline h-4 w-4 text-muted" aria-hidden />
          {count} {count === 1 ? "match" : "matches"} ruled out before scoring
        </summary>
        <p className="mt-2 text-sm text-muted">
          These matched the products, but the business can&apos;t win them as described. If a certification is missing,
          add it to the business description.
        </p>
        <ul className="mt-3 divide-y divide-border">
          {notices.map((n) => (
            <li key={n.notice_id} className="py-3 text-sm">
              <a
                href={`https://sam.gov/opp/${encodeURIComponent(n.notice_id)}/view`}
                target="_blank"
                rel="noreferrer"
                className="font-medium underline-offset-4 hover:underline"
              >
                {n.title}
              </a>
              <span className="text-muted"> · {shortAgency(n.agency, 3)}</span>
              <p className="mt-1 text-muted">{n.reason}</p>
            </li>
          ))}
        </ul>
        {count > notices.length && <p className="text-sm text-muted">And {count - notices.length} more.</p>}
      </details>
    </Card>
  );
}
