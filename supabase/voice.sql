-- FaithCom voice server: who may use it and how much. Run setup.sql first.
-- In Supabase open SQL Editor, paste all of this and press Run. Safe to run again.
-- To change a limit, change its number below and run this again.

-- What each person used on each day, and everyone together
create table if not exists public.voice_use (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  letters integer not null default 0,
  voices integer not null default 0,
  primary key (user_id, day)
);
create table if not exists public.voice_total (
  day date primary key,
  letters integer not null default 0,
  voices integer not null default 0
);
-- Whose voice is whose: the first account to use a voice keeps it
create table if not exists public.voices (
  id text primary key,
  user_id uuid not null references auth.users (id) on delete cascade
);

-- Nobody reaches these directly, only through the function below
alter table public.voice_use enable row level security;
alter table public.voice_total enable row level security;
alter table public.voices enable row level security;
revoke all on public.voice_use, public.voice_total, public.voices from anon, authenticated;

create or replace function public.use_voice(p_kind text, p_letters integer, p_voice text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  one_reading constant integer := 6000;      -- letters in one verse or confession
  person_letters constant integer := 40000;  -- a day, for each person: several chapters
  person_voices constant integer := 5;       -- new voices a day, for each person
  all_letters constant integer := 400000;    -- a day, for everyone together
  all_voices constant integer := 100;
  me constant uuid := auth.uid();
  today constant date := (now() at time zone 'utc')::date;
  add_letters integer := 0;
  add_voices integer := 0;
begin
  if me is null then
    raise exception 'Not signed in' using errcode = '42501';
  end if;
  if p_kind = 'clone' then
    add_voices := 1;
  elsif p_kind = 'speak' and p_letters > 0 and p_voice is not null then
    if p_letters > one_reading then return 'too_long'; end if;
    if exists (select 1 from public.voices v where v.id = p_voice and v.user_id <> me) then return 'not_yours'; end if;
    add_letters := p_letters;
  else
    raise exception 'Unknown request';
  end if;

  insert into public.voice_total as t (day) values (today) on conflict do nothing;
  perform 1 from public.voice_total t where t.day = today
    and t.letters + add_letters <= all_letters and t.voices + add_voices <= all_voices for update;
  if not found then return 'busy'; end if;

  insert into public.voice_use (user_id, day) values (me, today) on conflict do nothing;
  update public.voice_use u set letters = u.letters + add_letters, voices = u.voices + add_voices
    where u.user_id = me and u.day = today
      and u.letters + add_letters <= person_letters and u.voices + add_voices <= person_voices;
  if not found then return 'limit'; end if;

  update public.voice_total t set letters = t.letters + add_letters, voices = t.voices + add_voices where t.day = today;
  if p_kind = 'speak' then
    insert into public.voices (id, user_id) values (p_voice, me) on conflict do nothing;
  end if;
  return 'ok';
end $$;
revoke all on function public.use_voice(text, integer, text) from public, anon;
grant execute on function public.use_voice(text, integer, text) to authenticated;
