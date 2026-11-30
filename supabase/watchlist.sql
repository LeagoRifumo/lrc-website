-- LRC member watchlist + email alerts (30 Nov 2026)
-- Run ONCE in Supabase → SQL editor (after setup.sql and portfolio.sql). Safe to run again.
-- "My list" (☆ Watch on any company page) is kept in the visitor's browser; for signed-in members it is
-- also saved here so agents/tools/member_mail.py can email alerts and the Monday "Week Ahead".

create table if not exists public.member_watchlist (
  user_id   uuid not null references auth.users(id) on delete cascade,
  t         text not null,                       -- scanner ticker, e.g. MSFT or SHP.JO
  added_at  timestamptz not null default now(),
  primary key (user_id, t)
);
alter table public.member_watchlist enable row level security;

drop policy if exists "own watchlist read"   on public.member_watchlist;
drop policy if exists "own watchlist insert" on public.member_watchlist;
drop policy if exists "own watchlist delete" on public.member_watchlist;
create policy "own watchlist read"   on public.member_watchlist for select using (auth.uid() = user_id);
create policy "own watchlist insert" on public.member_watchlist for insert with check (auth.uid() = user_id);
create policy "own watchlist delete" on public.member_watchlist for delete using (auth.uid() = user_id);

-- Email consent (POPIA: off until the member switches it on)
alter table public.profiles add column if not exists watch_alerts boolean not null default false;   -- daily alerts on my list
alter table public.profiles add column if not exists week_ahead   boolean not null default false;   -- Monday "Week Ahead" email

-- alert_log (from portfolio.sql) stops the same alert being emailed twice; keys start with "w:" for watchlist alerts.
