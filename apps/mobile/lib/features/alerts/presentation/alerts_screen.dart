import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:zenqua_mobile/core/auth/auth_controller.dart';
import 'package:zenqua_mobile/core/copy/copy_catalog.dart';
import 'package:zenqua_mobile/core/format/id_format.dart';
import 'package:zenqua_mobile/core/models/domain_models.dart';
import 'package:zenqua_mobile/core/network/api_client.dart';
import 'package:zenqua_mobile/core/theme/zenqua_tokens.dart';
import 'package:zenqua_mobile/core/widgets/baseline_progress_bar.dart';
import 'package:zenqua_mobile/core/widgets/state_views.dart';
import 'package:zenqua_mobile/core/widgets/status_badge.dart';

/// Screen 13: Alerts & Unusual-Usage Anomalies (`/alerts`).
class AlertsScreen extends ConsumerStatefulWidget {
  const AlertsScreen({super.key});

  @override
  ConsumerState<AlertsScreen> createState() => _AlertsScreenState();
}

class _AlertsScreenState extends ConsumerState<AlertsScreen> {
  String _statusFilter = '';
  AlertsListResponse? _data;
  bool _loading = true;
  String? _updatingId;
  String? _error;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => unawaited(_load()));
  }

  Future<void> _load() async {
    final UserHouseholdSummary? hh = ref.read(authControllerProvider).activeHousehold;
    if (hh == null) return;
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final AlertsListResponse res = await ref.read(apiServiceProvider).listAlerts(
            hh.householdId,
            status: _statusFilter.isEmpty ? null : _statusFilter,
          );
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

  Future<void> _updateStatus(AlertItem al, String nextStatus) async {
    final UserHouseholdSummary? hh = ref.read(authControllerProvider).activeHousehold;
    if (hh == null) return;
    setState(() => _updatingId = al.id);
    try {
      await ref.read(apiServiceProvider).updateAlertStatus(hh.householdId, al.id, nextStatus);
      await _load();
    } catch (e) {
      if (mounted) setState(() => _error = mapApiErrorToIndonesian(e));
    } finally {
      if (mounted) setState(() => _updatingId = null);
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
    final UserHouseholdSummary? hh = ref.watch(authControllerProvider).activeHousehold;
    final String tz = hh?.timezone ?? 'Asia/Jakarta';

    return Scaffold(
      appBar: AppBar(title: const Text('Peringatan Pemakaian')),
      body: RefreshIndicator.adaptive(
        onRefresh: _load,
        child: ListView(
          padding: const EdgeInsets.fromLTRB(16, 12, 16, 32),
          children: <Widget>[
            InfoBanner(
              tone: BadgeTone.info,
              message: CopyCatalog.t('anomaly.nonDiagnosticNotice'),
            ),
            const SizedBox(height: 12),
            if (_data != null && _data!.meterBaselines.isNotEmpty) ...<Widget>[
              Card(
                child: Padding(
                  padding: const EdgeInsets.all(16),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: <Widget>[
                      const Text(
                        'Status Pemantauan Tiap Meteran',
                        style: TextStyle(fontSize: 15.5, fontWeight: FontWeight.w700),
                      ),
                      const SizedBox(height: 10),
                      for (int i = 0; i < _data!.meterBaselines.length; i++) ...<Widget>[
                        BaselineProgressBar(baseline: _data!.meterBaselines[i]),
                        if (i < _data!.meterBaselines.length - 1) const Divider(height: 20),
                      ],
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 12),
            ],
            SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              child: Row(
                children: <Widget>[
                  for (final ({String value, String label}) opt in const <({String value, String label})>[
                    (value: '', label: 'Semua'),
                    (value: 'OPEN', label: 'Perlu Dicek'),
                    (value: 'ACKNOWLEDGED', label: 'Sudah Dicek'),
                    (value: 'DISMISSED', label: 'Selesai'),
                  ])
                    Padding(
                      padding: const EdgeInsets.only(right: 8),
                      child: ChoiceChip(
                        label: Text(opt.label),
                        selected: _statusFilter == opt.value,
                        onSelected: (bool sel) {
                          if (!sel) return;
                          setState(() => _statusFilter = opt.value);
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
            if (_loading && _data == null)
              const LoadingStateView()
            else if (_data != null && _data!.alerts.isEmpty)
              const EmptyStateCard(
                title: 'Tidak Ada Peringatan pada Filter Ini',
                description:
                    'Pemakaian air yang tercatat masih dalam pola kebiasaan normal meteran Anda, atau sistem masih mengumpulkan 7 catatan berkala.',
              )
            else if (_data != null)
              for (final AlertItem al in _data!.alerts)
                Card(
                  margin: const EdgeInsets.only(bottom: 12),
                  child: Padding(
                    padding: const EdgeInsets.all(16),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: <Widget>[
                        Text(
                          CopyCatalog.t('anomaly.heading'),
                          style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800),
                        ),
                        const SizedBox(height: 4),
                        Text(
                          '${al.meterName} · ${formatShortDateTime(al.triggeredAt, timezone: tz)}',
                          style: const TextStyle(fontSize: 13, color: ZenQuaTokens.textSecondary),
                        ),
                        const SizedBox(height: 8),
                        Wrap(
                          spacing: 6,
                          runSpacing: 6,
                          children: <Widget>[
                            StatusBadge(
                              tone: BadgeTone.warning,
                              label: CopyCatalog.t('anomaly.statusLabel'),
                              showIcon: false,
                            ),
                            StatusBadge(
                              tone: al.status == 'OPEN'
                                  ? BadgeTone.danger
                                  : (al.status == 'ACKNOWLEDGED'
                                      ? BadgeTone.info
                                      : BadgeTone.neutral),
                              label: al.status == 'OPEN'
                                  ? 'Perlu Dicek'
                                  : (al.status == 'ACKNOWLEDGED' ? 'Sudah Dicek' : 'Selesai'),
                              showIcon: false,
                            ),
                          ],
                        ),
                        const SizedBox(height: 10),
                        Text(al.message, style: const TextStyle(fontSize: 14, height: 1.45)),
                        if (al.evidenceSnapshot != null) ...<Widget>[
                          const SizedBox(height: 8),
                          ExpansionTile(
                            tilePadding: EdgeInsets.zero,
                            title: Text(
                              CopyCatalog.t('anomaly.evidenceTitle'),
                              style: const TextStyle(
                                fontWeight: FontWeight.w700,
                                fontSize: 14,
                                color: ZenQuaTokens.brandPrimary,
                              ),
                            ),
                            children: <Widget>[
                              Container(
                                width: double.infinity,
                                padding: const EdgeInsets.all(12),
                                decoration: BoxDecoration(
                                  color: ZenQuaTokens.surfaceSubtle,
                                  borderRadius: BorderRadius.circular(ZenQuaTokens.radiusMd),
                                ),
                                child: Text(
                                  'Pemakaian tercatat: ${formatLitersPerDay(al.evidenceSnapshot!.actualRateLitersPerDay)} (total ${formatLiters(al.evidenceSnapshot!.deltaLiters)})\n'
                                  'Pola normal meteran ini: ${formatLitersPerDay(al.evidenceSnapshot!.baselineMedianLitersPerDay)} (dari ${al.evidenceSnapshot!.baselineIntervalCount} catatan)\n'
                                  'Perbandingan: ${formatIndonesianNumber(al.evidenceSnapshot!.relativeRatio, maxFractionDigits: 2)}x (+${formatLitersPerDay(al.evidenceSnapshot!.absoluteDeltaLitersPerDay)})\n'
                                  'Rentang: ${formatShortDateTime(al.evidenceSnapshot!.intervalStartAt, timezone: tz)} – ${formatShortDateTime(al.evidenceSnapshot!.intervalEndAt, timezone: tz)}',
                                  style: const TextStyle(fontSize: 13, height: 1.5),
                                ),
                              ),
                            ],
                          ),
                        ],
                        if (al.status != 'DISMISSED') ...<Widget>[
                          const SizedBox(height: 8),
                          Wrap(
                            spacing: 8,
                            runSpacing: 8,
                            children: <Widget>[
                              if (al.status == 'OPEN')
                                FilledButton(
                                  onPressed: _updatingId == al.id
                                      ? null
                                      : () => _updateStatus(al, 'ACKNOWLEDGED'),
                                  child: const Text('Tandai Sudah Dicek'),
                                ),
                              OutlinedButton(
                                onPressed: _updatingId == al.id
                                    ? null
                                    : () => _updateStatus(al, 'DISMISSED'),
                                child: const Text('Tandai Selesai'),
                              ),
                            ],
                          ),
                        ],
                      ],
                    ),
                  ),
                ),
          ],
        ),
      ),
    );
  }
}
