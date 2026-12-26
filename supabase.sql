-- Run once in Supabase: SQL Editor, New query, paste, Run.
create table if not exists public.keywords (
  keyword text not null check (char_length(keyword) between 1 and 100),
  country char(2) not null,
  searches bigint check (searches >= 0),
  status text not null default 'new' check (status in ('new', 'writing', 'live')),
  updated_at timestamptz not null default now(),
  primary key (keyword, country)
);
-- No public access. Only the engine's secret key can read or write.
alter table public.keywords enable row level security;
revoke all on public.keywords from anon, authenticated;
grant select, insert, update, delete on public.keywords to service_role;
