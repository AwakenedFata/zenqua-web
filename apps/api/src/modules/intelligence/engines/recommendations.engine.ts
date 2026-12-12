import { type MeterAnomalyEvaluation } from './anomaly.engine.js';
import { type HouseholdAnalyticsResult } from './consumption.engine.js';

export interface OpenAlertFact {
  id: string;
  meterName: string;
  actualRateLitersPerDay: number;
  baselineMedianLitersPerDay: number;
  severity: 'LOW' | 'MEDIUM' | 'HIGH';
}

export interface RuleRecommendationCandidate {
  ruleKey: string;
  priority: number;
  title: string;
  summary: string;
  actionSteps: string[];
  evidenceSnapshot: {
    ruleKey: string;
    basisType: 'HOUSEHOLD_DATA' | 'GENERAL_GUIDE';
    basisLabel: 'Dari Catatan Rumah Anda' | 'Panduan Umum';
    sourceTag: 'Saran praktis (tanpa AI)';
    facts: Record<string, unknown>;
    feedback: 'HELPFUL' | 'NOT_HELPFUL' | 'COMPLETED' | null;
    feedbackUpdatedAt: string | null;
  };
}

export interface BuildRuleRecommendationsInput {
  analytics: HouseholdAnalyticsResult;
  meterBaselines: readonly MeterAnomalyEvaluation[];
  openAlerts: readonly OpenAlertFact[];
}

function fmtIdLiters(value: number | string, maxFractionDigits = 1): string {
  const num = typeof value === 'number' ? value : Number(value);
  return new Intl.NumberFormat('id-ID', {
    minimumFractionDigits: 0,
    maximumFractionDigits: maxFractionDigits,
  }).format(Number.isFinite(num) ? num : 0);
}

/**
 * Deterministic rule-based recommendation engine (Phase 6A — zero LLM/Groq dependency).
 * Generates 3-5 grounded Bahasa Indonesia recommendations strictly from server facts,
 * without fabricating savings percentages, Rupiah costs, or confirmed pipe-leak diagnoses.
 */
export function buildRuleBasedRecommendations(
  input: BuildRuleRecommendationsInput,
): RuleRecommendationCandidate[] {
  const candidates: RuleRecommendationCandidate[] = [];
  const { analytics, meterBaselines, openAlerts } = input;

  // Rule 1: Active OPEN unusual-usage alert (Priority 1)
  if (openAlerts.length > 0) {
    const topAlert = openAlerts[0]!;
    candidates.push({
      ruleKey: 'OPEN_ANOMALY_INSPECTION',
      priority: 1,
      title: `Periksa lonjakan pemakaian di ${topAlert.meterName}`,
      summary: `${topAlert.meterName} mencatat rata-rata ${fmtIdLiters(topAlert.actualRateLitersPerDay)} L/hari dibandingkan kebiasaan normal ${fmtIdLiters(topAlert.baselineMedianLitersPerDay)} L/hari. Ini adalah pemakaian tidak biasa (kemungkinan anomali), bukan pasti pipa bocor.`,
      actionSteps: [
        'Periksa keran dapur, kamar mandi, dan taman untuk memastikan tidak ada yang menetes terus-menerus.',
        'Cek tangki kloset duduk apakah air terus mengalir pelan ke mangkuk kloset.',
        'Tinjau apakah ada aktivitas tambahan pada tanggal tersebut (mis. mencuci besar, mengisi tandon, atau tamu).',
        'Catat ulang angka meteran malam ini dan besok pagi saat tidak ada pemakaian untuk memastikan angka tetap stabil.',
      ],
      evidenceSnapshot: {
        ruleKey: 'OPEN_ANOMALY_INSPECTION',
        basisType: 'HOUSEHOLD_DATA',
        basisLabel: 'Dari Catatan Rumah Anda',
        sourceTag: 'Saran praktis (tanpa AI)',
        facts: {
          alertId: topAlert.id,
          meterName: topAlert.meterName,
          actualRateLitersPerDay: topAlert.actualRateLitersPerDay,
          baselineMedianLitersPerDay: topAlert.baselineMedianLitersPerDay,
          openAlertsCount: openAlerts.length,
        },
        feedback: null,
        feedbackUpdatedAt: null,
      },
    });
  }

  // Rule 2: Daily average exceeds active household daily target (Priority 1)
  if (
    analytics.targetStatus === 'OVER_TARGET' &&
    analytics.dailyAverageLiters !== null &&
    analytics.activeTargetLitersPerDay !== null
  ) {
    const avg = Number(analytics.dailyAverageLiters);
    const target = Number(analytics.activeTargetLitersPerDay);
    const overBy = Math.max(0, Math.round((avg - target) * 10) / 10);
    candidates.push({
      ruleKey: 'ABOVE_DAILY_TARGET',
      priority: openAlerts.length > 0 ? 2 : 1,
      title: 'Sesuaikan kebiasaan harian agar kembali ke target rumah',
      summary: `Rata-rata pemakaian ${fmtIdLiters(avg)} L/hari saat ini melebihi target harian ${fmtIdLiters(target)} L/hari (selisih sekitar ${fmtIdLiters(overBy)} L/hari pada periode ${analytics.fromDate} s.d. ${analytics.toDate}).`,
      actionSteps: [
        'Persingkat waktu mandi dan matikan keran saat menyabun atau menyikat gigi.',
        'Kumpulkan cucian hingga kapasitas mesin cuci penuh sebelum dinyalakan.',
        'Gunakan wadah saat mencuci sayur atau piring alih-alih membiarkan keran mengalir terus.',
      ],
      evidenceSnapshot: {
        ruleKey: 'ABOVE_DAILY_TARGET',
        basisType: 'HOUSEHOLD_DATA',
        basisLabel: 'Dari Catatan Rumah Anda',
        sourceTag: 'Saran praktis (tanpa AI)',
        facts: {
          dailyAverageLiters: analytics.dailyAverageLiters,
          activeTargetLitersPerDay: analytics.activeTargetLitersPerDay,
          periodTargetLiters: analytics.periodTargetLiters,
          targetVarianceLiters: analytics.targetVarianceLiters,
          fromDate: analytics.fromDate,
          toDate: analytics.toDate,
        },
        feedback: null,
        feedbackUpdatedAt: null,
      },
    });
  }

  // Rule 3: No household daily target configured yet (Priority 2)
  if (analytics.targetStatus === 'NO_TARGET') {
    candidates.push({
      ruleKey: 'SET_HOUSEHOLD_TARGET',
      priority: 2,
      title: 'Atur target harian rumah tangga Anda',
      summary:
        'Rumah Anda belum memiliki target harian. Menetapkan batas liter per hari membantu keluarga melihat apakah pemakaian harian sudah sesuai rencana.',
      actionSteps: [
        'Buka menu Target Harian dan tentukan target awal sesuai jumlah penghuni rumah.',
        'Sesuaikan kembali target setelah melihat catatan pemakaian selama 7 hari pertama.',
      ],
      evidenceSnapshot: {
        ruleKey: 'SET_HOUSEHOLD_TARGET',
        basisType: 'HOUSEHOLD_DATA',
        basisLabel: 'Dari Catatan Rumah Anda',
        sourceTag: 'Saran praktis (tanpa AI)',
        facts: {
          activeTargetLitersPerDay: null,
          contributingMetersCount: analytics.contributingMetersCount,
        },
        feedback: null,
        feedbackUpdatedAt: null,
      },
    });
  }

  // Rule 4: One or more active meters are still building 7-interval pattern (Priority 2)
  const coldMeters = meterBaselines.filter(
    (m) => m.anomalyBaselineStatus === 'INSUFFICIENT_BASELINE',
  );
  if (coldMeters.length > 0) {
    const primaryCold = coldMeters[0]!;
    candidates.push({
      ruleKey: 'BUILD_BASELINE_CONSISTENCY',
      priority: 2,
      title: `Lengkapi catatan rutin di ${primaryCold.meterName} (${primaryCold.validIntervalsCount} dari ${primaryCold.requiredIntervals})`,
      summary: `${primaryCold.meterName} baru memiliki ${primaryCold.validIntervalsCount} dari ${primaryCold.requiredIntervals} catatan berkala yang dibutuhkan agar pemantauan pemakaian tidak biasa aktif secara penuh.`,
      actionSteps: [
        'Catat angka meteran setiap pagi atau malam pada jam yang kurang lebih sama.',
        'Cukup beberapa kali catatan rutin lagi agar sistem mengenali kebiasaan normal rumah Anda.',
      ],
      evidenceSnapshot: {
        ruleKey: 'BUILD_BASELINE_CONSISTENCY',
        basisType: 'HOUSEHOLD_DATA',
        basisLabel: 'Dari Catatan Rumah Anda',
        sourceTag: 'Saran praktis (tanpa AI)',
        facts: {
          waterMeterId: primaryCold.waterMeterId,
          meterName: primaryCold.meterName,
          validIntervalsCount: primaryCold.validIntervalsCount,
          requiredIntervals: primaryCold.requiredIntervals,
        },
        feedback: null,
        feedbackUpdatedAt: null,
      },
    });
  }

  // Rule 5: Predominantly estimated multi-day intervals (Priority 3)
  if (analytics.dataMeasurementKind === 'ESTIMATED' || analytics.dataMeasurementKind === 'MIXED') {
    const estimatedDays = analytics.series.filter((d) => d.measurementKind === 'ESTIMATED').length;
    if (estimatedDays >= 3) {
      candidates.push({
        ruleKey: 'REDUCE_ESTIMATED_GAPS',
        priority: 3,
        title: 'Catat lebih sering agar grafik menjadi Catatan Langsung',
        summary: `Terdapat ${estimatedDays} hari pada periode ini yang berstatus Perkiraan Harian karena jarak antar catatan lebih dari satu hari.`,
        actionSteps: [
          'Biasakan mencatat angka meteran tiap 1 hari pada jam yang sama agar lonjakan harian langsung terlihat.',
          'Jika sedang bepergian, catat angka tepat sebelum berangkat dan sesaat setelah pulang.',
        ],
        evidenceSnapshot: {
          ruleKey: 'REDUCE_ESTIMATED_GAPS',
          basisType: 'HOUSEHOLD_DATA',
          basisLabel: 'Dari Catatan Rumah Anda',
          sourceTag: 'Saran praktis (tanpa AI)',
          facts: {
            estimatedDaysCount: estimatedDays,
            dataMeasurementKind: analytics.dataMeasurementKind,
          },
          feedback: null,
          feedbackUpdatedAt: null,
        },
      });
    }
  }

  // Rule 6: On-target reinforcement when usage is healthy (Priority 3)
  if (
    analytics.targetStatus === 'ON_TARGET' &&
    analytics.dailyAverageLiters !== null &&
    analytics.activeTargetLitersPerDay !== null &&
    openAlerts.length === 0
  ) {
    candidates.push({
      ruleKey: 'MAINTAIN_ON_TARGET_HABITS',
      priority: 3,
      title: 'Pertahankan kebiasaan hemat air rumah Anda',
      summary: `Rata-rata pemakaian ${fmtIdLiters(analytics.dailyAverageLiters)} L/hari berada dalam batas target harian ${fmtIdLiters(analytics.activeTargetLitersPerDay)} L/hari (${analytics.fromDate} s.d. ${analytics.toDate}).`,
      actionSteps: [
        'Lanjutkan pencatatan rutin agar perubahan kecil tetap cepat terpantau.',
        'Lakukan pemeriksaan visual ringan pada keran dan tangki toilet sebulan sekali.',
      ],
      evidenceSnapshot: {
        ruleKey: 'MAINTAIN_ON_TARGET_HABITS',
        basisType: 'HOUSEHOLD_DATA',
        basisLabel: 'Dari Catatan Rumah Anda',
        sourceTag: 'Saran praktis (tanpa AI)',
        facts: {
          dailyAverageLiters: analytics.dailyAverageLiters,
          activeTargetLitersPerDay: analytics.activeTargetLitersPerDay,
          totalLiters: analytics.totalLiters,
        },
        feedback: null,
        feedbackUpdatedAt: null,
      },
    });
  }

  // Fallback general starter tips when household has zero readings or fewer than 3 cards
  if (analytics.measuredIntervalsInPeriod === 0 || candidates.length < 3) {
    const generalTips: RuleRecommendationCandidate[] = [
      {
        ruleKey: 'GENERAL_TAP_CHECK',
        priority: 3,
        title: 'Periksa keran dan sambungan air secara berkala',
        summary:
          'Panduan umum konservasi air rumah tangga: pemeriksaan keran dan sambungan membantu mencegah pemborosan air tanpa disadari.',
        actionSteps: [
          'Pastikan semua keran tertutup rapat tanpa tetesan setelah dipakai.',
          'Ganti karet seal keran yang mulai aus sebelum tetesan membesar.',
        ],
        evidenceSnapshot: {
          ruleKey: 'GENERAL_TAP_CHECK',
          basisType: 'GENERAL_GUIDE',
          basisLabel: 'Panduan Umum',
          sourceTag: 'Saran praktis (tanpa AI)',
          facts: { reason: 'general_conservation_practice' },
          feedback: null,
          feedbackUpdatedAt: null,
        },
      },
      {
        ruleKey: 'GENERAL_BATHROOM_LAUNDRY',
        priority: 3,
        title: 'Optimalkan pemakaian air di kamar mandi dan cucian',
        summary:
          'Panduan umum konservasi air rumah tangga: kamar mandi dan mencuci umumnya menjadi aktivitas dengan kebutuhan air harian terbesar.',
        actionSteps: [
          'Gunakan gayung atau shower beraliran sedang dan matikan saat tidak membilas.',
          'Manfaatkan air bilasan terakhir cucian untuk menyiram halaman atau membersihkan lantai teras.',
        ],
        evidenceSnapshot: {
          ruleKey: 'GENERAL_BATHROOM_LAUNDRY',
          basisType: 'GENERAL_GUIDE',
          basisLabel: 'Panduan Umum',
          sourceTag: 'Saran praktis (tanpa AI)',
          facts: { reason: 'general_conservation_practice' },
          feedback: null,
          feedbackUpdatedAt: null,
        },
      },
      {
        ruleKey: 'GENERAL_OUTDOOR_WATERING',
        priority: 3,
        title: 'Siram tanaman pada pagi atau sore hari',
        summary:
          'Panduan umum konservasi air rumah tangga: menyiram tanaman saat matahari tidak terik mengurangi penguapan sia-sia.',
        actionSteps: [
          'Siram langsung ke area tanah di sekitar akar menggunakan gembor atau ember.',
          'Hindari menyiram tanaman pada tengah hari yang terik.',
        ],
        evidenceSnapshot: {
          ruleKey: 'GENERAL_OUTDOOR_WATERING',
          basisType: 'GENERAL_GUIDE',
          basisLabel: 'Panduan Umum',
          sourceTag: 'Saran praktis (tanpa AI)',
          facts: { reason: 'general_conservation_practice' },
          feedback: null,
          feedbackUpdatedAt: null,
        },
      },
    ];

    for (const tip of generalTips) {
      if (candidates.length >= 3) break;
      if (!candidates.some((c) => c.ruleKey === tip.ruleKey)) {
        candidates.push(tip);
      }
    }
  }

  return candidates.sort((a, b) => a.priority - b.priority).slice(0, 5);
}
