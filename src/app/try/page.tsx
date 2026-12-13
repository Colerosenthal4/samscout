import { Suspense } from "react";
import Link from "next/link";
import { Info, Sparkles } from "lucide-react";
import { startTrial } from "./actions";
import { SubmitButton } from "@/components/submit-button";
import { Card } from "@/components/ui/card";
import { MAX_LENGTH, TRIES_PER_VISITOR } from "@/lib/trial-rules";

// Building a profile and scoring 75 notices takes about a minute.
export const maxDuration = 300;

export const metadata = { title: "Try SamScout with your business" };

export default function TryPage({ searchParams }: PageProps<"/try">) {
  return (
    <main className="mx-auto w-full max-w-[760px] px-[22px] pt-12 pb-24 min-[901px]:px-10">
      <p className="flex items-center gap-2 text-sm uppercase tracking-wide text-brand">
        <Sparkles className="h-4 w-4" /> Try it free
      </p>
      <h1 className="mt-2 text-5xl">Find federal leads for your business</h1>
      <p className="mt-3 leading-relaxed text-muted">
        Tell SamScout what you sell in a sentence or two. Claude turns it into a search profile, checks it against the
        open SAM.gov solicitations we pulled this week, and ranks the best matches for you. It takes about a minute.
      </p>
      <Suspense>
        <ErrorNotice searchParams={searchParams} />
      </Suspense>
      <Card className="mt-6 p-5">
        <form action={startTrial} className="space-y-3">
          <label htmlFor="description" className="font-semibold">
            What does your business sell?
          </label>
          <textarea
            id="description"
            name="description"
            rows={5}
            required
            minLength={20}
            maxLength={MAX_LENGTH}
            placeholder="We're a small business in Ohio that sells janitorial supplies, paper towels and trash bags. We're a woman-owned small business."
            className="w-full rounded border border-border bg-background p-3 text-sm placeholder:text-muted/60 focus:outline-2 focus:outline-brand"
          />
          <label className="sr-only" aria-hidden="true">
            Leave this empty
            <input name="website" tabIndex={-1} autoComplete="off" />
          </label>
          <SubmitButton pendingText="Ranking leads… (about a minute)" className="w-full">
            Find my leads
          </SubmitButton>
          <p className="text-xs text-muted">
            {TRIES_PER_VISITOR} free tries a day. Ranks the solicitation titles only; full briefs that read the PDFs are
            for <Link href="/#access" className="underline underline-offset-4">approved users</Link>.
          </p>
        </form>
      </Card>
    </main>
  );
}

async function ErrorNotice({ searchParams }: { searchParams: PageProps<"/try">["searchParams"] }) {
  const { error } = await searchParams;
  if (typeof error !== "string") return null;
  return (
    <div role="alert" className="mt-6 flex gap-2 rounded border border-warn/30 bg-warn/10 p-4 text-sm text-warn">
      <Info className="mt-0.5 h-4 w-4 shrink-0" />
      <div>{error}</div>
    </div>
  );
}
