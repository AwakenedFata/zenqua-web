import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:zenqua_mobile/core/auth/auth_controller.dart';
import 'package:zenqua_mobile/core/format/id_format.dart';
import 'package:zenqua_mobile/core/models/domain_models.dart';
import 'package:zenqua_mobile/core/network/api_client.dart';
import 'package:zenqua_mobile/core/theme/zenqua_tokens.dart';
import 'package:zenqua_mobile/core/widgets/adaptive_controls.dart';
import 'package:zenqua_mobile/core/widgets/state_views.dart';
import 'package:zenqua_mobile/core/widgets/status_badge.dart';

/// Screen 12: Goals / Daily Household Targets (`/goals`).
class GoalsScreen extends ConsumerStatefulWidget {
  const GoalsScreen({super.key});

  @override
  ConsumerState<GoalsScreen> createState() => _GoalsScreenState();
}

class _GoalsScreenState extends ConsumerState<GoalsScreen> {
  GoalsListResponse? _data;
  final TextEditingController _targetCtrl = TextEditingController(text: '450');
  DateTime? _effectiveFrom;
  bool _loading = true;
  bool _submitting = false;
  String? _error;
  String? _notice;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => unawaited(_load()));
  }

  @override
  void dispose() {
    _targetCtrl.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    final UserHouseholdSummary? hh = ref.read(authControllerProvider).activeHousehold;
    if (hh == null) return;
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final GoalsListResponse res = await ref.read(apiServiceProvider).listGoals(hh.householdId);
      if (mounted) {
        setState(() {
          _data = res;
          if (res.activeGoal != null) {
            final double? parsed = double.tryParse(res.activeGoal!.targetLitersPerDay);
            if (parsed != null) _targetCtrl.text = parsed.round().toString();
          }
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

  Future<void> _submit() async {
    final UserHouseholdSummary? hh = ref.read(authControllerProvider).activeHousehold;
    if (hh == null || !hh.isOwner) return;
    final double? val = double.tryParse(_targetCtrl.text.trim().replaceAll(',', '.'));
    if (val == null || val <= 0) {
      setState(() => _error = 'Target harian harus lebih besar dari 0 Liter/hari.');
      return;
    }
    setState(() {
      _error = null;
      _notice = null;
      _submitting = true;
    });
    try {
      await ref.read(apiServiceProvider).createGoal(
            hh.householdId,
            targetLitersPerDay: val.toString(),
            effectiveFrom: _effectiveFrom != null ? formatIsoDate(_effectiveFrom!) : null,
          );
      if (mounted) {
        setState(() {
          _effectiveFrom = null;
          _notice = 'Target harian baru berhasil disimpan.';
        });
      }
      await _load();
    } catch (e) {
      if (mounted) setState(() => _error = mapApiErrorToIndonesian(e));
    } finally {
      if (mounted) setState(() => _submitting = false);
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
    final bool isOwner = hh?.isOwner ?? false;

    return Scaffold(
      appBar: AppBar(title: const Text('Target Pemakaian Harian')),
      body: RefreshIndicator.adaptive(
        onRefresh: _load,
        child: ListView(
          padding: EdgeInsets.fromLTRB(
            16,
            16,
            16,
            24 + MediaQuery.viewInsetsOf(context).bottom,
          ),
          children: <Widget>[
            if (_error != null) ...<Widget>[
              ErrorStateBanner(message: _error!, onRetry: _load),
              const SizedBox(height: 12),
            ],
            if (_notice != null) ...<Widget>[
              InfoBanner(tone: BadgeTone.success, message: _notice!),
              const SizedBox(height: 12),
            ],
            if (_loading)
              const LoadingStateView()
            else ...<Widget>[
              Card(
                child: Padding(
                  padding: const EdgeInsets.all(18),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: <Widget>[
                      Wrap(
                        alignment: WrapAlignment.spaceBetween,
                        crossAxisAlignment: WrapCrossAlignment.center,
                        spacing: 8,
                        runSpacing: 6,
                        children: <Widget>[
                          const Text(
                            'Target Harian Aktif',
                            style: TextStyle(fontSize: 15, fontWeight: FontWeight.w700),
                          ),
                          StatusBadge(
                            tone: _data?.activeGoal != null ? BadgeTone.success : BadgeTone.neutral,
                            label: _data?.activeGoal != null ? 'Aktif' : 'Belum Diatur',
                            showIcon: _data?.activeGoal != null,
                          ),
                        ],
                      ),
                      const SizedBox(height: 8),
                      Text(
                        _data?.activeGoal != null
                            ? formatLitersPerDay(_data!.activeGoal!.targetLitersPerDay)
                            : '—',
                        style: const TextStyle(
                          fontSize: 26,
                          fontWeight: FontWeight.w800,
                          fontFeatures: <FontFeature>[FontFeature.tabularFigures()],
                        ),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        _data?.activeGoal != null
                            ? 'Berlaku sejak ${formatShortDay(_data!.activeGoal!.effectiveFrom)} · ${formatTimezoneLabel(_data!.householdTimezone)}'
                            : 'Tetapkan target harian untuk memantau perbandingan harian di grafik.',
                        style: const TextStyle(fontSize: 13, color: ZenQuaTokens.textSecondary),
                      ),
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 14),
              Card(
                child: Padding(
                  padding: const EdgeInsets.all(18),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: <Widget>[
                      const Text(
                        'Tetapkan Target Harian Baru',
                        style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
                      ),
                      const SizedBox(height: 10),
                      if (!isOwner)
                        const OwnerOnlyNotice()
                      else ...<Widget>[
                        TextField(
                          controller: _targetCtrl,
                          keyboardType: const TextInputType.numberWithOptions(decimal: true),
                          decoration: const InputDecoration(
                            labelText: 'Target Harian (Liter/hari)',
                            helperText: 'Perubahan target tidak mengubah penilaian hari sebelumnya.',
                          ),
                        ),
                        const SizedBox(height: 12),
                        OutlinedButton.icon(
                          onPressed: () async {
                            final DateTime? d = await pickAdaptiveDate(
                              context,
                              initial: _effectiveFrom ?? DateTime.now(),
                              firstDate: DateTime(2024),
                              lastDate: DateTime(2030),
                            );
                            if (d != null && mounted) setState(() => _effectiveFrom = d);
                          },
                          icon: const Icon(Icons.calendar_today_outlined, size: 18),
                          label: Text(
                            _effectiveFrom != null
                                ? 'Mulai Berlaku: ${formatIsoDate(_effectiveFrom!)}'
                                : 'Mulai Berlaku: Hari Ini (Opsional)',
                          ),
                        ),
                        const SizedBox(height: 14),
                        FilledButton(
                          onPressed: _submitting ? null : _submit,
                          child: Text(_submitting ? 'Menyimpan...' : 'Simpan Target Harian'),
                        ),
                      ],
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 16),
              const Text(
                'Riwayat Target Harian',
                style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
              ),
              const SizedBox(height: 8),
              if ((_data?.history ?? <ConsumptionGoalItem>[]).isEmpty)
                const InfoBanner(
                  tone: BadgeTone.neutral,
                  message: 'Belum ada riwayat target yang tersimpan.',
                )
              else
                AdaptiveSectionCard(
                  children: <Widget>[
                    for (final ConsumptionGoalItem g in _data!.history)
                      ListTile(
                        title: Text(
                          formatLitersPerDay(g.targetLitersPerDay),
                          style: const TextStyle(
                            fontWeight: FontWeight.w700,
                            fontFeatures: <FontFeature>[FontFeature.tabularFigures()],
                          ),
                        ),
                        subtitle: Text('Berlaku sejak ${formatShortDay(g.effectiveFrom)}'),
                        trailing: StatusBadge(
                          tone: _data?.activeGoal?.id == g.id ? BadgeTone.success : BadgeTone.neutral,
                          label: _data?.activeGoal?.id == g.id ? 'Aktif' : 'Riwayat',
                          showIcon: false,
                        ),
                      ),
                  ],
                ),
            ],
          ],
        ),
      ),
    );
  }
}
