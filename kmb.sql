-- Hvem kan mest ball: daglige poeng og grupper
create table if not exists public.kmb (
  user_id uuid not null references auth.users on delete cascade,
  day date not null,
  score int not null check (score between 0 and 10),
  ms int not null default 0,
  created_at timestamptz not null default now(),
  primary key (user_id, day)
);
alter table public.kmb enable row level security;
create policy "Alle kan lese kmb" on public.kmb for select using (true);
create policy "Egen kmb: opprette" on public.kmb for insert with check (auth.uid() = user_id);
grant select on public.kmb to anon, authenticated;
grant insert on public.kmb to authenticated;

create table if not exists public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 30),
  code text not null unique,
  created_by uuid references auth.users on delete set null,
  created_at timestamptz not null default now()
);
create table if not exists public.group_members (
  group_id uuid not null references public.groups on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);
alter table public.groups enable row level security;
alter table public.group_members enable row level security;

create or replace function public.is_member(g uuid) returns boolean
language sql security definer stable set search_path = public as $$
  select exists (select 1 from group_members where group_id = g and user_id = auth.uid())
$$;

create policy "Medlemmer ser gruppa" on public.groups for select using (public.is_member(id));
create policy "Medlemmer ser hverandre" on public.group_members for select using (public.is_member(group_id));
create policy "Forlat gruppe" on public.group_members for delete using (user_id = auth.uid());

create or replace function public.create_group(p_name text) returns public.groups
language plpgsql security definer set search_path = public as $$
declare g groups; c text;
begin
  if auth.uid() is null then raise exception 'Du må være logget inn'; end if;
  loop
    c := upper(substr(md5(random()::text || clock_timestamp()::text), 1, 6));
    exit when not exists (select 1 from groups where code = c);
  end loop;
  insert into groups (name, code, created_by) values (trim(p_name), c, auth.uid()) returning * into g;
  insert into group_members (group_id, user_id) values (g.id, auth.uid());
  return g;
end $$;

create or replace function public.join_group(p_code text) returns public.groups
language plpgsql security definer set search_path = public as $$
declare g groups;
begin
  if auth.uid() is null then raise exception 'Du må være logget inn'; end if;
  select * into g from groups where code = upper(trim(p_code));
  if not found then raise exception 'Fant ingen gruppe med den koden'; end if;
  insert into group_members (group_id, user_id) values (g.id, auth.uid()) on conflict do nothing;
  return g;
end $$;

revoke all on function public.create_group(text), public.join_group(text), public.is_member(uuid) from public;
grant execute on function public.create_group(text), public.join_group(text) to authenticated;
grant execute on function public.is_member(uuid) to anon, authenticated;
grant select on public.groups, public.group_members to authenticated;
grant delete on public.group_members to authenticated;
