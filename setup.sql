-- Leseplan: Gruppen-Datenbank für Supabase
-- Einmal im Supabase-Dashboard unter "SQL Editor" einfügen und ausführen.
-- Die Tabelle ist von außen nicht direkt lesbar; die Seite benutzt nur die
-- vier Funktionen unten. Jedes Mitglied hat einen geheimen Schlüssel
-- (member_key), der nur in seinem Browser bzw. seinem persönlichen Link steht.

create table if not exists public.khatm_members (
  id          bigint generated always as identity primary key,
  group_code  text not null check (group_code ~ '^[A-Za-z0-9_-]{8,64}$'),
  member_key  text not null unique check (member_key ~ '^[A-Za-z0-9_-]{16,64}$'),
  name        text not null check (char_length(name) between 1 and 40),
  data        jsonb not null default '{}'::jsonb check (pg_column_size(data) < 200000),
  updated_at  timestamptz not null default now()
);
create index if not exists khatm_members_group on public.khatm_members (group_code);

alter table public.khatm_members enable row level security;
revoke all on public.khatm_members from public, anon, authenticated;

-- Alle Mitglieder einer Gruppe mit ihrem Fortschritt (ohne geheime Schlüssel)
create or replace function public.khatm_group(g text)
returns table (id bigint, name text, data jsonb, updated_at timestamptz)
language sql stable security definer set search_path = public as $$
  select m.id, m.name, m.data, m.updated_at
  from public.khatm_members m
  where m.group_code = g
  order by m.name
  limit 200;
$$;

-- Eigenen Stand laden (z. B. auf einem neuen Gerät über den persönlichen Link)
create or replace function public.khatm_me(k text)
returns table (id bigint, group_code text, name text, data jsonb)
language sql stable security definer set search_path = public as $$
  select m.id, m.group_code, m.name, m.data
  from public.khatm_members m
  where m.member_key = k;
$$;

-- Eigenen Stand speichern; legt das Mitglied beim ersten Mal an
create or replace function public.khatm_save(g text, k text, n text, d jsonb)
returns bigint
language plpgsql security definer set search_path = public as $$
declare rid bigint;
begin
  if not exists (select 1 from public.khatm_members where member_key = k)
     and (select count(*) from public.khatm_members where group_code = g) >= 200 then
    raise exception 'Gruppe ist voll';
  end if;
  insert into public.khatm_members (group_code, member_key, name, data)
  values (g, k, trim(n), d)
  on conflict (member_key) do update
    set name = excluded.name, data = excluded.data, updated_at = now()
    where public.khatm_members.group_code = excluded.group_code
  returning id into rid;
  if rid is null then
    raise exception 'Schlüssel gehört zu einer anderen Gruppe';
  end if;
  return rid;
end;
$$;

-- Gruppe verlassen: eigenen Eintrag löschen
create or replace function public.khatm_leave(k text)
returns void
language sql security definer set search_path = public as $$
  delete from public.khatm_members where member_key = k;
$$;

revoke execute on function public.khatm_group(text), public.khatm_me(text),
  public.khatm_save(text, text, text, jsonb), public.khatm_leave(text) from public;
grant execute on function public.khatm_group(text), public.khatm_me(text),
  public.khatm_save(text, text, text, jsonb), public.khatm_leave(text) to anon, authenticated;
