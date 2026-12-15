-- Fotballstigen: anonym bruksstatistikk
create table if not exists public.events (
  day date not null,
  vid text not null check (char_length(vid) between 8 and 40),
  kind text not null check (kind in ('visit','stige','kmb','dagens5')),
  created_at timestamptz not null default now(),
  primary key (day, vid, kind)
);
alter table public.events enable row level security;
create policy "Alle kan registrere besøk" on public.events for insert with check (day between current_date - 1 and current_date + 1);
grant insert on public.events to anon, authenticated;

create or replace function public.site_stats() returns json
language sql security definer stable set search_path = public as $$
  select json_build_object(
    'today', (select json_object_agg(kind, n) from (select kind, count(*) n from events where day = current_date group by kind) t),
    'days', (select coalesce(json_agg(d order by d.day), '[]'::json) from (
        select day, count(*) filter (where kind='visit') visits, count(*) filter (where kind='stige') stige,
               count(*) filter (where kind='kmb') kmb, count(*) filter (where kind='dagens5') dagens5
        from events where day > current_date - 30 group by day) d),
    'unique_all', (select count(distinct vid) from events),
    'users', (select count(*) from auth.users),
    'players', (select count(*) from scores),
    'groups', (select count(*) from groups)
  )
$$;
revoke all on function public.site_stats() from public;
grant execute on function public.site_stats() to anon, authenticated;
