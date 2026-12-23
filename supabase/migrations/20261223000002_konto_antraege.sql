-- Anträge auf Datenauskunft und Kontolöschung: Mitglied stellt, Admin entscheidet mit Begründung.
-- Lesen: eigene Anträge und Admins (aal2); geschrieben wird nur serverseitig. Mit dem Konto verschwinden auch die Anträge.

create table public.account_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('export', 'delete')),
  status text not null default 'open' check (status in ('open', 'approved', 'rejected', 'withdrawn')),
  reason text check (char_length(reason) <= 500),
  decision_reason text check (char_length(decision_reason) <= 500),
  decided_by uuid references public.profiles (id) on delete set null,
  decided_at timestamptz,
  created_at timestamptz not null default now(),
  constraint account_requests_decision check (
    status not in ('approved', 'rejected') or (decided_at is not null and coalesce(btrim(decision_reason), '') <> '')
  )
);

create unique index account_requests_one_open on public.account_requests (user_id, kind) where status = 'open';
create index account_requests_user on public.account_requests (user_id, created_at desc);
create index account_requests_decided_by on public.account_requests (decided_by);

alter table public.account_requests enable row level security;
create policy account_requests_select on public.account_requests for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_admin()));
revoke all on public.account_requests from anon;
revoke insert, update, delete on public.account_requests from authenticated;
