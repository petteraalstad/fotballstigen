-- Fotballstigen: lim inn alt dette i Supabase → SQL Editor → New query → Run

create table if not exists public.scores (
  id uuid primary key references auth.users on delete cascade,
  name text not null check (char_length(name) between 2 and 20),
  total int not null default 0,
  days int not null default 0,
  best int not null default 0,
  n_total int not null default 0,
  n_days int not null default 0,
  hist jsonb not null default '{}'::jsonb,
  niche jsonb not null default '{}'::jsonb,
  prog jsonb,
  updated_at timestamptz not null default now()
);

alter table public.scores enable row level security;

-- Alle kan se rangeringen
create policy "Alle kan lese poeng" on public.scores
  for select using (true);

-- Hver spiller kan bare opprette og endre sin egen rad
create policy "Egen rad: opprette" on public.scores
  for insert with check (auth.uid() = id);

create policy "Egen rad: endre" on public.scores
  for update using (auth.uid() = id) with check (auth.uid() = id);

-- Gi nettsiden tilgang til tabellen via API-et
grant select on public.scores to anon, authenticated;
grant insert, update on public.scores to authenticated;
