import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:zenqua_mobile/core/auth/auth_controller.dart';
import 'package:zenqua_mobile/core/copy/copy_catalog.dart';
import 'package:zenqua_mobile/core/models/domain_models.dart';
import 'package:zenqua_mobile/core/network/api_client.dart';
import 'package:zenqua_mobile/core/theme/zenqua_tokens.dart';
import 'package:zenqua_mobile/core/widgets/state_views.dart';
import 'package:zenqua_mobile/core/widgets/status_badge.dart';

/// Screen 14: Conservation Recommendations (`/recommendations`).
class RecommendationsScreen extends ConsumerStatefulWidget {
  const RecommendationsScreen({super.key});

  @override
  ConsumerState<RecommendationsScreen> createState() => _RecommendationsScreenState();
}

class _RecommendationsScreenState extends ConsumerState<RecommendationsScreen> {
  String _tab = 'ACTIVE';
  RecommendationsListResponse? _data;
  bool _loading = true;
  bool _refreshing = false;
  String? _busyId;
  String? _error;
  String? _notice;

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
      final RecommendationsListResponse res =
          await ref.read(apiServiceProvider).listRecommendations(hh.householdId, status: _tab);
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

  Future<void> _refreshRules() async {
    final UserHouseholdSummary? hh = ref.read(authControllerProvider).activeHousehold;
    if (hh == null) return;
    setState(() {
      _refreshing = true;
      _error = null;
      _notice = null;
    });
    try {
      final RecommendationsListResponse res =
          await ref.read(apiServiceProvider).refreshRecommendations(hh.householdId);
      if (mounted) {
        setState(() {
          _tab = 'ACTIVE';
          _data = res;
          _notice = 'Saran hemat air telah diperbarui berdasarkan catatan rumah terbaru.';
        });
      }
    } catch (e) {
      if (mounted) setState(() => _error = mapApiErrorToIndonesian(e));
    } finally {
      if (mounted) setState(() => _refreshing = false);
    }
  }

  Future<void> _feedback(RecommendationItem rec, String fb) async {
    final UserHouseholdSummary? hh = ref.read(authControllerProvider).activeHousehold;
    if (hh == null) return;
    setState(() {
      _busyId = rec.id;
      _error = null;
      _notice = null;
    });
    try {
      await ref.read(apiServiceProvider).submitRecommendationFeedback(hh.householdId, rec.id, fb);
      if (mounted) {
        setState(
          () => _notice = fb == 'COMPLETED'
              ? 'Saran ditandai selesai dan dipindahkan ke tab Sudah Diterapkan.'
              : (fb == 'HELPFUL'
                  ? 'Terima kasih, masukan Anda tersimpan.'
                  : 'Saran disembunyikan dari daftar aktif.'),
        );
      }
      await _load();
    } catch (e) {
      if (mounted) setState(() => _error = mapApiErrorToIndonesian(e));
    } finally {
      if (mounted) setState(() => _busyId = null);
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
    return Scaffold(
      appBar: AppBar(
        title: Text(CopyCatalog.t('recommendations.title')),
        actions: <Widget>[
          TextButton(
            onPressed: _refreshing ? null : _refreshRules,
            child: Text(_refreshing ? 'Memuat...' : 'Perbarui'),
          ),
        ],
      ),
      body: RefreshIndicator.adaptive(
        onRefresh: _load,
        child: ListView(
          padding: const EdgeInsets.fromLTRB(16, 12, 16, 32),
          children: <Widget>[
            InfoBanner(
              tone: BadgeTone.info,
              message:
                  '${_data?.sourceTag ?? CopyCatalog.t('ai.fallbackTag')} · '
                  '${(_data?.cacheHit ?? false) ? 'Menggunakan hasil tersimpan agar lebih hemat daya server.' : 'Disusun dari catatan rumah terbaru.'}',
            ),
            const SizedBox(height: 12),
            SegmentedButton<String>(
              segments: const <ButtonSegment<String>>[
                ButtonSegment<String>(value: 'ACTIVE', label: Text('Saran Aktif')),
                ButtonSegment<String>(value: 'COMPLETED', label: Text('Sudah Diterapkan')),
              ],
              selected: <String>{_tab},
              onSelectionChanged: (Set<String> next) {
                setState(() => _tab = next.first);
                unawaited(_load());
              },
            ),
            const SizedBox(height: 12),
            if (_notice != null) ...<Widget>[
              InfoBanner(tone: BadgeTone.success, message: _notice!),
              const SizedBox(height: 12),
            ],
            if (_error != null) ...<Widget>[
              ErrorStateBanner(message: _error!, onRetry: _load),
              const SizedBox(height: 12),
            ],
            if (_loading && _data == null)
              const LoadingStateView()
            else if (_data != null && _data!.recommendations.isEmpty)
              EmptyStateCard(
                title: _tab == 'COMPLETED' ? 'Belum Ada Saran Selesai' : 'Belum Ada Saran Aktif',
                description: _tab == 'COMPLETED'
                    ? 'Tandai saran yang sudah diterapkan agar riwayat penghematan tersimpan di sini.'
                    : 'Ketuk Perbarui untuk menyusun saran hemat air dari catatan rumah Anda.',
              )
            else if (_data != null)
              for (final RecommendationItem rec in _data!.recommendations)
                Card(
                  margin: const EdgeInsets.only(bottom: 12),
                  child: Padding(
                    padding: const EdgeInsets.all(16),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: <Widget>[
                        Wrap(
                          spacing: 6,
                          runSpacing: 6,
                          children: <Widget>[
                            StatusBadge(
                              tone: rec.basisType == 'HOUSEHOLD_DATA'
                                  ? BadgeTone.info
                                  : BadgeTone.neutral,
                              label: rec.basisType == 'HOUSEHOLD_DATA'
                                  ? CopyCatalog.t('recommendations.basisHousehold')
                                  : CopyCatalog.t('recommendations.basisGeneral'),
                              showIcon: false,
                            ),
                            StatusBadge(
                              tone: BadgeTone.neutral,
                              label: CopyCatalog.t('ai.fallbackTag'),
                              showIcon: false,
                            ),
                          ],
                        ),
                        const SizedBox(height: 8),
                        Text(
                          rec.title,
                          style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
                        ),
                        const SizedBox(height: 4),
                        Text(
                          rec.summary,
                          style: const TextStyle(
                            fontSize: 13.5,
                            color: ZenQuaTokens.textSecondary,
                            height: 1.45,
                          ),
                        ),
                        if (rec.actionSteps.isNotEmpty) ...<Widget>[
                          const SizedBox(height: 10),
                          for (int i = 0; i < rec.actionSteps.length; i++)
                            Padding(
                              padding: const EdgeInsets.only(bottom: 4),
                              child: Text(
                                '${i + 1}. ${rec.actionSteps[i]}',
                                style: const TextStyle(fontSize: 13.5, height: 1.4),
                              ),
                            ),
                        ],
                        if (_tab == 'ACTIVE') ...<Widget>[
                          const SizedBox(height: 12),
                          Wrap(
                            spacing: 8,
                            runSpacing: 8,
                            children: <Widget>[
                              FilledButton(
                                onPressed:
                                    _busyId == rec.id ? null : () => _feedback(rec, 'COMPLETED'),
                                child: const Text('Tandai Selesai'),
                              ),
                              OutlinedButton(
                                onPressed:
                                    _busyId == rec.id ? null : () => _feedback(rec, 'HELPFUL'),
                                child: Text(
                                  rec.feedback == 'HELPFUL' ? 'Membantu (Tersimpan)' : 'Membantu',
                                ),
                              ),
                              TextButton(
                                onPressed:
                                    _busyId == rec.id ? null : () => _feedback(rec, 'NOT_HELPFUL'),
                                child: const Text('Kurang Cocok'),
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
