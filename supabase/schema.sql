-- ============================================================================
-- Love, asa ta kaon?  —  Supabase schema
-- ----------------------------------------------------------------------------
-- Run this once in the Supabase SQL editor (Dashboard -> SQL -> New query).
-- It is safe to re-run: tables use IF NOT EXISTS and every policy is dropped
-- before being recreated.
--
-- Security model
--   * Every couple-scoped table carries couple_id.
--   * Row level security only lets a signed-in user touch rows whose couple_id
--     belongs to a couple they are a member of.
--   * Membership is checked through SECURITY DEFINER helpers so policies never
--     recurse into couple_members' own policy.
--   * A couple space can hold at most two members (enforced by trigger + RPCs).
-- ============================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------- profiles --
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default 'Partner',
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

-- Create a profile row for every new auth user.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data ->> 'display_name', ''), split_part(new.email, '@', 1))
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Backfill profiles for accounts created before this schema was applied.
insert into public.profiles (id, display_name)
select u.id, coalesce(nullif(u.raw_user_meta_data ->> 'display_name', ''), split_part(u.email, '@', 1))
from auth.users u
on conflict (id) do nothing;

-- ----------------------------------------------------------------- couples --
create table if not exists public.couples (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 60),
  invite_code text not null unique,
  created_by uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.couple_members (
  couple_id uuid not null references public.couples (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (couple_id, user_id)
);

create index if not exists couple_members_user_idx on public.couple_members (user_id);

alter table public.couples enable row level security;
alter table public.couple_members enable row level security;

-- --------------------------------------------------------------- favorites --
create table if not exists public.favorites (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples (id) on delete cascade,
  place_id text not null,
  name text not null,
  address text,
  rating numeric(2, 1),
  price_level text,
  price_label text,
  category text,
  lat double precision,
  lng double precision,
  photo_url text,
  maps_url text,
  collection text not null default 'Wishlist',
  saved_by uuid references public.profiles (id) on delete set null,
  saved_by_name text,
  created_at timestamptz not null default now(),
  unique (couple_id, place_id)
);

create index if not exists favorites_couple_idx on public.favorites (couple_id);

-- ------------------------------------------------------------------- votes --
create table if not exists public.restaurant_votes (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples (id) on delete cascade,
  place_id text not null,
  name text not null,
  address text,
  rating numeric(2, 1),
  price_label text,
  category text,
  lat double precision,
  lng double precision,
  photo_url text,
  maps_url text,
  user_id uuid not null references public.profiles (id) on delete cascade,
  user_name text,
  value smallint not null check (value in (-1, 1)),
  updated_at timestamptz not null default now(),
  unique (couple_id, place_id, user_id)
);

create index if not exists votes_couple_idx on public.restaurant_votes (couple_id);

-- -------------------------------------------------------------- experiences --
create table if not exists public.food_experiences (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples (id) on delete cascade,
  place_id text,
  name text not null,
  visited_on date not null,
  rating smallint not null default 0 check (rating between 0 and 5),
  food_quality smallint not null default 0 check (food_quality between 0 and 5),
  affordability smallint not null default 0 check (affordability between 0 and 5),
  ambiance smallint not null default 0 check (ambiance between 0 and 5),
  notes text,
  photos text[] not null default '{}',
  verdict text not null default 'again'
    check (verdict in ('again', 'pricey', 'bad', 'not_our_type', 'never_again')),
  spend numeric(10, 2),
  cuisine text,
  created_by uuid references public.profiles (id) on delete set null,
  created_by_name text,
  created_at timestamptz not null default now()
);

create index if not exists experiences_couple_idx on public.food_experiences (couple_id, visited_on desc);

-- ----------------------------------------------------------------- blocked --
create table if not exists public.blocked_places (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples (id) on delete cascade,
  place_id text not null,
  name text not null,
  reason text not null default 'never_again',
  created_by uuid references public.profiles (id) on delete set null,
  created_by_name text,
  created_at timestamptz not null default now(),
  unique (couple_id, place_id)
);

create index if not exists blocked_couple_idx on public.blocked_places (couple_id);

-- ------------------------------------------------------- helper functions --
create or replace function public.is_couple_member(p_couple uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.couple_members
    where couple_id = p_couple and user_id = auth.uid()
  );
$$;

create or replace function public.shares_couple_with(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.couple_members me
    join public.couple_members them on them.couple_id = me.couple_id
    where me.user_id = auth.uid() and them.user_id = p_user
  );
$$;

create or replace function public.generate_invite_code()
returns text
language plpgsql
as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  code text;
  i int;
begin
  loop
    code := '';
    for i in 1..6 loop
      code := code || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
    end loop;
    exit when not exists (select 1 from public.couples where invite_code = code);
  end loop;
  return code;
end;
$$;

-- A couple space can only ever hold two people.
create or replace function public.enforce_couple_size()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if (select count(*) from public.couple_members where couple_id = new.couple_id) >= 2 then
    raise exception 'That couple space already has two members.';
  end if;
  return new;
end;
$$;

drop trigger if exists couple_members_limit on public.couple_members;
create trigger couple_members_limit
  before insert on public.couple_members
  for each row execute function public.enforce_couple_size();

create or replace function public.create_couple(p_name text)
returns public.couples
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_couple public.couples;
begin
  if v_user is null then
    raise exception 'Please log in to continue.';
  end if;
  if exists (select 1 from public.couple_members where user_id = v_user) then
    raise exception 'You are already in a couple space.';
  end if;
  if p_name is null or char_length(trim(p_name)) < 2 then
    raise exception 'Give your couple space a name (at least 2 characters).';
  end if;

  insert into public.couples (name, invite_code, created_by)
  values (trim(p_name), public.generate_invite_code(), v_user)
  returning * into v_couple;

  insert into public.couple_members (couple_id, user_id)
  values (v_couple.id, v_user);

  return v_couple;
end;
$$;

create or replace function public.join_couple(p_code text)
returns public.couples
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_couple public.couples;
  v_count int;
begin
  if v_user is null then
    raise exception 'Please log in to continue.';
  end if;
  if exists (select 1 from public.couple_members where user_id = v_user) then
    raise exception 'You are already in a couple space. Leave it first to join another.';
  end if;

  select * into v_couple from public.couples where invite_code = upper(trim(p_code));
  if v_couple.id is null then
    raise exception 'No couple space matches that invite code.';
  end if;

  select count(*) into v_count from public.couple_members where couple_id = v_couple.id;
  if v_count >= 2 then
    raise exception 'That couple space already has two members.';
  end if;

  insert into public.couple_members (couple_id, user_id)
  values (v_couple.id, v_user);

  return v_couple;
end;
$$;

create or replace function public.leave_couple()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_couple uuid;
begin
  if v_user is null then
    raise exception 'Please log in to continue.';
  end if;

  select couple_id into v_couple
  from public.couple_members
  where user_id = v_user
  limit 1;

  if v_couple is null then
    return;
  end if;

  delete from public.couple_members where couple_id = v_couple and user_id = v_user;

  -- Last member out: remove the space and everything in it.
  if not exists (select 1 from public.couple_members where couple_id = v_couple) then
    delete from public.couples where id = v_couple;
  end if;
end;
$$;

-- Keep votes' updated_at fresh.
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists restaurant_votes_touch on public.restaurant_votes;
create trigger restaurant_votes_touch
  before update on public.restaurant_votes
  for each row execute function public.touch_updated_at();

-- ------------------------------------------------------------------- RLS ----
drop policy if exists "profiles select self or partner" on public.profiles;
create policy "profiles select self or partner" on public.profiles
  for select to authenticated
  using (id = auth.uid() or public.shares_couple_with(id));

drop policy if exists "profiles insert self" on public.profiles;
create policy "profiles insert self" on public.profiles
  for insert to authenticated
  with check (id = auth.uid());

drop policy if exists "profiles update self" on public.profiles;
create policy "profiles update self" on public.profiles
  for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

drop policy if exists "couples select members" on public.couples;
create policy "couples select members" on public.couples
  for select to authenticated
  using (public.is_couple_member(id));

drop policy if exists "couples update members" on public.couples;
create policy "couples update members" on public.couples
  for update to authenticated
  using (public.is_couple_member(id))
  with check (public.is_couple_member(id));

drop policy if exists "couple members select" on public.couple_members;
create policy "couple members select" on public.couple_members
  for select to authenticated
  using (public.is_couple_member(couple_id));

drop policy if exists "favorites select" on public.favorites;
create policy "favorites select" on public.favorites
  for select to authenticated using (public.is_couple_member(couple_id));

drop policy if exists "favorites insert" on public.favorites;
create policy "favorites insert" on public.favorites
  for insert to authenticated
  with check (public.is_couple_member(couple_id) and saved_by = auth.uid());

drop policy if exists "favorites update" on public.favorites;
create policy "favorites update" on public.favorites
  for update to authenticated
  using (public.is_couple_member(couple_id))
  with check (public.is_couple_member(couple_id));

drop policy if exists "favorites delete" on public.favorites;
create policy "favorites delete" on public.favorites
  for delete to authenticated using (public.is_couple_member(couple_id));

drop policy if exists "votes select" on public.restaurant_votes;
create policy "votes select" on public.restaurant_votes
  for select to authenticated using (public.is_couple_member(couple_id));

drop policy if exists "votes insert" on public.restaurant_votes;
create policy "votes insert" on public.restaurant_votes
  for insert to authenticated
  with check (public.is_couple_member(couple_id) and user_id = auth.uid());

drop policy if exists "votes update" on public.restaurant_votes;
create policy "votes update" on public.restaurant_votes
  for update to authenticated
  using (public.is_couple_member(couple_id))
  with check (public.is_couple_member(couple_id) and user_id = auth.uid());

drop policy if exists "votes delete" on public.restaurant_votes;
create policy "votes delete" on public.restaurant_votes
  for delete to authenticated
  using (public.is_couple_member(couple_id) and user_id = auth.uid());

drop policy if exists "experiences select" on public.food_experiences;
create policy "experiences select" on public.food_experiences
  for select to authenticated using (public.is_couple_member(couple_id));

drop policy if exists "experiences insert" on public.food_experiences;
create policy "experiences insert" on public.food_experiences
  for insert to authenticated
  with check (public.is_couple_member(couple_id) and created_by = auth.uid());

drop policy if exists "experiences delete" on public.food_experiences;
create policy "experiences delete" on public.food_experiences
  for delete to authenticated using (public.is_couple_member(couple_id));

drop policy if exists "blocked select" on public.blocked_places;
create policy "blocked select" on public.blocked_places
  for select to authenticated using (public.is_couple_member(couple_id));

drop policy if exists "blocked insert" on public.blocked_places;
create policy "blocked insert" on public.blocked_places
  for insert to authenticated
  with check (public.is_couple_member(couple_id) and created_by = auth.uid());

drop policy if exists "blocked update" on public.blocked_places;
create policy "blocked update" on public.blocked_places
  for update to authenticated
  using (public.is_couple_member(couple_id))
  with check (public.is_couple_member(couple_id));

drop policy if exists "blocked delete" on public.blocked_places;
create policy "blocked delete" on public.blocked_places
  for delete to authenticated using (public.is_couple_member(couple_id));

-- --------------------------------------------------------------- storage ----
insert into storage.buckets (id, name, public)
values ('date-photos', 'date-photos', true)
on conflict (id) do update set public = true;

drop policy if exists "date photos public read" on storage.objects;
create policy "date photos public read" on storage.objects
  for select using (bucket_id = 'date-photos');

drop policy if exists "date photos couple upload" on storage.objects;
create policy "date photos couple upload" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'date-photos'
    and ((storage.foldername(name))[1]) ~ '^[0-9a-fA-F-]{36}$'
    and public.is_couple_member(((storage.foldername(name))[1])::uuid)
  );

drop policy if exists "date photos couple delete" on storage.objects;
create policy "date photos couple delete" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'date-photos'
    and ((storage.foldername(name))[1]) ~ '^[0-9a-fA-F-]{36}$'
    and public.is_couple_member(((storage.foldername(name))[1])::uuid)
  );

-- ---------------------------------------------------------------- grants ----
grant usage on schema public to authenticated;
grant select, insert, update, delete on
  public.profiles,
  public.couples,
  public.couple_members,
  public.favorites,
  public.restaurant_votes,
  public.food_experiences,
  public.blocked_places
to authenticated;

revoke all on
  public.profiles,
  public.couples,
  public.couple_members,
  public.favorites,
  public.restaurant_votes,
  public.food_experiences,
  public.blocked_places
from anon;

grant execute on function
  public.is_couple_member(uuid),
  public.shares_couple_with(uuid),
  public.generate_invite_code(),
  public.create_couple(text),
  public.join_couple(text),
  public.leave_couple()
to authenticated;
