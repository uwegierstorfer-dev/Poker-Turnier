-- Tagesbericht für den n8n-Keep-alive: fehlgeschlagene Anmeldungen protokollieren und eine Berichtsfunktion,
-- die nur der Server bzw. n8n mit dem Secret Key aufrufen darf.

-- Fehlgeschlagene Anmeldungen (Supabase speichert sie nicht in der Datenbank). Schreibt nur der Server.
-- Einträge älter als 30 Tage löscht public.daily_report() (Datenschutz: Speicherbegrenzung).
create table public.login_failures (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  email text not null check (char_length(email) <= 320),
  reason text not null check (reason in ('invalid_credentials', 'not_confirmed', 'blocked', 'rate_limit', 'other'))
);
create index login_failures_at_idx on public.login_failures (at desc);
alter table public.login_failures enable row level security;
comment on table public.login_failures is 'Bewusst ohne Policies: nur der Server mit Secret Key schreibt, nur daily_report() liest. Aufbewahrung 30 Tage.';

-- Bericht über die letzten p_hours Stunden (24 = Tagesbericht, 168 = Wochenübersicht).
-- Anmeldungen und Passwort-Resets kommen aus auth.users (letzter Zeitpunkt je Benutzer).
create or replace function public.daily_report(p_hours integer default 24)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_since timestamptz := now() - make_interval(hours => greatest(1, least(p_hours, 24 * 31)));
  v_result jsonb;
begin
  delete from public.login_failures where at < now() - interval '30 days';

  select jsonb_build_object(
    'since', v_since,
    'generated_at', now(),
    'users_total', (select count(*) from auth.users),
    'members_active', (select count(*) from public.profiles where status = 'active'),
    'logins', coalesce((
      select jsonb_agg(jsonb_build_object('name', coalesce(p.nickname, u.email), 'email', u.email, 'at', u.last_sign_in_at)
                       order by u.last_sign_in_at desc)
      from auth.users u left join public.profiles p on p.id = u.id
      where u.last_sign_in_at >= v_since), '[]'::jsonb),
    'failures', coalesce((
      select jsonb_agg(f order by f.attempts desc, f.last_at desc)
      from (
        select lf.email, p.nickname as name, count(*) as attempts, max(lf.at) as last_at,
               array_agg(distinct lf.reason) as reasons
        from public.login_failures lf left join public.profiles p on p.email = lf.email
        where lf.at >= v_since
        group by lf.email, p.nickname
      ) f), '[]'::jsonb),
    'password_resets', coalesce((
      select jsonb_agg(jsonb_build_object('name', coalesce(p.nickname, u.email), 'email', u.email, 'at', u.recovery_sent_at)
                       order by u.recovery_sent_at desc)
      from auth.users u left join public.profiles p on p.id = u.id
      where u.recovery_sent_at >= v_since), '[]'::jsonb),
    'pending_approvals', coalesce((
      select jsonb_agg(jsonb_build_object('name', coalesce(p.nickname, p.email), 'email', p.email, 'since', p.created_at)
                       order by p.created_at)
      from public.profiles p where p.status = 'pending'), '[]'::jsonb)
  ) into v_result;

  return v_result;
end;
$$;

revoke all on function public.daily_report(integer) from public, anon, authenticated;
grant execute on function public.daily_report(integer) to service_role;
comment on function public.daily_report(integer) is 'Tages-/Wochenbericht für n8n (nur Secret Key). Löscht Fehlversuche älter als 30 Tage.';
