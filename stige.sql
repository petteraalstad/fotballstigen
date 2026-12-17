-- Dagens stige: anonyme resultater, så hver spiller kan sammenlignes med alle andre samme dag.
create table if not exists public.stige (
  day date not null,
  vid text not null check (char_length(vid) between 8 and 40),
  score int not null check (score between 0 and 800 and score % 10 = 0),
  answers smallint[] not null check (array_length(answers, 1) = 8),
  created_at timestamptz not null default now(),
  primary key (day, vid)
);
alter table public.stige enable row level security;
drop policy if exists "stige insert" on public.stige;
create policy "stige insert" on public.stige for insert to anon, authenticated
  with check (day between current_date - 1 and current_date + 1);
grant insert on public.stige to anon, authenticated;

-- Dagens tall: antall spillere, snitt, fordeling i trinn på 10 poeng og hvor mange som ga hvert svar.
create or replace function public.stige_day(d date) returns json
language sql security definer stable set search_path = public as $$
  select json_build_object(
    'n', (select count(*) from stige where day = d),
    'avg', (select coalesce(round(avg(score)), 0) from stige where day = d),
    'hist', (select json_agg(c order by b) from (
        select b, count(s.vid) as c
        from generate_series(0, 80) b
        left join stige s on s.day = d and s.score / 10 = b
        group by b) h),
    'ans', (select coalesce(json_object_agg(qi, m), '{}'::json) from (
        select qi, json_object_agg(idx, c) as m from (
          select (u.i - 1) as qi, u.a as idx, count(*) as c
          from stige s, unnest(s.answers) with ordinality as u(a, i)
          where s.day = d group by 1, 2) x
        group by qi) y)
  );
$$;
grant execute on function public.stige_day(date) to anon, authenticated;
