import 'dart:async';

import 'package:flutter/cupertino.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:zenqua_mobile/core/auth/auth_controller.dart';
import 'package:zenqua_mobile/core/copy/copy_catalog.dart';
import 'package:zenqua_mobile/core/models/domain_models.dart';
import 'package:zenqua_mobile/core/network/api_client.dart';
import 'package:zenqua_mobile/core/theme/zenqua_tokens.dart';
import 'package:zenqua_mobile/core/widgets/baseline_progress_bar.dart';
import 'package:zenqua_mobile/core/widgets/state_views.dart';
import 'package:zenqua_mobile/core/widgets/status_badge.dart';

/// Screen 7: Water Meters List (`/meters` — Tab 2 `Meteran`).
class MetersScreen extends ConsumerStatefulWidget {
  const MetersScreen({super.key});

  @override
  ConsumerState<MetersScreen> createState() => _MetersScreenState();
}

class _MetersScreenState extends ConsumerState<MetersScreen> {
  List<WaterMeterItem> _meters = <WaterMeterItem>[];
  Map<String, MeterAnomalyBaseline> _baselines = <String, MeterAnomalyBaseline>{};
  bool _loading = true;
  String? _error;
  String? _togglingId;
  String? _loadedHhId;

  Future<void> _load() async {
    final UserHouseholdSummary? hh = ref.read(authControllerProvider).activeHousehold;
    if (hh == null) return;
    setState(() {
      _loading = true;
      _error = null;
      _loadedHhId = hh.householdId;
    });
    try {
      final ZenQuaApiService api = ref.read(apiServiceProvider);
      final (
        ({List<WaterMeterItem> data, PaginationMeta pagination}) mRes,
        List<MeterAnomalyBaseline> baseList,
      ) = await (
        api.listMeters(hh.householdId),
        api.listAnomalyBaselines(hh.householdId),
      ).wait;
      if (mounted) {
        setState(() {
          _meters = mRes.data;
          _baselines = <String, MeterAnomalyBaseline>{
            for (final MeterAnomalyBaseline b in baseList) b.waterMeterId: b,
          };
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

  Future<void> _toggleStatus(WaterMeterItem meter) async {
    final UserHouseholdSummary? hh = ref.read(authControllerProvider).activeHousehold;
    if (hh == null || !hh.isOwner) return;
    setState(() => _togglingId = meter.id);
    try {
      await ref.read(apiServiceProvider).updateMeterStatus(hh.householdId, meter.id, !meter.isActive);
      await _load();
    } catch (e) {
      if (mounted) setState(() => _error = mapApiErrorToIndonesian(e));
    } finally {
      if (mounted) setState(() => _togglingId = null);
    }
  }

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => unawaited(_load()));
  }

  Widget _buildMeterCard(WaterMeterItem meter, bool isOwner) {
    final MeterAnomalyBaseline? base = _baselines[meter.id];
    return Card(
      margin: const EdgeInsets.only(bottom: 12),
      child: InkWell(
        borderRadius: BorderRadius.circular(ZenQuaTokens.radiusLg),
        onTap: () => context.push('/meters/${meter.id}'),
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: <Widget>[
              Wrap(
                alignment: WrapAlignment.spaceBetween,
                spacing: 8,
                runSpacing: 6,
                children: <Widget>[
                  Text(
                    meter.name,
                    style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
                  ),
                  StatusBadge(
                    tone: meter.isActive ? BadgeTone.success : BadgeTone.neutral,
                    label: meter.isActive ? 'Aktif' : 'Nonaktif',
                    showIcon: false,
                  ),
                ],
              ),
              const SizedBox(height: 4),
              Text(
                '${meter.locationLabel != null ? '${meter.locationLabel} · ' : ''}'
                'Satuan: ${meter.sourceUnit == 'CUBIC_METER' ? 'm³' : 'Liter'} · '
                '${meter.readingsCount} catatan',
                style: const TextStyle(fontSize: 13, color: ZenQuaTokens.textSecondary),
              ),
              if (base != null) ...<Widget>[
                const SizedBox(height: 10),
                BaselineProgressBar(baseline: base),
              ],
              const SizedBox(height: 12),
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: <Widget>[
                  if (meter.isActive)
                    FilledButton(
                      onPressed: () => context.push('/readings/new?meterId=${meter.id}'),
                      child: Text(CopyCatalog.t('reading.addCta')),
                    ),
                  OutlinedButton(
                    onPressed: () => context.push('/meters/${meter.id}'),
                    child: const Text('Detail'),
                  ),
                  if (isOwner) ...<Widget>[
                    OutlinedButton(
                      onPressed: () => context.push('/meters/${meter.id}/edit'),
                      child: const Text('Ubah'),
                    ),
                    TextButton(
                      onPressed: _togglingId == meter.id ? null : () => _toggleStatus(meter),
                      child: Text(meter.isActive ? 'Nonaktifkan' : 'Aktifkan'),
                    ),
                  ],
                ],
              ),
            ],
          ),
        ),
      ),
    );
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
    final bool cupertino = isCupertinoPlatform(context);

    if (hh != null && _loadedHhId != hh.householdId && !_loading) {
      WidgetsBinding.instance.addPostFrameCallback((_) => unawaited(_load()));
    }

    final List<WaterMeterItem> primary =
        _meters.where((WaterMeterItem m) => m.contributesToHouseholdTotal).toList();
    final List<WaterMeterItem> additional =
        _meters.where((WaterMeterItem m) => !m.contributesToHouseholdTotal).toList();

    return Scaffold(
      appBar: AppBar(
        title: const Text('Meteran Air', style: TextStyle(fontWeight: FontWeight.w800)),
        actions: <Widget>[
          IconButton(
            tooltip: CopyCatalog.t('reading.historyTitle'),
            icon: const Icon(Icons.history),
            onPressed: () => context.push('/readings'),
          ),
          if (isOwner)
            IconButton(
              tooltip: 'Tambah Meteran',
              icon: Icon(cupertino ? CupertinoIcons.add : Icons.add_circle_outline),
              onPressed: () => context.push('/meters/new'),
            ),
        ],
      ),
      body: RefreshIndicator.adaptive(
        onRefresh: _load,
        child: ListView(
          padding: const EdgeInsets.fromLTRB(16, 12, 16, 96),
          children: <Widget>[
            if (!isOwner) ...<Widget>[
              const OwnerOnlyNotice(
                text:
                    'Penambahan atau perubahan meteran hanya dapat dilakukan oleh Pemilik Rumah. Anda tetap dapat mencatat angka meteran.',
              ),
              const SizedBox(height: 12),
            ],
            if (_error != null) ...<Widget>[
              ErrorStateBanner(message: _error!, onRetry: _load),
              const SizedBox(height: 12),
            ],
            if (_loading)
              const LoadingStateView(label: 'Memuat daftar meteran air...')
            else if (_meters.isEmpty)
              EmptyStateCard(
                title: 'Belum Ada Meteran Terdaftar',
                description:
                    'Tambahkan meteran utama rumah Anda (misalnya PDAM atau sumur) untuk mulai memantau air.',
                ctaLabel: isOwner ? 'Tambah Meteran Pertama' : null,
                onCtaPressed: isOwner ? () => context.push('/meters/new') : null,
              )
            else ...<Widget>[
              Text(
                '${CopyCatalog.t('meter.primaryLabel')} (${primary.length})',
                style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800),
              ),
              Text(
                '${CopyCatalog.t('meter.primaryHint')} pada grafik dan ringkasan.',
                style: const TextStyle(fontSize: 13, color: ZenQuaTokens.textSecondary),
              ),
              const SizedBox(height: 10),
              for (final WaterMeterItem m in primary) _buildMeterCard(m, isOwner),
              const SizedBox(height: 8),
              Text(
                '${CopyCatalog.t('meter.additionalLabel')} (${additional.length})',
                style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800),
              ),
              Text(
                '${CopyCatalog.t('meter.additionalHint')}.',
                style: const TextStyle(fontSize: 13, color: ZenQuaTokens.textSecondary),
              ),
              const SizedBox(height: 10),
              if (additional.isEmpty)
                const InfoBanner(
                  tone: BadgeTone.neutral,
                  message:
                      'Belum ada meteran tambahan. Gunakan meteran tambahan untuk cabang taman atau lantai atas agar tidak dihitung ganda.',
                )
              else
                for (final WaterMeterItem m in additional) _buildMeterCard(m, isOwner),
            ],
          ],
        ),
      ),
    );
  }
}
