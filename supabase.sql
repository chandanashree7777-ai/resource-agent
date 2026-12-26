-- Run once in Supabase: SQL Editor, New query, paste, Run.
create table if not exists public.keywords (
  keyword text not null check (char_length(keyword) between 1 and 100),
  country char(2) not null,
  searches bigint check (searches >= 0),
  status text not null default 'new' check (status in ('new', 'writing', 'live')),
  updated_at timestamptz not null default now(),
  primary key (keyword, country)
);
create table if not exists public.documents (
  id uuid primary key,
  name text not null check (char_length(name) between 1 and 120),
  topic text not null default '',
  site text not null default '',
  body text not null default '' check (char_length(body) <= 300000),
  updated_at timestamptz not null default now()
);
create table if not exists public.history (
  id uuid primary key,
  tool text not null check (tool in ('keywords', 'ux', 'study', 'reason', 'ask')),
  query text not null,
  label text not null default '',
  pinned boolean not null default false,
  country char(2) not null,
  html text not null default '',
  created_at timestamptz not null default now()
);
-- No public access. Only the engine's secret key can read or write.
alter table public.keywords enable row level security;
revoke all on public.keywords from anon, authenticated;
grant select, insert, update, delete on public.keywords to service_role;
alter table public.documents enable row level security;
revoke all on public.documents from anon, authenticated;
grant select, insert, update, delete on public.documents to service_role;
alter table public.history enable row level security;
revoke all on public.history from anon, authenticated;
grant select, insert, update, delete on public.history to service_role;
