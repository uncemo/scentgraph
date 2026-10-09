-- ScentGraph — initial schema
-- Applies to a Supabase Postgres project (auth.users already exists).

-- Extensions ----------------------------------------------------------------

create extension if not exists pg_trgm;        -- fuzzy text search on perfume names

-- Tables --------------------------------------------------------------------

create table profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  username     text unique not null
               check (username = lower(username) and char_length(username) between 3 and 20),
  display_name text,
  avatar_url   text,
  bio          text,
  created_at   timestamptz not null default now()
);

create table houses (
  id   uuid primary key default gen_random_uuid(),
  name text unique not null,
  slug text unique not null
);

create table perfumes (
  id            uuid primary key default gen_random_uuid(),
  house_id      uuid not null references houses (id),
  name          text not null,
  year          int,
  concentration text check (concentration in ('EDT', 'EDP', 'Parfum', 'Extrait', 'Cologne')),
  gender        text check (gender in ('masculine', 'feminine', 'unisex')),
  image_url     text,
  created_at    timestamptz not null default now(),
  unique (house_id, name)
);

create index perfumes_name_trgm_idx on perfumes using gin (name gin_trgm_ops);

create table notes (
  id     uuid primary key default gen_random_uuid(),
  name   text unique not null,
  family text
);

create table perfume_notes (
  perfume_id uuid not null references perfumes (id) on delete cascade,
  note_id    uuid not null references notes (id) on delete cascade,
  position   text not null check (position in ('top', 'heart', 'base')),
  primary key (perfume_id, note_id, position)
);

-- The user's ranked list / wishlist.
create table user_perfumes (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references profiles (id) on delete cascade,
  perfume_id    uuid not null references perfumes (id) on delete cascade,
  status        text not null check (status in ('tried', 'want')),
  rank_position int check (rank_position >= 1),   -- null for 'want'; 1 = best
  score         numeric(3, 1) check (score >= 0.0 and score <= 10.0),
  review        text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (user_id, perfume_id)
);

create index user_perfumes_rank_idx on user_perfumes (user_id, status, rank_position);

-- Every pairwise answer, permanent. Never delete rows here.
create table comparisons (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references profiles (id),
  winner_id  uuid not null references perfumes (id),
  loser_id   uuid not null references perfumes (id),
  session_id uuid,
  created_at timestamptz not null default now(),
  check (winner_id <> loser_id)
);

create index comparisons_user_idx   on comparisons (user_id, created_at);
create index comparisons_winner_idx on comparisons (winner_id);
create index comparisons_loser_idx  on comparisons (loser_id);

-- Server-side state for an in-progress ranking flow (binary search bounds).
create table rank_sessions (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references profiles (id) on delete cascade,
  perfume_id   uuid not null references perfumes (id) on delete cascade,
  lo           int not null default 0,
  hi           int not null,
  created_at   timestamptz not null default now(),
  completed_at timestamptz
);

create table follows (
  follower_id  uuid not null references profiles (id) on delete cascade,
  following_id uuid not null references profiles (id) on delete cascade,
  created_at   timestamptz not null default now(),
  primary key (follower_id, following_id),
  check (follower_id <> following_id)
);

create table feed_events (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references profiles (id) on delete cascade,
  type       text not null check (type in ('ranked', 'wanted', 'reviewed')),
  perfume_id uuid references perfumes (id),
  payload    jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index feed_events_user_time_idx on feed_events (user_id, created_at desc);

-- Auto-create a profile when a user signs up ---------------------------------

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, username, display_name)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'username', 'user_' || left(replace(new.id::text, '-', ''), 8)),
    new.raw_user_meta_data ->> 'display_name'
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Row Level Security ----------------------------------------------------------
-- The API connects with the service role and bypasses RLS; these policies
-- protect against direct client access to the database. RLS denies everything
-- not explicitly allowed, so tables get only the policies listed.

alter table profiles      enable row level security;
alter table houses        enable row level security;
alter table perfumes      enable row level security;
alter table notes         enable row level security;
alter table perfume_notes enable row level security;
alter table user_perfumes enable row level security;
alter table comparisons   enable row level security;
alter table rank_sessions enable row level security;
alter table follows       enable row level security;
alter table feed_events   enable row level security;

-- Public read
create policy "public read" on profiles      for select using (true);
create policy "public read" on houses        for select using (true);
create policy "public read" on perfumes      for select using (true);
create policy "public read" on notes         for select using (true);
create policy "public read" on perfume_notes for select using (true);
create policy "public read" on user_perfumes for select using (true);
create policy "public read" on follows       for select using (true);
create policy "public read" on feed_events   for select using (true);

-- Own-row writes
create policy "own update" on profiles for update using (id = auth.uid()) with check (id = auth.uid());

create policy "own insert" on user_perfumes for insert with check (user_id = auth.uid());
create policy "own update" on user_perfumes for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own delete" on user_perfumes for delete using (user_id = auth.uid());

create policy "own insert" on follows for insert with check (follower_id = auth.uid());
create policy "own delete" on follows for delete using (follower_id = auth.uid());

create policy "own insert" on feed_events for insert with check (user_id = auth.uid());

-- Comparisons: insert own, read own. No update/delete policies — rows are permanent.
create policy "own insert" on comparisons for insert with check (user_id = auth.uid());
create policy "own read"   on comparisons for select using (user_id = auth.uid());

-- Rank sessions: private to the owner.
create policy "own read"   on rank_sessions for select using (user_id = auth.uid());
create policy "own insert" on rank_sessions for insert with check (user_id = auth.uid());
create policy "own update" on rank_sessions for update using (user_id = auth.uid()) with check (user_id = auth.uid());
