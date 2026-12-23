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

const List<String> _kResetPresets = <String>[
  'Meteran diganti baru oleh PDAM',
  'Angka meteran kembali ke nol (reset)',
  'Perbaikan atau penggantian meteran internal',
];

/// Screen 9: Add Meter Reading (`/readings/new`).
/// Decimal-safe preview, adaptive date/time picker, explicit Meteran Baru / Kembali ke Nol dialog (DEC-009),
/// and server receipt showing anomalyEvaluation & triggeredAlert.
class AddReadingScreen extends ConsumerStatefulWidget {
  const AddReadingScreen({super.key, this.initialMeterId = ''});

  final String initialMeterId;

  @override
  ConsumerState<AddReadingScreen> createState() => _AddReadingScreenState();
}

class _AddReadingScreenState extends ConsumerState<AddReadingScreen> {
  List<WaterMeterItem> _meters = <WaterMeterItem>[];
  String _selectedMeterId = '';
  WaterMeterItem? _meterDetail;
  DateTime _recordedAt = DateTime.now();

  final TextEditingController _valueCtrl = TextEditingController();
  final TextEditingController _notesCtrl = TextEditingController();

  bool _loading = true;
  bool _submitting = false;
  String? _error;
  CreateReadingResponse? _receipt;

  @override
  void initState() {
    super.initState();
    _selectedMeterId = widget.initialMeterId;
    WidgetsBinding.instance.addPostFrameCallback((_) => unawaited(_loadMeters()));
  }

  @override
  void dispose() {
    _valueCtrl.dispose();
    _notesCtrl.dispose();
    super.dispose();
  }

  Future<void> _loadMeters() async {
    final UserHouseholdSummary? hh = ref.read(authControllerProvider).activeHousehold;
    if (hh == null) return;
    try {
      final ({List<WaterMeterItem> data, PaginationMeta pagination}) res =
          await ref.read(apiServiceProvider).listMeters(hh.householdId, activeOnly: true);
      if (!mounted) return;
      final String chosen = res.data.any((WaterMeterItem m) => m.id == _selectedMeterId)
          ? _selectedMeterId
          : (res.data.isNotEmpty ? res.data.first.id : '');
      setState(() {
        _meters = res.data;
        _selectedMeterId = chosen;
        _loading = false;
      });
      if (chosen.isNotEmpty) {
        await _loadMeterDetail(chosen);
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

  Future<void> _loadMeterDetail(String meterId) async {
    final UserHouseholdSummary? hh = ref.read(authControllerProvider).activeHousehold;
    if (hh == null) return;
    try {
      final WaterMeterItem detail = await ref.read(apiServiceProvider).getMeter(hh.householdId, meterId);
      if (mounted) setState(() => _meterDetail = detail);
    } catch (_) {
      // Non-blocking prior reading hint
    }
  }

  WaterMeterItem? get _activeMeter {
    for (final WaterMeterItem m in _meters) {
      if (m.id == _selectedMeterId) return m;
    }
    return _meterDetail;
  }

  Future<void> _openResetDialogAndResubmit() async {
    String selectedReason = _kResetPresets.first;
    String? dialogError;
    final TextEditingController reasonCtrl = TextEditingController(text: selectedReason);
    final LatestReadingSummary? prev = _meterDetail?.latestReading;
    final String tz = ref.read(authControllerProvider).activeHousehold?.timezone ?? 'Asia/Jakarta';

    final String? confirmedReason = await showDialog<String>(
      context: context,
      barrierDismissible: false,
      builder: (BuildContext ctx) => StatefulBuilder(
        builder: (BuildContext dialogCtx, StateSetter setDialogState) => AlertDialog(
          title: Text(CopyCatalog.t('reading.resetTitle')),
          content: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: <Widget>[
                const Text(
                  'Angka meteran lebih kecil dari catatan sebelumnya. ZenQua tidak menganggapnya sebagai pemakaian negatif. Konfirmasi jika meteran baru diganti atau kembali ke nol.',
                  style: TextStyle(fontSize: 13.5, height: 1.45),
                ),
                if (prev != null) ...<Widget>[
                  const SizedBox(height: 10),
                  InfoBanner(
                    tone: BadgeTone.neutral,
                    message:
                        'Catatan sebelumnya: ${formatIndonesianNumber(prev.rawValue, maxFractionDigits: 3)} ${prev.rawUnit == 'CUBIC_METER' ? 'm³' : 'L'} (${formatLiters(prev.canonicalLiters)}) pada ${formatShortDateTime(prev.recordedAt, timezone: tz)}.',
                  ),
                ],
                const SizedBox(height: 12),
                DropdownButtonFormField<String>(
                  initialValue: selectedReason,
                  isExpanded: true,
                  decoration: const InputDecoration(labelText: 'Pilih Alasan'),
                  items: <DropdownMenuItem<String>>[
                    for (final String r in _kResetPresets)
                      DropdownMenuItem<String>(value: r, child: Text(r)),
                  ],
                  onChanged: (String? v) {
                    if (v != null) {
                      setDialogState(() {
                        selectedReason = v;
                        reasonCtrl.text = v;
                        dialogError = null;
                      });
                    }
                  },
                ),
                const SizedBox(height: 10),
                TextField(
                  controller: reasonCtrl,
                  maxLength: 240,
                  onChanged: (_) {
                    if (dialogError != null) {
                      setDialogState(() => dialogError = null);
                    }
                  },
                  decoration: InputDecoration(
                    labelText: 'Keterangan Audit (Wajib)',
                    errorText: dialogError,
                  ),
                ),
              ],
            ),
          ),
          actions: <Widget>[
            TextButton(
              onPressed: () => Navigator.of(ctx).pop(),
              child: const Text('Batal & Perbaiki Angka'),
            ),
            FilledButton(
              onPressed: () {
                final String txt = reasonCtrl.text.trim();
                if (txt.length >= 3) {
                  Navigator.of(ctx).pop(txt);
                } else {
                  setDialogState(
                    () => dialogError = 'Tuliskan alasan minimal 3 karakter sebelum menyimpan.',
                  );
                }
              },
              child: const Text('Konfirmasi Meteran Baru'),
            ),
          ],
        ),
      ),
    );
    reasonCtrl.dispose();

    if (confirmedReason != null && mounted) {
      await _submit(confirmReset: true, resetReason: confirmedReason);
    }
  }

  Future<void> _submit({bool confirmReset = false, String? resetReason}) async {
    final UserHouseholdSummary? hh = ref.read(authControllerProvider).activeHousehold;
    final WaterMeterItem? meter = _activeMeter;
    if (hh == null || meter == null) return;

    final CanonicalPreviewResult preview =
        computeCanonicalPreviewLiters(_valueCtrl.text, meter.sourceUnit);
    if (!preview.valid || preview.normalizedDecimal == null) {
      setState(
        () => _error = 'Masukkan angka meteran yang valid (angka positif, maks. 3 angka desimal).',
      );
      return;
    }

    setState(() {
      _error = null;
      _submitting = true;
    });

    try {
      final CreateReadingResponse res = await ref.read(apiServiceProvider).createReading(
            hh.householdId,
            meter.id,
            recordedAt: _recordedAt.toUtc().toIso8601String(),
            rawValue: preview.normalizedDecimal!,
            rawUnit: meter.sourceUnit,
            notes: _notesCtrl.text.trim().isEmpty ? null : _notesCtrl.text.trim(),
            confirmReset: confirmReset,
            resetReason: resetReason,
          );
      if (!mounted) return;
      setState(() {
        _receipt = res;
        _valueCtrl.clear();
        _notesCtrl.clear();
        _recordedAt = DateTime.now();
      });
      await _loadMeterDetail(meter.id);
    } on ZenQuaApiException catch (e) {
      if (!mounted) return;
      if (e.code == 'RESET_CONFIRMATION_REQUIRED') {
        setState(() => _submitting = false);
        await _openResetDialogAndResubmit();
        return;
      }
      setState(() => _error = mapApiErrorToIndonesian(e));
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
          unawaited(_loadMeters());
        }
      },
    );
    final UserHouseholdSummary? hh = ref.watch(authControllerProvider).activeHousehold;
    final WaterMeterItem? meter = _activeMeter;
    final String unit = meter?.sourceUnit ?? 'CUBIC_METER';
    final CanonicalPreviewResult preview = computeCanonicalPreviewLiters(_valueCtrl.text, unit);
    final LatestReadingSummary? latest = _meterDetail?.latestReading;

    return Scaffold(
      appBar: AppBar(
        title: Text(CopyCatalog.t('reading.addCta')),
        actions: <Widget>[
          TextButton(
            onPressed: () => context.push('/readings'),
            child: const Text('Riwayat'),
          ),
        ],
      ),
      body: SafeArea(
        child: _loading
            ? const LoadingStateView(label: 'Memuat meteran aktif...')
            : _meters.isEmpty
                ? Padding(
                    padding: const EdgeInsets.all(16),
                    child: EmptyStateCard(
                      title: 'Belum Ada Meteran Aktif',
                      description: 'Tambahkan atau aktifkan meteran air sebelum mencatat angka baru.',
                      ctaLabel: 'Kelola Meteran',
                      onCtaPressed: () => context.go('/meters'),
                    ),
                  )
                : SingleChildScrollView(
                    padding: EdgeInsets.fromLTRB(
                      16,
                      16,
                      16,
                      24 + MediaQuery.viewInsetsOf(context).bottom,
                    ),
                    child: Card(
                      child: Padding(
                        padding: const EdgeInsets.all(16),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: <Widget>[
                            if (_receipt != null) ...<Widget>[
                              InfoBanner(
                                tone: BadgeTone.success,
                                title: 'Catatan Meteran Berhasil Disimpan',
                                message:
                                    '${CopyCatalog.t('reading.totalLitersLabel')}: ${formatLiters(_receipt!.reading.canonicalLiters)}\n'
                                    'Pemantauan: ${_receipt!.baselineLabel}',
                              ),
                              const SizedBox(height: 10),
                              if (_receipt!.triggeredAlertTitle != null) ...<Widget>[
                                InfoBanner(
                                  tone: BadgeTone.warning,
                                  title: CopyCatalog.t('anomaly.heading'),
                                  message:
                                      '${CopyCatalog.t('anomaly.statusLabel')} — ${_receipt!.triggeredAlertMessage ?? ''}',
                                  action: OutlinedButton(
                                    onPressed: () => context.push('/alerts'),
                                    child: Text('Lihat ${CopyCatalog.t('anomaly.evidenceTitle')}'),
                                  ),
                                ),
                                const SizedBox(height: 10),
                              ],
                            ],
                            if (_error != null) ...<Widget>[
                              InfoBanner(tone: BadgeTone.danger, message: _error!),
                              const SizedBox(height: 12),
                            ],
                            DropdownButtonFormField<String>(
                              initialValue: _selectedMeterId,
                              isExpanded: true,
                              decoration: const InputDecoration(labelText: 'Pilih Meteran Air'),
                              items: <DropdownMenuItem<String>>[
                                for (final WaterMeterItem m in _meters)
                                  DropdownMenuItem<String>(
                                    value: m.id,
                                    child: Text(
                                      '${m.name} (${m.sourceUnit == 'CUBIC_METER' ? 'm³' : 'L'})',
                                      overflow: TextOverflow.ellipsis,
                                    ),
                                  ),
                              ],
                              onChanged: (String? v) {
                                if (v == null) return;
                                setState(() {
                                  _selectedMeterId = v;
                                  _error = null;
                                });
                                unawaited(_loadMeterDetail(v));
                              },
                            ),
                            if (latest != null) ...<Widget>[
                              const SizedBox(height: 12),
                              InfoBanner(
                                tone: BadgeTone.neutral,
                                message:
                                    'Catatan terakhir: ${formatIndonesianNumber(latest.rawValue, maxFractionDigits: 3)} ${latest.rawUnit == 'CUBIC_METER' ? 'm³' : 'L'} (${formatLiters(latest.canonicalLiters)}) pada ${formatShortDateTime(latest.recordedAt, timezone: hh?.timezone ?? 'Asia/Jakarta')}.',
                              ),
                            ],
                            const SizedBox(height: 14),
                            TextField(
                              controller: _valueCtrl,
                              keyboardType: const TextInputType.numberWithOptions(decimal: true),
                              style: const TextStyle(
                                fontSize: 22,
                                fontWeight: FontWeight.w800,
                                fontFeatures: <FontFeature>[FontFeature.tabularFigures()],
                              ),
                              onChanged: (_) => setState(() {}),
                              decoration: InputDecoration(
                                labelText:
                                    '${CopyCatalog.t('reading.fieldLabel')} (${unit == 'CUBIC_METER' ? 'm³' : 'Liter'})',
                                hintText: unit == 'CUBIC_METER' ? 'Contoh: 125,450' : 'Contoh: 125450',
                                helperText: CopyCatalog.t('reading.fieldHint'),
                                suffixText: unit == 'CUBIC_METER' ? 'm³' : 'L',
                              ),
                            ),
                            if (preview.valid && preview.previewLiters != null) ...<Widget>[
                              const SizedBox(height: 8),
                              Text(
                                'Pratinjau ${CopyCatalog.t('reading.totalLitersLabel')}: ${formatIndonesianNumber(preview.previewLiters, maxFractionDigits: 1)} L (1 m³ = 1.000 L)',
                                style: const TextStyle(
                                  fontWeight: FontWeight.w700,
                                  color: ZenQuaTokens.brandDeep,
                                  fontFeatures: <FontFeature>[FontFeature.tabularFigures()],
                                ),
                              ),
                            ],
                            const SizedBox(height: 14),
                            OutlinedButton.icon(
                              onPressed: () async {
                                final DateTime? picked = await pickAdaptiveDateTime(
                                  context,
                                  initial: _recordedAt,
                                  firstDate: DateTime(2020),
                                  lastDate: DateTime.now().add(const Duration(minutes: 5)),
                                );
                                if (picked != null && mounted) {
                                  setState(() => _recordedAt = picked);
                                }
                              },
                              icon: const Icon(Icons.schedule),
                              label: Text(
                                'Waktu: ${formatShortDateTime(_recordedAt.toUtc().toIso8601String(), timezone: hh?.timezone ?? 'Asia/Jakarta')}',
                              ),
                            ),
                            const SizedBox(height: 14),
                            TextField(
                              controller: _notesCtrl,
                              maxLines: 2,
                              maxLength: 500,
                              decoration: const InputDecoration(
                                labelText: 'Catatan Tambahan (Opsional)',
                                hintText: 'Contoh: Setelah mencuci mobil atau menyiram taman',
                              ),
                            ),
                            const SizedBox(height: 16),
                            FilledButton(
                              onPressed: _submitting ? null : () => _submit(),
                              child: Text(
                                _submitting
                                    ? 'Menyimpan catatan...'
                                    : CopyCatalog.t('reading.submitCta'),
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                  ),
      ),
    );
  }
}
