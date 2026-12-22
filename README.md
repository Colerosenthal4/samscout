# SamScout

**Find federal bids you can actually win.** SamScout is an AI agent for small suppliers. It pulls new
solicitations from SAM.gov every night, ranks them for your business with Claude, and drafts the supplier
quote request for the best ones.

**Live:** https://scout.712federalsupply.com (try it with your own business at `/try`)

Built by Cole Rosenthal, who runs 712 Federal Supply and built this tool for his own bidding first.

| Ranked leads | NO-GO after reading the solicitation PDF |
|---|---|
| ![Ranked feed of SAM.gov leads scored by Claude](docs/ranked-leads.png) | ![Container lead marked NO-GO after the agent read the solicitation PDF](docs/lead-no-go.png) |

## How it works

```
SAM.gov API ──nightly──▶ Supabase (notices) ──filter──▶ Claude scoring ──▶ ranked feed
                                                         │
                                         top leads ──▶ agent: reads PDFs, GO/NO-GO call, quote draft
```

1. **Nightly ingest** (`/api/cron/ingest`, Vercel Cron): pulls newly posted solicitations (`o`) and combined
   synopsis/solicitations (`k`) from the SAM.gov Opportunities API. A personal key gets ~10 calls a day, so
   the job caps itself at 4 calls and users only ever read our database copy.
2. **Filter with code** (cheap): NAICS, keywords, deadline, notice type.
3. **Check eligibility with code**, before any score: set-aside type against the certifications the business says it
   holds, and place of performance for local area set-asides and overseas delivery. What the business can't legally win
   is never scored. It goes in a "ruled out" list with the reason, so nothing disappears silently.
4. **Score with Claude**: fit score and a one-line reason for each match.
5. **Agent for finalists**: reads the full description and the attached solicitation PDFs, makes a GO, MAYBE
   or NO-GO call with its reasons, and drafts the supplier quote request. A NO-GO sinks the lead in the ranking;
   a GO raises it. The exact sentence that lowered the score is shown next to the number with its file and page. Code
   checks each quote against the PDF text and drops any that isn't there word for word.

## Demo mode

The public site is a read-only demo running on one business profile. The owner signs in at `/admin` with
`CRON_SECRET` to edit the profile, write briefs, update lead status and pull contracts, so visitors can't
overwrite the profile or spend the Claude credit.

Visitors can still try it on their own business at `/try`: Claude builds a profile from their description and
ranks open notices already in the database (no SAM.gov calls, no full briefs).

## Limits

- **SAM.gov only for now.** DLA DIBBS is not included yet.
- **Scores are a first pass, not a bid decision.** They come from the solicitation title and metadata. Read the
  brief and the solicitation yourself before bidding.
- **Incumbents are not checked before scoring.** SAM.gov's opportunities feed has no incumbent field. The brief names the
  current contract holder only when the solicitation does, and quotes the sentence.
- **Scanned PDFs have no text to check quotes against**, so those quotes are marked as unchecked.
- **One profile in the public demo.** Try it is capped at 3 tries per visitor and 50 a day site-wide to keep
  Claude costs in check.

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
