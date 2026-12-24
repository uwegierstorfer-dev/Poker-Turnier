-- Freigabe neuer Konten erst nach bestätigter E-Mail-Adresse: Zeitpunkt aus auth.users im Profil spiegeln.
-- Schreiben dürfen ihn nur die Trigger und der Server (kein Column-Grant für authenticated).

alter table public.profiles add column email_confirmed_at timestamptz;
update public.profiles p set email_confirmed_at = u.email_confirmed_at from auth.users u where u.id = p.id;

create or replace function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  clean text;
begin
  clean := nullif(btrim(meta ->> 'locale'), '');
  insert into public.profiles (id, email, first_name, last_name, nickname, phone, locale, email_confirmed_at)
  values (
    new.id,
    lower(new.email),
    left(nullif(btrim(meta ->> 'first_name'), ''), 60),
    left(nullif(btrim(meta ->> 'last_name'), ''), 60),
    left(nullif(btrim(meta ->> 'nickname'), ''), 60),
    left(nullif(btrim(meta ->> 'phone'), ''), 30),
    case when clean in ('de', 'en') then clean else 'de' end,
    new.email_confirmed_at
  );
  return new;
end $$;

create or replace function private.handle_user_email_confirmed() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.profiles set email_confirmed_at = new.email_confirmed_at where id = new.id;
  return new;
end $$;

create trigger on_auth_user_email_confirmed after update of email_confirmed_at on auth.users
  for each row when (old.email_confirmed_at is distinct from new.email_confirmed_at)
  execute function private.handle_user_email_confirmed();

-- Tagesbericht: wartende Freigaben nur mit bestätigter Adresse (sonst unverändert).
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
      from public.profiles p where p.status = 'pending' and p.email_confirmed_at is not null), '[]'::jsonb)
  ) into v_result;

  return v_result;
end;
$$;
