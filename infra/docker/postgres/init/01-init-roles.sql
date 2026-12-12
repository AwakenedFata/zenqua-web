-- ZenQua Local PostgreSQL Role Separation & Least-Privilege Initialization (DEC-013, DEC-018)
-- Executed automatically by official postgres:16-alpine image on first volume creation.
-- Local-only passwords (never used in Supabase Staging or Production).

-- 1. Create dedicated migration role (DDL owner via DIRECT_URL) and least-privilege runtime role (NOBYPASSRLS via DATABASE_URL)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'zenqua_migrator') THEN
    CREATE ROLE zenqua_migrator LOGIN PASSWORD 'zenqua_local_migrator_pass'
      NOSUPERUSER CREATEDB NOCREATEROLE NOINHERIT NOBYPASSRLS;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'zenqua_app_runtime') THEN
    CREATE ROLE zenqua_app_runtime LOGIN PASSWORD 'zenqua_local_runtime_pass'
      NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOBYPASSRLS;
  END IF;

  -- Local non-login mirror roles for Supabase anon/authenticated negative privilege tests (Phase 3 Group C)
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    CREATE ROLE anon NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOBYPASSRLS;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    CREATE ROLE authenticated NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOBYPASSRLS;
  END IF;
END
$$;

-- 2. Create isolated test database alongside zenqua_local
SELECT 'CREATE DATABASE zenqua_test OWNER zenqua_migrator'
WHERE NOT EXISTS (SELECT 1 FROM pg_database WHERE datname = 'zenqua_test')\gexec

-- 3. Harden zenqua_local schema ownership & default privileges
\connect zenqua_local
ALTER DATABASE zenqua_local OWNER TO zenqua_migrator;
ALTER SCHEMA public OWNER TO zenqua_migrator;

REVOKE ALL ON SCHEMA public FROM PUBLIC, anon, authenticated;
REVOKE ALL ON DATABASE zenqua_local FROM PUBLIC, anon, authenticated;

GRANT CONNECT ON DATABASE zenqua_local TO zenqua_migrator, zenqua_app_runtime;
GRANT USAGE, CREATE ON SCHEMA public TO zenqua_migrator;
GRANT USAGE ON SCHEMA public TO zenqua_app_runtime;

-- Ensure future tables/sequences created by zenqua_migrator never expose grants to PUBLIC/anon/authenticated
ALTER DEFAULT PRIVILEGES FOR ROLE zenqua_migrator IN SCHEMA public
  REVOKE ALL ON TABLES FROM PUBLIC, anon, authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE zenqua_migrator IN SCHEMA public
  REVOKE ALL ON SEQUENCES FROM PUBLIC, anon, authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE zenqua_migrator IN SCHEMA public
  REVOKE ALL ON FUNCTIONS FROM PUBLIC, anon, authenticated;

-- 4. Apply identical hardening to zenqua_test
\connect zenqua_test
ALTER SCHEMA public OWNER TO zenqua_migrator;

REVOKE ALL ON SCHEMA public FROM PUBLIC, anon, authenticated;
REVOKE ALL ON DATABASE zenqua_test FROM PUBLIC, anon, authenticated;

GRANT CONNECT ON DATABASE zenqua_test TO zenqua_migrator, zenqua_app_runtime;
GRANT USAGE, CREATE ON SCHEMA public TO zenqua_migrator;
GRANT USAGE ON SCHEMA public TO zenqua_app_runtime;

ALTER DEFAULT PRIVILEGES FOR ROLE zenqua_migrator IN SCHEMA public
  REVOKE ALL ON TABLES FROM PUBLIC, anon, authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE zenqua_migrator IN SCHEMA public
  REVOKE ALL ON SEQUENCES FROM PUBLIC, anon, authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE zenqua_migrator IN SCHEMA public
  REVOKE ALL ON FUNCTIONS FROM PUBLIC, anon, authenticated;
