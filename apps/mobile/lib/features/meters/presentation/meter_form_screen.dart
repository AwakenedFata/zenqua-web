import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:zenqua_mobile/core/auth/auth_controller.dart';
import 'package:zenqua_mobile/core/copy/copy_catalog.dart';
import 'package:zenqua_mobile/core/models/domain_models.dart';
import 'package:zenqua_mobile/core/network/api_client.dart';
import 'package:zenqua_mobile/core/theme/zenqua_tokens.dart';
import 'package:zenqua_mobile/core/widgets/state_views.dart';
import 'package:zenqua_mobile/core/widgets/status_badge.dart';

/// Screen 8: Add / Edit Water Meter (`/meters/new` & `/meters/:meterId/edit`).
/// Enforces OWNER-only access, explicit DEC-016 aggregation radio question, and locked sourceUnit once readings exist.
class MeterFormScreen extends ConsumerStatefulWidget {
  const MeterFormScreen({super.key, this.meterId});

  final String? meterId;

  bool get isEdit => meterId != null && meterId!.isNotEmpty;

  @override
  ConsumerState<MeterFormScreen> createState() => _MeterFormScreenState();
}

class _MeterFormScreenState extends ConsumerState<MeterFormScreen> {
  final TextEditingController _nameCtrl = TextEditingController();
  final TextEditingController _locCtrl = TextEditingController();
  String _sourceUnit = 'CUBIC_METER';
  bool _contributes = true;
  int _readingsCount = 0;

  bool _loading = false;
  bool _submitting = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    if (widget.isEdit) {
      _loading = true;
      WidgetsBinding.instance.addPostFrameCallback((_) => unawaited(_loadExisting()));
    }
  }

  Future<void> _loadExisting() async {
    final UserHouseholdSummary? hh = ref.read(authControllerProvider).activeHousehold;
    if (hh == null || widget.meterId == null) return;
    try {
      final WaterMeterItem m =
          await ref.read(apiServiceProvider).getMeter(hh.householdId, widget.meterId!);
      if (mounted) {
        setState(() {
          _nameCtrl.text = m.name;
          _locCtrl.text = m.locationLabel ?? '';
          _sourceUnit = m.sourceUnit;
          _contributes = m.contributesToHouseholdTotal;
          _readingsCount = m.readingsCount;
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
  void dispose() {
    _nameCtrl.dispose();
    _locCtrl.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    final UserHouseholdSummary? hh = ref.read(authControllerProvider).activeHousehold;
    if (hh == null || !hh.isOwner) return;
    final String name = _nameCtrl.text.trim();
    if (name.isEmpty) {
      setState(() => _error = 'Masukkan nama meteran air.');
      return;
    }

    setState(() {
      _error = null;
      _submitting = true;
    });

    try {
      final ZenQuaApiService api = ref.read(apiServiceProvider);
      if (widget.isEdit) {
        await api.updateMeter(
          hh.householdId,
          widget.meterId!,
          name: name,
          locationLabel: _locCtrl.text.trim().isEmpty ? null : _locCtrl.text.trim(),
          sourceUnit: _readingsCount == 0 ? _sourceUnit : null,
          contributesToHouseholdTotal: _contributes,
        );
      } else {
        await api.createMeter(
          hh.householdId,
          name: name,
          locationLabel: _locCtrl.text.trim().isEmpty ? null : _locCtrl.text.trim(),
          sourceUnit: _sourceUnit,
          contributesToHouseholdTotal: _contributes,
        );
      }
      if (mounted) {
        if (context.canPop()) {
          context.pop(true);
        } else {
          context.go('/meters');
        }
      }
    } catch (e) {
      if (mounted) setState(() => _error = mapApiErrorToIndonesian(e));
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final UserHouseholdSummary? hh = ref.watch(authControllerProvider).activeHousehold;
    final bool isOwner = hh?.isOwner ?? false;
    final bool unitLocked = widget.isEdit && _readingsCount > 0;

    return Scaffold(
      appBar: AppBar(
        title: Text(widget.isEdit ? 'Ubah Meteran Air' : 'Tambah Meteran Air'),
      ),
      body: SafeArea(
        child: !isOwner
            ? const Padding(padding: EdgeInsets.all(16), child: OwnerOnlyNotice())
            : _loading
                ? const LoadingStateView()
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
                            if (_error != null) ...<Widget>[
                              InfoBanner(tone: BadgeTone.danger, message: _error!),
                              const SizedBox(height: 14),
                            ],
                            TextField(
                              controller: _nameCtrl,
                              decoration: const InputDecoration(
                                labelText: 'Nama Meteran',
                                hintText: 'Contoh: Meteran PDAM Utama atau Meteran Taman',
                              ),
                            ),
                            const SizedBox(height: 14),
                            TextField(
                              controller: _locCtrl,
                              decoration: const InputDecoration(
                                labelText: 'Lokasi (Opsional)',
                                hintText: 'Contoh: Halaman Depan',
                              ),
                            ),
                            const SizedBox(height: 14),
                            DropdownButtonFormField<String>(
                              initialValue: _sourceUnit,
                              isExpanded: true,
                              decoration: InputDecoration(
                                labelText: 'Satuan pada Meteran',
                                helperText: unitLocked
                                    ? 'Satuan terkunci karena meteran sudah memiliki $_readingsCount catatan.'
                                    : 'Satuan akan terkunci otomatis setelah catatan pertama disimpan.',
                              ),
                              items: const <DropdownMenuItem<String>>[
                                DropdownMenuItem<String>(
                                  value: 'CUBIC_METER',
                                  child: Text(
                                    'Meter Kubik (m³ — umum pada PDAM)',
                                    overflow: TextOverflow.ellipsis,
                                  ),
                                ),
                                DropdownMenuItem<String>(
                                  value: 'LITER',
                                  child: Text('Liter (L)', overflow: TextOverflow.ellipsis),
                                ),
                              ],
                              onChanged: unitLocked
                                  ? null
                                  : (String? v) {
                                      if (v != null) setState(() => _sourceUnit = v);
                                    },
                            ),
                            const SizedBox(height: 18),
                            Text(
                              CopyCatalog.t('meter.aggregationQuestion'),
                              style: const TextStyle(
                                fontSize: 15,
                                fontWeight: FontWeight.w700,
                                color: ZenQuaTokens.textPrimary,
                              ),
                            ),
                            const SizedBox(height: 10),
                            _RoleChoiceCard(
                              selected: _contributes,
                              title: 'Belum — ${CopyCatalog.t('meter.primaryLabel')}',
                              subtitle:
                                  '${CopyCatalog.t('meter.primaryHint')}. Pilih untuk sumber utama seperti PDAM atau sumur terpisah.',
                              onTap: () => setState(() => _contributes = true),
                            ),
                            const SizedBox(height: 10),
                            _RoleChoiceCard(
                              selected: !_contributes,
                              title: 'Sudah — ${CopyCatalog.t('meter.additionalLabel')}',
                              subtitle:
                                  '${CopyCatalog.t('meter.additionalHint')}. Pilih untuk cabang taman, kos-kosan, atau lantai atas.',
                              onTap: () => setState(() => _contributes = false),
                            ),
                            const SizedBox(height: 20),
                            FilledButton(
                              onPressed: _submitting ? null : _submit,
                              child: Text(
                                _submitting
                                    ? 'Menyimpan...'
                                    : (widget.isEdit ? CopyCatalog.t('action.save') : 'Simpan Meteran'),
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

class _RoleChoiceCard extends StatelessWidget {
  const _RoleChoiceCard({
    required this.selected,
    required this.title,
    required this.subtitle,
    required this.onTap,
  });

  final bool selected;
  final String title;
  final String subtitle;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      inMutuallyExclusiveGroup: true,
      checked: selected,
      button: true,
      label: '$title. $subtitle',
      excludeSemantics: true,
      child: InkWell(
        borderRadius: BorderRadius.circular(ZenQuaTokens.radiusMd),
        onTap: onTap,
        child: Container(
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(
            color: selected ? ZenQuaTokens.brandPrimarySoft : ZenQuaTokens.surfaceElevated,
            borderRadius: BorderRadius.circular(ZenQuaTokens.radiusMd),
            border: Border.all(
              color: selected ? ZenQuaTokens.brandPrimary : ZenQuaTokens.borderStrong,
              width: selected ? 1.8 : 1.2,
            ),
          ),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: <Widget>[
              Icon(
                selected ? Icons.radio_button_checked : Icons.radio_button_off,
                color: selected ? ZenQuaTokens.brandPrimary : ZenQuaTokens.textSecondary,
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: <Widget>[
                    Text(title, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 14.5)),
                    const SizedBox(height: 3),
                    Text(
                      subtitle,
                      style: const TextStyle(fontSize: 13, color: ZenQuaTokens.textSecondary),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
