import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:zenqua_mobile/core/auth/auth_controller.dart';
import 'package:zenqua_mobile/core/copy/copy_catalog.dart';
import 'package:zenqua_mobile/core/models/domain_models.dart';
import 'package:zenqua_mobile/core/theme/zenqua_tokens.dart';
import 'package:zenqua_mobile/core/widgets/status_badge.dart';

/// Screen 18: Help, Water Conservation Guide & Approved `Efisiensi & AI` Panel (`/help`, DEC-023 Option A).
/// Accessible both while signed in (fetches live quota stats) and from public Welcome/Auth routes.
class HelpScreen extends ConsumerStatefulWidget {
  const HelpScreen({super.key});

  @override
  ConsumerState<HelpScreen> createState() => _HelpScreenState();
}

class _HelpScreenState extends ConsumerState<HelpScreen> {
  AiQuotaStatus? _quota;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => unawaited(_loadQuota()));
  }

  Future<void> _loadQuota() async {
    final AuthState auth = ref.read(authControllerProvider);
    if (auth.status != AuthStatus.authenticated) return;
    try {
      final AiQuotaStatus res = await ref
          .read(apiServiceProvider)
          .getAiQuotaStatus(householdId: auth.activeHousehold?.householdId);
      if (mounted) setState(() => _quota = res);
    } catch (_) {
      // Non-blocking: Screen 18 stays fully readable even if offline
    }
  }

  @override
  Widget build(BuildContext context) {
    final bool powerSaver = ref.watch(authControllerProvider.select((AuthState s) => s.powerSaver));
    final AiQuotaStatus? q = _quota;

    Widget guideCard({
      required String number,
      required String title,
      required String body,
    }) {
      return Card(
        margin: const EdgeInsets.only(bottom: 12),
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: <Widget>[
              Row(
                children: <Widget>[
                  StatusBadge(label: number, tone: BadgeTone.info),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      title,
                      style: const TextStyle(
                        fontSize: 15,
                        fontWeight: FontWeight.w800,
                        color: ZenQuaTokens.brandDeep,
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 8),
              Text(
                body,
                style: const TextStyle(
                  fontSize: 14,
                  height: 1.5,
                  color: ZenQuaTokens.textSecondary,
                ),
              ),
            ],
          ),
        ),
      );
    }

    Widget metricRow(String label, String value) {
      return Padding(
        padding: const EdgeInsets.symmetric(vertical: 6),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: <Widget>[
            Expanded(
              flex: 5,
              child: Text(
                label,
                style: const TextStyle(fontSize: 13.5, color: ZenQuaTokens.textSecondary),
              ),
            ),
            const SizedBox(width: 10),
            Expanded(
              flex: 6,
              child: Text(
                value,
                textAlign: TextAlign.end,
                style: const TextStyle(
                  fontSize: 13.5,
                  fontWeight: FontWeight.w700,
                  color: ZenQuaTokens.textPrimary,
                ),
              ),
            ),
          ],
        ),
      );
    }

    return Scaffold(
      appBar: AppBar(title: const Text('Panduan & Efisiensi')),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(16, 12, 16, 36),
        children: <Widget>[
          guideCard(
            number: '1',
            title: 'Cara Membaca & Mencatat Meteran Air',
            body:
                'Pada meteran air PDAM, angka berwarna hitam menunjukkan satuan meter kubik (m³) dan tiga angka merah di kanan adalah satuan liter. '
                'Tulis angka hitam lalu tanda koma untuk tiga angka merah (contoh: 125,450 m³ = 125.450 L). '
                'Jika meteran diganti atau kembali ke nol, aplikasi akan meminta konfirmasi khusus agar pemakaian tidak salah hitung.',
          ),
          guideCard(
            number: '2',
            title: 'Arti Catatan Langsung vs Perkiraan Harian',
            body:
                'Catatan Langsung menunjukkan hari saat Anda benar-benar mencatat angka meteran. '
                'Jika Anda mencatat berselang beberapa hari, ZenQua membagikan selisih pemakaian secara merata sebagai Perkiraan Harian (ditandai arsiran garis miring pada grafik) agar selalu jujur dan jelas.',
          ),
          guideCard(
            number: '3',
            title: 'Pola Normal & Peringatan Pemakaian',
            body:
                'Setiap meteran membutuhkan 7 catatan berkala yang valid agar sistem mengenali kebiasaan pemakaian rumah Anda. '
                'Ketika lonjakan terdeteksi, ZenQua menandainya sebagai "${CopyCatalog.t('anomaly.statusLabel')}". '
                '${CopyCatalog.t('anomaly.nonDiagnosticNotice')}',
          ),
          guideCard(
            number: '4',
            title: 'Meteran Utama vs Meteran Tambahan',
            body:
                'Pilih Meteran Utama jika airnya berasal langsung dari sumber utama (dihitung ke total rumah). '
                'Pilih Meteran Tambahan untuk sub-meter (seperti keran taman atau kamar kos) yang airnya sudah melewati meteran utama agar total rumah tidak terhitung dua kali.',
          ),
          guideCard(
            number: '5',
            title: 'Privasi Akun & Tirta AI',
            body:
                '${CopyCatalog.t('ai.privacyNotice')} Seluruh data rumah tangga hanya dapat diakses oleh anggota rumah yang terdaftar dan terverifikasi pada server.',
          ),
          const SizedBox(height: 6),

          // Approved Efisiensi & AI Technical Transparency Panel (DEC-023 Option A)
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: <Widget>[
                  Wrap(
                    alignment: WrapAlignment.spaceBetween,
                    crossAxisAlignment: WrapCrossAlignment.center,
                    spacing: 8,
                    runSpacing: 6,
                    children: <Widget>[
                      Row(
                        mainAxisSize: MainAxisSize.min,
                        children: <Widget>[
                          const Icon(Icons.eco_outlined, color: ZenQuaTokens.brandPrimary),
                          const SizedBox(width: 8),
                          Flexible(
                            child: Text(
                              CopyCatalog.t('efficiency.panelTitle'),
                              style: const TextStyle(
                                fontSize: 16,
                                fontWeight: FontWeight.w800,
                                color: ZenQuaTokens.brandDeep,
                              ),
                            ),
                          ),
                        ],
                      ),
                      StatusBadge(
                        label: powerSaver ? 'Hemat Baterai: Aktif' : 'Efisiensi Aktif',
                        tone: BadgeTone.success,
                      ),
                    ],
                  ),
                  const SizedBox(height: 8),
                  const Text(
                    'Ringkasan kendali teknis hemat daya dan efisiensi perangkat pada aplikasi ZenQua. '
                    'Semua poin berikut adalah perilaku aplikasi yang dapat diukur — tanpa klaim penghematan listrik atau emisi karbon yang tidak diukur.',
                    style: TextStyle(
                      fontSize: 13,
                      color: ZenQuaTokens.textSecondary,
                      height: 1.45,
                    ),
                  ),
                  const SizedBox(height: 12),
                  const Divider(),
                  metricRow(
                    'Mode Hemat Baterai',
                    powerSaver ? 'Aktif (efek air dihentikan)' : 'Nonaktif (bisa diubah di Profil)',
                  ),
                  const Divider(),
                  metricRow(
                    'Latar Air Interaktif',
                    'Hanya di Sambutan & Masuk, dibatasi maks. 30 FPS & jeda otomatis di latar belakang',
                  ),
                  const Divider(),
                  metricRow(
                    'Permintaan Data & Cache Saran',
                    'Daftar dipaginasi, saran disimpan ${q?.recommendationCacheTtlHours ?? 6} jam di server, tanpa panggilan AI saat buka layar',
                  ),
                  const Divider(),
                  metricRow(
                    'Status Tirta AI',
                    q == null
                        ? 'Aktif dengan batas harian & saran praktis saat sibuk'
                        : (q.activeMode == 'GROQ_ACTIVE'
                            ? 'Aktif (${q.model}, maks. ${q.maxOutputTokens} token)'
                            : 'Mode praktis tanpa AI (${q.circuitState})'),
                  ),
                  if (q != null && q.hasHouseholdQuota) ...<Widget>[
                    const Divider(),
                    metricRow(
                      'Kuota AI Rumah Hari Ini',
                      '${q.householdDailyUsed} terpakai · sisa ${q.householdDailyRemaining} dari ${q.householdDailyLimit}',
                    ),
                  ],
                  if (q != null && q.totalCallsLast24h > 0) ...<Widget>[
                    const Divider(),
                    metricRow(
                      'Statistik 24 Jam Terakhir',
                      '${q.totalCallsLast24h} permintaan (${q.fallbackCallsLast24h} praktis), ${q.totalTokensLast24h} token${q.avgLatencyMs != null ? ', rata-rata ${q.avgLatencyMs} ms' : ''}',
                    ),
                  ],
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}
