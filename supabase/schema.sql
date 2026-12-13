-- SamScout database schema. Run this once in the Supabase SQL editor.

create table if not exists notices (
  notice_id            text primary key,
  title                text not null,
  solicitation_number  text,
  agency               text,
  notice_type          text,
  posted_date          date,
  response_deadline    timestamptz,
  naics_code           text,
  psc_code             text,
  set_aside            text,
  set_aside_code       text,
  place_state          text,
  description_url      text,
  ui_link              text,
  active               boolean default true,
  raw                  jsonb,
  fetched_at           timestamptz default now()
);

create index if not exists notices_posted_idx   on notices (posted_date desc);
create index if not exists notices_deadline_idx on notices (response_deadline);
create index if not exists notices_naics_idx    on notices (naics_code);

-- One row per nightly run, so the app can show "last updated" and we can watch the API budget.
create table if not exists ingest_runs (
  id           bigserial primary key,
  started_at   timestamptz default now(),
  posted_from  date,
  posted_to    date,
  api_calls    int default 0,
  fetched      int default 0,
  saved        int default 0,
  error        text
);

-- The app only reads through the server with the service role key, so lock the tables down.
alter table notices     enable row level security;
alter table ingest_runs enable row level security;

-- A business profile. The MVP uses one demo profile; login comes later.
create table if not exists profiles (
  id           bigserial primary key,
  name         text,
  description  text not null,
  summary      text,
  naics_codes  text[] default '{}',
  keywords     text[] default '{}',
  set_asides   text[] default '{}',
  created_at   timestamptz default now()
);

-- Claude's verdict on one notice for one profile. Each pair is scored once.
create table if not exists scores (
  profile_id   bigint references profiles(id) on delete cascade,
  notice_id    text references notices(notice_id) on delete cascade,
  score        int not null,
  reason       text,
  red_flags    text[] default '{}',
  scored_at    timestamptz default now(),
  primary key (profile_id, notice_id)
);

create index if not exists scores_rank_idx on scores (profile_id, score desc);

alter table profiles enable row level security;
alter table scores   enable row level security;

-- Claude's write-up for one lead: plain-English summary, what to buy, and the supplier quote request draft.
create table if not exists lead_briefs (
  profile_id        bigint references profiles(id) on delete cascade,
  notice_id         text references notices(notice_id) on delete cascade,
  brief             jsonb not null,
  created_at        timestamptz default now(),
  primary key (profile_id, notice_id)
);
alter table lead_briefs enable row level security;

-- Full solicitation text, fetched from SAM.gov only for leads someone opens (each fetch costs an API call).
alter table notices add column if not exists description_text text;

-- Where a lead sits in your pipeline.
alter table scores add column if not exists status text not null default 'new'
  check (status in ('new', 'quoting', 'submitted', 'won', 'lost', 'passed'));

-- Newer Supabase projects don't automatically grant table access to the API roles.
-- The app's server uses the secret (service_role) key, so give that role full access.
grant usage on schema public to service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
alter default privileges in schema public grant all on tables to service_role;
alter default privileges in schema public grant all on sequences to service_role;

-- People who asked for access on the homepage. Safe to run on its own.
create table if not exists access_requests (
  id          bigserial primary key,
  name        text not null,
  email       text not null unique,
  company     text not null,
  sells       text not null,
  created_at  timestamptz not null default now()
);
alter table access_requests enable row level security;
grant all on access_requests to service_role;
grant usage, select on sequence access_requests_id_seq to service_role;

-- Visitors' "Try it" runs: their description, the profile Claude built and the top leads. Safe to run on its own.
-- visitor is an HMAC of their IP (never the raw IP), used only for the daily per-visitor cap.
create table if not exists trials (
  id           uuid primary key default gen_random_uuid(),
  visitor      text not null,
  description  text not null,
  status       text not null default 'running' check (status in ('running', 'done', 'failed')),
  profile      jsonb,
  results      jsonb,
  created_at   timestamptz not null default now()
);
create index if not exists trials_created_at on trials (created_at);
alter table trials enable row level security;
grant all on trials to service_role;
