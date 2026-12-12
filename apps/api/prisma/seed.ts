// ZenQua Local / Demo Seed Script (STRICTLY ISOLATED FROM PRODUCTION — AGENTS.md Section 6, DEC-021, R-07)
// Connects as zenqua_app_runtime and executes strictly inside transaction-scoped RLS context.
// Aborts immediately unless APP_ENV is explicitly 'local' or 'staging'.

import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';
import { PrismaClient, type Prisma } from '../src/generated/prisma/client.js';
import {
  DEFAULT_ANOMALY_CONFIG,
  evaluateMeterAnomaly,
} from '../src/modules/intelligence/engines/anomaly.engine.js';

const appEnv = (process.env.APP_ENV ?? 'local').trim().toLowerCase();
const nodeEnv = (process.env.NODE_ENV ?? 'development').trim().toLowerCase();

if (
  (appEnv !== 'local' && appEnv !== 'staging') ||
  appEnv === 'production' ||
  nodeEnv === 'production'
) {
  process.stderr.write(
    `REFUSED: Demo seed script is strictly forbidden in APP_ENV=${appEnv} / NODE_ENV=${nodeEnv}.\n`,
  );
  process.exit(1);
}

const databaseUrl =
  process.env.DATABASE_URL ??
  'postgresql://zenqua_app_runtime:zenqua_local_runtime_pass@localhost:5433/zenqua_local?schema=public';

// Deterministic non-production demo user UUIDs (safe fictional fixtures)
const DEMO_USERS = {
  sariOwner: '10000000-0000-4000-8000-000000000001',
  dimasMember: '10000000-0000-4000-8000-000000000002',
  budiOwner: '10000000-0000-4000-8000-000000000003',
} as const;

async function main(): Promise<void> {
  const pool = new Pool({ connectionString: databaseUrl, max: 4 });
  const adapter = new PrismaPg(pool);
  const prisma = new PrismaClient({ adapter });

  try {
    // 1. Seed demo profiles (strictly own-user RLS)
    for (const [userId, displayName, preferredUnit] of [
      [DEMO_USERS.sariOwner, 'Sari Wulandari (Demo)', 'CUBIC_METER'],
      [DEMO_USERS.dimasMember, 'Dimas Pratama (Demo)', 'LITER'],
      [DEMO_USERS.budiOwner, 'Budi Santoso (Demo)', 'CUBIC_METER'],
    ] as const) {
      await prisma.$transaction(async (tx) => {
        await tx.$executeRaw`SELECT set_config('app.current_user_id', ${userId}, true)`;
        await tx.profile.upsert({
          where: { userId },
          update: { displayName, preferredUnit },
          create: { userId, displayName, preferredUnit },
        });
      });
    }

    // 2. Idempotently ensure Demo Household A ("Rumah Keluarga Sari")
    const householdAId = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT set_config('app.current_user_id', ${DEMO_USERS.sariOwner}, true)`;
      const existing = await tx.household.findFirst({
        where: { name: 'Rumah Keluarga Sari (Demo)' },
        select: { id: true },
      });
      if (existing) return existing.id;

      const created = await tx.$queryRaw<{ id: string }[]>`
        SELECT id FROM public.create_household_with_owner(
          'Rumah Keluarga Sari (Demo)',
          'Asia/Jakarta',
          'seed-cli-household-a'
        )
      `;
      return created[0]!.id;
    });

    // 3. Seed Main PDAM Meter (11 consecutive readings = 10 intervals satisfying R-07 >= 7 baseline + anomaly spike)
    //    plus Garden Sub-Meter (contributes_to_household_total = false, 4 readings) and Daily Target 450 L/hari
    await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT set_config('app.current_user_id', ${DEMO_USERS.sariOwner}, true)`;
      await tx.$executeRaw`SELECT set_config('app.current_household_id', ${householdAId}, true)`;

      let mainMeter = await tx.waterMeter.findFirst({
        where: { householdId: householdAId, name: 'Meteran Utama PDAM' },
      });
      if (!mainMeter) {
        mainMeter = await tx.waterMeter.create({
          data: {
            householdId: householdAId,
            name: 'Meteran Utama PDAM',
            locationLabel: 'Halaman Depan',
            sourceUnit: 'CUBIC_METER',
            sourceType: 'MANUAL',
            contributesToHouseholdTotal: true,
            isActive: true,
          },
        });
      }

      // 11 consecutive readings (10 intervals): normal ~0.41 m3/day (410 L/day) + 1 unusual spike 0.74 m3/day (740 L/day)
      const mainReadings: Array<[string, string, string]> = [
        ['2026-11-20T07:00:00+07:00', '138.000', '138000.000'],
        ['2026-11-21T07:00:00+07:00', '138.400', '138400.000'],
        ['2026-11-22T07:00:00+07:00', '138.820', '138820.000'],
        ['2026-11-23T07:00:00+07:00', '139.210', '139210.000'],
        ['2026-11-24T07:00:00+07:00', '139.630', '139630.000'],
        ['2026-11-25T07:00:00+07:00', '140.040', '140040.000'],
        ['2026-11-26T07:00:00+07:00', '140.460', '140460.000'],
        ['2026-11-27T07:00:00+07:00', '140.860', '140860.000'],
        ['2026-11-28T07:00:00+07:00', '141.280', '141280.000'],
        ['2026-11-29T07:00:00+07:00', '141.700', '141700.000'],
        ['2026-11-30T07:00:00+07:00', '142.440', '142440.000'],
      ];

      for (const [iso, rawVal, canonVal] of mainReadings) {
        const recordedAt = new Date(iso);
        await tx.meterReading.upsert({
          where: {
            waterMeterId_recordedAt: { waterMeterId: mainMeter.id, recordedAt },
          },
          update: {},
          create: {
            householdId: householdAId,
            waterMeterId: mainMeter.id,
            recordedAt,
            rawValue: rawVal,
            rawUnit: 'CUBIC_METER',
            canonicalLiters: canonVal,
            source: 'MANUAL',
            qualityStatus: 'VALID',
            recordedByUserId: DEMO_USERS.sariOwner,
          },
        });
      }

      let gardenSubMeter = await tx.waterMeter.findFirst({
        where: { householdId: householdAId, name: 'Meteran Taman (Tambahan)' },
      });
      if (!gardenSubMeter) {
        gardenSubMeter = await tx.waterMeter.create({
          data: {
            householdId: householdAId,
            name: 'Meteran Taman (Tambahan)',
            locationLabel: 'Taman Belakang',
            sourceUnit: 'LITER',
            sourceType: 'MANUAL',
            contributesToHouseholdTotal: false,
            isActive: true,
          },
        });
      }

      const subReadings: Array<[string, string]> = [
        ['2026-11-26T07:30:00+07:00', '1000.000'],
        ['2026-11-27T07:30:00+07:00', '1045.000'],
        ['2026-11-28T07:30:00+07:00', '1090.000'],
        ['2026-11-29T07:30:00+07:00', '1140.000'],
      ];

      for (const [iso, liters] of subReadings) {
        const recordedAt = new Date(iso);
        await tx.meterReading.upsert({
          where: {
            waterMeterId_recordedAt: { waterMeterId: gardenSubMeter.id, recordedAt },
          },
          update: {},
          create: {
            householdId: householdAId,
            waterMeterId: gardenSubMeter.id,
            recordedAt,
            rawValue: liters,
            rawUnit: 'LITER',
            canonicalLiters: liters,
            source: 'MANUAL',
            qualityStatus: 'VALID',
            recordedByUserId: DEMO_USERS.sariOwner,
          },
        });
      }

      await tx.consumptionGoal.upsert({
        where: {
          householdId_effectiveFrom: {
            householdId: householdAId,
            effectiveFrom: new Date('2026-11-01T00:00:00.000Z'),
          },
        },
        update: {},
        create: {
          householdId: householdAId,
          targetLitersPerDay: '450.000',
          effectiveFrom: new Date('2026-11-01T00:00:00.000Z'),
          createdByUserId: DEMO_USERS.sariOwner,
        },
      });

      // K-3: Evaluate seeded Day-10 spike (740 L/day vs 420 L/day median) and idempotently persist
      // one immutable OPEN non-diagnostic Alert so Screen 13 demonstrates Rincian Perbandingan out-of-the-box.
      const seededMainReadings = await tx.meterReading.findMany({
        where: { householdId: householdAId, waterMeterId: mainMeter.id },
        orderBy: { recordedAt: 'asc' },
        select: {
          id: true,
          waterMeterId: true,
          recordedAt: true,
          rawValue: true,
          rawUnit: true,
          canonicalLiters: true,
          qualityStatus: true,
        },
      });

      const evaluation = evaluateMeterAnomaly({
        householdId: householdAId,
        meter: {
          id: mainMeter.id,
          name: mainMeter.name,
          locationLabel: mainMeter.locationLabel,
          sourceUnit: mainMeter.sourceUnit,
          contributesToHouseholdTotal: mainMeter.contributesToHouseholdTotal,
          isActive: mainMeter.isActive,
        },
        readings: seededMainReadings.map((r) => ({
          id: r.id,
          waterMeterId: r.waterMeterId,
          recordedAt: r.recordedAt,
          rawValue: r.rawValue.toFixed(3),
          rawUnit: r.rawUnit,
          canonicalLiters: r.canonicalLiters.toFixed(3),
          qualityStatus: r.qualityStatus,
        })),
        config: DEFAULT_ANOMALY_CONFIG,
        evaluateLatestInterval: true,
      });

      if (evaluation.triggeredAnomaly) {
        const candidate = evaluation.triggeredAnomaly;
        const endReadingId = candidate.evidenceSnapshot.endReadingId;
        const existingAlerts = await tx.alert.findMany({
          where: { householdId: householdAId, waterMeterId: mainMeter.id },
          select: { id: true, evidenceSnapshot: true },
        });
        const alreadySeeded = existingAlerts.some((a) => {
          const snap = a.evidenceSnapshot as Record<string, unknown> | null;
          return snap && snap.endReadingId === endReadingId;
        });

        if (!alreadySeeded) {
          const alertRow = await tx.alert.create({
            data: {
              householdId: householdAId,
              waterMeterId: mainMeter.id,
              severity: candidate.severity,
              status: 'OPEN',
              title: candidate.title,
              message: candidate.message,
              evidenceSnapshot: candidate.evidenceSnapshot as unknown as Prisma.InputJsonValue,
              triggeredAt: new Date(candidate.evidenceSnapshot.intervalEndAt),
            },
            select: { id: true, severity: true },
          });

          await tx.auditLog.create({
            data: {
              householdId: householdAId,
              actorUserId: DEMO_USERS.sariOwner,
              action: 'ANOMALY_ALERT_CREATED',
              entityType: 'alert',
              entityId: alertRow.id,
              requestId: 'seed-cli-anomaly-alert',
              metadata: {
                waterMeterId: mainMeter.id,
                severity: alertRow.severity,
                seeded: true,
              },
            },
          });
        }
      }
    });

    // 4. Seed Separate Demo Household B ("Rumah Keluarga Budi") for cross-tenant isolation testing
    await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT set_config('app.current_user_id', ${DEMO_USERS.budiOwner}, true)`;
      const existing = await tx.household.findFirst({
        where: { name: 'Rumah Keluarga Budi (Demo)' },
        select: { id: true },
      });
      if (!existing) {
        await tx.$queryRaw`
          SELECT id FROM public.create_household_with_owner(
            'Rumah Keluarga Budi (Demo)',
            'Asia/Jakarta',
            'seed-cli-household-b'
          )
        `;
      }
    });

    process.stdout.write(
      `Seed completed cleanly for APP_ENV=${appEnv} (Household A=${householdAId}, 11 main readings + 4 sub-meter readings + Household B).\n`,
    );
  } finally {
    await prisma.$disconnect();
    await pool.end();
  }
}

void main();
