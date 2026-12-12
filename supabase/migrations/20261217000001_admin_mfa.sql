-- Zwei-Faktor für Admins: Admin-Leserechte in der Datenbank gelten nur in Sitzungen mit bestätigtem zweitem Faktor
-- (JWT-Claim aal = aal2). Die App prüft das zusätzlich in requireAdmin; Admin-Aktionen laufen dort mit dem Secret Key.
create or replace function private.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(private.my_role() in ('admin', 'superadmin'), false)
     and coalesce((select auth.jwt() ->> 'aal'), '') = 'aal2'
$$;

create or replace function private.is_superadmin() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(private.my_role() = 'superadmin', false)
     and coalesce((select auth.jwt() ->> 'aal'), '') = 'aal2'
$$;
