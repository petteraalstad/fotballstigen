-- Mellomlager for kampdata (brukes bare av Edge Function "fd" med service-nøkkelen)
create table if not exists public.fd_cache (
  key text primary key,
  body text not null,
  fetched_at timestamptz not null default now()
);
alter table public.fd_cache enable row level security;
revoke all on public.fd_cache from anon, authenticated;
