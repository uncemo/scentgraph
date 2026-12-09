-- Beli-style ranking (plan 2026-12-09b): sentiment buckets, feed likes, private-profile flag.
-- Applies unchanged on local Postgres (scripts/local_db.sh) and on Supabase.

-- Sentiment bucket of a tried perfume. Buckets are contiguous in rank_position
-- (all liked < all fine < all disliked) and scores live in the bucket's range
-- (liked 7.0–10.0, fine 4.0–6.9, disliked 0.0–3.9).
alter table user_perfumes
  add column sentiment text check (sentiment in ('liked', 'fine', 'disliked'));

-- Backfill from the v2 single-list score; monotonic in position, so buckets stay contiguous.
update user_perfumes
   set sentiment = case when score >= 7 then 'liked' when score >= 4 then 'fine' else 'disliked' end
 where status = 'tried' and sentiment is null;

-- The bucket a rank session searches (null for sessions started before this migration = liked).
alter table rank_sessions add column sentiment text;

create table feed_likes (
  user_id    uuid not null references profiles (id) on delete cascade,
  event_id   uuid not null references feed_events (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, event_id)
);

create index feed_likes_event_idx on feed_likes (event_id);

alter table feed_likes enable row level security;
create policy "public read" on feed_likes for select using (true);
create policy "own insert"  on feed_likes for insert with check (user_id = auth.uid());
create policy "own delete"  on feed_likes for delete using (user_id = auth.uid());

-- Reserved for private profiles; the API ignores it for now.
alter table profiles add column is_private boolean not null default false;
