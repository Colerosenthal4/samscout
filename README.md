# SamScout

**Find federal bids you can actually win.** SamScout is an AI agent for small suppliers. It pulls new
solicitations from SAM.gov every night, ranks them for your business with Claude, and drafts the supplier
quote request for the best ones.

**Live:** https://scout.712federalsupply.com (try it with your own business at `/try`)

Built by Cole Rosenthal, who runs 712 Federal Supply and built this tool for his own bidding first.

## How it works

```
SAM.gov API ──nightly──▶ Supabase (notices) ──filter──▶ Claude scoring ──▶ ranked feed
                                                         │
                                         top leads ──▶ agent: summary + quote draft
```

1. **Nightly ingest** (`/api/cron/ingest`, Vercel Cron): pulls newly posted solicitations (`o`) and combined
   synopsis/solicitations (`k`) from the SAM.gov Opportunities API. A personal key gets ~10 calls a day, so
   the job caps itself at 4 calls and users only ever read our database copy.
2. **Filter with code** (cheap): NAICS, set-aside, deadline, notice type.
3. **Score with Claude**: fit score and a one-line reason for each match.
4. **Agent for finalists**: reads the full description and drafts the supplier quote request.

## Demo mode

The public site is a read-only demo running on one business profile. The owner signs in at `/admin` with
`CRON_SECRET` to edit the profile, write briefs, update lead status and pull contracts, so visitors can't
overwrite the profile or spend the Claude credit.

## Stack

Next.js 16 on Vercel · Supabase Postgres · Claude API · SAM.gov Opportunities API

## Run it locally

```bash
cp .env.example .env.local   # fill in the keys
npm install
npm run dev
```

1. Create a Supabase project and run `supabase/schema.sql` in its SQL editor.
2. Sign in at `/admin` with your `CRON_SECRET`, then click **Pull now** to load a week of notices.
3. Open `/scout`, describe what you sell, and SamScout ranks the matches. Click a lead for Claude's brief and a
   ready-to-send supplier quote request.

## Deploy

Import the repo in Vercel, add the variables from `.env.example`, and deploy. `vercel.json` schedules the
nightly ingest at 10:00 UTC.
