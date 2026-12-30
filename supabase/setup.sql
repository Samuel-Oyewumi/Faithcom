-- FaithCom accounts. In Supabase open SQL Editor, paste all of this and press Run.
-- It is safe to run again: it never deletes anything that people have saved.

-- One row per person: their name, confessions, notes, settings and the link to their voice.
create table if not exists public.saved_data (
  user_id uuid primary key references auth.users (id) on delete cascade,
  data jsonb not null check (jsonb_typeof(data) = 'object' and octet_length(data::text) <= 2000000),
  version integer not null default 1,
  updated_at timestamptz not null default now()
);

-- Each person can reach only their own row. Someone who is not signed in can reach nothing.
alter table public.saved_data enable row level security;
revoke all on public.saved_data from anon, authenticated;
grant select, insert, update on public.saved_data to authenticated;

drop policy if exists "Read your own" on public.saved_data;
create policy "Read your own" on public.saved_data
  for select to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "Add your own" on public.saved_data;
create policy "Add your own" on public.saved_data
  for insert to authenticated with check ((select auth.uid()) = user_id);

drop policy if exists "Change your own" on public.saved_data;
create policy "Change your own" on public.saved_data
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create or replace function public.saved_data_touch() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists saved_data_touch on public.saved_data;
create trigger saved_data_touch before update on public.saved_data
  for each row execute function public.saved_data_touch();

-- "Delete my account" in the app. It can only ever delete the person who asks; their row goes with them.
create or replace function public.delete_my_account() returns void
language sql security definer set search_path = '' as $$
  delete from auth.users where id = auth.uid();
$$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
