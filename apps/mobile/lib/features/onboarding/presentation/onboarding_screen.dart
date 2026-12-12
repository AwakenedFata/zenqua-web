import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:zenqua_mobile/core/auth/auth_controller.dart';
import 'package:zenqua_mobile/core/copy/copy_catalog.dart';
import 'package:zenqua_mobile/core/format/id_format.dart';
import 'package:zenqua_mobile/core/models/domain_models.dart';
import 'package:zenqua_mobile/core/network/api_client.dart';
import 'package:zenqua_mobile/core/theme/zenqua_tokens.dart';
import 'package:zenqua_mobile/core/widgets/status_badge.dart';

/// Screen 5: Onboarding Household (`/onboarding` + `?invite=` deep-link prefill).
class OnboardingScreen extends ConsumerStatefulWidget {
  const OnboardingScreen({super.key, this.initialInviteToken = ''});

  final String initialInviteToken;

  @override
  ConsumerState<OnboardingScreen> createState() => _OnboardingScreenState();
}

class _OnboardingScreenState extends ConsumerState<OnboardingScreen> {
  late bool _inviteMode;
  int _step = 1;
  String? _createdHouseholdId;

  final TextEditingController _houseNameCtrl = TextEditingController(text: 'Rumah Keluarga');
  String _timezone = 'Asia/Jakarta';
  final TextEditingController _targetCtrl = TextEditingController(text: '450');
  final TextEditingController _meterNameCtrl = TextEditingController(text: 'Meteran Utama PDAM');
  final TextEditingController _meterLocCtrl = TextEditingController(text: 'Halaman Depan');
  String _sourceUnit = 'CUBIC_METER';
  final TextEditingController _initialValCtrl = TextEditingController();
  late final TextEditingController _inviteCodeCtrl;

  bool _submitting = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    _inviteMode = widget.initialInviteToken.isNotEmpty;
    _inviteCodeCtrl = TextEditingController(text: widget.initialInviteToken);
  }

  @override
  void dispose() {
    _houseNameCtrl.dispose();
    _targetCtrl.dispose();
    _meterNameCtrl.dispose();
    _meterLocCtrl.dispose();
    _initialValCtrl.dispose();
    _inviteCodeCtrl.dispose();
    super.dispose();
  }

  Future<void> _submitStep1() async {
    final String name = _houseNameCtrl.text.trim();
    if (name.isEmpty) {
      setState(() => _error = 'Masukkan nama rumah tangga Anda.');
      return;
    }
    setState(() {
      _error = null;
      _submitting = true;
    });
    try {
      final HouseholdDetail created = await ref
          .read(apiServiceProvider)
          .createHousehold(name: name, timezone: _timezone);
      await ref.read(authControllerProvider.notifier).setActiveHouseholdId(created.id);
      await ref.read(authControllerProvider.notifier).refreshMe();
      if (mounted) {
        setState(() {
          _createdHouseholdId = created.id;
          _step = 2;
        });
      }
    } catch (e) {
      if (mounted) setState(() => _error = mapApiErrorToIndonesian(e));
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  Future<void> _submitStep2({required bool skip}) async {
    if (skip || _createdHouseholdId == null) {
      setState(() {
        _error = null;
        _step = 3;
      });
      return;
    }
    final double? val = double.tryParse(_targetCtrl.text.trim().replaceAll(',', '.'));
    if (val == null || val <= 0) {
      setState(() => _error = 'Masukkan angka target harian yang lebih besar dari 0 Liter.');
      return;
    }
    setState(() {
      _error = null;
      _submitting = true;
    });
    try {
      await ref.read(apiServiceProvider).createGoal(
            _createdHouseholdId!,
            targetLitersPerDay: val.toString(),
          );
      if (mounted) setState(() => _step = 3);
    } catch (e) {
      if (mounted) setState(() => _error = mapApiErrorToIndonesian(e));
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  Future<void> _submitStep3() async {
    if (_createdHouseholdId == null) return;
    final String meterName = _meterNameCtrl.text.trim();
    if (meterName.isEmpty) {
      setState(() => _error = 'Masukkan nama meteran air pertama Anda.');
      return;
    }
    final String rawInit = _initialValCtrl.text.trim();
    final CanonicalPreviewResult preview = computeCanonicalPreviewLiters(rawInit, _sourceUnit);
    if (rawInit.isNotEmpty && !preview.valid) {
      setState(() => _error = 'Format angka meteran awal belum valid (contoh: 124,5).');
      return;
    }
    setState(() {
      _error = null;
      _submitting = true;
    });
    try {
      final ZenQuaApiService api = ref.read(apiServiceProvider);
      final WaterMeterItem meter = await api.createMeter(
        _createdHouseholdId!,
        name: meterName,
        locationLabel: _meterLocCtrl.text.trim().isEmpty ? null : _meterLocCtrl.text.trim(),
        sourceUnit: _sourceUnit,
        contributesToHouseholdTotal: true,
      );
      if (rawInit.isNotEmpty && preview.normalizedDecimal != null) {
        await api.createReading(
          _createdHouseholdId!,
          meter.id,
          recordedAt: DateTime.now().toUtc().toIso8601String(),
          rawValue: preview.normalizedDecimal!,
          rawUnit: _sourceUnit,
          notes: 'Catatan awal saat menyiapkan rumah tangga',
        );
      }
      await ref.read(authControllerProvider.notifier).refreshMe();
      if (mounted) context.go('/dashboard');
    } catch (e) {
      if (mounted) setState(() => _error = mapApiErrorToIndonesian(e));
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  Future<void> _acceptInvite() async {
    final String token = _inviteCodeCtrl.text.trim();
    if (token.length < 16) {
      setState(() => _error = 'Masukkan kode undangan lengkap dari Pemilik Rumah.');
      return;
    }
    setState(() {
      _error = null;
      _submitting = true;
    });
    try {
      final String hhId = await ref.read(apiServiceProvider).acceptInvitation(token);
      await ref.read(authControllerProvider.notifier).setActiveHouseholdId(hhId);
      await ref.read(authControllerProvider.notifier).refreshMe();
      if (mounted) context.go('/dashboard');
    } catch (e) {
      if (mounted) setState(() => _error = mapApiErrorToIndonesian(e));
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final CanonicalPreviewResult preview =
        computeCanonicalPreviewLiters(_initialValCtrl.text, _sourceUnit);

    return Scaffold(
      appBar: AppBar(title: const Text('Siapkan Rumah Tangga')),
      body: SafeArea(
        child: SingleChildScrollView(
          padding: EdgeInsets.fromLTRB(
            16,
            16,
            16,
            24 + MediaQuery.viewInsetsOf(context).bottom,
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: <Widget>[
              SegmentedButton<bool>(
                segments: const <ButtonSegment<bool>>[
                  ButtonSegment<bool>(value: false, label: Text('Buat Rumah Baru')),
                  ButtonSegment<bool>(value: true, label: Text('Punya Kode Undangan?')),
                ],
                selected: <bool>{_inviteMode},
                onSelectionChanged: (Set<bool> next) {
                  setState(() {
                    _inviteMode = next.first;
                    _error = null;
                  });
                },
              ),
              const SizedBox(height: 16),
              if (_error != null) ...<Widget>[
                InfoBanner(tone: BadgeTone.danger, message: _error!),
                const SizedBox(height: 14),
              ],
              if (_inviteMode)
                Card(
                  child: Padding(
                    padding: const EdgeInsets.all(18),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: <Widget>[
                        const Text(
                          'Gabung dengan Kode Undangan',
                          style: TextStyle(fontSize: 17, fontWeight: FontWeight.w700),
                        ),
                        const SizedBox(height: 6),
                        Text(
                          'Tempelkan kode undangan yang dikirim oleh ${CopyCatalog.t('role.owner')}.',
                          style: const TextStyle(fontSize: 13.5, color: ZenQuaTokens.textSecondary),
                        ),
                        const SizedBox(height: 14),
                        TextField(
                          controller: _inviteCodeCtrl,
                          decoration: const InputDecoration(
                            labelText: 'Kode Undangan',
                            hintText: 'Tempelkan kode di sini',
                          ),
                        ),
                        const SizedBox(height: 16),
                        FilledButton(
                          onPressed: _submitting ? null : _acceptInvite,
                          child: Text(_submitting ? 'Memeriksa kode...' : 'Gabung Rumah Tangga'),
                        ),
                      ],
                    ),
                  ),
                )
              else
                Card(
                  child: Padding(
                    padding: const EdgeInsets.all(18),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: <Widget>[
                        Wrap(
                          spacing: 8,
                          runSpacing: 6,
                          children: <Widget>[
                            StatusBadge(
                              tone: _step == 1 ? BadgeTone.info : BadgeTone.success,
                              label: '1. Nama Rumah',
                              showIcon: _step > 1,
                            ),
                            StatusBadge(
                              tone: _step == 2
                                  ? BadgeTone.info
                                  : (_step > 2 ? BadgeTone.success : BadgeTone.neutral),
                              label: '2. Target Harian',
                              showIcon: _step > 2,
                            ),
                            StatusBadge(
                              tone: _step == 3 ? BadgeTone.info : BadgeTone.neutral,
                              label: '3. Meteran Pertama',
                              showIcon: false,
                            ),
                          ],
                        ),
                        const SizedBox(height: 18),
                        if (_step == 1) ...<Widget>[
                          TextField(
                            controller: _houseNameCtrl,
                            decoration: const InputDecoration(labelText: 'Nama Rumah Tangga'),
                          ),
                          const SizedBox(height: 14),
                          DropdownButtonFormField<String>(
                            initialValue: _timezone,
                            decoration: const InputDecoration(labelText: 'Zona Waktu Rumah'),
                            items: const <DropdownMenuItem<String>>[
                              DropdownMenuItem<String>(
                                value: 'Asia/Jakarta',
                                child: Text('WIB (Waktu Indonesia Barat)'),
                              ),
                              DropdownMenuItem<String>(
                                value: 'Asia/Makassar',
                                child: Text('WITA (Waktu Indonesia Tengah)'),
                              ),
                              DropdownMenuItem<String>(
                                value: 'Asia/Jayapura',
                                child: Text('WIT (Waktu Indonesia Timur)'),
                              ),
                            ],
                            onChanged: (String? v) {
                              if (v != null) setState(() => _timezone = v);
                            },
                          ),
                          const SizedBox(height: 18),
                          FilledButton(
                            onPressed: _submitting ? null : _submitStep1,
                            child: Text(_submitting ? 'Menyimpan...' : 'Lanjut ke Target Harian'),
                          ),
                        ] else if (_step == 2) ...<Widget>[
                          const Text(
                            'Atur Target Harian (Opsional)',
                            style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
                          ),
                          const SizedBox(height: 6),
                          const Text(
                            'Rumah 3–4 orang umumnya sekitar 400–600 Liter/hari.',
                            style: TextStyle(fontSize: 13.5, color: ZenQuaTokens.textSecondary),
                          ),
                          const SizedBox(height: 14),
                          TextField(
                            controller: _targetCtrl,
                            keyboardType: const TextInputType.numberWithOptions(decimal: true),
                            decoration: const InputDecoration(
                              labelText: 'Target Harian (Liter/hari)',
                            ),
                          ),
                          const SizedBox(height: 16),
                          FilledButton(
                            onPressed: _submitting ? null : () => _submitStep2(skip: false),
                            child: Text(_submitting ? 'Menyimpan...' : 'Simpan Target & Lanjut'),
                          ),
                          const SizedBox(height: 8),
                          OutlinedButton(
                            onPressed: _submitting ? null : () => _submitStep2(skip: true),
                            child: const Text('Lewati Dulu'),
                          ),
                        ] else ...<Widget>[
                          Text(
                            'Meteran Utama Pertama (${CopyCatalog.t('meter.primaryHint').toLowerCase()})',
                            style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w700),
                          ),
                          const SizedBox(height: 12),
                          TextField(
                            controller: _meterNameCtrl,
                            decoration: const InputDecoration(labelText: 'Nama Meteran'),
                          ),
                          const SizedBox(height: 12),
                          TextField(
                            controller: _meterLocCtrl,
                            decoration: const InputDecoration(labelText: 'Lokasi (Opsional)'),
                          ),
                          const SizedBox(height: 12),
                          DropdownButtonFormField<String>(
                            initialValue: _sourceUnit,
                            decoration: const InputDecoration(labelText: 'Satuan pada Meteran'),
                            items: const <DropdownMenuItem<String>>[
                              DropdownMenuItem<String>(
                                value: 'CUBIC_METER',
                                child: Text('Meter Kubik (m³ — PDAM)'),
                              ),
                              DropdownMenuItem<String>(
                                value: 'LITER',
                                child: Text('Liter (L)'),
                              ),
                            ],
                            onChanged: (String? v) {
                              if (v != null) setState(() => _sourceUnit = v);
                            },
                          ),
                          const SizedBox(height: 12),
                          TextField(
                            controller: _initialValCtrl,
                            keyboardType: const TextInputType.numberWithOptions(decimal: true),
                            onChanged: (_) => setState(() {}),
                            decoration: InputDecoration(
                              labelText: '${CopyCatalog.t('reading.fieldLabel')} Saat Ini (Opsional)',
                              helperText: CopyCatalog.t('reading.fieldHint'),
                            ),
                          ),
                          if (preview.valid && preview.previewLiters != null) ...<Widget>[
                            const SizedBox(height: 6),
                            Text(
                              '${CopyCatalog.t('reading.totalLitersLabel')}: ${formatIndonesianNumber(preview.previewLiters, maxFractionDigits: 1)} L',
                              style: const TextStyle(
                                fontWeight: FontWeight.w700,
                                color: ZenQuaTokens.brandDeep,
                              ),
                            ),
                          ],
                          const SizedBox(height: 16),
                          FilledButton(
                            onPressed: _submitting ? null : _submitStep3,
                            child: Text(_submitting ? 'Menyelesaikan...' : 'Selesai & Buka Ringkasan'),
                          ),
                        ],
                      ],
                    ),
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }
}
