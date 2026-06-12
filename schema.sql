-- ============================================================
-- Real-time Scheduling Poll App — Supabase Schema
-- Run this in Supabase SQL Editor
-- ============================================================

create extension if not exists "uuid-ossp";

-- POLLS
create table polls (
  id uuid primary key default uuid_generate_v4(),
  title text not null,
  created_at timestamptz default now()
);

-- OPTIONS
create table options (
  id uuid primary key default uuid_generate_v4(),
  poll_id uuid not null references polls(id) on delete cascade,
  label text not null,
  sort_order int default 0
);

-- RESPONSES (one row per name+option selection)
create table responses (
  id uuid primary key default uuid_generate_v4(),
  poll_id uuid not null references polls(id) on delete cascade,
  name text not null,
  option_id uuid not null references options(id) on delete cascade,
  created_at timestamptz default now()
);

-- Helpful indexes
create index idx_options_poll_id on options(poll_id);
create index idx_responses_poll_id on responses(poll_id);
create index idx_responses_option_id on responses(option_id);

-- ============================================================
-- Row Level Security
-- This app has no login, so we allow public read/insert.
-- Anyone with the anon key can read/write — fine for a low-stakes
-- scheduling poll. Do NOT store sensitive data in this app.
-- ============================================================

alter table polls enable row level security;
alter table options enable row level security;
alter table responses enable row level security;

-- POLLS: anyone can read; anyone can create a poll
create policy "polls_select" on polls for select using (true);
create policy "polls_insert" on polls for insert with check (true);

-- OPTIONS: anyone can read; anyone can insert options when creating a poll
create policy "options_select" on options for select using (true);
create policy "options_insert" on options for insert with check (true);

-- RESPONSES: anyone can read; anyone can insert their vote
create policy "responses_select" on responses for select using (true);
create policy "responses_insert" on responses for insert with check (true);

-- ============================================================
-- Realtime: enable replication for the responses table
-- (Run this, or enable via Dashboard -> Database -> Replication)
-- ============================================================
alter publication supabase_realtime add table responses;
