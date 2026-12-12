import { type TirtaChatReplyPayload } from './ai-schemas.js';
import { type SanitizedAiHouseholdContext } from './pii-sanitizer.js';

function formatIdNumber(val: number | string): string {
  const num = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(num)) return String(val);
  return new Intl.NumberFormat('id-ID', {
    maximumFractionDigits: Number.isInteger(num) ? 0 : 1,
  }).format(num);
}

/**
 * Deterministic, grounded Bahasa Indonesia fallback reply when Groq is disabled,
 * rate-limited, timed out, failing, or returns invalid schema output (AGENTS.md §9).
 * Uses ONLY authoritative server-calculated facts; zero fabricated % / Rp / leak diagnoses.
 */
export function buildDeterministicTirtaFallback(params: {
  context: SanitizedAiHouseholdContext;
  userMessage: string;
  reasonCode: string;
}): TirtaChatReplyPayload {
  const { context, userMessage } = params;
  const q = userMessage.toLowerCase();

  const totalText = `${formatIdNumber(context.totalLiters)} L`;
  const avgText = context.dailyAverageLiters
    ? `${formatIdNumber(context.dailyAverageLiters)} L/hari`
    : 'belum cukup catatan';

  const parts: string[] = [];
  const actions: string[] = [];

  if (q.includes('grafik') || q.includes('perkiraan') || q.includes('langsung')) {
    parts.push(
      `Pada ${context.periodLabel}, status data rumah Anda adalah "${context.measurementLabel}" dengan total ${totalText} (rata-rata ${avgText}). ` +
        'Label "Catatan Langsung" muncul ketika jarak antar catatan sekitar 1 hari, sedangkan "Perkiraan Harian" membagi rata selisih pemakaian saat pencatatan dilakukan berselang beberapa hari.',
    );
    actions.push('Catat angka meteran secara berkala 1–2 hari sekali agar grafik semakin akurat.');
    actions.push('Buka menu Laporan untuk melihat rincian per meteran dan mengekspor ringkasan.');
  } else if (
    q.includes('tinggi') ||
    q.includes('naik') ||
    q.includes('anomali') ||
    q.includes('bocor') ||
    q.includes('peringatan')
  ) {
    const top = context.openAlertsSummary[0];
    if (context.openAlertsCount > 0 && top) {
      parts.push(
        `Saat ini terdapat ${context.openAlertsCount} peringatan pemakaian tidak biasa (kemungkinan anomali). ` +
          `Pada ${top.slot}, laju tercatat sekitar ${formatIdNumber(top.actualRateLitersPerDay)} L/hari dibandingkan kebiasaan normal sekitar ${formatIdNumber(top.baselineMedianLitersPerDay)} L/hari.`,
      );
      actions.push(
        'Buka halaman Peringatan untuk memeriksa Rincian Perbandingan tanggal lonjakan.',
      );
      actions.push(
        'Periksa keran, tangki toilet, atau aktivitas rumah tambahan pada tanggal tersebut.',
      );
    } else {
      parts.push(
        `Tidak ada peringatan aktif saat ini. Total pemakaian ${context.periodLabel} tercatat ${totalText} (rata-rata ${avgText}). ` +
          'Sistem memerlukan minimal 7 catatan berkala yang valid per meteran agar pemantauan pola normal aktif penuh.',
      );
      actions.push(
        'Pantau progres "Pola normal: X dari 7 catatan" di halaman Ringkasan atau Meteran.',
      );
      actions.push('Periksa apakah angka meteran berubah saat seluruh keran rumah ditutup.');
    }
  } else {
    parts.push(
      `Ringkasan catatan rumah Anda (${context.periodLabel}): total ${totalText} dengan rata-rata ${avgText} (${context.measurementLabel}).`,
    );
    if (context.activeTargetLitersPerDay) {
      const targetTxt = `${formatIdNumber(context.activeTargetLitersPerDay)} L/hari`;
      parts.push(
        context.targetStatus === 'OVER_TARGET'
          ? `Rata-rata ini berada di atas target harian ${targetTxt}.`
          : context.targetStatus === 'ON_TARGET'
            ? `Pemakaian masih sesuai target harian ${targetTxt}.`
            : `Target harian aktif adalah ${targetTxt}.`,
      );
    }
    if (context.projectedMonthlyLiters) {
      parts.push(
        `${context.forecastLabel}: sekitar ${formatIdNumber(context.projectedMonthlyLiters)} L.`,
      );
    } else {
      parts.push(
        'Perkiraan bulan ini belum tersedia; catat minimal 2 kali dalam rentang 3 hari agar perkiraan muncul.',
      );
    }
    actions.push(
      'Matikan keran saat menyabun atau menyikat gigi dan gunakan ember saat mencuci kendaraan.',
    );
    actions.push('Cek tangki toilet dan sambungan keran bila rata-rata harian meningkat.');
    actions.push(
      'Buka menu Saran Hemat Air untuk daftar langkah praktis sesuai catatan rumah Anda.',
    );
  }

  return {
    reply: parts.join(' '),
    suggestedActions: actions.slice(0, 3),
    disclaimer:
      'Saran praktis (tanpa AI): ringkasan otomatis dari catatan meteran Anda, bukan diagnosis pasti kebocoran pipa.',
  };
}
