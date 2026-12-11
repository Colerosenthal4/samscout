# SamScout Website Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn the SamScout demo into a site that sells SamScout to government contractors.

**Architecture:** The homepage stays a server component with three small client pieces (video, product demo, form). Privacy and form rules live in two pure modules tested with `node --test`, so no test library is added.

**Tech Stack:** Next.js 16.5, React 19.3, Tailwind v4, Supabase, Zod 4, Node 24 test runner.

**Spec:** `docs/superpowers/specs/2026-12-11-website-redesign-design.md`

## Global Constraints

- Branch `redesign`. Nothing goes to `main` without Cole's say-so.
- Realistic photos and video only. No invented customers, results or prices. No "I'm Cole Rosenthal" copy.
- Public wording is No-go and Go; stored values stay `bid`, `maybe`, `pass`.
- Never call SAM.gov or Claude from the form. Private fields are removed on the server.
- Phones and reduced-motion visitors get a still, no video.

## Review Focus

1. Database unset, or its query fails: the homepage still renders, without the lead list (Task 2).
2. The `access_requests` table doesn't exist yet: the form says it couldn't save and keeps the text (Task 4).
3. Same email in different capitals: treated as a repeat (Task 4).
4. A lead's reason was rewritten from its private brief: visitors don't see it (Task 3).
5. Solicitation number formatted differently (`SPRDL1-27-R-A054`): the example brief still shows (Task 3).

### Task 1: Media

**Files:** Create `public/media/{hero-1.mp4,hero-2.mp4,shop.mp4,hero.jpg,shop.jpg,warehouse.jpg,loader.jpg,pallets.jpg,tank.jpg,plane.jpg}`

- [ ] Cut the machining video 84-96s (`hero-1`) and 60-70s (`shop`), and the cargo video 0.1-3.8s at 60% speed (`hero-2`, no faces); H.264, no sound, each under 3 MB
- [ ] Check each plays, and each photo is under 400 KB

### Task 2: Look and homepage

**Files:** Modify `src/app/{globals.css,layout.tsx,page.tsx}`, `src/components/site-header.tsx`, `src/components/ui/button.tsx`. Create `src/app/home.css`, `src/components/home/{video.tsx,product-demo.tsx}`

- [ ] Port mockup 5's copy and layout
- [ ] `LiveLeads` (server, in Suspense) returns null when the database is unset, empty or failing
- [ ] `npm run lint && npm run build` pass; commit

### Task 3: Visitor privacy

**Files:** Create `src/lib/visitor.ts`, `tests/visitor.test.mjs`. Modify `src/app/scout/page.tsx`, `src/app/lead/[id]/page.tsx`, `src/app/page.tsx`

**Interfaces:** Produces `forVisitor(lead: LeadDetail): LeadDetail` and `rankedForVisitor(leads: RankedLead[]): RankedLead[]`

- [ ] Tests: other leads have `brief === null`; status reads `new`; the example keeps its brief with an empty supplier email and no email addresses, phone numbers or contact lines; a reason starting "After reading the solicitation" becomes null; a hyphenated number still matches
- [ ] Run `node --test tests/*.test.mjs`, see them fail; implement; see them pass; commit

### Task 4: Request access

**Files:** Create `src/lib/access-request.ts`, `src/app/actions.ts`, `src/components/home/access-form.tsx`, `tests/access-request.test.mjs`. Modify `supabase/schema.sql`, `src/app/admin/page.tsx`, `CLAUDE.md`

**Interfaces:** `submitAccessRequest(fd: FormData, store: AccessStore): Promise<AccessState>`, where `AccessStore` has `countSince(iso): Promise<number>` and `insert(row): Promise<"saved" | "repeat">`, and both throw on failure

- [ ] Tests: success saves a lowercased email; a bad email gives a field error and keeps values; a repeat is refused; a filled trap field saves nothing but looks successful; the 51st request in 24 hours is refused; a throwing store gives an error and keeps values; an over-long field is refused
- [ ] Fail, implement, pass; commit

### Task 5: Other pages and final check

- [ ] Restyle `/scout`, `/lead/[id]`, `/admin`
- [ ] Check at 1440, 768 and 390 wide; signed-out pages contain no private fields; commit
