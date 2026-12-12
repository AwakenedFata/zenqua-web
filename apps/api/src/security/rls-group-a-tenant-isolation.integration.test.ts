import { randomUUID } from 'node:crypto';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaClient } from '../generated/prisma/client.js';

const testDatabaseUrl =
  process.env.TEST_DATABASE_URL ??
  'postgresql://zenqua_app_runtime:zenqua_local_runtime_pass@localhost:5433/zenqua_test?schema=public';

describe('DEC-013 Group A: Six Behavioral Tenant-Scoped RLS Scenarios (as zenqua_app_runtime)', () => {
  let pool: Pool;
  let prisma: PrismaClient;
  const userA = randomUUID();
  const userB = randomUUID();
  let householdA = '';
  let householdB = '';
  let meterA = '';
  let meterB = '';

  beforeAll(async () => {
    pool = new Pool({ connectionString: testDatabaseUrl, max: 4 });
    prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

    // Create two completely independent households + meters under their own verified contexts
    householdA = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT set_config('app.current_user_id', ${userA}, true)`;
      const rows = await tx.$queryRaw<{ id: string }[]>`
        SELECT id FROM public.create_household_with_owner('GroupA Household A', 'Asia/Jakarta', 'group-a-init')
      `;
      return rows[0]!.id;
    });

    householdB = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT set_config('app.current_user_id', ${userB}, true)`;
      const rows = await tx.$queryRaw<{ id: string }[]>`
        SELECT id FROM public.create_household_with_owner('GroupA Household B', 'Asia/Jakarta', 'group-a-init')
      `;
      return rows[0]!.id;
    });

    meterA = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT set_config('app.current_user_id', ${userA}, true)`;
      await tx.$executeRaw`SELECT set_config('app.current_household_id', ${householdA}, true)`;
      const m = await tx.waterMeter.create({
        data: { householdId: householdA, name: 'Meter A', sourceUnit: 'CUBIC_METER' },
      });
      return m.id;
    });

    meterB = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT set_config('app.current_user_id', ${userB}, true)`;
      await tx.$executeRaw`SELECT set_config('app.current_household_id', ${householdB}, true)`;
      const m = await tx.waterMeter.create({
        data: { householdId: householdB, name: 'Meter B', sourceUnit: 'LITER' },
      });
      return m.id;
    });
  });

  afterAll(async () => {
    await prisma.$disconnect();
    await pool.end();
  });

  it('A1: missing/unset tenant context returns 0 rows on reads and rejects writes (42501)', async () => {
    const rows = await prisma.$transaction(async (tx) => {
      // No app.current_household_id set at all
      return tx.waterMeter.findMany();
    });
    expect(rows).toEqual([]);

    await expect(
      prisma.$transaction(async (tx) => {
        await tx.waterMeter.create({
          data: { householdId: householdA, name: 'Should Fail', sourceUnit: 'LITER' },
        });
      }),
    ).rejects.toThrow(/row-level security/i);
  });

  it('A2: isolates Household A vs Household B WITHOUT any SQL WHERE filter', async () => {
    const metersForA = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT set_config('app.current_household_id', ${householdA}, true)`;
      // Intentionally unfiltered SELECT
      return tx.waterMeter.findMany({ select: { id: true, householdId: true } });
    });

    const metersForB = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT set_config('app.current_household_id', ${householdB}, true)`;
      return tx.waterMeter.findMany({ select: { id: true, householdId: true } });
    });

    expect(metersForA.map((m) => m.id)).toEqual([meterA]);
    expect(metersForB.map((m) => m.id)).toEqual([meterB]);
  });

  it('A3: enforces read/write isolation (INSERT WITH CHECK, UPDATE, DELETE) across tenants', async () => {
    // Attempt cross-tenant INSERT of Household B meter while in Household A context -> rejected
    await expect(
      prisma.$transaction(async (tx) => {
        await tx.$executeRaw`SELECT set_config('app.current_household_id', ${householdA}, true)`;
        await tx.waterMeter.create({
          data: { householdId: householdB, name: 'Cross Tenant Attack', sourceUnit: 'LITER' },
        });
      }),
    ).rejects.toThrow(/row-level security/i);

    // Attempt cross-tenant UPDATE & DELETE of Meter B while in Household A context -> 0 rows affected
    const [updated, deleted] = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT set_config('app.current_household_id', ${householdA}, true)`;
      const upd = await tx.waterMeter.updateMany({
        where: { id: meterB },
        data: { name: 'Hacked B' },
      });
      const del = await tx.waterMeter.deleteMany({ where: { id: meterB } });
      return [upd.count, del.count];
    });

    expect(updated).toBe(0);
    expect(deleted).toBe(0);
  });

  it('A4: transaction rollback discards mutations and clears transaction-local context', async () => {
    const rolledBackName = `RolledBack-${randomUUID()}`;

    await expect(
      prisma.$transaction(async (tx) => {
        await tx.$executeRaw`SELECT set_config('app.current_household_id', ${householdA}, true)`;
        await tx.waterMeter.create({
          data: { householdId: householdA, name: rolledBackName, sourceUnit: 'LITER' },
        });
        throw new Error('INTENTIONAL_ROLLBACK');
      }),
    ).rejects.toThrow('INTENTIONAL_ROLLBACK');

    // Confirm mutation was rolled back
    const afterRollback = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT set_config('app.current_household_id', ${householdA}, true)`;
      return tx.waterMeter.findMany({ where: { name: rolledBackName } });
    });
    expect(afterRollback).toEqual([]);

    // Confirm unset query sees 0 rows (context did not leak outside rolled-back tx)
    const unsetRead = await prisma.$transaction(async (tx) => tx.waterMeter.findMany());
    expect(unsetRead).toEqual([]);
  });

  it('A5: constrained single-connection pool (max: 1) leaks zero residual tenant context across requests', async () => {
    const singleConnPool = new Pool({ connectionString: testDatabaseUrl, max: 1 });
    const singlePrisma = new PrismaClient({ adapter: new PrismaPg(singleConnPool) });

    try {
      // Request 1: Household A
      const r1 = await singlePrisma.$transaction(async (tx) => {
        await tx.$executeRaw`SELECT set_config('app.current_household_id', ${householdA}, true)`;
        return tx.waterMeter.findMany({ select: { id: true } });
      });
      expect(r1.map((x) => x.id)).toEqual([meterA]);

      // Request 2 on the EXACT SAME single connection: unset context -> MUST see 0 rows
      const r2 = await singlePrisma.$transaction(async (tx) =>
        tx.waterMeter.findMany({ select: { id: true } }),
      );
      expect(r2).toEqual([]);

      // Request 3 on the EXACT SAME single connection: Household B -> MUST see only Meter B
      const r3 = await singlePrisma.$transaction(async (tx) => {
        await tx.$executeRaw`SELECT set_config('app.current_household_id', ${householdB}, true)`;
        return tx.waterMeter.findMany({ select: { id: true } });
      });
      expect(r3.map((x) => x.id)).toEqual([meterB]);

      // Request 4: unset again -> 0 rows
      const r4 = await singlePrisma.$transaction(async (tx) =>
        tx.waterMeter.findMany({ select: { id: true } }),
      );
      expect(r4).toEqual([]);
    } finally {
      await singlePrisma.$disconnect();
      await singleConnPool.end();
    }
  });

  it('A6: concurrent parallel tenant requests for Household A and B stay strictly isolated', async () => {
    const results = await Promise.all(
      Array.from({ length: 12 }, (_, idx) => {
        const target = idx % 2 === 0 ? householdA : householdB;
        const expectedMeter = idx % 2 === 0 ? meterA : meterB;
        return prisma.$transaction(async (tx) => {
          await tx.$executeRaw`SELECT set_config('app.current_household_id', ${target}, true)`;
          const rows = await tx.waterMeter.findMany({ select: { id: true, householdId: true } });
          return { expectedMeter, actualIds: rows.map((r) => r.id) };
        });
      }),
    );

    for (const item of results) {
      expect(item.actualIds).toEqual([item.expectedMeter]);
    }
  });
});
