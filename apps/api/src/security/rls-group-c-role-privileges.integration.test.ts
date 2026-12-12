import { Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const runtimeDbUrl =
  process.env.TEST_DATABASE_URL ??
  'postgresql://zenqua_app_runtime:zenqua_local_runtime_pass@localhost:5433/zenqua_test?schema=public';

const ALL_13_TABLES = [
  'profiles',
  'households',
  'household_members',
  'household_invitations',
  'water_meters',
  'meter_readings',
  'consumption_goals',
  'alerts',
  'recommendations',
  'chat_sessions',
  'chat_messages',
  'ai_usage_logs',
  'audit_logs',
] as const;

describe('DEC-013 Group C: Role Privileges, Ownership, FORCE RLS & anon/authenticated Denial Audit', () => {
  let runtimePool: Pool;

  beforeAll(() => {
    runtimePool = new Pool({ connectionString: runtimeDbUrl, max: 2 });
  });

  afterAll(async () => {
    await runtimePool.end();
  });

  it('C1: proves zenqua_app_runtime is non-superuser, NOBYPASSRLS, non-owner, zero DDL, and append-only on audit_logs', async () => {
    const roleRes = await runtimePool.query<{
      rolname: string;
      rolsuper: boolean;
      rolbypassrls: boolean;
      rolcreatedb: boolean;
      rolcreaterole: boolean;
    }>(
      `SELECT rolname, rolsuper, rolbypassrls, rolcreatedb, rolcreaterole
       FROM pg_roles
       WHERE rolname = 'zenqua_app_runtime'`,
    );
    expect(roleRes.rows[0]).toEqual({
      rolname: 'zenqua_app_runtime',
      rolsuper: false,
      rolbypassrls: false,
      rolcreatedb: false,
      rolcreaterole: false,
    });

    // Zero privileged role memberships
    const membersRes = await runtimePool.query<{ cnt: string }>(
      `SELECT count(*)::text AS cnt
       FROM pg_auth_members m
       JOIN pg_roles member_r ON member_r.oid = m.member
       WHERE member_r.rolname = 'zenqua_app_runtime'`,
    );
    expect(membersRes.rows[0]?.cnt).toBe('0');

    // Non-owner of all 13 application tables
    const ownerRes = await runtimePool.query<{ tablename: string; tableowner: string }>(
      `SELECT tablename, tableowner
       FROM pg_tables
       WHERE schemaname = 'public' AND tablename = ANY($1::text[])`,
      [ALL_13_TABLES],
    );
    expect(ownerRes.rows.length).toBe(13);
    for (const row of ownerRes.rows) {
      expect(row.tableowner).not.toBe('zenqua_app_runtime');
      expect(row.tableowner).toBe('zenqua_migrator');
    }

    // Zero CREATE (DDL) privilege on schema public
    const ddlRes = await runtimePool.query<{ can_create: boolean }>(
      `SELECT has_schema_privilege('zenqua_app_runtime', 'public', 'CREATE') AS can_create`,
    );
    expect(ddlRes.rows[0]?.can_create).toBe(false);

    // Append-only audit_logs privileges (SELECT + INSERT only; UPDATE & DELETE denied)
    const auditPrivs = await runtimePool.query<{
      sel: boolean;
      ins: boolean;
      upd: boolean;
      del: boolean;
    }>(
      `SELECT
         has_table_privilege('zenqua_app_runtime', 'public.audit_logs', 'SELECT') AS sel,
         has_table_privilege('zenqua_app_runtime', 'public.audit_logs', 'INSERT') AS ins,
         has_table_privilege('zenqua_app_runtime', 'public.audit_logs', 'UPDATE') AS upd,
         has_table_privilege('zenqua_app_runtime', 'public.audit_logs', 'DELETE') AS del`,
    );
    expect(auditPrivs.rows[0]).toEqual({ sel: true, ins: true, upd: false, del: false });
  });

  it('C2: proves ENABLE + FORCE ROW LEVEL SECURITY is active on ALL 13 application tables', async () => {
    const rlsRes = await runtimePool.query<{
      relname: string;
      relrowsecurity: boolean;
      relforcerowsecurity: boolean;
    }>(
      `SELECT c.relname, c.relrowsecurity, c.relforcerowsecurity
       FROM pg_class c
       JOIN pg_namespace n ON n.oid = c.relnamespace
       WHERE n.nspname = 'public' AND c.relname = ANY($1::text[])
       ORDER BY c.relname`,
      [ALL_13_TABLES],
    );

    expect(rlsRes.rows.length).toBe(13);
    for (const row of rlsRes.rows) {
      expect(row.relrowsecurity).toBe(true);
      expect(row.relforcerowsecurity).toBe(true);
    }
  });

  it('C3: proves anon and authenticated have ZERO table and SECURITY DEFINER function privileges', async () => {
    for (const role of ['anon', 'authenticated'] as const) {
      for (const table of ALL_13_TABLES) {
        const res = await runtimePool.query<{ any_priv: boolean }>(
          `SELECT (
             has_table_privilege($1, $2, 'SELECT')
             OR has_table_privilege($1, $2, 'INSERT')
             OR has_table_privilege($1, $2, 'UPDATE')
             OR has_table_privilege($1, $2, 'DELETE')
           ) AS any_priv`,
          [role, `public.${table}`],
        );
        expect(res.rows[0]?.any_priv).toBe(false);
      }

      const fnRes = await runtimePool.query<{ can_create_hh: boolean; can_accept: boolean }>(
        `SELECT
           has_function_privilege($1, 'public.create_household_with_owner(text, text, text)', 'EXECUTE') AS can_create_hh,
           has_function_privilege($1, 'public.accept_household_invitation(text, text, text)', 'EXECUTE') AS can_accept`,
        [role],
      );
      expect(fnRes.rows[0]).toEqual({ can_create_hh: false, can_accept: false });
    }
  });
});
