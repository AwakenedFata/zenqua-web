import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:zenqua_mobile/core/auth/auth_controller.dart';
import 'package:zenqua_mobile/core/copy/copy_catalog.dart';
import 'package:zenqua_mobile/core/format/id_format.dart';
import 'package:zenqua_mobile/core/models/domain_models.dart';
import 'package:zenqua_mobile/core/network/api_client.dart';
import 'package:zenqua_mobile/core/widgets/baseline_progress_bar.dart';
import 'package:zenqua_mobile/core/widgets/state_views.dart';
import 'package:zenqua_mobile/core/widgets/status_badge.dart';

/// Screen 7b: Water Meter Detail (`/meters/:meterId`).
class MeterDetailScreen extends ConsumerStatefulWidget {
  const MeterDetailScreen({super.key, required this.meterId});

  final String meterId;

  @override
  ConsumerState<MeterDetailScreen> createState() => _MeterDetailScreenState();
}

class _MeterDetailScreenState extends ConsumerState<MeterDetailScreen> {
  WaterMeterItem? _meter;
  MeterAnomalyBaseline? _baseline;
  List<MeterReadingItem> _readings = <MeterReadingItem>[];
  bool _loading = true;
  String? _error;

  Future<void> _load() async {
    final UserHouseholdSummary? hh = ref.read(authControllerProvider).activeHousehold;
    if (hh == null) return;
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final ZenQuaApiService api = ref.read(apiServiceProvider);
      final (
        WaterMeterItem meter,
        List<MeterAnomalyBaseline> bases,
        ({List<MeterReadingItem> data, PaginationMeta pagination}) rRes,
      ) = await (
        api.getMeter(hh.householdId, widget.meterId),
        api.listAnomalyBaselines(hh.householdId),
        api.listReadings(hh.householdId, waterMeterId: widget.meterId, pageSize: 10),
      ).wait;
      if (mounted) {
        setState(() {
          _meter = meter;
          _baseline = bases.cast<MeterAnomalyBaseline?>().firstWhere(
                (MeterAnomalyBaseline? b) => b?.waterMeterId == widget.meterId,
                orElse: () => null,
              );
          _readings = rRes.data;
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

  @override
  Widget build(BuildContext context) {
    final UserHouseholdSummary? hh = ref.watch(authControllerProvider).activeHousehold;
    final bool isOwner = hh?.isOwner ?? false;
    final WaterMeterItem? m = _meter;

    return Scaffold(
      appBar: AppBar(
        title: Text(m?.name ?? 'Detail Meteran'),
        actions: <Widget>[
          if (m != null && isOwner)
            IconButton(
              tooltip: 'Ubah Pengaturan',
              icon: const Icon(Icons.edit_outlined),
              onPressed: () => context.push('/meters/${m.id}/edit'),
            ),
        ],
      ),
      body: _loading
          ? const LoadingStateView()
          : _error != null
              ? Padding(
                  padding: const EdgeInsets.all(16),
                  child: ErrorStateBanner(message: _error!, onRetry: _load),
                )
              : m == null
                  ? const EmptyStateCard(
                      title: 'Meteran tidak ditemukan',
                      description: 'Kembali ke daftar meteran untuk memuat ulang.',
                    )
                  : ListView(
                      padding: const EdgeInsets.all(16),
                      children: <Widget>[
                        Card(
                          child: Padding(
                            padding: const EdgeInsets.all(16),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: <Widget>[
                                Wrap(
                                  spacing: 8,
                                  runSpacing: 6,
                                  children: <Widget>[
                                    StatusBadge(
                                      tone: m.contributesToHouseholdTotal
                                          ? BadgeTone.info
                                          : BadgeTone.neutral,
                                      label: m.contributesToHouseholdTotal
                                          ? '${CopyCatalog.t('meter.primaryLabel')} · ${CopyCatalog.t('meter.primaryHint')}'
                                          : '${CopyCatalog.t('meter.additionalLabel')} · ${CopyCatalog.t('meter.additionalHint')}',
                                      showIcon: false,
                                    ),
                                    StatusBadge(
                                      tone: m.isActive ? BadgeTone.success : BadgeTone.neutral,
                                      label: m.isActive ? 'Aktif' : 'Nonaktif',
                                      showIcon: false,
                                    ),
                                  ],
                                ),
                                const SizedBox(height: 12),
                                Text(
                                  'Lokasi: ${m.locationLabel ?? '—'}\n'
                                  'Satuan: ${m.sourceUnit == 'CUBIC_METER' ? 'Meter Kubik (m³)' : 'Liter (L)'}\n'
                                  'Catatan terakhir: ${m.latestReading != null ? '${formatIndonesianNumber(m.latestReading!.rawValue, maxFractionDigits: 3)} ${m.latestReading!.rawUnit == 'CUBIC_METER' ? 'm³' : 'L'} (${formatLiters(m.latestReading!.canonicalLiters)})' : 'Belum ada catatan'}',
                                  style: const TextStyle(height: 1.55, fontSize: 14),
                                ),
                                if (m.isActive) ...<Widget>[
                                  const SizedBox(height: 14),
                                  SizedBox(
                                    width: double.infinity,
                                    child: FilledButton(
                                      onPressed: () =>
                                          context.push('/readings/new?meterId=${m.id}'),
                                      child: Text(CopyCatalog.t('reading.addCta')),
                                    ),
                                  ),
                                ],
                              ],
                            ),
                          ),
                        ),
                        if (_baseline != null) ...<Widget>[
                          const SizedBox(height: 12),
                          Card(
                            child: Padding(
                              padding: const EdgeInsets.all(16),
                              child: BaselineProgressBar(baseline: _baseline!),
                            ),
                          ),
                        ],
                        const SizedBox(height: 16),
                        Wrap(
                          alignment: WrapAlignment.spaceBetween,
                          crossAxisAlignment: WrapCrossAlignment.center,
                          spacing: 8,
                          runSpacing: 4,
                          children: <Widget>[
                            const Text(
                              '10 Catatan Terakhir',
                              style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
                            ),
                            TextButton(
                              onPressed: () => context.push('/readings?meterId=${m.id}'),
                              child: const Text('Semua'),
                            ),
                          ],
                        ),
                        if (_readings.isEmpty)
                          const InfoBanner(
                            tone: BadgeTone.neutral,
                            message: 'Belum ada catatan untuk meteran ini.',
                          )
                        else
                          for (final MeterReadingItem r in _readings)
                            Card(
                              margin: const EdgeInsets.only(bottom: 8),
                              child: ListTile(
                                title: Text(
                                  '${formatIndonesianNumber(r.rawValue, maxFractionDigits: 3)} ${r.rawUnit == 'CUBIC_METER' ? 'm³' : 'L'} · ${formatLiters(r.canonicalLiters)}',
                                  style: const TextStyle(
                                    fontWeight: FontWeight.w700,
                                    fontFeatures: <FontFeature>[FontFeature.tabularFigures()],
                                  ),
                                ),
                                subtitle: Text(
                                  formatShortDateTime(
                                    r.recordedAt,
                                    timezone: hh?.timezone ?? 'Asia/Jakarta',
                                  ),
                                ),
                              ),
                            ),
                      ],
                    ),
    );
  }
}
