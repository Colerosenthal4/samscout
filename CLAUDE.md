# SamScout — notes for Claude Code

@AGENTS.md

## What this is
SamScout is an AI agent for small federal suppliers, built by Cole Rosenthal (712 Federal Supply) as a
LinkedIn portfolio project. It pulls new SAM.gov solicitations nightly, ranks them for one business with
Claude, and writes a lead brief (reads the solicitation PDFs, bid/maybe/pass call, supplier quote email).

Live: https://scout.712federalsupply.com (also https://samscout-three.vercel.app) · Deploys automatically from `main` on Vercel.

## Stack and layout
- Next.js 16 App Router (Cache Components on: wrap request-time reads in `<Suspense>` and call `connection()`),
  Tailwind v4, TypeScript. Read `node_modules/next/dist/docs/` before using unfamiliar Next APIs.
- Supabase Postgres, accessed only server-side with the secret key (`src/lib/db.ts`). Schema: `supabase/schema.sql`
  (run by hand in the Supabase SQL editor; new projects need the `grant ... to service_role` lines at the bottom).
- Claude via `@anthropic-ai/sdk` (`src/lib/ai.ts`): `claude-opus-5-5`, structured outputs with Zod, server-side
  refusal fallbacks. Override the model with `CLAUDE_MODEL`.
- `src/lib/eligibility.ts` set-aside and place rules, run before scoring and again when leads are read (nothing stored) ·
  `src/lib/quotes.ts` + `src/lib/pdf-text.ts` check that quoted sentences are really in the PDFs.
- `src/lib/sam.ts` SAM.gov client · `src/lib/ingest.ts` nightly pull + scoring · `src/lib/scout.ts` profiles,
  scoring, briefs, pipeline status · `src/lib/auth.ts` owner cookie.
- Pages: `/` landing · `/scout` ranked leads · `/lead/[id]` brief · `/try` + `/try/[id]` visitor "Try it" (`src/lib/trial.ts`) ·
  `/admin` owner sign-in and manual pull ·
  `/api/cron/ingest` (Vercel Cron, 10:00 UTC, `Authorization: Bearer $CRON_SECRET`).
- UI: hand-written shadcn-style components in `src/components/ui` (cva + tailwind-merge), lucide icons.
  Theme tokens in `src/app/globals.css`: army green with 712's silver. Homepage styles: `src/app/home.css`.

## Rules that matter
- SAM.gov personal API key allows ~10 calls/day. Never call api.sam.gov per user request; users read our DB.
  The nightly job caps itself at 4 calls; manual pull at 6. Attachment downloads (sam.gov, not api.sam.gov) don't count.
- The public site is a read-only demo on one profile. Every mutating server action must check `isOwner()`.
  Two exceptions: `requestAccess` (`src/app/actions.ts`), which only adds rows to `access_requests`, and `startTrial`
  (`src/app/try/actions.ts`), which scores DB notices for a visitor's description (no SAM.gov calls), capped at 3 tries per
  visitor and 50 per day site-wide (`src/lib/trial-rules.ts`), and only writes to `trials`.
- Visitors must not see 712's briefs, pipeline status or profile. `src/lib/visitor.ts` strips them; use it on any new page.
- Never commit keys. Env vars (see `.env.example`): SAM_API_KEY, ANTHROPIC_API_KEY, SUPABASE_URL,
  SUPABASE_SERVICE_ROLE_KEY (the `sb_secret_` key), CRON_SECRET. Locally they live in `.env.local`, filled in by hand
  (they are Sensitive in Vercel, so `vercel env pull` returns them empty). Never ask the user to paste keys into chat.
- Run `npm run lint`, `npm test` and `npm run build` before pushing; pushing to `main` deploys to production.

## Status (Dec 11, 2026)
Done: ingest, scoring, briefs with PDF reading, PASS/BID re-ranking, demo mode, redesign, 712 logo.
Dec 22: eligibility check before scoring, exact PDF quotes next to lowered scores (from LinkedIn feedback).
Incumbents only come from the solicitation text; a pre-score check would need an award-data source.
Next: subtle animations (Motion: hero "2,000 → 40 → 4" funnel, scroll fade-ups, score rings filling, respect
prefers-reduced-motion), write briefs
for top leads, demo video, make repo public on launch day, one LinkedIn launch post (Mon Dec 14).
Later ideas: DLA DIBBS feed (check DLA terms first), per-user accounts, email digest, USAspending price history.

## DNS
scout.712federalsupply.com: the domain is registered at Squarespace but its DNS is hosted at Netlify (nameservers
*.p05.nsone.net). DNS records go in Netlify → Domains, not in Squarespace. CNAME `scout` → Vercel.
