-- Leseplan: Datenbank für Supabase
-- Einmal im Supabase-Dashboard unter "SQL Editor" komplett einfügen und "Run" klicken.
--
-- Rollen:
--   Host     sieht alle Mitglieder und ihren Fortschritt, legt Benutzer an,
--            ändert Namen und Passwörter, sperrt oder löscht Benutzer und
--            bestimmt den gemeinsamen Plan (Startdatum Koran und Cevşen).
--   Mitglied sieht nur den eigenen Fortschritt.
--
-- Die Tabellen sind von außen nicht lesbar. Die Seite benutzt nur die
-- Funktionen unten, und jede prüft das Login-Token.

create extension if not exists pgcrypto with schema extensions;

-- Alte Version (khatm_*) entfernen, falls sie schon einmal eingespielt wurde
drop function if exists public.khatm_group(text), public.khatm_me(text),
  public.khatm_save(text, text, text, jsonb), public.khatm_leave(text);
drop table if exists public.khatm_members;

create table if not exists public.lp_users (
  id            bigint generated always as identity primary key,
  username      text not null unique check (username ~ '^[a-z0-9._-]{3,30}$'),
  pw_hash       text not null,
  is_host       boolean not null default false,
  active        boolean not null default true,
  fails         int not null default 0,
  locked_until  timestamptz,
  created_at    timestamptz not null default now(),
  last_seen     timestamptz
);
create unique index if not exists lp_one_host on public.lp_users (is_host) where is_host;

create table if not exists public.lp_progress (
  user_id     bigint primary key references public.lp_users (id) on delete cascade,
  data        jsonb not null default '{}'::jsonb check (pg_column_size(data) < 300000),
  updated_at  timestamptz not null default now()
);

create table if not exists public.lp_sessions (
  token_hash  text primary key,
  user_id     bigint not null references public.lp_users (id) on delete cascade,
  expires_at  timestamptz not null
);

create table if not exists public.lp_plan (
  id       int primary key default 1 check (id = 1),
  k_start  date not null default current_date,
  c_start  date not null default current_date
);
insert into public.lp_plan (id) values (1) on conflict do nothing;

alter table public.lp_users    enable row level security;
alter table public.lp_progress enable row level security;
alter table public.lp_sessions enable row level security;
alter table public.lp_plan     enable row level security;
revoke all on public.lp_users, public.lp_progress, public.lp_sessions, public.lp_plan
  from public, anon, authenticated;

-- ---------- interne Hilfsfunktionen (nicht von außen aufrufbar) ----------

create or replace function public.lp_hash(t text) returns text
language sql immutable set search_path = public, extensions as $$
  select encode(extensions.digest(t, 'sha256'), 'hex');
$$;

create or replace function public.lp_new_session(uid bigint) returns text
language plpgsql security definer set search_path = public, extensions as $$
declare tok text := encode(extensions.gen_random_bytes(24), 'hex');
begin
  delete from public.lp_sessions where expires_at < now();
  insert into public.lp_sessions values (public.lp_hash(tok), uid, now() + interval '180 days');
  return tok;
end;
$$;

-- Prüft das Token und gibt die Benutzer-ID zurück; need_host verlangt Host-Rechte
create or replace function public.lp_auth(tok text, need_host boolean default false) returns bigint
language plpgsql security definer set search_path = public, extensions as $$
declare uid bigint; h boolean;
begin
  select u.id, u.is_host into uid, h
  from public.lp_sessions s join public.lp_users u on u.id = s.user_id
  where s.token_hash = public.lp_hash(coalesce(tok, '')) and s.expires_at > now() and u.active;
  if uid is null then raise exception 'Bitte neu anmelden'; end if;
  if need_host and not h then raise exception 'Nur für den Host'; end if;
  update public.lp_users set last_seen = now() where id = uid;
  return uid;
end;
$$;

create or replace function public.lp_norm(u text) returns text
language sql immutable as $$ select lower(trim(coalesce(u, ''))); $$;

create or replace function public.lp_check_pw(p text) returns void
language plpgsql immutable as $$
begin
  if char_length(coalesce(p, '')) < 4 or char_length(p) > 100 then
    raise exception 'Das Passwort braucht mindestens 4 Zeichen';
  end if;
end;
$$;

-- ---------- öffentliche Funktionen ----------

-- Gibt es schon einen Host? (für die Einrichtungsseite)
create or replace function public.lp_status() returns json
language sql stable security definer set search_path = public as $$
  select json_build_object('has_host', exists (select 1 from public.lp_users where is_host));
$$;

-- Einmalig: Host anlegen. Geht nur, solange es noch keinen Host gibt.
create or replace function public.lp_setup(u text, p text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare uid bigint;
begin
  if exists (select 1 from public.lp_users where is_host) then
    raise exception 'Es gibt schon einen Host';
  end if;
  perform public.lp_check_pw(p);
  insert into public.lp_users (username, pw_hash, is_host)
  values (public.lp_norm(u), extensions.crypt(p, extensions.gen_salt('bf')), true)
  returning id into uid;
  return json_build_object('token', public.lp_new_session(uid), 'is_host', true);
end;
$$;

create or replace function public.lp_login(u text, p text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare r public.lp_users;
begin
  select * into r from public.lp_users where username = public.lp_norm(u);
  if r.id is null then
    perform pg_sleep(0.5);
    raise exception 'Benutzername oder Passwort falsch';
  end if;
  if r.locked_until is not null and r.locked_until > now() then
    raise exception 'Zu viele Versuche. Bitte in 15 Minuten erneut versuchen';
  end if;
  if r.pw_hash <> extensions.crypt(coalesce(p, ''), r.pw_hash) then
    -- kein raise hier, sonst würde der Fehlversuch nicht gezählt
    update public.lp_users
      set fails = fails + 1,
          locked_until = case when fails + 1 >= 8 then now() + interval '15 minutes' end
      where id = r.id;
    return json_build_object('error', 'Benutzername oder Passwort falsch');
  end if;
  if not r.active then raise exception 'Dieser Zugang ist gesperrt'; end if;
  update public.lp_users set fails = 0, locked_until = null, last_seen = now() where id = r.id;
  return json_build_object('token', public.lp_new_session(r.id), 'is_host', r.is_host);
end;
$$;

create or replace function public.lp_logout(tok text) returns void
language sql security definer set search_path = public as $$
  delete from public.lp_sessions where token_hash = public.lp_hash(coalesce(tok, ''));
$$;

-- Eigener Stand und gemeinsamer Plan
create or replace function public.lp_me(tok text) returns json
language plpgsql security definer set search_path = public as $$
declare uid bigint := public.lp_auth(tok);
begin
  return (
    select json_build_object(
      'id', u.id, 'username', u.username, 'is_host', u.is_host,
      'data', p.data, 'plan', (select json_build_object('k_start', k_start, 'c_start', c_start) from public.lp_plan))
    from public.lp_users u left join public.lp_progress p on p.user_id = u.id
    where u.id = uid);
end;
$$;

create or replace function public.lp_save(tok text, d jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare uid bigint := public.lp_auth(tok);
begin
  insert into public.lp_progress (user_id, data) values (uid, d)
  on conflict (user_id) do update set data = excluded.data, updated_at = now();
end;
$$;

create or replace function public.lp_password(tok text, old_p text, new_p text) returns void
language plpgsql security definer set search_path = public, extensions as $$
declare uid bigint := public.lp_auth(tok); h text;
begin
  select pw_hash into h from public.lp_users where id = uid;
  if h <> extensions.crypt(coalesce(old_p, ''), h) then raise exception 'Altes Passwort stimmt nicht'; end if;
  perform public.lp_check_pw(new_p);
  update public.lp_users set pw_hash = extensions.crypt(new_p, extensions.gen_salt('bf')) where id = uid;
end;
$$;

-- ---------- nur für den Host ----------

create or replace function public.lp_admin_users(tok text) returns json
language plpgsql security definer set search_path = public as $$
begin
  perform public.lp_auth(tok, true);
  return coalesce((
    select json_agg(json_build_object(
      'id', u.id, 'username', u.username, 'is_host', u.is_host, 'active', u.active,
      'locked', u.locked_until is not null and u.locked_until > now(),
      'last_seen', u.last_seen, 'created_at', u.created_at,
      'data', p.data, 'updated_at', p.updated_at) order by u.is_host desc, u.username)
    from public.lp_users u left join public.lp_progress p on p.user_id = u.id), '[]'::json);
end;
$$;

create or replace function public.lp_admin_create(tok text, u text, p text) returns bigint
language plpgsql security definer set search_path = public, extensions as $$
declare uid bigint;
begin
  perform public.lp_auth(tok, true);
  if (select count(*) from public.lp_users) >= 500 then raise exception 'Zu viele Benutzer'; end if;
  perform public.lp_check_pw(p);
  if public.lp_norm(u) !~ '^[a-z0-9._-]{3,30}$' then
    raise exception 'Benutzername: 3 bis 30 Zeichen, nur a-z, 0-9, Punkt, Strich, Unterstrich';
  end if;
  if exists (select 1 from public.lp_users where username = public.lp_norm(u)) then
    raise exception 'Diesen Benutzernamen gibt es schon';
  end if;
  insert into public.lp_users (username, pw_hash)
  values (public.lp_norm(u), extensions.crypt(p, extensions.gen_salt('bf')))
  returning id into uid;
  return uid;
end;
$$;

-- Name, Passwort (leer = unverändert) und aktiv/gesperrt ändern
create or replace function public.lp_admin_update(tok text, uid bigint, u text, p text, act boolean) returns void
language plpgsql security definer set search_path = public, extensions as $$
declare me bigint := public.lp_auth(tok, true);
begin
  if public.lp_norm(u) !~ '^[a-z0-9._-]{3,30}$' then
    raise exception 'Benutzername: 3 bis 30 Zeichen, nur a-z, 0-9, Punkt, Strich, Unterstrich';
  end if;
  if exists (select 1 from public.lp_users where username = public.lp_norm(u) and id <> uid) then
    raise exception 'Diesen Benutzernamen gibt es schon';
  end if;
  if uid = me and not act then raise exception 'Du kannst dich nicht selbst sperren'; end if;
  if coalesce(p, '') <> '' then perform public.lp_check_pw(p); end if;
  update public.lp_users set
    username = public.lp_norm(u),
    active = act,
    pw_hash = case when coalesce(p, '') <> '' then extensions.crypt(p, extensions.gen_salt('bf')) else pw_hash end,
    fails = 0, locked_until = null
  where id = uid;
  if not act or coalesce(p, '') <> '' then
    delete from public.lp_sessions where user_id = uid and uid <> me;
  end if;
end;
$$;

create or replace function public.lp_admin_delete(tok text, uid bigint) returns void
language plpgsql security definer set search_path = public as $$
declare me bigint := public.lp_auth(tok, true);
begin
  if uid = me then raise exception 'Du kannst dich nicht selbst löschen'; end if;
  delete from public.lp_users where id = uid;
end;
$$;

create or replace function public.lp_admin_plan(tok text, k date, c date) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public.lp_auth(tok, true);
  update public.lp_plan set k_start = k, c_start = c where id = 1;
end;
$$;

-- ---------- Rechte ----------
revoke execute on function
  public.lp_hash(text), public.lp_new_session(bigint), public.lp_auth(text, boolean),
  public.lp_norm(text), public.lp_check_pw(text)
from public, anon, authenticated;
grant execute on function
  public.lp_status(), public.lp_setup(text, text), public.lp_login(text, text),
  public.lp_logout(text), public.lp_me(text), public.lp_save(text, jsonb),
  public.lp_password(text, text, text), public.lp_admin_users(text),
  public.lp_admin_create(text, text, text), public.lp_admin_update(text, bigint, text, text, boolean),
  public.lp_admin_delete(text, bigint), public.lp_admin_plan(text, date, date)
to anon, authenticated;
