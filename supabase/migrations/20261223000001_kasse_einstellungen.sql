-- Kasse: Werte je Zyklus, Ausgaben und Finaltopf-Verzicht je Spieltag. Nur Admins (aal2) lesen, geschrieben wird nur serverseitig.

create table public.cycle_cash (
  cycle_id uuid primary key references public.cycles (id) on delete cascade,
  buy_in int not null default 20 check (buy_in between 0 and 1000),
  final_fee int not null default 5 check (final_fee between 0 and 1000),
  rebuy_fee int not null default 20 check (rebuy_fee between 0 and 1000),
  wildcard_fee int not null default 10 check (wildcard_fee between 0 and 1000),
  default_expenses int not null default 0 check (default_expenses between 0 and 100000),
  payout_1 int not null default 35 check (payout_1 between 0 and 100),
  payout_2 int not null default 30 check (payout_2 between 0 and 100),
  payout_3 int not null default 20 check (payout_3 between 0 and 100),
  payout_4 int not null default 15 check (payout_4 between 0 and 100),
  updated_at timestamptz not null default now(),
  constraint cycle_cash_payout_sum check (payout_1 + payout_2 + payout_3 + payout_4 = 100)
);

create table public.game_day_cash (
  game_day_id uuid primary key references public.game_days (id) on delete cascade,
  expenses int not null default 0 check (expenses between 0 and 100000),
  expenses_note text check (char_length(expenses_note) <= 300),
  final_pot_waived boolean not null default false,
  waive_reason text check (char_length(waive_reason) <= 300),
  updated_at timestamptz not null default now(),
  constraint game_day_cash_reason check (not final_pot_waived or coalesce(btrim(waive_reason), '') <> '')
);

create trigger cycle_cash_touch before update on public.cycle_cash for each row execute function private.touch_updated_at();
create trigger game_day_cash_touch before update on public.game_day_cash for each row execute function private.touch_updated_at();

alter table public.cycle_cash enable row level security;
alter table public.game_day_cash enable row level security;
create policy cycle_cash_select on public.cycle_cash for select to authenticated using ((select private.is_admin()));
create policy game_day_cash_select on public.game_day_cash for select to authenticated using ((select private.is_admin()));
revoke all on public.cycle_cash, public.game_day_cash from anon;
revoke insert, update, delete on public.cycle_cash, public.game_day_cash from authenticated;

-- Auswertung nur für die letzten vier Zyklen; ältere bleiben ohne Zeile und damit ohne Kasse.
insert into public.cycle_cash (cycle_id)
select id from public.cycles order by number desc limit 4;
