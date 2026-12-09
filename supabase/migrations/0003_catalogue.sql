-- Catalogue columns, search index, and perfume counts (plan 2026-12-09).
-- Applies unchanged on local Postgres (via scripts/local_db.sh) and on Supabase.

create extension if not exists unaccent;   -- search_name = lower(unaccent(house || ' ' || name))

-- Perfumes ------------------------------------------------------------------

alter table perfumes
  add column description  text,
  add column accords      text[] not null default '{}',   -- lowercased main accords, ≤8
  add column source       text,                           -- provenance id from the dataset
  add column rating       numeric(3,2),                   -- community rating 0–5 if dataset has it
  add column rating_count int,
  add column search_name  text not null default '';       -- lower(unaccent(house || ' ' || name))

create index perfumes_search_trgm_idx on perfumes using gin (search_name gin_trgm_ops);
create index perfumes_house_idx  on perfumes (house_id);
create index perfumes_year_idx   on perfumes (year);
create index perfumes_gender_idx on perfumes (gender);
create index perfumes_accords_idx on perfumes using gin (accords);
create index perfume_notes_note_idx on perfume_notes (note_id);
create index user_perfumes_perfume_idx on user_perfumes (perfume_id);

-- Additions beyond the plan, and why:
-- 1. The import upserts on (house, lower(name)), so that key must be unique for ON CONFLICT.
--    The existing unique (house_id, name) is case-sensitive and stays.
create unique index perfumes_house_lower_name_idx on perfumes (house_id, lower(name));
-- 2. Prefix matches (search_name like 'dior sau%') use a btree; the trigram GIN handles the
--    fuzzy part. Default "popular" ordering with no filter reads the top of this index.
create index perfumes_search_prefix_idx on perfumes (search_name text_pattern_ops);
create index perfumes_popular_idx on perfumes (rating_count desc nulls last, rating desc nulls last);

-- Counts --------------------------------------------------------------------

alter table houses add column perfume_count int not null default 0;   -- maintained by import + trigger
alter table notes  add column perfume_count int not null default 0;

create or replace function public.refresh_house_counts(ids uuid[]) returns void
language sql as $$
  update houses h
     set perfume_count = (select count(*) from perfumes p where p.house_id = h.id)
   where h.id = any (ids);
$$;

-- A note's count is the number of distinct perfumes carrying it (any position).
create or replace function public.refresh_note_counts(ids uuid[]) returns void
language sql as $$
  update notes n
     set perfume_count = (select count(distinct pn.perfume_id) from perfume_notes pn where pn.note_id = n.id)
   where n.id = any (ids);
$$;

-- Statement-level triggers with transition tables: one recount per affected house/note per
-- statement, so a 150k-row bulk insert costs ~1k small count queries, not 150k row updates.
-- Each branch only touches the transition table its trigger declares (plpgsql plans lazily).
create or replace function public.perfumes_sync_house_counts() returns trigger
language plpgsql as $$
begin
  if tg_op = 'INSERT' then
    perform public.refresh_house_counts(array(select distinct house_id from new_rows));
  elsif tg_op = 'DELETE' then
    perform public.refresh_house_counts(array(select distinct house_id from old_rows));
  else
    -- Only houses that gained or lost a perfume; a no-op upsert recounts nothing.
    perform public.refresh_house_counts(array(
      (select house_id from new_rows except select house_id from old_rows)
      union
      (select house_id from old_rows except select house_id from new_rows)));
  end if;
  return null;
end;
$$;

create trigger perfumes_count_ins after insert on perfumes
  referencing new table as new_rows for each statement execute function public.perfumes_sync_house_counts();
create trigger perfumes_count_del after delete on perfumes
  referencing old table as old_rows for each statement execute function public.perfumes_sync_house_counts();
create trigger perfumes_count_upd after update on perfumes
  referencing old table as old_rows new table as new_rows for each statement execute function public.perfumes_sync_house_counts();

create or replace function public.perfume_notes_sync_note_counts() returns trigger
language plpgsql as $$
begin
  if tg_op = 'INSERT' then
    perform public.refresh_note_counts(array(select distinct note_id from new_rows));
  elsif tg_op = 'DELETE' then
    perform public.refresh_note_counts(array(select distinct note_id from old_rows));
  else
    perform public.refresh_note_counts(array(
      (select note_id from new_rows except select note_id from old_rows)
      union
      (select note_id from old_rows except select note_id from new_rows)));
  end if;
  return null;
end;
$$;

create trigger perfume_notes_count_ins after insert on perfume_notes
  referencing new table as new_rows for each statement execute function public.perfume_notes_sync_note_counts();
create trigger perfume_notes_count_del after delete on perfume_notes
  referencing old table as old_rows for each statement execute function public.perfume_notes_sync_note_counts();
create trigger perfume_notes_count_upd after update on perfume_notes
  referencing old table as old_rows new table as new_rows for each statement execute function public.perfume_notes_sync_note_counts();

-- Backfill existing rows (the hand-written seed) ------------------------------

update perfumes p
   set search_name = lower(unaccent(h.name || ' ' || p.name))
  from houses h
 where h.id = p.house_id;

select public.refresh_house_counts(array(select id from houses));
select public.refresh_note_counts(array(select id from notes));
