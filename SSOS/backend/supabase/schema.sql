CREATE TABLE IF NOT EXISTS public.users (
  id text PRIMARY KEY,
  auth_user_id uuid,
  name text NOT NULL,
  email text NOT NULL UNIQUE,
  phone text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended', 'disabled')),
  role text NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS auth_user_id uuid;
ALTER TABLE public.users ALTER COLUMN email DROP NOT NULL;
ALTER TABLE public.users DROP COLUMN IF EXISTS password_hash;
ALTER TABLE public.users DROP COLUMN IF EXISTS reset_token_hash;
ALTER TABLE public.users DROP COLUMN IF EXISTS reset_token_expires;
CREATE UNIQUE INDEX IF NOT EXISTS users_auth_user_id_uidx ON public.users(auth_user_id);

CREATE TABLE IF NOT EXISTS public.emergency_contacts (
  id text PRIMARY KEY,
  user_id text NOT NULL,
  name text NOT NULL,
  phone text NOT NULL,
  relationship text NOT NULL DEFAULT 'Family',
  consent boolean NOT NULL DEFAULT true,
  consent_recorded_at timestamptz NOT NULL DEFAULT now(),
  is_primary boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, phone)
);
CREATE INDEX IF NOT EXISTS emergency_contacts_user_id_idx ON public.emergency_contacts(user_id);

CREATE TABLE IF NOT EXISTS public.sos_alerts (
  id text PRIMARY KEY,
  user_id text NOT NULL,
  latitude double precision,
  longitude double precision,
  accuracy double precision,
  map_link text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('pending', 'active', 'cancelled', 'resolved')),
  trigger text NOT NULL DEFAULT 'manual' CHECK (trigger IN ('manual', 'shake')),
  cancelled_at timestamptz,
  resolved_at timestamptz,
  location_updates jsonb NOT NULL DEFAULT '[]'::jsonb,
  live_sharing boolean NOT NULL DEFAULT false,
  notified_contacts integer NOT NULL DEFAULT 0,
  notified_contact_ids text[] NOT NULL DEFAULT '{}',
  sms_submission_status text NOT NULL DEFAULT 'pending' CHECK (sms_submission_status IN ('pending', 'submitted', 'partial', 'failed')),
  sms_delivery_status text NOT NULL DEFAULT 'pending' CHECK (sms_delivery_status IN ('pending', 'delivered', 'partial', 'failed')),
  summary jsonb NOT NULL DEFAULT '{"submitted":0,"failed":0,"delivered":0}'::jsonb,
  live_share_token text UNIQUE,
  share_label text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS sos_alerts_user_created_idx ON public.sos_alerts(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS sos_alerts_status_idx ON public.sos_alerts(status);

CREATE TABLE IF NOT EXISTS public.user_profiles (
  id text PRIMARY KEY,
  user_id text NOT NULL UNIQUE,
  address text NOT NULL DEFAULT '',
  city text NOT NULL DEFAULT '',
  state text NOT NULL DEFAULT '',
  country text NOT NULL DEFAULT '',
  postal_code text NOT NULL DEFAULT '',
  blood_group text NOT NULL DEFAULT '',
  medical_notes text NOT NULL DEFAULT '',
  emergency_notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.sos_logs (
  id text PRIMARY KEY,
  user_id text,
  alert_id text,
  action text NOT NULL DEFAULT 'sms',
  details text NOT NULL DEFAULT '',
  contact_id text,
  recipient text NOT NULL DEFAULT '',
  recipient_name text NOT NULL DEFAULT '',
  twilio_message_sid text,
  provider text NOT NULL DEFAULT 'mock',
  type text NOT NULL DEFAULT 'alert' CHECK (type IN ('alert', 'cancellation', 'reset', 'verification', 'otp', 'system')),
  status text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'sent', 'delivered', 'failed', 'undelivered', 'logged')),
  error_message text,
  sent_at timestamptz NOT NULL DEFAULT now(),
  delivered_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS sos_logs_alert_id_idx ON public.sos_logs(alert_id);
CREATE INDEX IF NOT EXISTS sos_logs_user_id_idx ON public.sos_logs(user_id);
CREATE INDEX IF NOT EXISTS sos_logs_sid_idx ON public.sos_logs(twilio_message_sid);

CREATE TABLE IF NOT EXISTS public.notifications (
  id text PRIMARY KEY,
  user_id text NOT NULL,
  alert_id text,
  type text NOT NULL DEFAULT 'sos_alert' CHECK (type IN ('sos_alert', 'cancellation', 'sms_status', 'system')),
  recipient text NOT NULL DEFAULT '',
  recipient_name text NOT NULL DEFAULT '',
  message text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'pending',
  delivery_status text NOT NULL DEFAULT 'pending',
  provider_message_id text,
  provider text NOT NULL DEFAULT '',
  error_message text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS notifications_user_created_idx ON public.notifications(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS notifications_alert_id_idx ON public.notifications(alert_id);
CREATE INDEX IF NOT EXISTS notifications_provider_message_id_idx ON public.notifications(provider_message_id);

CREATE TABLE IF NOT EXISTS public.sos_locations (
  id text PRIMARY KEY,
  user_id text NOT NULL,
  alert_id text,
  latitude double precision NOT NULL CHECK (latitude BETWEEN -90 AND 90),
  longitude double precision NOT NULL CHECK (longitude BETWEEN -180 AND 180),
  accuracy double precision CHECK (accuracy IS NULL OR accuracy >= 0),
  map_link text NOT NULL DEFAULT '',
  captured_at timestamptz NOT NULL DEFAULT now(),
  source text NOT NULL DEFAULT 'sos_alert' CHECK (source IN ('sos_alert', 'live_sharing', 'manual')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS sos_locations_user_captured_idx ON public.sos_locations(user_id, captured_at DESC);

CREATE OR REPLACE FUNCTION public.current_app_user_id()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $$
  SELECT id
  FROM public.users
  WHERE auth_user_id = auth.uid() AND status = 'active'
  LIMIT 1
$$;

CREATE OR REPLACE FUNCTION public.is_app_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.users
    WHERE auth_user_id = auth.uid() AND role = 'admin' AND status = 'active'
  )
$$;

CREATE OR REPLACE FUNCTION public.handle_confirmed_auth_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  app_user_id text;
BEGIN
  IF NOT COALESCE(NEW.is_anonymous, false)
    AND (NEW.email IS NULL OR NEW.email_confirmed_at IS NULL) THEN
    RETURN NEW;
  END IF;

  SELECT id INTO app_user_id
  FROM public.users
  WHERE NEW.email IS NOT NULL
    AND lower(email) = lower(NEW.email)
    AND (auth_user_id IS NULL OR auth_user_id = NEW.id)
  LIMIT 1
  FOR UPDATE;

  IF app_user_id IS NULL THEN
    app_user_id := NEW.id::text;
    INSERT INTO public.users (id, auth_user_id, name, email, phone)
    VALUES (
      app_user_id,
      NEW.id,
      COALESCE(
        NULLIF(NEW.raw_user_meta_data ->> 'name', ''),
        NULLIF(split_part(NEW.email, '@', 1), ''),
        'Guest'
      ),
      lower(NEW.email),
      COALESCE(NEW.raw_user_meta_data ->> 'phone', '')
    );
  ELSE
    UPDATE public.users
    SET auth_user_id = NEW.id, updated_at = now()
    WHERE id = app_user_id;
  END IF;

  INSERT INTO public.user_profiles (id, user_id)
  VALUES (gen_random_uuid()::text, app_user_id)
  ON CONFLICT (user_id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_confirmed_auth_user_created ON auth.users;
CREATE TRIGGER on_confirmed_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW
WHEN (NEW.is_anonymous = TRUE OR NEW.email_confirmed_at IS NOT NULL)
EXECUTE FUNCTION public.handle_confirmed_auth_user();

DROP TRIGGER IF EXISTS on_auth_user_confirmed ON auth.users;
CREATE TRIGGER on_auth_user_confirmed
AFTER UPDATE OF email_confirmed_at ON auth.users
FOR EACH ROW
WHEN (NEW.email_confirmed_at IS NOT NULL)
EXECUTE FUNCTION public.handle_confirmed_auth_user();

INSERT INTO public.users (id, auth_user_id, name, email, phone)
SELECT id::text, id, 'Guest', NULL, ''
FROM auth.users
WHERE is_anonymous = TRUE
ON CONFLICT (auth_user_id) DO NOTHING;

INSERT INTO public.user_profiles (id, user_id)
SELECT gen_random_uuid()::text, app_user.id
FROM public.users AS app_user
JOIN auth.users AS auth_user ON auth_user.id = app_user.auth_user_id
WHERE auth_user.is_anonymous = TRUE
ON CONFLICT (user_id) DO NOTHING;

DO $$
DECLARE
  auth_account RECORD;
  app_user_id text;
  linked_auth_user_id uuid;
BEGIN
  FOR auth_account IN
    SELECT id, email, raw_user_meta_data
    FROM auth.users
    WHERE email IS NOT NULL AND email_confirmed_at IS NOT NULL
    ORDER BY created_at, id
  LOOP
    app_user_id := NULL;
    linked_auth_user_id := NULL;

    SELECT id, auth_user_id
    INTO app_user_id, linked_auth_user_id
    FROM public.users
    WHERE auth_user_id = auth_account.id
    LIMIT 1
    FOR UPDATE;

    IF app_user_id IS NULL THEN
      SELECT id, auth_user_id
      INTO app_user_id, linked_auth_user_id
      FROM public.users
      WHERE lower(email) = lower(auth_account.email)
      ORDER BY CASE WHEN auth_user_id = auth_account.id THEN 0 ELSE 1 END, created_at, id
      LIMIT 1
      FOR UPDATE;
    END IF;

    IF app_user_id IS NOT NULL THEN
      IF linked_auth_user_id IS NULL THEN
        UPDATE public.users
        SET auth_user_id = auth_account.id, updated_at = now()
        WHERE id = app_user_id;
      ELSIF linked_auth_user_id <> auth_account.id THEN
        app_user_id := NULL;
      END IF;
    ELSE
      app_user_id := NULL;
      INSERT INTO public.users (id, auth_user_id, name, email, phone)
      VALUES (
        auth_account.id::text,
        auth_account.id,
        COALESCE(NULLIF(auth_account.raw_user_meta_data ->> 'name', ''), split_part(auth_account.email, '@', 1)),
        lower(auth_account.email),
        COALESCE(auth_account.raw_user_meta_data ->> 'phone', '')
      )
      ON CONFLICT DO NOTHING
      RETURNING id INTO app_user_id;
    END IF;

    IF app_user_id IS NOT NULL THEN
      INSERT INTO public.user_profiles (id, user_id)
      VALUES (gen_random_uuid()::text, app_user_id)
      ON CONFLICT (user_id) DO NOTHING;
    END IF;
  END LOOP;
END;
$$;

CREATE OR REPLACE FUNCTION public.prevent_user_privilege_escalation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF current_user NOT IN ('postgres', 'service_role')
    AND (NEW.role IS DISTINCT FROM OLD.role OR NEW.status IS DISTINCT FROM OLD.status)
    AND NOT public.is_app_admin() THEN
    RAISE EXCEPTION 'Only an administrator can change account role or status.'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS prevent_user_privilege_escalation ON public.users;
CREATE TRIGGER prevent_user_privilege_escalation
BEFORE UPDATE ON public.users
FOR EACH ROW
EXECUTE FUNCTION public.prevent_user_privilege_escalation();

ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.emergency_contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sos_alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sos_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sos_locations ENABLE ROW LEVEL SECURITY;

GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT ON public.users TO authenticated;
GRANT UPDATE (name, phone, updated_at) ON public.users TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON
  public.emergency_contacts, public.sos_alerts, public.user_profiles,
  public.sos_logs, public.notifications, public.sos_locations
TO authenticated;

DROP POLICY IF EXISTS users_read_own_or_admin ON public.users;
CREATE POLICY users_read_own_or_admin ON public.users
FOR SELECT TO authenticated
USING ((auth_user_id = auth.uid() AND status = 'active') OR public.is_app_admin());

DROP POLICY IF EXISTS users_update_own_or_admin ON public.users;
CREATE POLICY users_update_own_or_admin ON public.users
FOR UPDATE TO authenticated
USING ((auth_user_id = auth.uid() AND status = 'active') OR public.is_app_admin())
WITH CHECK ((auth_user_id = auth.uid() AND status = 'active') OR public.is_app_admin());

DO $$
DECLARE
  table_name text;
BEGIN
  FOREACH table_name IN ARRAY ARRAY[
    'emergency_contacts', 'sos_alerts', 'user_profiles',
    'sos_logs', 'notifications', 'sos_locations'
  ]
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS owner_or_admin_all ON public.%I', table_name);
    EXECUTE format(
      'CREATE POLICY owner_or_admin_all ON public.%I FOR ALL TO authenticated USING (user_id = public.current_app_user_id() OR public.is_app_admin()) WITH CHECK (user_id = public.current_app_user_id() OR public.is_app_admin())',
      table_name
    );
  END LOOP;
END;
$$;

CREATE OR REPLACE FUNCTION public.check_app_schema()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT to_regclass('public.users') IS NOT NULL
    AND to_regclass('public.emergency_contacts') IS NOT NULL
    AND to_regclass('public.sos_alerts') IS NOT NULL
    AND to_regclass('public.sos_locations') IS NOT NULL
    AND to_regclass('public.notifications') IS NOT NULL
    AND to_regclass('public.user_profiles') IS NOT NULL
    AND to_regclass('public.sos_logs') IS NOT NULL
    AND to_regprocedure('public.get_public_shared_alert(text)') IS NOT NULL
    AND to_regprocedure('public.update_sms_status(text,text,text,text)') IS NOT NULL
    AND EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'users'
        AND column_name = 'auth_user_id'
    )
$$;

CREATE OR REPLACE FUNCTION public.alerts_by_day()
RETURNS TABLE(date text, count integer)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT to_char(date_trunc('day', created_at), 'YYYY-MM-DD'), count(*)::integer
  FROM public.sos_alerts
  GROUP BY date_trunc('day', created_at)
  ORDER BY date_trunc('day', created_at) ASC
  LIMIT 14
$$;

CREATE OR REPLACE FUNCTION public.get_public_shared_alert(p_token text)
RETURNS TABLE(
  id text,
  status text,
  share_label text,
  latitude double precision,
  longitude double precision,
  accuracy double precision,
  map_link text,
  location_updates jsonb,
  updated_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT a.id, a.status, a.share_label, a.latitude, a.longitude, a.accuracy,
         a.map_link, a.location_updates, a.updated_at
  FROM public.sos_alerts AS a
  WHERE a.live_share_token = p_token
    AND a.status = 'active'
$$;

CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC, anon, authenticated;
CREATE TABLE IF NOT EXISTS private.callback_secrets (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  status_callback_token text NOT NULL
);
REVOKE ALL ON private.callback_secrets FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.update_sms_status(
  p_callback_token text,
  p_sid text,
  p_status text,
  p_error_message text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private
AS $$
DECLARE
  log_row public.sos_logs%ROWTYPE;
  submitted_count integer;
  failed_count integer;
  delivered_count integer;
  current_rank integer;
  next_rank integer;
BEGIN
  IF p_callback_token IS NULL OR NOT EXISTS (
    SELECT 1 FROM private.callback_secrets
    WHERE singleton AND status_callback_token = p_callback_token
  ) THEN
    RAISE EXCEPTION 'Invalid callback token.' USING ERRCODE = '42501';
  END IF;

  IF p_status NOT IN ('queued', 'sent', 'delivered', 'failed', 'undelivered') THEN
    RAISE EXCEPTION 'Unsupported message status.';
  END IF;

  SELECT * INTO log_row
  FROM public.sos_logs
  WHERE twilio_message_sid = p_sid
  LIMIT 1
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('result', 'unknown');
  END IF;

  current_rank := CASE log_row.status
    WHEN 'queued' THEN 0 WHEN 'sent' THEN 1 WHEN 'undelivered' THEN 2
    WHEN 'failed' THEN 2 WHEN 'delivered' THEN 3 ELSE -1 END;
  next_rank := CASE p_status
    WHEN 'queued' THEN 0 WHEN 'sent' THEN 1 WHEN 'undelivered' THEN 2
    WHEN 'failed' THEN 2 WHEN 'delivered' THEN 3 ELSE -1 END;

  IF next_rank >= current_rank OR p_status IN ('failed', 'undelivered') THEN
    UPDATE public.sos_logs
    SET status = p_status,
        delivered_at = CASE WHEN p_status = 'delivered' THEN COALESCE(delivered_at, now()) ELSE delivered_at END,
        error_message = CASE WHEN p_status IN ('failed', 'undelivered') THEN p_error_message ELSE error_message END,
        updated_at = now()
    WHERE id = log_row.id;

    UPDATE public.notifications
    SET status = p_status,
        delivery_status = p_status,
        error_message = CASE WHEN p_status IN ('failed', 'undelivered') THEN p_error_message ELSE error_message END,
        updated_at = now()
    WHERE provider_message_id = p_sid;

    IF log_row.alert_id IS NOT NULL THEN
      SELECT
        count(*) FILTER (WHERE status IN ('queued', 'sent', 'delivered'))::integer,
        count(*) FILTER (WHERE status IN ('failed', 'undelivered'))::integer,
        count(*) FILTER (WHERE status = 'delivered')::integer
      INTO submitted_count, failed_count, delivered_count
      FROM public.sos_logs
      WHERE alert_id = log_row.alert_id;

      UPDATE public.sos_alerts
      SET summary = jsonb_build_object(
            'submitted', submitted_count,
            'failed', failed_count,
            'delivered', delivered_count
          ),
          sms_delivery_status = CASE
            WHEN delivered_count = submitted_count AND submitted_count > 0 THEN 'delivered'
            WHEN delivered_count > 0 THEN 'partial'
            WHEN failed_count > 0 THEN 'failed'
            ELSE 'pending'
          END,
          updated_at = now()
      WHERE id = log_row.alert_id;
    END IF;
  END IF;

  RETURN jsonb_build_object('result', 'updated', 'alert_id', log_row.alert_id);
END;
$$;

GRANT EXECUTE ON FUNCTION public.check_app_schema() TO anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.current_app_user_id() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.is_app_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.current_app_user_id() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_app_admin() TO authenticated;
REVOKE EXECUTE ON FUNCTION public.handle_confirmed_auth_user() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.prevent_user_privilege_escalation() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.alerts_by_day() TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_public_shared_alert(text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.update_sms_status(text, text, text, text) TO anon, authenticated;

NOTIFY pgrst, 'reload schema';

CREATE OR REPLACE FUNCTION public.handle_confirmed_auth_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  app_user_id text;
BEGIN
  -- Ignore unconfirmed permanent accounts
  IF NOT COALESCE(NEW.is_anonymous, false)
    AND (NEW.email IS NULL OR NEW.email_confirmed_at IS NULL) THEN
    RETURN NEW;
  END IF;

  -- First find an account already linked to this Auth user
  SELECT id INTO app_user_id
  FROM public.users
  WHERE auth_user_id = NEW.id
  LIMIT 1
  FOR UPDATE;

  -- Check whether an anonymous application account already exists
  IF app_user_id IS NULL THEN
    SELECT id INTO app_user_id
    FROM public.users
    WHERE id = NEW.id::text
    LIMIT 1
    FOR UPDATE;
  END IF;

  -- Otherwise, find an existing unlinked account by email
  IF app_user_id IS NULL AND NEW.email IS NOT NULL THEN
    SELECT id INTO app_user_id
    FROM public.users
    WHERE lower(email) = lower(NEW.email)
      AND auth_user_id IS NULL
    ORDER BY created_at, id
    LIMIT 1
    FOR UPDATE;
  END IF;

  IF app_user_id IS NULL THEN
    app_user_id := NEW.id::text;

    INSERT INTO public.users (
      id, auth_user_id, name, email, phone
    )
    VALUES (
      app_user_id,
      NEW.id,
      COALESCE(
        NULLIF(NEW.raw_user_meta_data ->> 'name', ''),
        NULLIF(split_part(NEW.email, '@', 1), ''),
        'Guest'
      ),
      lower(NEW.email),
      COALESCE(NEW.raw_user_meta_data ->> 'phone', '')
    );
  ELSE
    UPDATE public.users
    SET auth_user_id = NEW.id,
        email = COALESCE(lower(NEW.email), email),
        updated_at = now()
    WHERE id = app_user_id;
  END IF;

  INSERT INTO public.user_profiles (id, user_id)
  VALUES (gen_random_uuid()::text, app_user_id)
  ON CONFLICT (user_id) DO NOTHING;

  RETURN NEW;
END;
$$;
