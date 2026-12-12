-- ZenQua Migration 0004: Invitation Email Binding (SEC-HIGH-2) & Private Chat DB-Level RLS (SEC-LOW-3)
-- Hardens accept_household_invitation so targeted email invitations fail closed unless caller email matches
-- case-insensitively, and enforces user_id = app_current_user_id() defense-in-depth on chat_sessions/chat_messages.

-- =============================================================================
-- 1. Replace accept_household_invitation with email-bound 3-argument signature
-- =============================================================================
DROP FUNCTION IF EXISTS public.accept_household_invitation(text, text);

CREATE OR REPLACE FUNCTION public.accept_household_invitation(
  p_token_hash text,
  p_request_id text DEFAULT 'unknown',
  p_caller_email text DEFAULT NULL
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

  -- Fail closed with identical opaque error when invitation is bound to a specific email address
  IF v_inv.invited_email IS NOT NULL THEN
    IF p_caller_email IS NULL OR lower(btrim(p_caller_email)) <> lower(btrim(v_inv.invited_email)) THEN
      RAISE EXCEPTION 'INVITATION_INVALID_OR_EXPIRED' USING ERRCODE = 'P0002';
    END IF;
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
    jsonb_build_object(
      'assignedRole', v_inv.role::text,
      'membershipId', v_membership_id::text,
      'emailBound', (v_inv.invited_email IS NOT NULL)
    ),
    v_now
  );

  RETURN QUERY SELECT v_membership_id, v_inv.household_id, v_inv.role;
END;
$$;

REVOKE ALL ON FUNCTION public.accept_household_invitation(text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.accept_household_invitation(text, text, text) TO zenqua_app_runtime;

-- =============================================================================
-- 2. Defense-in-depth user-ownership RLS on private chat_sessions & chat_messages
-- =============================================================================
DROP POLICY IF EXISTS chat_sessions_tenant_all ON public.chat_sessions;
DROP POLICY IF EXISTS chat_messages_tenant_all ON public.chat_messages;

CREATE POLICY chat_sessions_owner_tenant_all ON public.chat_sessions
  FOR ALL TO zenqua_app_runtime
  USING (
    household_id = public.app_current_household_id()
    AND user_id = public.app_current_user_id()
  )
  WITH CHECK (
    household_id = public.app_current_household_id()
    AND user_id = public.app_current_user_id()
  );

CREATE POLICY chat_messages_owner_tenant_all ON public.chat_messages
  FOR ALL TO zenqua_app_runtime
  USING (
    household_id = public.app_current_household_id()
    AND EXISTS (
      SELECT 1
      FROM public.chat_sessions cs
      WHERE cs.id = chat_session_id
        AND cs.household_id = public.app_current_household_id()
        AND cs.user_id = public.app_current_user_id()
    )
  )
  WITH CHECK (
    household_id = public.app_current_household_id()
    AND EXISTS (
      SELECT 1
      FROM public.chat_sessions cs
      WHERE cs.id = chat_session_id
        AND cs.household_id = public.app_current_household_id()
        AND cs.user_id = public.app_current_user_id()
    )
  );
