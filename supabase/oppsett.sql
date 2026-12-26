-- Kjøres én gang i Supabase: SQL Editor -> New query -> lim inn -> Run.
create table public.members (
  user_id uuid primary key references auth.users on delete cascade,
  profile text unique not null check (profile in ('a','b')),
  name text not null,
  horror boolean not null default false
);
create table public.marks (
  profile text not null check (profile in ('felles','a','b')),
  key text not null,
  title text not null,
  status text not null check (status in ('serpaa','vil','underveis','ferdig','kansellert')),
  at text not null default '',
  service text not null default '',
  note text not null default '',
  prev text,
  primary key (profile, key)
);
alter table public.members enable row level security;
alter table public.marks enable row level security;

create function public.my_profile() returns text language sql stable security definer set search_path = '' as
$$ select profile from public.members where user_id = auth.uid() $$;

-- Begge medlemmene ser alt. Man endrer bare sitt eget og Felles. Andre ser ingenting.
create policy "medlemmer ser medlemmer" on public.members for select to authenticated using (public.my_profile() is not null);
create policy "medlemmer ser merker" on public.marks for select to authenticated using (public.my_profile() is not null);
create policy "legg til" on public.marks for insert to authenticated with check (profile = public.my_profile() or (profile = 'felles' and public.my_profile() is not null));
create policy "endre" on public.marks for update to authenticated using (profile = public.my_profile() or (profile = 'felles' and public.my_profile() is not null)) with check (profile = public.my_profile() or (profile = 'felles' and public.my_profile() is not null));
create policy "slett" on public.marks for delete to authenticated using (profile = public.my_profile() or (profile = 'felles' and public.my_profile() is not null));

grant select on public.members to authenticated;
grant select, insert, update, delete on public.marks to authenticated;
