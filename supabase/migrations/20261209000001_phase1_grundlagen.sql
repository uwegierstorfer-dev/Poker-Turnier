-- Phase 1: Konten, Rollen, Spieler-Stammdaten, Einstellungen, Änderungsprotokoll

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create type public.user_role as enum ('user', 'admin', 'superadmin');
create type public.account_status as enum ('pending', 'active', 'blocked');

-- Spieler (Stammdaten aus den Turnierlisten; ein Spieler kann mit einem Konto verknüpft werden)
create table public.players (
  id uuid primary key default gen_random_uuid(),
  nickname text not null,
  first_name text,
  last_name text,
  is_active boolean not null default true,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint players_nickname_len check (char_length(nickname) between 1 and 60)
);
create unique index players_nickname_unique on public.players (lower(nickname));

-- Profil je Konto
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  first_name text,
  last_name text,
  nickname text,
  phone text,
  locale text not null default 'de' check (locale in ('de', 'en')),
  role public.user_role not null default 'user',
  status public.account_status not null default 'pending',
  player_id uuid unique references public.players (id) on delete set null,
  approved_at timestamptz,
  approved_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_first_name_len check (first_name is null or char_length(first_name) <= 60),
  constraint profiles_last_name_len check (last_name is null or char_length(last_name) <= 60),
  constraint profiles_nickname_len check (nickname is null or char_length(nickname) <= 60),
  constraint profiles_phone_len check (phone is null or char_length(phone) <= 30)
);
create index profiles_status_idx on public.profiles (status);

-- Einladungen (Admin lädt per E-Mail ein; das Konto ist danach sofort freigegeben)
create table public.invitations (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  role public.user_role not null default 'user',
  player_id uuid references public.players (id) on delete set null,
  invited_by uuid references auth.users (id) on delete set null,
  user_id uuid references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  accepted_at timestamptz
);
create index invitations_email_idx on public.invitations (lower(email));

-- Öffentliche App-Einstellungen (eine Zeile; für alle lesbar, z. B. Name der Runde)
create table public.app_settings (
  id smallint primary key default 1 check (id = 1),
  club_name text not null default 'Poker Club',
  venue text,
  default_locale text not null default 'de' check (default_locale in ('de', 'en')),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null
);
insert into public.app_settings (id) values (1);

-- Vertrauliche Einstellungen (SMTP): keine Policies, nur der Server mit Secret Key; Passwort AES-verschlüsselt
create table public.mail_settings (
  id smallint primary key default 1 check (id = 1),
  smtp_host text,
  smtp_port integer,
  smtp_secure boolean not null default true,
  smtp_user text,
  smtp_password_enc text,
  from_name text,
  from_email text,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null
);
insert into public.mail_settings (id) values (1);

-- Änderungsprotokoll
create table public.audit_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  actor_id uuid references auth.users (id) on delete set null,
  action text not null,
  entity text not null,
  entity_id text,
  details jsonb not null default '{}'::jsonb
);
create index audit_log_at_idx on public.audit_log (at desc);
create index audit_log_entity_idx on public.audit_log (entity, entity_id);

-- Hilfsfunktionen für RLS
create or replace function private.my_role() returns public.user_role
language sql stable security definer set search_path = '' as $$
  select role from public.profiles where id = (select auth.uid()) and status = 'active'
$$;

create or replace function private.is_member() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = (select auth.uid()) and status = 'active')
$$;

create or replace function private.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(private.my_role() in ('admin', 'superadmin'), false)
$$;

create or replace function private.is_superadmin() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(private.my_role() = 'superadmin', false)
$$;

grant usage on schema private to authenticated;
grant execute on function private.my_role(), private.is_member(), private.is_admin(), private.is_superadmin() to authenticated;

-- updated_at pflegen
create or replace function private.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger players_touch before update on public.players for each row execute function private.touch_updated_at();
create trigger profiles_touch before update on public.profiles for each row execute function private.touch_updated_at();

-- Profil beim Anlegen eines Kontos erzeugen. Status ist immer 'pending':
-- Freigabe erfolgt durch einen Admin oder serverseitig über eine Einladung (nie über Nutzer-Metadaten).
create or replace function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  clean text;
begin
  clean := nullif(btrim(meta ->> 'locale'), '');
  insert into public.profiles (id, email, first_name, last_name, nickname, phone, locale)
  values (
    new.id,
    lower(new.email),
    left(nullif(btrim(meta ->> 'first_name'), ''), 60),
    left(nullif(btrim(meta ->> 'last_name'), ''), 60),
    left(nullif(btrim(meta ->> 'nickname'), ''), 60),
    left(nullif(btrim(meta ->> 'phone'), ''), 30),
    case when clean in ('de', 'en') then clean else 'de' end
  );
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.handle_new_user();

-- E-Mail im Profil aktuell halten
create or replace function private.handle_user_email_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.profiles set email = lower(new.email) where id = new.id;
  return new;
end $$;

create trigger on_auth_user_email_changed after update of email on auth.users
  for each row when (old.email is distinct from new.email)
  execute function private.handle_user_email_change();

-- RLS
alter table public.players enable row level security;
alter table public.profiles enable row level security;
alter table public.invitations enable row level security;
alter table public.app_settings enable row level security;
alter table public.audit_log enable row level security;
alter table public.mail_settings enable row level security;

-- Spieler: alle freigegebenen Mitglieder lesen, Admins pflegen
create policy players_select on public.players for select to authenticated using ((select private.is_member()));
create policy players_insert on public.players for insert to authenticated with check ((select private.is_admin()));
create policy players_update on public.players for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy players_delete on public.players for delete to authenticated using ((select private.is_superadmin()));

-- Profile: eigenes Profil immer, Admins alle. Ändern dürfen Nutzer nur ausgewählte Spalten (siehe Grants);
-- Rolle, Status und Verknüpfung ändert der Server nach Rechteprüfung mit dem Secret Key.
create policy profiles_select on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select private.is_admin()));
create policy profiles_update_own on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

revoke insert, update, delete on public.profiles from anon, authenticated;
grant update (first_name, last_name, nickname, phone, locale) on public.profiles to authenticated;

-- Einladungen und Protokoll: nur Admins lesen; geschrieben wird serverseitig
create policy invitations_select on public.invitations for select to authenticated using ((select private.is_admin()));
create policy audit_log_select on public.audit_log for select to authenticated using ((select private.is_admin()));
revoke insert, update, delete on public.invitations, public.audit_log from anon, authenticated;

-- Einstellungen: für alle lesbar (auch Login-Seite), ändern nur serverseitig
create policy app_settings_select on public.app_settings for select to anon, authenticated using (true);
revoke insert, update, delete on public.app_settings from anon, authenticated;

-- Players: Anonyme Nutzer haben keinen Zugriff
revoke all on public.players from anon;
revoke all on public.profiles, public.invitations, public.audit_log from anon;
revoke all on public.mail_settings from anon, authenticated;
