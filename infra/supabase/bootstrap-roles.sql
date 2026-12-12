-- =============================================================================
-- ZenQua — Supabase PostgreSQL Role Separation & Least-Privilege Bootstrap
-- Implements: DEC-013, DEC-015, DEC-018, DEC-019, ADR-005
-- Target: Supabase Staging (and separately Supabase Production)
-- Runbook: infra/supabase/STAGING_RUNBOOK.md
--
-- IMPORTANT SECURITY INSTRUCTIONS:
--   1. NEVER commit real passwords into this file or into Git.
--   2. Execute in a temporary SQL session (e.g. Supabase SQL Editor or psql as
--      project admin role `postgres`) ONLY AFTER replacing the two password
--      placeholders below in-memory with cryptographically strong (>= 24-char)
--      unique passwords stored in your secret manager / gitignored `.env`.
--   3. This script intentionally ABORTS if placeholders are left unchanged.
--   4. Do NOT blindly execute `ALTER SCHEMA public OWNER TO ...` on Supabase,
--      as managed Supabase Postgres restricts `public` schema ownership under
--      `postgres` / `supabase_admin`. Instead, `zenqua_migrator` receives
--      `USAGE, CREATE ON SCHEMA public` so it creates and owns all 13 ZenQua
--      tables, sequences, and audited SECURITY DEFINER functions cleanly.
-- =============================================================================

DO $$
DECLARE
  -- Replace these two placeholders IN-MEMORY ONLY before running (never commit!)
  v_migrator_password text := 'REPLACE_WITH_STRONG_MIGRATOR_PASSWORD';
  v_runtime_password  text := 'REPLACE_WITH_STRONG_RUNTIME_PASSWORD';
  v_db_name           text := current_database();
BEGIN
  -- Fail closed if placeholders were not replaced or passwords are weak
  IF v_migrator_password LIKE 'REPLACE_WITH_%' OR length(v_migrator_password) < 20 THEN
    RAISE EXCEPTION 'ABORTED: Replace v_migrator_password with a unique >= 20-char secret before running.';
  END IF;

  IF v_runtime_password LIKE 'REPLACE_WITH_%' OR length(v_runtime_password) < 20 THEN
    RAISE EXCEPTION 'ABORTED: Replace v_runtime_password with a unique >= 20-char secret before running.';
  END IF;

  IF v_migrator_password = v_runtime_password THEN
    RAISE EXCEPTION 'ABORTED: zenqua_migrator and zenqua_app_runtime MUST have distinct passwords.';
  END IF;

  -- 1. Create or rotate dedicated migration role (DDL owner via DIRECT_URL; NOBYPASSRLS)
  --    Note: NOCREATEDB is intentional on Supabase (`prisma migrate deploy` never creates databases).
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'zenqua_migrator') THEN
    EXECUTE format(
      'CREATE ROLE zenqua_migrator LOGIN PASSWORD %L NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOBYPASSRLS',
      v_migrator_password
    );
  ELSE
    EXECUTE format(
      'ALTER ROLE zenqua_migrator LOGIN PASSWORD %L NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOBYPASSRLS',
      v_migrator_password
    );
  END IF;

  -- 2. Create or rotate least-privilege runtime role (DML only via DATABASE_URL; NOBYPASSRLS)
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'zenqua_app_runtime') THEN
    EXECUTE format(
      'CREATE ROLE zenqua_app_runtime LOGIN PASSWORD %L NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOBYPASSRLS',
      v_runtime_password
    );
  ELSE
    EXECUTE format(
      'ALTER ROLE zenqua_app_runtime LOGIN PASSWORD %L NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOBYPASSRLS',
      v_runtime_password
    );
  END IF;

  -- 3. Database & schema grants (least-privilege split)
  --    IMPORTANT (Managed Supabase Postgres): Do NOT execute `REVOKE ALL ON DATABASE ... FROM PUBLIC`
  --    because non-superuser platform roles (`supabase_auth_admin`, `authenticator`, `pgbouncer`,
  --    `supabase_storage_admin`, `supabase_realtime_admin`) rely on PUBLIC CONNECT to reach `postgres`.
  --    `zenqua_migrator` also requires `CREATE ON DATABASE` because Prisma 7 migrations begin with
  --    `CREATE SCHEMA IF NOT EXISTS "public"` (PostgreSQL checks DB CREATE privilege first).
  --    `zenqua_app_runtime` receives `CONNECT` only (zero CREATE on database or schema).
  EXECUTE format('GRANT CONNECT, CREATE ON DATABASE %I TO zenqua_migrator', v_db_name);
  EXECUTE format('GRANT CONNECT ON DATABASE %I TO zenqua_app_runtime', v_db_name);

  -- Allow zenqua_migrator to create & own ZenQua tables/functions inside `public`
  GRANT USAGE, CREATE ON SCHEMA public TO zenqua_migrator;

  -- Runtime role gets USAGE only (zero DDL / CREATE privilege on schema `public`)
  GRANT USAGE ON SCHEMA public TO zenqua_app_runtime;
  REVOKE CREATE ON SCHEMA public FROM PUBLIC, zenqua_app_runtime;

  -- 4. Revoke existing & default privileges from PUBLIC, anon, and authenticated (DEC-013)
  REVOKE ALL ON ALL TABLES IN SCHEMA public FROM PUBLIC;
  REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM PUBLIC;
  REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM PUBLIC;

  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON SCHEMA public FROM anon;
    REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;
    REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon;
    REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM anon;
  END IF;

  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    REVOKE ALL ON SCHEMA public FROM authenticated;
    REVOKE ALL ON ALL TABLES IN SCHEMA public FROM authenticated;
    REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM authenticated;
    REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM authenticated;
  END IF;

  -- 5. Strip default privileges for objects created by `postgres` (Supabase default role)
  ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
    REVOKE ALL ON TABLES FROM PUBLIC;
  ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
    REVOKE ALL ON SEQUENCES FROM PUBLIC;
  ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
    REVOKE ALL ON FUNCTIONS FROM PUBLIC;

  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
      REVOKE ALL ON TABLES FROM anon;
    ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
      REVOKE ALL ON SEQUENCES FROM anon;
    ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
      REVOKE ALL ON FUNCTIONS FROM anon;
  END IF;

  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
      REVOKE ALL ON TABLES FROM authenticated;
    ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
      REVOKE ALL ON SEQUENCES FROM authenticated;
    ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
      REVOKE ALL ON FUNCTIONS FROM authenticated;
  END IF;

  -- 6. Strip default privileges for objects created by `zenqua_migrator`
  --    On PostgreSQL 15/16+ without superuser, altering default privileges FOR ROLE
  --    requires membership in the target role. Handle cleanly without aborting.
  BEGIN
    ALTER DEFAULT PRIVILEGES FOR ROLE zenqua_migrator IN SCHEMA public
      REVOKE ALL ON TABLES FROM PUBLIC;
    ALTER DEFAULT PRIVILEGES FOR ROLE zenqua_migrator IN SCHEMA public
      REVOKE ALL ON SEQUENCES FROM PUBLIC;
    ALTER DEFAULT PRIVILEGES FOR ROLE zenqua_migrator IN SCHEMA public
      REVOKE ALL ON FUNCTIONS FROM PUBLIC;

    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
      ALTER DEFAULT PRIVILEGES FOR ROLE zenqua_migrator IN SCHEMA public
        REVOKE ALL ON TABLES FROM anon;
      ALTER DEFAULT PRIVILEGES FOR ROLE zenqua_migrator IN SCHEMA public
        REVOKE ALL ON SEQUENCES FROM anon;
      ALTER DEFAULT PRIVILEGES FOR ROLE zenqua_migrator IN SCHEMA public
        REVOKE ALL ON FUNCTIONS FROM anon;
    END IF;

    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
      ALTER DEFAULT PRIVILEGES FOR ROLE zenqua_migrator IN SCHEMA public
        REVOKE ALL ON TABLES FROM authenticated;
      ALTER DEFAULT PRIVILEGES FOR ROLE zenqua_migrator IN SCHEMA public
        REVOKE ALL ON SEQUENCES FROM authenticated;
      ALTER DEFAULT PRIVILEGES FOR ROLE zenqua_migrator IN SCHEMA public
        REVOKE ALL ON FUNCTIONS FROM authenticated;
    END IF;
  EXCEPTION
    WHEN insufficient_privilege THEN
      RAISE NOTICE
        'ACTION REQUIRED: Current admin role lacks membership to set ALTER DEFAULT PRIVILEGES FOR ROLE zenqua_migrator. Connect directly as zenqua_migrator (DIRECT_URL) and run the 3 ALTER DEFAULT PRIVILEGES statements from infra/supabase/STAGING_RUNBOOK.md Step 2B before prisma migrate deploy.';
  END;
END
$$;

-- =============================================================================
-- 7. Immediate Read-Only Verification Snapshot (Zero Secrets Printed)
-- =============================================================================
SELECT
  rolname,
  rolcanlogin,
  rolsuper,
  rolbypassrls,
  rolcreatedb,
  rolcreaterole,
  rolinherit,
  has_database_privilege(rolname, current_database(), 'CONNECT') AS can_connect_db
FROM pg_roles
WHERE rolname IN ('zenqua_migrator', 'zenqua_app_runtime', 'supabase_auth_admin')
ORDER BY rolname;

SELECT
  has_schema_privilege('zenqua_migrator', 'public', 'USAGE')    AS migrator_schema_usage,
  has_schema_privilege('zenqua_migrator', 'public', 'CREATE')   AS migrator_schema_create,
  has_schema_privilege('zenqua_app_runtime', 'public', 'USAGE') AS runtime_schema_usage,
  has_schema_privilege('zenqua_app_runtime', 'public', 'CREATE') AS runtime_schema_create;
