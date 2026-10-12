-- Google (and other OAuth) sign-ups don't send `username` / `display_name` in user metadata.
-- Fall back to the provider's full name so profiles created via OAuth aren't blank.
-- Username still defaults to user_<8 hex chars>; users can change it on the Profile screen.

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
    coalesce(
      new.raw_user_meta_data ->> 'display_name',
      new.raw_user_meta_data ->> 'full_name',
      new.raw_user_meta_data ->> 'name'
    )
  );
  return new;
end;
$$;
