-- Phase 4: synchrone Turnier-Timer (Hauptturnier und Lucky-Loser-Tisch) und Blind-Vorlagen

create type public.timer_kind as enum ('main', 'll');
create type public.timer_status as enum ('idle', 'running', 'paused', 'break');
create type public.blind_template_kind as enum ('main', 'll', 'final');

-- Vorlagen: levels = [{ "sb": 10, "bb": 20, "ante": 0, "minutes": 30 }, { "break": true, "minutes": 20 }, ...]
create table public.blind_templates (
  kind public.blind_template_kind primary key,
  levels jsonb not null check (jsonb_typeof(levels) = 'array' and jsonb_array_length(levels) between 1 and 60),
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles (id) on delete set null
);

-- Zustand je Timer. Die Restzeit rechnet jedes Gerät selbst aus ends_at bzw. remaining_ms.
create table public.timers (
  id uuid primary key default gen_random_uuid(),
  game_day_id uuid not null references public.game_days (id) on delete cascade,
  kind public.timer_kind not null,
  levels jsonb not null check (jsonb_typeof(levels) = 'array' and jsonb_array_length(levels) between 1 and 60),
  status public.timer_status not null default 'idle',
  level_index int not null default 0 check (level_index >= 0),
  ends_at timestamptz,
  remaining_ms int check (remaining_ms >= 0),
  break_ends_at timestamptz,
  fast boolean not null default false,
  auto_two_tables boolean not null default false,
  auto_final_table boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (game_day_id, kind)
);

create trigger blind_templates_touch before update on public.blind_templates for each row execute function private.touch_updated_at();
create trigger timers_touch before update on public.timers for each row execute function private.touch_updated_at();

alter table public.blind_templates enable row level security;
alter table public.timers enable row level security;
create policy blind_templates_select on public.blind_templates for select to authenticated using ((select private.is_member()));
create policy timers_select on public.timers for select to authenticated using ((select private.is_member()));
revoke all on public.blind_templates, public.timers from anon;
revoke insert, update, delete on public.blind_templates, public.timers from authenticated;

-- Live-Aktualisierung für Timer und Teilnehmer (RLS gilt auch für Realtime)
alter publication supabase_realtime add table public.timers, public.entries;

-- Vorlagen laut Spielanleitung (Stand 06.12.2026)
insert into public.blind_templates (kind, levels) values
('main', '[
  {"sb":10,"bb":20,"ante":0,"minutes":30},
  {"sb":25,"bb":50,"ante":0,"minutes":30},
  {"sb":50,"bb":100,"ante":0,"minutes":30},
  {"sb":100,"bb":200,"ante":25,"minutes":30},
  {"sb":200,"bb":400,"ante":50,"minutes":20},
  {"sb":300,"bb":600,"ante":75,"minutes":20},
  {"sb":500,"bb":1000,"ante":100,"minutes":20},
  {"sb":1000,"bb":2000,"ante":200,"minutes":20},
  {"sb":2000,"bb":4000,"ante":400,"minutes":20},
  {"sb":3000,"bb":6000,"ante":600,"minutes":20},
  {"sb":5000,"bb":10000,"ante":1000,"minutes":20}
]'),
('ll', '[
  {"sb":50,"bb":100,"ante":0,"minutes":20},
  {"sb":100,"bb":200,"ante":0,"minutes":15},
  {"sb":200,"bb":400,"ante":0,"minutes":10},
  {"sb":300,"bb":600,"ante":0,"minutes":10},
  {"sb":500,"bb":1000,"ante":0,"minutes":10},
  {"sb":1000,"bb":2000,"ante":0,"minutes":10}
]'),
('final', '[
  {"sb":10,"bb":20,"ante":0,"minutes":30},
  {"sb":25,"bb":50,"ante":0,"minutes":30},
  {"sb":50,"bb":100,"ante":0,"minutes":30},
  {"break":true,"minutes":20},
  {"sb":100,"bb":200,"ante":25,"minutes":30},
  {"sb":200,"bb":400,"ante":50,"minutes":20},
  {"sb":300,"bb":600,"ante":75,"minutes":20},
  {"sb":500,"bb":1000,"ante":100,"minutes":20},
  {"sb":1000,"bb":2000,"ante":200,"minutes":20},
  {"sb":2000,"bb":4000,"ante":400,"minutes":20},
  {"sb":3000,"bb":6000,"ante":600,"minutes":20},
  {"sb":5000,"bb":10000,"ante":1000,"minutes":20}
]');

-- Serverzeit für den Uhrenabgleich der Geräte
create or replace function public.server_now() returns timestamptz language sql stable set search_path = '' as $$ select now() $$;
revoke execute on function public.server_now() from public, anon;
grant execute on function public.server_now() to authenticated;
