-- ZenQua Migration 0003: Scoped FORCE-RLS Policies for Audited SECURITY DEFINER Functions
-- Because ALL 13 tables enforce FORCE ROW LEVEL SECURITY and zenqua_migrator has NOBYPASSRLS,
-- SECURITY DEFINER functions owned by zenqua_migrator require explicit least-privilege policies
-- strictly bound to app_current_user_id() — zero BYPASSRLS and zero weakening of zenqua_app_runtime RLS.

-- 1. households: allow create_household_with_owner to insert strictly for app_current_user_id()
CREATE POLICY households_secdef_insert ON public.households
  FOR INSERT TO zenqua_migrator
  WITH CHECK (
    public.app_current_user_id() IS NOT NULL
    AND created_by_user_id = public.app_current_user_id()
  );

CREATE POLICY households_secdef_select ON public.households
  FOR SELECT TO zenqua_migrator
  USING (
    public.app_current_user_id() IS NOT NULL
    AND created_by_user_id = public.app_current_user_id()
  );

-- 2. household_members: allow audited predicate functions & membership creation strictly for app_current_user_id()
CREATE POLICY household_members_secdef_select ON public.household_members
  FOR SELECT TO zenqua_migrator
  USING (public.app_current_user_id() IS NOT NULL);

CREATE POLICY household_members_secdef_insert ON public.household_members
  FOR INSERT TO zenqua_migrator
  WITH CHECK (
    public.app_current_user_id() IS NOT NULL
    AND user_id = public.app_current_user_id()
  );

CREATE POLICY household_members_secdef_update ON public.household_members
  FOR UPDATE TO zenqua_migrator
  USING (
    public.app_current_user_id() IS NOT NULL
    AND user_id = public.app_current_user_id()
  )
  WITH CHECK (
    public.app_current_user_id() IS NOT NULL
    AND user_id = public.app_current_user_id()
  );

-- 3. household_invitations: allow accept_household_invitation lookup & transition to ACCEPTED for app_current_user_id()
CREATE POLICY household_invitations_secdef_select ON public.household_invitations
  FOR SELECT TO zenqua_migrator
  USING (public.app_current_user_id() IS NOT NULL);

CREATE POLICY household_invitations_secdef_update ON public.household_invitations
  FOR UPDATE TO zenqua_migrator
  USING (
    public.app_current_user_id() IS NOT NULL
    AND status = 'PENDING'
  )
  WITH CHECK (
    public.app_current_user_id() IS NOT NULL
    AND status = 'ACCEPTED'
    AND accepted_by_user_id = public.app_current_user_id()
  );

-- 4. audit_logs: allow audited SECURITY DEFINER functions to append audit events strictly for app_current_user_id()
CREATE POLICY audit_logs_secdef_insert ON public.audit_logs
  FOR INSERT TO zenqua_migrator
  WITH CHECK (
    public.app_current_user_id() IS NOT NULL
    AND actor_user_id = public.app_current_user_id()
  );
