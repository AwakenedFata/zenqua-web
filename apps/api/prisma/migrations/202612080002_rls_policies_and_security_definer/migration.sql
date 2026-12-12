-- ZenQua Migration 0002: Least-Privilege Grants, ENABLE + FORCE ROW LEVEL SECURITY,
-- Fail-Closed Transaction-Scoped Bootstrap Policies, and Audited SECURITY DEFINER Functions
-- Implements Approved DEC-013 & DEC-019. Executed by migration role (zenqua_migrator).

-- =============================================================================
-- 1. Ensure zero default or existing grants for PUBLIC, anon, authenticated
--    Target explicitly owned ZenQua tables/objects rather than blanket
--    `ALL FUNCTIONS IN SCHEMA public`, because managed Supabase PostgreSQL 17
--    installs system event-trigger functions (e.g. `public.rls_auto_enable`)
--    owned by `postgres` that `zenqua_migrator` cannot REVOKE (Risk S-03).
-- =============================================================================
REVOKE ALL PRIVILEGES ON TABLE
  public.profiles,
  public.households,
  public.household_members,
  public.household_invitations,
  public.water_meters,
  public.meter_readings,
  public.consumption_goals,
  public.alerts,
  public.recommendations,
  public.chat_sessions,
  public.chat_messages,
  public.ai_usage_logs,
  public.audit_logs
FROM PUBLIC, anon, authenticated;

DO $$
DECLARE
  v_seq record;
BEGIN
  IF to_regclass('public._prisma_migrations') IS NOT NULL THEN
    EXECUTE 'REVOKE ALL PRIVILEGES ON TABLE public._prisma_migrations FROM PUBLIC, anon, authenticated';
  END IF;
  FOR v_seq IN
    SELECT c.relname
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relkind = 'S'
      AND pg_get_userbyid(c.relowner) = current_user
  LOOP
    EXECUTE format('REVOKE ALL PRIVILEGES ON SEQUENCE public.%I FROM PUBLIC, anon, authenticated', v_seq.relname);
    EXECUTE format('GRANT USAGE, SELECT ON SEQUENCE public.%I TO zenqua_app_runtime', v_seq.relname);
  END LOOP;
END
$$;

-- Narrow least-privilege DML grants for non-owner NOBYPASSRLS runtime role (zenqua_app_runtime)
-- Zero DDL privileges; audit_logs is strictly append-only (SELECT + INSERT only).
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
  public.profiles,
  public.households,
  public.household_members,
  public.household_invitations,
  public.water_meters,
  public.meter_readings,
  public.consumption_goals,
  public.alerts,
  public.recommendations,
  public.chat_sessions,
  public.chat_messages,
  public.ai_usage_logs
TO zenqua_app_runtime;

GRANT SELECT, INSERT ON TABLE public.audit_logs TO zenqua_app_runtime;

-- =============================================================================
-- 2. Context-Accessor & Anti-Recursion Predicate Helpers (SET search_path = pg_catalog, public)
-- =============================================================================
CREATE OR REPLACE FUNCTION public.app_current_user_id()
RETURNS uuid
LANGUAGE sql
STABLE
SET search_path = pg_catalog, public
AS $$
  SELECT NULLIF(current_setting('app.current_user_id', true), '')::uuid;
$$;

CREATE OR REPLACE FUNCTION public.app_current_household_id()
RETURNS uuid
LANGUAGE sql
STABLE
SET search_path = pg_catalog, public
AS $$
  SELECT NULLIF(current_setting('app.current_household_id', true), '')::uuid;
$$;

CREATE OR REPLACE FUNCTION public.app_user_has_active_membership(p_household_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT p_household_id IS NOT NULL
     AND public.app_current_user_id() IS NOT NULL
     AND EXISTS (
       SELECT 1
       FROM public.household_members hm
       WHERE hm.household_id = p_household_id
         AND hm.user_id = public.app_current_user_id()
         AND hm.status = 'ACTIVE'
     );
$$;

CREATE OR REPLACE FUNCTION public.app_is_active_household_owner(p_household_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT p_household_id IS NOT NULL
     AND p_household_id = public.app_current_household_id()
     AND public.app_current_user_id() IS NOT NULL
     AND EXISTS (
       SELECT 1
       FROM public.household_members hm
       WHERE hm.household_id = p_household_id
         AND hm.user_id = public.app_current_user_id()
         AND hm.role = 'OWNER'
         AND hm.status = 'ACTIVE'
     );
$$;

CREATE OR REPLACE FUNCTION public.app_is_active_co_member(p_target_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT p_target_user_id IS NOT NULL
     AND public.app_current_household_id() IS NOT NULL
     AND public.app_current_user_id() IS NOT NULL
     AND EXISTS (
       SELECT 1
       FROM public.household_members self_hm
       WHERE self_hm.household_id = public.app_current_household_id()
         AND self_hm.user_id = public.app_current_user_id()
         AND self_hm.status = 'ACTIVE'
     )
     AND EXISTS (
       SELECT 1
       FROM public.household_members target_hm
       WHERE target_hm.household_id = public.app_current_household_id()
         AND target_hm.user_id = p_target_user_id
         AND target_hm.status = 'ACTIVE'
     );
$$;

-- =============================================================================
-- 3. Audited Non-Bootstrap SECURITY DEFINER Functions (DEC-019 Paths 1 & 2)
-- =============================================================================
CREATE OR REPLACE FUNCTION public.create_household_with_owner(
  p_name text,
  p_timezone text DEFAULT 'Asia/Jakarta',
  p_request_id text DEFAULT 'unknown'
)
RETURNS public.households
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_user_id uuid := public.app_current_user_id();
  v_household public.households;
  v_now timestamptz := now();
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'MISSING_USER_CONTEXT' USING ERRCODE = '42501';
  END IF;

  INSERT INTO public.households (id, name, timezone, created_by_user_id, created_at, updated_at)
  VALUES (gen_random_uuid(), btrim(p_name), btrim(p_timezone), v_user_id, v_now, v_now)
  RETURNING * INTO v_household;

  INSERT INTO public.household_members (id, household_id, user_id, role, status, joined_at, updated_at)
  VALUES (gen_random_uuid(), v_household.id, v_user_id, 'OWNER', 'ACTIVE', v_now, v_now);

  INSERT INTO public.audit_logs (id, household_id, actor_user_id, action, entity_type, entity_id, request_id, metadata, created_at)
  VALUES (
    gen_random_uuid(),
    v_household.id,
    v_user_id,
    'HOUSEHOLD_CREATED',
    'household',
    v_household.id::text,
    COALESCE(NULLIF(p_request_id, ''), 'unknown'),
    jsonb_build_object('name', v_household.name, 'timezone', v_household.timezone),
    v_now
  );

  RETURN v_household;
END;
$$;

CREATE OR REPLACE FUNCTION public.accept_household_invitation(
  p_token_hash text,
  p_request_id text DEFAULT 'unknown'
)
RETURNS TABLE (
  membership_id uuid,
  household_id uuid,
  role "HouseholdRole"
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_user_id uuid := public.app_current_user_id();
  v_inv public.household_invitations;
  v_existing public.household_members;
  v_membership_id uuid;
  v_now timestamptz := now();
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'MISSING_USER_CONTEXT' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_inv
  FROM public.household_invitations hi
  WHERE hi.token_hash = p_token_hash
    AND hi.status = 'PENDING'
    AND hi.expires_at > v_now
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'INVITATION_INVALID_OR_EXPIRED' USING ERRCODE = 'P0002';
  END IF;

  SELECT * INTO v_existing
  FROM public.household_members hm
  WHERE hm.household_id = v_inv.household_id
    AND hm.user_id = v_user_id;

  IF FOUND AND v_existing.status = 'ACTIVE' THEN
    RAISE EXCEPTION 'ALREADY_HOUSEHOLD_MEMBER' USING ERRCODE = '23505';
  END IF;

  UPDATE public.household_invitations
  SET status = 'ACCEPTED',
      accepted_by_user_id = v_user_id,
      accepted_at = v_now,
      updated_at = v_now
  WHERE id = v_inv.id;

  IF FOUND AND v_existing.id IS NOT NULL THEN
    UPDATE public.household_members
    SET role = v_inv.role,
        status = 'ACTIVE',
        joined_at = v_now,
        updated_at = v_now
    WHERE id = v_existing.id
    RETURNING id INTO v_membership_id;
  ELSE
    INSERT INTO public.household_members (id, household_id, user_id, role, status, joined_at, updated_at)
    VALUES (gen_random_uuid(), v_inv.household_id, v_user_id, v_inv.role, 'ACTIVE', v_now, v_now)
    RETURNING id INTO v_membership_id;
  END IF;

  INSERT INTO public.audit_logs (id, household_id, actor_user_id, action, entity_type, entity_id, request_id, metadata, created_at)
  VALUES (
    gen_random_uuid(),
    v_inv.household_id,
    v_user_id,
    'INVITATION_ACCEPTED',
    'household_invitation',
    v_inv.id::text,
    COALESCE(NULLIF(p_request_id, ''), 'unknown'),
    jsonb_build_object('assignedRole', v_inv.role::text, 'membershipId', v_membership_id::text),
    v_now
  );

  RETURN QUERY SELECT v_membership_id, v_inv.household_id, v_inv.role;
END;
$$;

-- Lock function EXECUTE grants strictly to zenqua_app_runtime
REVOKE ALL ON FUNCTION public.app_current_user_id() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.app_current_household_id() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.app_user_has_active_membership(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.app_is_active_household_owner(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.app_is_active_co_member(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.create_household_with_owner(text, text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.accept_household_invitation(text, text) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.app_current_user_id() TO zenqua_app_runtime;
GRANT EXECUTE ON FUNCTION public.app_current_household_id() TO zenqua_app_runtime;
GRANT EXECUTE ON FUNCTION public.app_user_has_active_membership(uuid) TO zenqua_app_runtime;
GRANT EXECUTE ON FUNCTION public.app_is_active_household_owner(uuid) TO zenqua_app_runtime;
GRANT EXECUTE ON FUNCTION public.app_is_active_co_member(uuid) TO zenqua_app_runtime;
GRANT EXECUTE ON FUNCTION public.create_household_with_owner(text, text, text) TO zenqua_app_runtime;
GRANT EXECUTE ON FUNCTION public.accept_household_invitation(text, text) TO zenqua_app_runtime;

-- =============================================================================
-- 4. ENABLE + FORCE ROW LEVEL SECURITY on ALL 13 Application Tables (DEC-013)
-- =============================================================================
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles FORCE ROW LEVEL SECURITY;

ALTER TABLE public.households ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.households FORCE ROW LEVEL SECURITY;

ALTER TABLE public.household_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.household_members FORCE ROW LEVEL SECURITY;

ALTER TABLE public.household_invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.household_invitations FORCE ROW LEVEL SECURITY;

ALTER TABLE public.water_meters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.water_meters FORCE ROW LEVEL SECURITY;

ALTER TABLE public.meter_readings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.meter_readings FORCE ROW LEVEL SECURITY;

ALTER TABLE public.consumption_goals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.consumption_goals FORCE ROW LEVEL SECURITY;

ALTER TABLE public.alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.alerts FORCE ROW LEVEL SECURITY;

ALTER TABLE public.recommendations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recommendations FORCE ROW LEVEL SECURITY;

ALTER TABLE public.chat_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_sessions FORCE ROW LEVEL SECURITY;

ALTER TABLE public.chat_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_messages FORCE ROW LEVEL SECURITY;

ALTER TABLE public.ai_usage_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_usage_logs FORCE ROW LEVEL SECURITY;

ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs FORCE ROW LEVEL SECURITY;

-- =============================================================================
-- 5. RLS Policies (Fail-Closed: Unset Context Matches 0 Rows & Rejects Writes)
-- =============================================================================

-- 5a. profiles (own profile + active verified co-member SELECT; own-only writes)
CREATE POLICY profiles_select_own ON public.profiles
  FOR SELECT TO zenqua_app_runtime
  USING (user_id = public.app_current_user_id());

CREATE POLICY profiles_select_co_member ON public.profiles
  FOR SELECT TO zenqua_app_runtime
  USING (public.app_is_active_co_member(user_id));

CREATE POLICY profiles_insert_own ON public.profiles
  FOR INSERT TO zenqua_app_runtime
  WITH CHECK (user_id = public.app_current_user_id());

CREATE POLICY profiles_update_own ON public.profiles
  FOR UPDATE TO zenqua_app_runtime
  USING (user_id = public.app_current_user_id())
  WITH CHECK (user_id = public.app_current_user_id());

CREATE POLICY profiles_delete_own ON public.profiles
  FOR DELETE TO zenqua_app_runtime
  USING (user_id = public.app_current_user_id());

-- 5b. household_members (User-scoped bootstrap SELECT + verified tenant co-member SELECT; OWNER-only UPDATE/DELETE; NO direct INSERT)
CREATE POLICY household_members_bootstrap_select_own ON public.household_members
  FOR SELECT TO zenqua_app_runtime
  USING (user_id = public.app_current_user_id());

CREATE POLICY household_members_tenant_select ON public.household_members
  FOR SELECT TO zenqua_app_runtime
  USING (household_id = public.app_current_household_id());

CREATE POLICY household_members_owner_update ON public.household_members
  FOR UPDATE TO zenqua_app_runtime
  USING (public.app_is_active_household_owner(household_id))
  WITH CHECK (public.app_is_active_household_owner(household_id));

CREATE POLICY household_members_owner_delete ON public.household_members
  FOR DELETE TO zenqua_app_runtime
  USING (public.app_is_active_household_owner(household_id));

-- 5c. households (SELECT active verified tenant OR caller's own active memberships; OWNER-only UPDATE/DELETE; creation via create_household_with_owner)
CREATE POLICY households_select_member_or_tenant ON public.households
  FOR SELECT TO zenqua_app_runtime
  USING (
    id = public.app_current_household_id()
    OR public.app_user_has_active_membership(id)
  );

CREATE POLICY households_owner_update ON public.households
  FOR UPDATE TO zenqua_app_runtime
  USING (public.app_is_active_household_owner(id))
  WITH CHECK (public.app_is_active_household_owner(id));

CREATE POLICY households_owner_delete ON public.households
  FOR DELETE TO zenqua_app_runtime
  USING (public.app_is_active_household_owner(id));

-- 5d. household_invitations (strictly verified OWNER of active household; non-members use accept_household_invitation ONLY)
CREATE POLICY household_invitations_owner_select ON public.household_invitations
  FOR SELECT TO zenqua_app_runtime
  USING (public.app_is_active_household_owner(household_id));

CREATE POLICY household_invitations_owner_insert ON public.household_invitations
  FOR INSERT TO zenqua_app_runtime
  WITH CHECK (public.app_is_active_household_owner(household_id));

CREATE POLICY household_invitations_owner_update ON public.household_invitations
  FOR UPDATE TO zenqua_app_runtime
  USING (public.app_is_active_household_owner(household_id))
  WITH CHECK (public.app_is_active_household_owner(household_id));

CREATE POLICY household_invitations_owner_delete ON public.household_invitations
  FOR DELETE TO zenqua_app_runtime
  USING (public.app_is_active_household_owner(household_id));

-- 5e. Strictly household-scoped tenant tables (USING + WITH CHECK bound to app.current_household_id)
CREATE POLICY water_meters_tenant_all ON public.water_meters
  FOR ALL TO zenqua_app_runtime
  USING (household_id = public.app_current_household_id())
  WITH CHECK (household_id = public.app_current_household_id());

CREATE POLICY meter_readings_tenant_all ON public.meter_readings
  FOR ALL TO zenqua_app_runtime
  USING (household_id = public.app_current_household_id())
  WITH CHECK (household_id = public.app_current_household_id());

CREATE POLICY consumption_goals_tenant_all ON public.consumption_goals
  FOR ALL TO zenqua_app_runtime
  USING (household_id = public.app_current_household_id())
  WITH CHECK (household_id = public.app_current_household_id());

CREATE POLICY alerts_tenant_all ON public.alerts
  FOR ALL TO zenqua_app_runtime
  USING (household_id = public.app_current_household_id())
  WITH CHECK (household_id = public.app_current_household_id());

CREATE POLICY recommendations_tenant_all ON public.recommendations
  FOR ALL TO zenqua_app_runtime
  USING (household_id = public.app_current_household_id())
  WITH CHECK (household_id = public.app_current_household_id());

CREATE POLICY chat_sessions_tenant_all ON public.chat_sessions
  FOR ALL TO zenqua_app_runtime
  USING (household_id = public.app_current_household_id())
  WITH CHECK (household_id = public.app_current_household_id());

CREATE POLICY chat_messages_tenant_all ON public.chat_messages
  FOR ALL TO zenqua_app_runtime
  USING (household_id = public.app_current_household_id())
  WITH CHECK (household_id = public.app_current_household_id());

CREATE POLICY ai_usage_logs_tenant_all ON public.ai_usage_logs
  FOR ALL TO zenqua_app_runtime
  USING (household_id = public.app_current_household_id())
  WITH CHECK (household_id = public.app_current_household_id());

-- 5f. audit_logs (append-only SELECT + INSERT; UPDATE/DELETE revoked at table privilege level)
CREATE POLICY audit_logs_select_tenant_or_own ON public.audit_logs
  FOR SELECT TO zenqua_app_runtime
  USING (
    (household_id IS NOT NULL AND household_id = public.app_current_household_id())
    OR (household_id IS NULL AND actor_user_id = public.app_current_user_id())
  );

CREATE POLICY audit_logs_insert_tenant_or_own ON public.audit_logs
  FOR INSERT TO zenqua_app_runtime
  WITH CHECK (
    actor_user_id = public.app_current_user_id()
    AND (
      household_id IS NULL
      OR household_id = public.app_current_household_id()
    )
  );
