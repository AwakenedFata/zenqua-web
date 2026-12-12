import 'dart:async';

import 'package:flutter/cupertino.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:zenqua_mobile/core/auth/auth_controller.dart';
import 'package:zenqua_mobile/core/copy/copy_catalog.dart';
import 'package:zenqua_mobile/core/format/id_format.dart';
import 'package:zenqua_mobile/core/models/domain_models.dart';
import 'package:zenqua_mobile/core/network/api_client.dart';
import 'package:zenqua_mobile/core/theme/zenqua_tokens.dart';
import 'package:zenqua_mobile/core/widgets/baseline_progress_bar.dart';
import 'package:zenqua_mobile/core/widgets/hydrological_chart.dart';
import 'package:zenqua_mobile/core/widgets/state_views.dart';
import 'package:zenqua_mobile/core/widgets/status_badge.dart';

const List<({String value, String label})> _kPeriods = <({String value, String label})>[
  (value: '7d', label: '7 Hari'),
  (value: '14d', label: '14 Hari'),
  (value: '30d', label: '30 Hari'),
  (value: 'this_month', label: 'Bulan Ini'),
];

/// Screen 6: Main Dashboard (`/dashboard` — Tab 1 `Ringkasan`).
class DashboardScreen extends ConsumerStatefulWidget {
  const DashboardScreen({super.key});

  @override
  ConsumerState<DashboardScreen> createState() => _DashboardScreenState();
}

class _DashboardScreenState extends ConsumerState<DashboardScreen> {
  String _period = '14d';
  DashboardResponse? _data;
  bool _loading = true;
  String? _error;
  String? _loadedHouseholdId;

  Future<void> _load() async {
    final UserHouseholdSummary? hh = ref.read(authControllerProvider).activeHousehold;
    if (hh == null) return;
    setState(() {
      _loading = true;
      _error = null;
      _loadedHouseholdId = hh.householdId;
    });
    try {
      final DashboardResponse res =
          await ref.read(apiServiceProvider).getDashboard(hh.householdId, period: _period);
      if (mounted) {
        setState(() {
          _data = res;
          _loading = false;
        });
      }
    } catch (e) {
      if (mounted) {
        setState(() {
          _error = mapApiErrorToIndonesian(e);
          _loading = false;
        });
      }
    }
  }

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => unawaited(_load()));
  }

  (String, BadgeTone) _measurementBadge(String kind) {
    if (kind == 'MEASURED') return (CopyCatalog.t('measurement.direct'), BadgeTone.success);
    if (kind == 'ESTIMATED') return (CopyCatalog.t('measurement.dailyEstimate'), BadgeTone.info);
    if (kind == 'MIXED') return (CopyCatalog.t('measurement.mixed'), BadgeTone.info);
    return ('Belum ada data', BadgeTone.neutral);
  }

  @override
  Widget build(BuildContext context) {
    final AuthState auth = ref.watch(authControllerProvider);
    final UserHouseholdSummary? hh = auth.activeHousehold;
    final bool cupertino = isCupertinoPlatform(context);

    if (hh != null && _loadedHouseholdId != hh.householdId && !_loading) {
      WidgetsBinding.instance.addPostFrameCallback((_) => unawaited(_load()));
    }

    final DashboardResponse? d = _data;
    final String unit = auth.preferredUnit;

    return Scaffold(
      appBar: AppBar(
        title: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: <Widget>[
            const Text('Ringkasan Air', style: TextStyle(fontWeight: FontWeight.w800, fontSize: 18)),
            if (hh != null)
              Text(
                hh.name,
                style: const TextStyle(fontSize: 12.5, color: ZenQuaTokens.textSecondary),
              ),
          ],
        ),
        actions: <Widget>[
          // On iOS, primary action sits in trailing toolbar (`+`), never in Tab Bar (DEC-008)
          if (cupertino)
            IconButton(
              tooltip: CopyCatalog.t('reading.addCta'),
              icon: const Icon(CupertinoIcons.add_circled_solid, color: ZenQuaTokens.brandPrimary),
              onPressed: () => context.push('/readings/new'),
            ),
          IconButton(
            tooltip: 'Peringatan',
            icon: Badge(
              isLabelVisible: (d?.openAlertsCount ?? 0) > 0,
              label: Text('${d?.openAlertsCount ?? 0}'),
              child: const Icon(Icons.notifications_outlined),
            ),
            onPressed: () => context.push('/alerts'),
          ),
        ],
      ),
      body: RefreshIndicator.adaptive(
        onRefresh: _load,
        child: ListView(
          padding: const EdgeInsets.fromLTRB(16, 12, 16, 96),
          children: <Widget>[
            // Period selector chips
            SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              child: Row(
                children: <Widget>[
                  for (final ({String value, String label}) p in _kPeriods)
                    Padding(
                      padding: const EdgeInsets.only(right: 8),
                      child: ChoiceChip(
                        label: Text(p.label),
                        selected: _period == p.value,
                        onSelected: (bool sel) {
                          if (!sel) return;
                          setState(() => _period = p.value);
                          unawaited(_load());
                        },
                      ),
                    ),
                ],
              ),
            ),
            const SizedBox(height: 12),
            if (_error != null) ...<Widget>[
              ErrorStateBanner(message: _error!, onRetry: _load),
              const SizedBox(height: 12),
            ],
            if (_loading && d == null)
              const LoadingStateView(label: 'Memuat ringkasan pemakaian air...')
            else if (d != null &&
                d.analytics.contributingMetersCount == 0 &&
                d.meterBaselines.isEmpty)
              EmptyStateCard(
                title: 'Belum Ada Meteran Air',
                description:
                    'Tambahkan meteran air pertama rumah Anda agar ZenQua dapat mulai mencatat pemakaian harian.',
                ctaLabel: 'Tambah Meteran Pertama',
                onCtaPressed: () => context.push('/meters/new'),
              )
            else if (d != null) ...<Widget>[
              if (d.openAlertsCount > 0 && d.latestOpenAlert != null) ...<Widget>[
                InfoBanner(
                  tone: BadgeTone.danger,
                  title: '${CopyCatalog.t('anomaly.heading')} (${d.openAlertsCount})',
                  message: '${d.latestOpenAlert!.meterName}: ${d.latestOpenAlert!.message}',
                  action: OutlinedButton(
                    onPressed: () => context.push('/alerts'),
                    child: Text('Lihat ${CopyCatalog.t('anomaly.evidenceTitle')}'),
                  ),
                ),
                const SizedBox(height: 12),
              ],

              // Primary KPI Card: Total + Daily Average
              Card(
                child: Padding(
                  padding: const EdgeInsets.all(18),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: <Widget>[
                      SizedBox(
                        width: double.infinity,
                        child: Wrap(
                          alignment: WrapAlignment.spaceBetween,
                          crossAxisAlignment: WrapCrossAlignment.center,
                          spacing: 8,
                          runSpacing: 6,
                          children: <Widget>[
                            const Text(
                              'Total Pemakaian',
                              style: TextStyle(
                                fontSize: 13.5,
                                fontWeight: FontWeight.w600,
                                color: ZenQuaTokens.textSecondary,
                              ),
                            ),
                            StatusBadge(
                              tone: _measurementBadge(d.analytics.dataMeasurementKind).$2,
                              label: _measurementBadge(d.analytics.dataMeasurementKind).$1,
                              showIcon: false,
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(height: 8),
                      Text(
                        formatLiters(d.analytics.totalLiters, preferredUnit: unit),
                        style: const TextStyle(
                          fontSize: 28,
                          fontWeight: FontWeight.w800,
                          color: ZenQuaTokens.textPrimary,
                          fontFeatures: <FontFeature>[FontFeature.tabularFigures()],
                        ),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        'Rata-rata: ${d.analytics.dailyAverageLiters != null ? formatLitersPerDay(d.analytics.dailyAverageLiters) : 'Belum cukup catatan'} · ${formatShortDay(d.analytics.fromDate)} – ${formatShortDay(d.analytics.toDate)}',
                        style: const TextStyle(fontSize: 13, color: ZenQuaTokens.textSecondary),
                      ),
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 12),

              // Target + Independent Monthly Forecast Row
              LayoutBuilder(
                builder: (BuildContext ctx, BoxConstraints constraints) {
                  final Widget targetCard = InkWell(
                    borderRadius: BorderRadius.circular(ZenQuaTokens.radiusLg),
                    onTap: () => context.push('/goals'),
                    child: Card(
                      child: Padding(
                        padding: const EdgeInsets.all(16),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: <Widget>[
                            Wrap(
                              spacing: 6,
                              runSpacing: 4,
                              crossAxisAlignment: WrapCrossAlignment.center,
                              children: <Widget>[
                                const Text(
                                  'Target Harian',
                                  style: TextStyle(
                                    fontSize: 13,
                                    fontWeight: FontWeight.w600,
                                    color: ZenQuaTokens.textSecondary,
                                  ),
                                ),
                                if (d.analytics.targetStatus == 'ON_TARGET')
                                  const StatusBadge(tone: BadgeTone.success, label: 'Sesuai Target')
                                else if (d.analytics.targetStatus == 'OVER_TARGET')
                                  const StatusBadge(tone: BadgeTone.warning, label: 'Di Atas Target')
                                else if (d.analytics.targetStatus == 'NO_DATA')
                                  const StatusBadge(
                                    tone: BadgeTone.neutral,
                                    label: 'Menunggu catatan',
                                    showIcon: false,
                                  )
                                else
                                  const StatusBadge(
                                    tone: BadgeTone.neutral,
                                    label: 'Belum Diatur',
                                    showIcon: false,
                                  ),
                              ],
                            ),
                            const SizedBox(height: 8),
                            Text(
                              d.analytics.activeTargetLitersPerDay != null
                                  ? formatLitersPerDay(d.analytics.activeTargetLitersPerDay)
                                  : '—',
                              style: const TextStyle(
                                fontSize: 20,
                                fontWeight: FontWeight.w800,
                                fontFeatures: <FontFeature>[FontFeature.tabularFigures()],
                              ),
                            ),
                            const SizedBox(height: 4),
                            const Text(
                              'Ketuk untuk kelola target',
                              style: TextStyle(fontSize: 12, color: ZenQuaTokens.brandPrimary),
                            ),
                          ],
                        ),
                      ),
                    ),
                  );

                  final Widget forecastCard = Card(
                    child: Padding(
                      padding: const EdgeInsets.all(16),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: <Widget>[
                          Wrap(
                            spacing: 6,
                            runSpacing: 4,
                            crossAxisAlignment: WrapCrossAlignment.center,
                            children: <Widget>[
                              Text(
                                d.forecast.label,
                                style: const TextStyle(
                                  fontSize: 13,
                                  fontWeight: FontWeight.w600,
                                  color: ZenQuaTokens.textSecondary,
                                ),
                              ),
                              StatusBadge(
                                tone: d.forecast.forecastSufficiencyStatus == 'USABLE'
                                    ? BadgeTone.info
                                    : (d.forecast.forecastSufficiencyStatus == 'LOW_CONFIDENCE'
                                        ? BadgeTone.warning
                                        : BadgeTone.neutral),
                                label: d.forecast.forecastSufficiencyStatus == 'INSUFFICIENT'
                                    ? 'Menunggu data'
                                    : 'Perkiraan',
                                showIcon: false,
                              ),
                            ],
                          ),
                          const SizedBox(height: 8),
                          Text(
                            d.forecast.projectedTotalLiters != null
                                ? formatLiters(d.forecast.projectedTotalLiters, preferredUnit: unit)
                                : '—',
                            style: const TextStyle(
                              fontSize: 20,
                              fontWeight: FontWeight.w800,
                              fontFeatures: <FontFeature>[FontFeature.tabularFigures()],
                            ),
                          ),
                          const SizedBox(height: 4),
                          Text(
                            d.forecast.forecastSufficiencyStatus == 'INSUFFICIENT'
                                ? CopyCatalog.t('forecast.insufficientHint')
                                : d.forecast.coverageNote,
                            style: const TextStyle(fontSize: 12, color: ZenQuaTokens.textSecondary),
                          ),
                        ],
                      ),
                    ),
                  );

                  if (constraints.maxWidth >= 560) {
                    return Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: <Widget>[
                        Expanded(child: targetCard),
                        const SizedBox(width: 12),
                        Expanded(child: forecastCard),
                      ],
                    );
                  }
                  return Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: <Widget>[
                      targetCard,
                      const SizedBox(height: 12),
                      forecastCard,
                    ],
                  );
                },
              ),
              const SizedBox(height: 12),

              // Hydrological Chart Card
              Card(
                child: Padding(
                  padding: const EdgeInsets.all(18),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: <Widget>[
                      const Text(
                        'Grafik Pemakaian Air Harian',
                        style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        'Menghitung ${d.analytics.contributingMetersCount} ${CopyCatalog.t('meter.primaryLabel').toLowerCase()}.'
                        '${d.analytics.excludedSubMetersCount > 0 ? ' ${d.analytics.excludedSubMetersCount} ${CopyCatalog.t('meter.additionalLabel').toLowerCase()} dipantau terpisah.' : ''}',
                        style: const TextStyle(fontSize: 12.5, color: ZenQuaTokens.textSecondary),
                      ),
                      const SizedBox(height: 12),
                      HydrologicalChart(
                        series: d.analytics.series,
                        preferredUnit: unit,
                      ),
                      const SizedBox(height: 6),
                      Text(
                        'Catatan terakhir: ${formatShortDateTime(d.analytics.lastReadingAt, timezone: d.householdTimezone)}',
                        style: const TextStyle(fontSize: 12, color: ZenQuaTokens.textSecondary),
                      ),
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 12),

              // Per-Meter Anomaly Readiness Card
              Card(
                child: Padding(
                  padding: const EdgeInsets.all(18),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: <Widget>[
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: <Widget>[
                          const Expanded(
                            child: Text(
                              'Pemantauan Pola Normal',
                              style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
                            ),
                          ),
                          TextButton(
                            onPressed: () => context.go('/meters'),
                            child: const Text('Kelola'),
                          ),
                        ],
                      ),
                      const SizedBox(height: 8),
                      for (int i = 0; i < d.meterBaselines.length; i++) ...<Widget>[
                        BaselineProgressBar(baseline: d.meterBaselines[i], compact: true),
                        if (i < d.meterBaselines.length - 1) const SizedBox(height: 12),
                      ],
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 12),

              // Top 2 Recommendations Card
              Card(
                child: Padding(
                  padding: const EdgeInsets.all(18),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: <Widget>[
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: <Widget>[
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: <Widget>[
                                Text(
                                  CopyCatalog.t('recommendations.title'),
                                  style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
                                ),
                                Text(
                                  CopyCatalog.t('ai.fallbackTag'),
                                  style: const TextStyle(
                                    fontSize: 12.5,
                                    color: ZenQuaTokens.textSecondary,
                                  ),
                                ),
                              ],
                            ),
                          ),
                          TextButton(
                            onPressed: () => context.push('/recommendations'),
                            child: const Text('Semua'),
                          ),
                        ],
                      ),
                      const SizedBox(height: 10),
                      if (d.topRecommendations.isEmpty)
                        const Text(
                          'Catat meteran secara berkala untuk mendapatkan saran hemat air.',
                          style: TextStyle(fontSize: 13.5, color: ZenQuaTokens.textSecondary),
                        )
                      else
                        for (final RecommendationItem rec in d.topRecommendations.take(2))
                          Container(
                            width: double.infinity,
                            margin: const EdgeInsets.only(bottom: 10),
                            padding: const EdgeInsets.all(12),
                            decoration: BoxDecoration(
                              color: ZenQuaTokens.surfaceSubtle,
                              borderRadius: BorderRadius.circular(ZenQuaTokens.radiusMd),
                            ),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: <Widget>[
                                Text(
                                  rec.title,
                                  style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 14),
                                ),
                                const SizedBox(height: 4),
                                Text(
                                  rec.summary,
                                  style: const TextStyle(
                                    fontSize: 13,
                                    color: ZenQuaTokens.textSecondary,
                                  ),
                                ),
                              ],
                            ),
                          ),
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 12),

              // Quick Tirta AI Card
              InfoBanner(
                tone: BadgeTone.neutral,
                title: CopyCatalog.t('ai.chatTitle'),
                message: CopyCatalog.t('ai.privacyNotice'),
                action: OutlinedButton(
                  onPressed: () => context.go('/assistant'),
                  child: Text('Buka ${CopyCatalog.t('brand.assistantName')}'),
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }
}
