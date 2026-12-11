# SamScout website redesign

Status: awaiting Cole's approval. Visual reference: mockup version 5
(`.superpowers/brainstorm/84536-1797011250/content/homepage-v5.html`, local only, not in git).

## Intent

Turn SamScout's site from a portfolio demo into a page that sells SamScout to government contractors,
then link it with 712federalsupply.com.

- **Audience (Cole):** small government contractors, many ex-military or strongly pro-military.
- **Why (Cole):** "we are trying to sell SamScout, not just get people fired up." It should feel normal to
  these buyers, and it should be obvious that it is for government contractors.

## Goals

1. A first-time visitor can tell within one screen what SamScout is, who it is for, and how to get it.
2. Visitors can ask for access, and Cole can see who asked.
3. The existing pages (`/scout`, `/lead/[id]`, `/admin`) match the new look.
4. 712's private bidding details are not public.

## Non-goals

Customer accounts, payments and pricing; changes to ingest, scoring or brief generation; editing
712federalsupply.com (a separate step once this is live).

## Must not

- Use cartoon or drawn animations. Realistic photos and video only (Cole).
- Look like CLEATUS (Cole rejected a version for this).
- Include "I'm Cole Rosenthal" copy for now (Cole).
- Use official seals, or imply veteran ownership, military service or government endorsement.
- Invent customers, reviews, results or prices.

## Approaches considered

1. **Follow one real contract (Cole's pick).** Show SamScout catching the dealbreakers in a real container bid.
   Most memorable; proves the product.
2. Make the homepage the app. Hands-on, but many leads have no brief to show.
3. Written case study. Fast, but dull.

The look then went through five mockups. Cole approved version 5: "Looks great."

## Design

### Look

| Role | Value |
|---|---|
| Army green | `#b4be9d` (buttons), `#98a57e` (section), `#394329` and `#1b2116` (dark) |
| 712 silver | `#848a8a`, `#cfd4d3`, page background `#eceeed` |
| No-go | `#a8281e` |
| Headings | Barlow Condensed 700, uppercase |
| Body | Barlow |
| Logo and scores only | Saira Stencil One |

Load the fonts with `next/font/google`. Replace the dark navy and gold tokens in `src/app/globals.css`.
The page is light with dark photo sections. `color-scheme` becomes `light`.

### Homepage, top to bottom

Copy is as written in mockup 5.

1. **Header:** SamScout, Product, How it works, Live leads, Request access.
2. **Opening:** "Find government contracts your business can win," over video of a machine cutting metal, then
   a cargo plane. Beside it, the container contract card ending in NO-GO.
3. **Why:** "Spend your day quoting, not searching," with the side-by-side comparison and warehouse photo.
4. **Product:** clickable sample of the app, with ranked leads, go or no-go, and supplier emails.
5. **Who it's for:** machine shops, equipment suppliers, distributors.
6. **How it works:** tell it what you sell, it searches every night, you decide what to bid.
7. **Live leads:** top four from the database over the tank photo. If the database is empty or not set up,
   hide the list and keep the button.
8. **Close:** "Put SamScout to work for your business," Request access, support line, 712 logo, credits, owner link.

"Pass" becomes "No-go" and "Bid" becomes "Go" everywhere visitors see a verdict. Stored values stay
`bid`, `maybe` and `pass`.

### Request access

A form in the closing section: name, work email, company, what you sell. Every "Request access" button scrolls to it.

- Saved to a new Supabase table, `access_requests`, and listed on `/admin` for the owner.
- This is the one public action that writes data, an exception to the `isOwner()` rule in `CLAUDE.md`. So it
  only inserts into this table, validates with Zod, caps field lengths, has a hidden trap field for bots, refuses
  a repeat email, and stops accepting after 50 requests a day.
- It calls neither Claude nor SAM.gov.
- Errors appear next to the field. If saving fails, the form says so and keeps what was typed.

### What visitors can see of 712's leads

| | Visitor | Owner |
|---|---|---|
| Lead title, agency, due date, score | Yes | Yes |
| Full brief for the container example | Yes, without the supplier email or contact names | Yes |
| Other briefs, supplier emails | No | Yes |
| Pipeline status (quoting, won, lost) | No, shown today | Yes |
| Profile keywords and NAICS codes | No, shown today | Yes |

These are removed on the server, not hidden with CSS.

### Photos and video

All public domain, from Wikimedia Commons. Saved into `public/media` so the site does not depend on Wikimedia.

| Use | Source | Target size |
|---|---|---|
| Opening clip 1, machine shop tile | NASA, Machining NICER's Patches | 12 seconds, under 3 MB |
| Opening clip 2, closing photo | USAF, 16th EAS cargo mission (991549) | 9 seconds, under 3 MB |
| Warehouse | USAF, Supply Lines, 52nd LRS (8838172) | under 300 KB |
| Container loader | USMC 120312-M-JG138-007 | under 300 KB |
| Cargo pallets | USAF, C-17 delivers supplies (8395909) | under 300 KB |
| Tank | US Army, Bandidos, Hellenic Tank Challenge (6917904) | under 400 KB |

Video is muted, has a pause button, loads a still first, and does not autoplay for reduced motion. Phones get the
still and no video. The footer carries credits and the Department of Defense no-endorsement disclaimer.
Cole may replace the opening with a Higgsfield clip by swapping the file.

### Done means

`npm run lint` and `npm run build` pass; checked at 1440, 768 and 390 wide; the form tested for success, bad input,
repeat email and save failure; signed-out pages checked to contain none of the private fields.
Work happens on a branch. Nothing goes to `main` (production) without Cole's say-so.

## What only Cole can do

- Approve downloading the media and a video trimming tool (ffmpeg is not installed).
- Run the `access_requests` SQL in Supabase before launch.
- Create `.env.local` if live data should show on this Mac. Until then live data gets checked on a Vercel preview.

## Calls made without asking Cole

- Requests are saved to Supabase and read on `/admin`, with no email alert, because that needs no new service.
- The privacy table above.
- Phones show a still instead of video, to save data.
- Branch name: `redesign`.
