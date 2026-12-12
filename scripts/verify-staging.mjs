#!/usr/bin/env node
/**
 * ZenQua — Live Supabase Staging Security & Readiness Verifier
 *
 * Implements Phase 3 Revision 1 staging verification without committing secrets:
 *   1. Group C Catalog & Privilege Audit via DATABASE_URL (zenqua_app_runtime)
 *   2. HTTP Probe against Supabase Data API (/rest/v1/*) — MUST be rejected
 *   3. Supabase JWKS endpoint audit + live JWT (jose) + GET /api/v1/me smoke test
 *
 * Usage:
 *   node scripts/verify-staging.mjs [--env-file .env] [--require-jwt] [--allow-local] [--help]
 *
 * NEVER prints passwords, connection URIs, API keys, or JWT values.
 */

import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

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
];

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, '..');

function printHelp() {
  process.stdout.write(
    [
      'ZenQua Staging Verifier (scripts/verify-staging.mjs)',
      '',
      'Usage:',
      '  node scripts/verify-staging.mjs [--env-file .env] [--require-jwt] [--allow-local] [--help]',
      '',
      'Reads Staging variables from .env (or explicit process.env overrides):',
      '  DATABASE_URL          Runtime Postgres URL (zenqua_app_runtime, NOBYPASSRLS)',
      '  SUPABASE_URL          Supabase Staging base URL (https://<ref>.supabase.co)',
      '  SUPABASE_ANON_KEY     Supabase Staging anon key (for negative /rest/v1 probes)',
      '  SUPABASE_JWT_ISSUER   Expected JWT iss (<SUPABASE_URL>/auth/v1)',
      '  SUPABASE_JWKS_URL     Asymmetric JWKS URL (<SUPABASE_URL>/auth/v1/.well-known/jwks.json)',
      '  SUPABASE_JWT_AUDIENCE Expected JWT aud (default: authenticated)',
      '  API_PUBLIC_URL        Running NestJS API base URL (default: http://localhost:4000)',
      '  STAGING_TEST_JWT      Optional real Supabase Staging user access JWT for live /me smoke test',
      '',
      'Flags:',
      '  --env-file <path>     Path to env file (default: <repo-root>/.env)',
      '  --require-jwt         Fail instead of skipping if STAGING_TEST_JWT is missing',
      '  --allow-local         Allow localhost DATABASE_URL (off by default to prevent mistaking local for Staging)',
      '  --help                Show this help text and exit without reading .env',
      '',
    ].join('\n'),
  );
}

function parseArgs(argv) {
  const opts = {
    envFile: resolve(rootDir, '.env'),
    requireJwt: false,
    allowLocal: false,
    help: false,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') {
      opts.help = true;
    } else if (arg === '--require-jwt') {
      opts.requireJwt = true;
    } else if (arg === '--allow-local') {
      opts.allowLocal = true;
    } else if (arg === '--env-file' && argv[i + 1]) {
      opts.envFile = resolve(process.cwd(), argv[i + 1]);
      i += 1;
    } else {
      throw new Error(`Unknown CLI argument: ${arg}`);
    }
  }
  return opts;
}

function loadEnvFile(envPath) {
  const merged = { ...process.env };
  if (!existsSync(envPath)) {
    return { env: merged, loadedFile: false };
  }
  const raw = readFileSync(envPath, 'utf8');
  for (const rawLine of raw.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIndex = line.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = line.slice(0, eqIndex).trim();
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) continue;
    let value = line.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (merged[key] === undefined) {
      merged[key] = value;
    }
  }
  return { env: merged, loadedFile: true };
}

function isPlaceholder(val) {
  if (!val || !val.trim()) return true;
  const lower = val.toLowerCase();
  return (
    lower.includes('replace-with-') ||
    lower.includes('example.invalid') ||
    lower.includes('your-project')
  );
}

function describeHostOnly(urlString) {
  try {
    const u = new URL(urlString);
    return `${u.protocol}//${u.hostname}${u.port ? `:${u.port}` : ''}`;
  } catch {
    return '<invalid-url>';
  }
}

function isLocalHostUrl(urlString) {
  try {
    const u = new URL(urlString);
    return u.hostname === 'localhost' || u.hostname === '127.0.0.1' || u.hostname === '::1';
  } catch {
    return false;
  }
}

async function loadWorkspaceDeps() {
  const apiPkgPath = resolve(rootDir, 'apps/api/package.json');
  const apiRequire = createRequire(apiPkgPath);
  const pgMod = apiRequire('pg');
  const josePath = apiRequire.resolve('jose');
  const joseMod = await import(pathToFileURL(josePath).href);
  return { Pool: pgMod.Pool, jose: joseMod };
}

function recordResult(results, id, status, detail) {
  results.push({ id, status, detail });
  process.stdout.write(`[${status}] ${id}: ${detail}\n`);
}

async function runGroupCCatalogChecks(Pool, databaseUrl, results) {
  const isLocal = isLocalHostUrl(databaseUrl);
  const pool = new Pool({
    connectionString: databaseUrl,
    max: 2,
    connectionTimeoutMillis: 10000,
    ssl: isLocal ? undefined : { rejectUnauthorized: false },
  });

  try {
    // C1: Role attributes, memberships, ownership, zero DDL, append-only audit_logs
    const roleRes = await pool.query(
      `SELECT rolname, rolsuper, rolbypassrls, rolcreatedb, rolcreaterole
       FROM pg_roles
       WHERE rolname = 'zenqua_app_runtime'`,
    );
    const roleRow = roleRes.rows[0];
    const roleOk =
      roleRow &&
      roleRow.rolsuper === false &&
      roleRow.rolbypassrls === false &&
      roleRow.rolcreatedb === false &&
      roleRow.rolcreaterole === false;

    const membersRes = await pool.query(
      `SELECT count(*)::int AS cnt
       FROM pg_auth_members m
       JOIN pg_roles member_r ON member_r.oid = m.member
       WHERE member_r.rolname = 'zenqua_app_runtime'`,
    );
    const membershipsOk = Number(membersRes.rows[0]?.cnt ?? -1) === 0;

    const ownerRes = await pool.query(
      `SELECT tablename, tableowner
       FROM pg_tables
       WHERE schemaname = 'public' AND tablename = ANY($1::text[])`,
      [ALL_13_TABLES],
    );
    const wrongOwners = ownerRes.rows.filter((r) => r.tableowner !== 'zenqua_migrator');
    const ownershipOk = ownerRes.rows.length === ALL_13_TABLES.length && wrongOwners.length === 0;

    const ddlRes = await pool.query(
      `SELECT has_schema_privilege('zenqua_app_runtime', 'public', 'CREATE') AS can_create`,
    );
    const noDdlOk = ddlRes.rows[0]?.can_create === false;

    const auditPrivRes = await pool.query(
      `SELECT
         has_table_privilege('zenqua_app_runtime', 'public.audit_logs', 'SELECT') AS sel,
         has_table_privilege('zenqua_app_runtime', 'public.audit_logs', 'INSERT') AS ins,
         has_table_privilege('zenqua_app_runtime', 'public.audit_logs', 'UPDATE') AS upd,
         has_table_privilege('zenqua_app_runtime', 'public.audit_logs', 'DELETE') AS del`,
    );
    const ap = auditPrivRes.rows[0];
    const auditAppendOnlyOk =
      ap && ap.sel === true && ap.ins === true && ap.upd === false && ap.del === false;

    if (roleOk && membershipsOk && ownershipOk && noDdlOk && auditAppendOnlyOk) {
      recordResult(
        results,
        'GROUP_C1_RUNTIME_ROLE',
        'PASS',
        'zenqua_app_runtime is non-superuser, NOBYPASSRLS, 0 privileged memberships, non-owner of 13/13 tables (owned by zenqua_migrator), zero DDL on public, and append-only on audit_logs.',
      );
    } else {
      recordResult(
        results,
        'GROUP_C1_RUNTIME_ROLE',
        'FAIL',
        `roleOk=${Boolean(roleOk)} membershipsOk=${membershipsOk} ownershipOk=${ownershipOk} (found=${ownerRes.rows.length}/13, wrongOwners=${wrongOwners.map((w) => `${w.tablename}:${w.tableowner}`).join(',') || 'none'}) noDdlOk=${noDdlOk} auditAppendOnlyOk=${Boolean(auditAppendOnlyOk)}`,
      );
    }

    // C2: ENABLE + FORCE ROW LEVEL SECURITY on all 13 tables
    const rlsRes = await pool.query(
      `SELECT c.relname, c.relrowsecurity, c.relforcerowsecurity
       FROM pg_class c
       JOIN pg_namespace n ON n.oid = c.relnamespace
       WHERE n.nspname = 'public' AND c.relname = ANY($1::text[])
       ORDER BY c.relname`,
      [ALL_13_TABLES],
    );
    const rlsMissing = rlsRes.rows.filter(
      (r) => r.relrowsecurity !== true || r.relforcerowsecurity !== true,
    );
    if (rlsRes.rows.length === ALL_13_TABLES.length && rlsMissing.length === 0) {
      recordResult(
        results,
        'GROUP_C2_FORCE_RLS',
        'PASS',
        'ENABLE + FORCE ROW LEVEL SECURITY active on all 13/13 application tables.',
      );
    } else {
      recordResult(
        results,
        'GROUP_C2_FORCE_RLS',
        'FAIL',
        `Matched ${rlsRes.rows.length}/13 tables; failing FORCE/ENABLE RLS: ${rlsMissing.map((r) => `${r.relname}(en=${r.relrowsecurity},force=${r.relforcerowsecurity})`).join(', ') || 'missing tables'}`,
      );
    }

    // C3: anon & authenticated have ZERO privileges on 13 tables & SECURITY DEFINER functions
    const leaks = [];
    for (const role of ['anon', 'authenticated']) {
      const existsRole = await pool.query(`SELECT 1 FROM pg_roles WHERE rolname = $1`, [role]);
      if (existsRole.rows.length === 0) {
        leaks.push(`role:${role}:missing`);
        continue;
      }

      for (const table of ALL_13_TABLES) {
        const privRes = await pool.query(
          `SELECT (
             has_table_privilege($1, $2, 'SELECT')
             OR has_table_privilege($1, $2, 'INSERT')
             OR has_table_privilege($1, $2, 'UPDATE')
             OR has_table_privilege($1, $2, 'DELETE')
           ) AS any_priv`,
          [role, `public.${table}`],
        );
        if (privRes.rows[0]?.any_priv !== false) {
          leaks.push(`${role}:table:${table}`);
        }
      }

      const fnRes = await pool.query(
        `SELECT
           has_function_privilege($1, 'public.create_household_with_owner(text, text, text)', 'EXECUTE') AS can_create_hh,
           has_function_privilege($1, 'public.accept_household_invitation(text, text, text)', 'EXECUTE') AS can_accept`,
        [role],
      );
      if (fnRes.rows[0]?.can_create_hh !== false) {
        leaks.push(`${role}:fn:create_household_with_owner`);
      }
      if (fnRes.rows[0]?.can_accept !== false) {
        leaks.push(`${role}:fn:accept_household_invitation`);
      }
    }

    if (leaks.length === 0) {
      recordResult(
        results,
        'GROUP_C3_ANON_AUTH_DENIAL',
        'PASS',
        'anon and authenticated have zero table privileges (13/13) and zero SECURITY DEFINER function EXECUTE privileges.',
      );
    } else {
      recordResult(
        results,
        'GROUP_C3_ANON_AUTH_DENIAL',
        'FAIL',
        `Detected unauthorized grants or missing roles: ${leaks.join(', ')}`,
      );
    }
  } finally {
    await pool.end();
  }
}

async function runDataApiDenialProbes(supabaseUrl, anonKey, testJwt, results) {
  const baseUrl = supabaseUrl.replace(/\/+$/, '');
  const probeTables = ['water_meters', 'households', 'profiles'];
  const headerSets = [
    {
      label: 'anon',
      headers: {
        apikey: anonKey,
        Authorization: `Bearer ${anonKey}`,
        Accept: 'application/json',
      },
    },
  ];
  if (testJwt && !isPlaceholder(testJwt)) {
    headerSets.push({
      label: 'authenticated-jwt',
      headers: {
        apikey: anonKey,
        Authorization: `Bearer ${testJwt}`,
        Accept: 'application/json',
      },
    });
  }

  const failures = [];
  const observations = [];

  for (const { label, headers } of headerSets) {
    for (const table of probeTables) {
      const endpoint = `${baseUrl}/rest/v1/${table}?select=*&limit=1`;
      try {
        const res = await fetch(endpoint, {
          method: 'GET',
          headers,
          signal: AbortSignal.timeout(10000),
        });
        const text = await res.text();
        let parsed = null;
        try {
          parsed = JSON.parse(text);
        } catch {
          parsed = null;
        }
        observations.push(
          `${label}:${table}->HTTP_${res.status}${parsed && typeof parsed.code === 'string' ? `(${parsed.code})` : ''}`,
        );
        // Official Supabase Data API disablement may return 401/403/404 OR specifically PostgREST
        // HTTP 503 with code=PGRST002 ("no exposed schemas" / schema cache disabled). Generic 503s
        // without PGRST002 remain rejected to avoid masking unrelated outages.
        const isDisabledPostgrest =
          res.status === 503 &&
          parsed !== null &&
          typeof parsed === 'object' &&
          !Array.isArray(parsed) &&
          parsed.code === 'PGRST002';
        const rejected =
          res.status === 401 || res.status === 403 || res.status === 404 || isDisabledPostgrest;
        const leakedRows = Array.isArray(parsed);
        if (!rejected || leakedRows) {
          failures.push(
            `${label}:${table} unexpected HTTP ${res.status}${leakedRows ? ' (returned JSON array!)' : ''}`,
          );
        }
      } catch (err) {
        failures.push(
          `${label}:${table} network error: ${err instanceof Error ? err.message : String(err)}`,
        );
      }
    }
  }

  if (failures.length === 0) {
    recordResult(
      results,
      'DATA_API_HTTP_DENIAL',
      'PASS',
      `All /rest/v1/* probes rejected cleanly (${observations.join(', ')}).`,
    );
  } else {
    recordResult(
      results,
      'DATA_API_HTTP_DENIAL',
      'FAIL',
      `Data API denial probe failed: ${failures.join('; ')}`,
    );
  }
}

async function runJwksAndMeSmokeChecks(jose, env, requireJwt, results) {
  const jwksUrl = env.SUPABASE_JWKS_URL;
  const issuer = env.SUPABASE_JWT_ISSUER;
  const audience = env.SUPABASE_JWT_AUDIENCE || 'authenticated';
  const testJwt = env.STAGING_TEST_JWT;
  const apiBase = (env.API_PUBLIC_URL || 'http://localhost:4000').replace(/\/+$/, '');

  // 3A: Verify JWKS endpoint returns >= 1 asymmetric public key
  try {
    const res = await fetch(jwksUrl, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) {
      recordResult(
        results,
        'AUTH_JWKS_ENDPOINT',
        'FAIL',
        `JWKS endpoint returned HTTP ${res.status}.`,
      );
      return;
    }
    const body = await res.json();
    const keys = Array.isArray(body?.keys) ? body.keys : [];
    const algs = [...new Set(keys.map((k) => k.alg || k.kty || 'unknown'))];
    if (keys.length === 0) {
      recordResult(
        results,
        'AUTH_JWKS_ENDPOINT',
        'FAIL',
        'JWKS endpoint returned 0 keys (keys: []). Check if Supabase project still uses legacy HS256 instead of asymmetric JWT signing keys.',
      );
      return;
    }
    recordResult(
      results,
      'AUTH_JWKS_ENDPOINT',
      'PASS',
      `JWKS endpoint returned ${keys.length} active key(s) (${algs.join(', ')}).`,
    );
  } catch (err) {
    recordResult(
      results,
      'AUTH_JWKS_ENDPOINT',
      'FAIL',
      `Failed fetching JWKS: ${err instanceof Error ? err.message : String(err)}`,
    );
    return;
  }

  // 3B: Live JWT cryptographic verification + GET /api/v1/me smoke test
  if (!testJwt || isPlaceholder(testJwt)) {
    recordResult(
      results,
      'AUTH_LIVE_JWT_AND_ME',
      requireJwt ? 'FAIL' : 'SKIPPED',
      'STAGING_TEST_JWT is not set in .env. Set a real Staging user access JWT to verify jose jwtVerify and GET /api/v1/me.',
    );
    return;
  }

  try {
    const jwks = jose.createRemoteJWKSet(new URL(jwksUrl));
    const verified = await jose.jwtVerify(testJwt, jwks, { issuer, audience });
    const sub = typeof verified.payload.sub === 'string' ? verified.payload.sub : '';
    if (!UUID_REGEX.test(sub)) {
      recordResult(
        results,
        'AUTH_LIVE_JWT_VERIFY',
        'FAIL',
        'JWT verified cryptographically, but sub claim is not a valid RFC4122 UUID.',
      );
      return;
    }
    recordResult(
      results,
      'AUTH_LIVE_JWT_VERIFY',
      'PASS',
      `Live Staging JWT verified via remote JWKS (alg=${verified.protectedHeader.alg || 'unknown'}, sub=${sub.slice(0, 8)}..., aud=${audience}).`,
    );
  } catch (err) {
    recordResult(
      results,
      'AUTH_LIVE_JWT_VERIFY',
      'FAIL',
      `Live Staging JWT failed jose jwtVerify: ${err instanceof Error ? err.message : String(err)}`,
    );
    return;
  }

  // 3C: Negative probe (no auth -> 401) + Positive probe (real JWT -> 200) on /api/v1/me
  try {
    const unauthRes = await fetch(`${apiBase}/api/v1/me`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(10000),
    });
    if (unauthRes.status !== 401) {
      recordResult(
        results,
        'API_ME_UNAUTH_FAIL_CLOSED',
        'FAIL',
        `GET ${apiBase}/api/v1/me without token returned HTTP ${unauthRes.status} (expected 401).`,
      );
      return;
    }

    const meRes = await fetch(`${apiBase}/api/v1/me`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${testJwt}`,
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(10000),
    });
    if (meRes.status !== 200) {
      recordResult(
        results,
        'API_ME_LIVE_SMOKE',
        'FAIL',
        `GET ${apiBase}/api/v1/me with real Staging JWT returned HTTP ${meRes.status} (expected 200).`,
      );
      return;
    }
    const payload = await meRes.json();
    const hasProfile = Boolean(payload && typeof payload.profile === 'object' && payload.profile);
    const householdsCount = Array.isArray(payload?.households) ? payload.households.length : -1;
    if (!hasProfile || householdsCount < 0) {
      recordResult(
        results,
        'API_ME_LIVE_SMOKE',
        'FAIL',
        'GET /api/v1/me returned 200 but missed expected { profile, households } shape.',
      );
      return;
    }
    recordResult(
      results,
      'API_ME_LIVE_SMOKE',
      'PASS',
      `GET ${apiBase}/api/v1/me rejected unauthenticated request (401) and accepted live Staging JWT (200, households=${householdsCount}).`,
    );
  } catch (err) {
    recordResult(
      results,
      'API_ME_LIVE_SMOKE',
      'FAIL',
      `Failed reaching ${apiBase}/api/v1/me: ${err instanceof Error ? err.message : String(err)}`,
    );
  }
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    printHelp();
    process.exit(0);
  }

  const { env, loadedFile } = loadEnvFile(opts.envFile);
  process.stdout.write(
    `ZenQua Staging Verification (env source: ${loadedFile ? opts.envFile : 'process.env only'})\n`,
  );

  const requiredVars = [
    'DATABASE_URL',
    'SUPABASE_URL',
    'SUPABASE_ANON_KEY',
    'SUPABASE_JWT_ISSUER',
    'SUPABASE_JWKS_URL',
  ];
  const missingOrPlaceholder = requiredVars.filter((k) => isPlaceholder(env[k]));
  if (missingOrPlaceholder.length > 0) {
    process.stderr.write(
      `ABORTED: Missing or placeholder Staging environment variable(s): ${missingOrPlaceholder.join(', ')}\n` +
        'Fill real Staging credentials in .env per infra/supabase/STAGING_RUNBOOK.md before running.\n',
    );
    process.exit(1);
  }

  if (!opts.allowLocal && isLocalHostUrl(env.DATABASE_URL)) {
    process.stderr.write(
      'ABORTED: DATABASE_URL points to localhost/127.0.0.1. Point DATABASE_URL to Supabase Staging (or pass --allow-local explicitly).\n',
    );
    process.exit(1);
  }

  process.stdout.write(`Target DB host:       ${describeHostOnly(env.DATABASE_URL)}\n`);
  process.stdout.write(`Target Supabase host: ${describeHostOnly(env.SUPABASE_URL)}\n`);
  process.stdout.write(
    `Target API host:      ${describeHostOnly(env.API_PUBLIC_URL || 'http://localhost:4000')}\n\n`,
  );

  const { Pool, jose } = await loadWorkspaceDeps();
  const results = [];

  await runGroupCCatalogChecks(Pool, env.DATABASE_URL, results);
  await runDataApiDenialProbes(
    env.SUPABASE_URL,
    env.SUPABASE_ANON_KEY,
    env.STAGING_TEST_JWT,
    results,
  );
  await runJwksAndMeSmokeChecks(jose, env, opts.requireJwt, results);

  const failed = results.filter((r) => r.status === 'FAIL');
  const skipped = results.filter((r) => r.status === 'SKIPPED');
  const passed = results.filter((r) => r.status === 'PASS');

  process.stdout.write(
    `\nSummary: ${passed.length} PASS, ${failed.length} FAIL, ${skipped.length} SKIPPED.\n`,
  );

  if (failed.length > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  process.stderr.write(`Fatal error: ${err instanceof Error ? err.message : String(err)}\n`);
  process.exit(1);
});
