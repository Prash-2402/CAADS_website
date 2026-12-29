-- ============================================================
-- Migration 011: Security hardening
-- Run AFTER 010, and after deploying the matching frontend code.
-- Safe to run more than once.
--
-- The anon key is public, so anyone can call the database API directly.
-- Everything here must therefore hold without help from the app.
-- ============================================================

-- ------------------------------------------------------------
-- 1. Signup always creates a student.
--    Migration 008 trusted raw_user_meta_data.assigned_role, which the
--    person signing up controls: anybody could register as an admin.
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, reg_no, role, is_staff)
  VALUES (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', ''),
    nullif(upper(trim(new.raw_user_meta_data->>'reg_no')), ''),
    'student',
    false
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN new;
END;
$$;

-- ------------------------------------------------------------
-- 2. profiles: no public read; users cannot change role/is_staff/reg_no.
--    The public badge page reads through the server (service role).
-- ------------------------------------------------------------
DROP POLICY IF EXISTS "profiles: public read for badge" ON public.profiles;

DROP POLICY IF EXISTS "profiles: users update own" ON public.profiles;
CREATE POLICY "profiles: users update own"
  ON public.profiles FOR UPDATE
  USING (id = auth.uid()) WITH CHECK (id = auth.uid());

CREATE OR REPLACE FUNCTION public.guard_profile_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  -- auth.uid() is null for the service role and the SQL editor.
  IF auth.uid() IS NOT NULL AND NOT is_admin() AND (
       new.id       IS DISTINCT FROM old.id
    OR new.role     IS DISTINCT FROM old.role
    OR new.is_staff IS DISTINCT FROM old.is_staff
    OR new.reg_no   IS DISTINCT FROM old.reg_no
  ) THEN
    RAISE EXCEPTION 'Only an admin can change role, staff status or register number'
      USING ERRCODE = '42501';
  END IF;
  RETURN new;
END;
$$;
DROP TRIGGER IF EXISTS guard_profile_update ON public.profiles;
CREATE TRIGGER guard_profile_update BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.guard_profile_update();

-- ------------------------------------------------------------
-- 3. volunteer_assignments: a volunteer may only answer or complete.
-- ------------------------------------------------------------
DROP POLICY IF EXISTS "volunteer_assignments: users update own status" ON public.volunteer_assignments;
CREATE POLICY "volunteer_assignments: users update own status"
  ON public.volunteer_assignments FOR UPDATE
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE OR REPLACE FUNCTION public.guard_assignment_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL OR is_leader() THEN
    RETURN new;
  END IF;
  IF (to_jsonb(new) - 'status' - 'updated_at') IS DISTINCT FROM (to_jsonb(old) - 'status' - 'updated_at') THEN
    RAISE EXCEPTION 'Volunteers can only change the status of an assignment' USING ERRCODE = '42501';
  END IF;
  IF new.status IS DISTINCT FROM old.status AND (
       old.status::text = 'completed'
    OR new.status::text = 'invited'
    OR (new.status::text = 'completed' AND old.status::text <> 'accepted')
  ) THEN
    RAISE EXCEPTION 'That status change is not allowed' USING ERRCODE = '42501';
  END IF;
  RETURN new;
END;
$$;
DROP TRIGGER IF EXISTS guard_assignment_update ON public.volunteer_assignments;
CREATE TRIGGER guard_assignment_update BEFORE UPDATE ON public.volunteer_assignments
  FOR EACH ROW EXECUTE FUNCTION public.guard_assignment_update();

-- ------------------------------------------------------------
-- 4. events: invited volunteers can see their own event, even as a draft.
--    (budget, requirements and qr_secret are blocked by the grants below.)
-- ------------------------------------------------------------
DROP POLICY IF EXISTS "events: assigned volunteers read" ON public.events;
CREATE POLICY "events: assigned volunteers read"
  ON public.events FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM public.volunteer_assignments va
    WHERE va.event_id = events.id AND va.user_id = auth.uid()
  ));

-- ------------------------------------------------------------
-- 5. event_registrations: only public events that have not passed.
-- ------------------------------------------------------------
DROP POLICY IF EXISTS "event_registrations: users insert own" ON public.event_registrations;
CREATE POLICY "event_registrations: users insert own"
  ON public.event_registrations FOR INSERT
  WITH CHECK (
    user_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.events_public e
      WHERE e.id = event_id
        AND e.date >= (now() AT TIME ZONE 'Asia/Kolkata')::date
    )
  );

-- ------------------------------------------------------------
-- 6. attendance: users may only file a pending self-claim.
--    QR and badge check-ins are written by the server after it has
--    verified the secret. Leaders manage everything.
-- ------------------------------------------------------------
DROP POLICY IF EXISTS "attendance: users insert own" ON public.attendance;
CREATE POLICY "attendance: users insert own"
  ON public.attendance FOR INSERT
  WITH CHECK (
    user_id = auth.uid()
    AND status = 'pending'
    AND method = 'self_claim'
    AND scanned_by IS NULL
    AND EXISTS (
      SELECT 1 FROM public.event_registrations r
      WHERE r.event_id = attendance.event_id AND r.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "attendance: staff insert for others" ON public.attendance;
DROP POLICY IF EXISTS "attendance: leaders insert" ON public.attendance;
CREATE POLICY "attendance: leaders insert"
  ON public.attendance FOR INSERT WITH CHECK (is_leader());
DROP POLICY IF EXISTS "attendance: leaders delete" ON public.attendance;
CREATE POLICY "attendance: leaders delete"
  ON public.attendance FOR DELETE USING (is_leader());

-- ------------------------------------------------------------
-- 7. yellow_forms: users may only file a pending request for an event
--    they registered for or were assigned to.
-- ------------------------------------------------------------
DROP POLICY IF EXISTS "yellow_forms: users insert own" ON public.yellow_forms;
CREATE POLICY "yellow_forms: users insert own"
  ON public.yellow_forms FOR INSERT
  WITH CHECK (
    user_id = auth.uid()
    AND status = 'pending'
    AND approved_by IS NULL
    AND (
      EXISTS (SELECT 1 FROM public.event_registrations r
              WHERE r.event_id = yellow_forms.event_id AND r.user_id = auth.uid())
      OR EXISTS (SELECT 1 FROM public.volunteer_assignments va
              WHERE va.event_id = yellow_forms.event_id AND va.user_id = auth.uid()
                AND va.status::text IN ('accepted', 'completed'))
    )
  );
DROP POLICY IF EXISTS "yellow_forms: leaders insert" ON public.yellow_forms;
CREATE POLICY "yellow_forms: leaders insert"
  ON public.yellow_forms FOR INSERT WITH CHECK (is_leader());
DROP POLICY IF EXISTS "yellow_forms: leaders delete" ON public.yellow_forms;
CREATE POLICY "yellow_forms: leaders delete"
  ON public.yellow_forms FOR DELETE USING (is_leader());

-- ------------------------------------------------------------
-- 8. reviews / contact / grievances / settings
-- ------------------------------------------------------------
DROP POLICY IF EXISTS "Anyone can insert reviews" ON public.reviews;
DROP POLICY IF EXISTS "reviews: users insert own" ON public.reviews;
CREATE POLICY "reviews: users insert own"
  ON public.reviews FOR INSERT WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "Anyone can insert contact messages" ON public.contact_messages;
CREATE POLICY "Anyone can insert contact messages"
  ON public.contact_messages FOR INSERT
  WITH CHECK (char_length(name) <= 100 AND char_length(email) <= 254 AND char_length(message) <= 5000);

DROP POLICY IF EXISTS "grievances: users insert own" ON public.grievances;
CREATE POLICY "grievances: users insert own"
  ON public.grievances FOR INSERT WITH CHECK (user_id = auth.uid() AND status = 'open');

-- Site settings are admin-only in the app, so make them admin-only here too.
DROP POLICY IF EXISTS "Anyone can read site_settings" ON public.site_settings;
CREATE POLICY "Anyone can read site_settings" ON public.site_settings FOR SELECT USING (true);
DROP POLICY IF EXISTS "Leaders can update site_settings" ON public.site_settings;
DROP POLICY IF EXISTS "Leaders can insert site_settings" ON public.site_settings;
DROP POLICY IF EXISTS "site_settings: admin update" ON public.site_settings;
CREATE POLICY "site_settings: admin update"
  ON public.site_settings FOR UPDATE USING (is_admin()) WITH CHECK (is_admin());
DROP POLICY IF EXISTS "site_settings: admin insert" ON public.site_settings;
CREATE POLICY "site_settings: admin insert"
  ON public.site_settings FOR INSERT WITH CHECK (is_admin());

-- ------------------------------------------------------------
-- 9. Grants. RLS filters rows, not columns, and does not protect views:
--    events_public runs as its owner, so with Supabase's default grants
--    anonymous visitors could UPDATE and DELETE events through it.
-- ------------------------------------------------------------
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon, authenticated;

GRANT SELECT ON public.events_public, public.site_settings TO anon, authenticated;
GRANT INSERT ON public.contact_messages TO anon, authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON
  public.profiles, public.event_registrations, public.volunteer_assignments,
  public.attendance, public.yellow_forms, public.meetings, public.meeting_attendance,
  public.meeting_minutes, public.grievances, public.documents
  TO authenticated;
GRANT SELECT, INSERT ON public.reviews TO authenticated;
GRANT SELECT ON public.contact_messages, public.mail_log TO authenticated;
GRANT INSERT, UPDATE ON public.site_settings TO authenticated;

-- budget, requirements and qr_secret are deliberately missing: only the
-- server can read them, after it has checked the caller is a leader.
GRANT SELECT (id, title, date, time, speaker, description, venue, poster_url,
              is_public, created_by, created_at, updated_at)
  ON public.events TO authenticated;
GRANT INSERT, UPDATE, DELETE ON public.events TO authenticated;

GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
