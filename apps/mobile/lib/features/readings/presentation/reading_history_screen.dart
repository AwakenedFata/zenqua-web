import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:zenqua_mobile/core/auth/auth_controller.dart';
import 'package:zenqua_mobile/core/copy/copy_catalog.dart';
import 'package:zenqua_mobile/core/format/id_format.dart';
import 'package:zenqua_mobile/core/models/domain_models.dart';
import 'package:zenqua_mobile/core/network/api_client.dart';
import 'package:zenqua_mobile/core/theme/zenqua_tokens.dart';
import 'package:zenqua_mobile/core/widgets/adaptive_controls.dart';
import 'package:zenqua_mobile/core/widgets/state_views.dart';
import 'package:zenqua_mobile/core/widgets/status_badge.dart';

/// Screen 10: Reading History (`/readings`).
/// Paginated (20/page) stacked mobile ledger cards, reset boundary divider, audited correction, and OWNER delete.
class ReadingHistoryScreen extends ConsumerStatefulWidget {
  const ReadingHistoryScreen({super.key, this.initialMeterId = ''});

  final String initialMeterId;

  @override
  ConsumerState<ReadingHistoryScreen> createState() => _ReadingHistoryScreenState();
}

class _ReadingHistoryScreenState extends ConsumerState<ReadingHistoryScreen> {
  List<WaterMeterItem> _meters = <WaterMeterItem>[];
  List<MeterReadingItem> _readings = <MeterReadingItem>[];
  PaginationMeta? _pagination;
  String _meterFilter = '';
  int _page = 1;
  bool _loading = true;
  String? _error;
  String? _loadedMetersHhId;

  @override
  void initState() {
    super.initState();
    _meterFilter = widget.initialMeterId;
    WidgetsBinding.instance.addPostFrameCallback((_) => unawaited(_load()));
  }

  Future<void> _load({bool refreshMeters = false}) async {
    final UserHouseholdSummary? hh = ref.read(authControllerProvider).activeHousehold;
    if (hh == null) return;
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final ZenQuaApiService api = ref.read(apiServiceProvider);
      final bool needMeters = refreshMeters || _loadedMetersHhId != hh.householdId;
      final Future<({List<MeterReadingItem> data, PaginationMeta pagination})> readingsFuture =
          api.listReadings(
        hh.householdId,
        page: _page,
        pageSize: 20,
        waterMeterId: _meterFilter.isEmpty ? null : _meterFilter,
      );
      List<WaterMeterItem> meters = _meters;
      late final ({List<MeterReadingItem> data, PaginationMeta pagination}) rRes;
      if (needMeters) {
        final (
          ({List<WaterMeterItem> data, PaginationMeta pagination}) mRes,
          ({List<MeterReadingItem> data, PaginationMeta pagination}) rdRes,
        ) = await (api.listMeters(hh.householdId), readingsFuture).wait;
        meters = mRes.data;
        rRes = rdRes;
      } else {
        rRes = await readingsFuture;
      }
      if (mounted) {
        setState(() {
          _meters = meters;
          _loadedMetersHhId = hh.householdId;
          _readings = rRes.data;
          _pagination = rRes.pagination;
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

  Future<void> _openCorrectionDialog(MeterReadingItem item) async {
    final UserHouseholdSummary? hh = ref.read(authControllerProvider).activeHousehold;
    if (hh == null) return;
    final TextEditingController valCtrl = TextEditingController(text: item.rawValue);
    final TextEditingController notesCtrl = TextEditingController(text: item.notes ?? '');
    final TextEditingController reasonCtrl = TextEditingController();

    final bool? saved = await showDialog<bool>(
      context: context,
      builder: (BuildContext ctx) => AlertDialog(
        title: const Text('Koreksi Catatan Meteran'),
        content: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: <Widget>[
              TextField(
                controller: valCtrl,
                keyboardType: const TextInputType.numberWithOptions(decimal: true),
                decoration: InputDecoration(
                  labelText:
                      '${CopyCatalog.t('reading.fieldLabel')} (${item.rawUnit == 'CUBIC_METER' ? 'm³' : 'L'})',
                ),
              ),
              const SizedBox(height: 10),
              TextField(
                controller: notesCtrl,
                decoration: const InputDecoration(labelText: 'Catatan'),
              ),
              const SizedBox(height: 10),
              TextField(
                controller: reasonCtrl,
                decoration: const InputDecoration(labelText: 'Alasan Koreksi (Opsional)'),
              ),
            ],
          ),
        ),
        actions: <Widget>[
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(false),
            child: Text(CopyCatalog.t('action.cancel')),
          ),
          FilledButton(
            onPressed: () => Navigator.of(ctx).pop(true),
            child: Text(CopyCatalog.t('action.save')),
          ),
        ],
      ),
    );

    if (saved == true && mounted) {
      try {
        await ref.read(apiServiceProvider).updateReading(
              hh.householdId,
              item.id,
              rawValue: valCtrl.text.trim().replaceAll(',', '.'),
              notes: notesCtrl.text.trim().isEmpty ? null : notesCtrl.text.trim(),
              correctionReason: reasonCtrl.text.trim(),
            );
        await _load();
      } catch (e) {
        if (mounted) setState(() => _error = mapApiErrorToIndonesian(e));
      }
    }

    valCtrl.dispose();
    notesCtrl.dispose();
    reasonCtrl.dispose();
  }

  Future<void> _deleteReading(MeterReadingItem item) async {
    final UserHouseholdSummary? hh = ref.read(authControllerProvider).activeHousehold;
    if (hh == null || !hh.isOwner) return;
    final bool ok = await showAdaptiveConfirmDialog(
      context,
      title: 'Hapus Catatan Meteran?',
      message: 'Catatan ini akan dihapus permanen dan dicatat di riwayat audit rumah tangga.',
      confirmLabel: 'Hapus',
      isDestructive: true,
    );
    if (!ok || !mounted) return;
    try {
      await ref.read(apiServiceProvider).deleteReading(hh.householdId, item.id);
      await _load();
    } catch (e) {
      if (mounted) setState(() => _error = mapApiErrorToIndonesian(e));
    }
  }

  @override
  Widget build(BuildContext context) {
    ref.listen<String?>(
      authControllerProvider.select((AuthState s) => s.activeHousehold?.householdId),
      (String? prev, String? next) {
        if (next != null && next != prev) {
          unawaited(_load());
        }
      },
    );
    final AuthState auth = ref.watch(authControllerProvider);
    final UserHouseholdSummary? hh = auth.activeHousehold;
    final bool isOwner = hh?.isOwner ?? false;
    final Map<String, WaterMeterItem> meterMap = <String, WaterMeterItem>{
      for (final WaterMeterItem m in _meters) m.id: m,
    };

    return Scaffold(
      appBar: AppBar(
        title: Text(CopyCatalog.t('reading.historyTitle')),
        actions: <Widget>[
          IconButton(
            tooltip: CopyCatalog.t('reading.addCta'),
            icon: const Icon(Icons.add),
            onPressed: () => context.push('/readings/new'),
          ),
        ],
      ),
      body: RefreshIndicator.adaptive(
        onRefresh: () => _load(refreshMeters: true),
        child: ListView(
          padding: const EdgeInsets.fromLTRB(16, 12, 16, 32),
          children: <Widget>[
            DropdownButtonFormField<String>(
              initialValue: _meterFilter,
              isExpanded: true,
              decoration: const InputDecoration(labelText: 'Filter Meteran Air'),
              items: <DropdownMenuItem<String>>[
                const DropdownMenuItem<String>(value: '', child: Text('Semua Meteran')),
                for (final WaterMeterItem m in _meters)
                  DropdownMenuItem<String>(value: m.id, child: Text(m.name)),
              ],
              onChanged: (String? v) {
                setState(() {
                  _meterFilter = v ?? '';
                  _page = 1;
                });
                unawaited(_load());
              },
            ),
            const SizedBox(height: 12),
            if (_error != null) ...<Widget>[
              ErrorStateBanner(message: _error!, onRetry: _load),
              const SizedBox(height: 12),
            ],
            if (_loading)
              const LoadingStateView(label: 'Memuat riwayat catatan...')
            else if (_readings.isEmpty)
              EmptyStateCard(
                title: 'Belum Ada Catatan Meteran',
                description: 'Catat angka meteran air rumah Anda untuk melihat riwayat di sini.',
                ctaLabel: CopyCatalog.t('reading.addCta'),
                onCtaPressed: () => context.push('/readings/new'),
              )
            else ...<Widget>[
              for (final MeterReadingItem r in _readings) ...<Widget>[
                if (r.qualityStatus == 'METER_REPLACED') ...<Widget>[
                  InfoBanner(
                    tone: BadgeTone.warning,
                    message: CopyCatalog.t('reading.resetDivider'),
                  ),
                  const SizedBox(height: 8),
                ],
                Card(
                  margin: const EdgeInsets.only(bottom: 10),
                  child: Padding(
                    padding: const EdgeInsets.all(14),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: <Widget>[
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: <Widget>[
                            Expanded(
                              child: Text(
                                meterMap[r.waterMeterId]?.name ?? 'Meteran',
                                style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 15),
                              ),
                            ),
                            StatusBadge(
                              tone: r.qualityStatus == 'METER_REPLACED'
                                  ? BadgeTone.warning
                                  : (r.qualityStatus == 'CORRECTED'
                                      ? BadgeTone.info
                                      : BadgeTone.success),
                              label: r.qualityStatus == 'METER_REPLACED'
                                  ? 'Meteran Baru'
                                  : (r.qualityStatus == 'CORRECTED' ? 'Dikoreksi' : 'Valid'),
                              showIcon: false,
                            ),
                          ],
                        ),
                        const SizedBox(height: 4),
                        Text(
                          formatShortDateTime(
                            r.recordedAt,
                            timezone: hh?.timezone ?? 'Asia/Jakarta',
                          ),
                          style: const TextStyle(fontSize: 12.5, color: ZenQuaTokens.textSecondary),
                        ),
                        const SizedBox(height: 8),
                        Wrap(
                          alignment: WrapAlignment.spaceBetween,
                          crossAxisAlignment: WrapCrossAlignment.center,
                          spacing: 10,
                          runSpacing: 4,
                          children: <Widget>[
                            Text(
                              '${formatIndonesianNumber(r.rawValue, maxFractionDigits: 3)} ${r.rawUnit == 'CUBIC_METER' ? 'm³' : 'L'}',
                              style: const TextStyle(
                                fontSize: 17,
                                fontWeight: FontWeight.w800,
                                fontFeatures: <FontFeature>[FontFeature.tabularFigures()],
                              ),
                            ),
                            Text(
                              '${CopyCatalog.t('reading.totalLitersLabel')}: ${formatLiters(r.canonicalLiters)}',
                              style: const TextStyle(
                                fontSize: 13.5,
                                fontWeight: FontWeight.w600,
                                color: ZenQuaTokens.brandDeep,
                                fontFeatures: <FontFeature>[FontFeature.tabularFigures()],
                              ),
                            ),
                          ],
                        ),
                        if (r.notes != null && r.notes!.isNotEmpty) ...<Widget>[
                          const SizedBox(height: 6),
                          Text(
                            r.notes!,
                            style: const TextStyle(fontSize: 13, color: ZenQuaTokens.textSecondary),
                          ),
                        ],
                        const SizedBox(height: 10),
                        Wrap(
                          spacing: 8,
                          children: <Widget>[
                            if (isOwner || r.recordedByUserId == auth.profile?.userId)
                              OutlinedButton(
                                onPressed: () => _openCorrectionDialog(r),
                                child: const Text('Koreksi'),
                              ),
                            if (isOwner)
                              TextButton(
                                style: TextButton.styleFrom(
                                  foregroundColor: ZenQuaTokens.statusDangerFg,
                                ),
                                onPressed: () => _deleteReading(r),
                                child: const Text('Hapus'),
                              ),
                          ],
                        ),
                      ],
                    ),
                  ),
                ),
              ],
              if (_pagination != null && _pagination!.totalPages > 1)
                Card(
                  child: Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                    child: Wrap(
                      alignment: WrapAlignment.spaceBetween,
                      crossAxisAlignment: WrapCrossAlignment.center,
                      spacing: 10,
                      runSpacing: 8,
                      children: <Widget>[
                        Text(
                          'Hal. ${_pagination!.page} / ${_pagination!.totalPages}',
                          style: const TextStyle(
                            fontSize: 13,
                            fontWeight: FontWeight.w600,
                            color: ZenQuaTokens.textPrimary,
                          ),
                        ),
                        Wrap(
                          spacing: 8,
                          runSpacing: 8,
                          children: <Widget>[
                            OutlinedButton(
                              onPressed: _page <= 1
                                  ? null
                                  : () {
                                      setState(() => _page -= 1);
                                      unawaited(_load());
                                    },
                              child: const Text('Sebelumnya'),
                            ),
                            OutlinedButton(
                              onPressed: _page >= _pagination!.totalPages
                                  ? null
                                  : () {
                                      setState(() => _page += 1);
                                      unawaited(_load());
                                    },
                              child: const Text('Berikutnya'),
                            ),
                          ],
                        ),
                      ],
                    ),
                  ),
                ),
            ],
          ],
        ),
      ),
    );
  }
}
