import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:share_plus/share_plus.dart';
import 'package:zenqua_mobile/core/auth/auth_controller.dart';
import 'package:zenqua_mobile/core/config/app_env.dart';
import 'package:zenqua_mobile/core/copy/copy_catalog.dart';
import 'package:zenqua_mobile/core/format/id_format.dart';
import 'package:zenqua_mobile/core/models/domain_models.dart';
import 'package:zenqua_mobile/core/network/api_client.dart';
import 'package:zenqua_mobile/core/theme/zenqua_tokens.dart';
import 'package:zenqua_mobile/core/widgets/adaptive_controls.dart';
import 'package:zenqua_mobile/core/widgets/state_views.dart';
import 'package:zenqua_mobile/core/widgets/status_badge.dart';

const List<({String value, String label})> _kTimezones = <({String value, String label})>[
  (value: 'Asia/Jakarta', label: 'WIB (Asia/Jakarta)'),
  (value: 'Asia/Makassar', label: 'WITA (Asia/Makassar)'),
  (value: 'Asia/Jayapura', label: 'WIT (Asia/Jayapura)'),
];

/// Screen 16: Household, Members & Invitations Settings (`/settings/household`).
/// Displays mandatory `[DEMO MODE — Email Not Sent]` labeling (DEC-012) and clears the one-time
/// invite card immediately when its invitation is revoked.
class HouseholdSettingsScreen extends ConsumerStatefulWidget {
  const HouseholdSettingsScreen({super.key});

  @override
  ConsumerState<HouseholdSettingsScreen> createState() => _HouseholdSettingsScreenState();
}

class _HouseholdSettingsScreenState extends ConsumerState<HouseholdSettingsScreen> {
  final TextEditingController _nameCtrl = TextEditingController();
  final TextEditingController _inviteEmailCtrl = TextEditingController();

  HouseholdDetail? _household;
  List<HouseholdMemberItem> _members = const <HouseholdMemberItem>[];
  InvitationsListResponse? _invitations;
  List<AuditLogItem> _auditLogs = const <AuditLogItem>[];

  String _timezone = 'Asia/Jakarta';
  String _inviteRole = 'MEMBER';
  CreateInvitationResponse? _createdInvite;

  bool _loading = true;
  bool _savingProfile = false;
  bool _creatingInvite = false;
  String? _error;
  String? _feedback;

  @override
  void initState() {
    super.initState();
    unawaited(_load());
  }

  @override
  void dispose() {
    _nameCtrl.dispose();
    _inviteEmailCtrl.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    final UserHouseholdSummary? active = ref.read(authControllerProvider).activeHousehold;
    if (active == null) return;
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final ZenQuaApiService api = ref.read(apiServiceProvider);
      final (HouseholdDetail detail, List<HouseholdMemberItem> members) = await (
        api.getHousehold(active.householdId),
        api.listMembers(active.householdId),
      ).wait;
      InvitationsListResponse? invites;
      List<AuditLogItem> logs = const <AuditLogItem>[];
      if (detail.isOwner) {
        final (InvitationsListResponse invRes, List<AuditLogItem> logRes) = await (
          api.listInvitations(active.householdId),
          api.listAuditLogs(active.householdId, pageSize: 10),
        ).wait;
        invites = invRes;
        logs = logRes;
      }
      if (!mounted) return;
      setState(() {
        _household = detail;
        _nameCtrl.text = detail.name;
        _timezone = detail.timezone;
        _members = members;
        _invitations = invites;
        _auditLogs = logs;
      });
    } catch (e) {
      if (mounted) setState(() => _error = mapApiErrorToIndonesian(e));
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _saveHousehold() async {
    final UserHouseholdSummary? active = ref.read(authControllerProvider).activeHousehold;
    if (active == null) return;
    final String trimmed = _nameCtrl.text.trim();
    if (trimmed.length < 2) {
      setState(() => _error = 'Nama rumah tangga minimal 2 karakter.');
      return;
    }
    setState(() {
      _savingProfile = true;
      _error = null;
      _feedback = null;
    });
    try {
      await ref.read(apiServiceProvider).updateHousehold(
            active.householdId,
            name: trimmed,
            timezone: _timezone,
          );
      await ref.read(authControllerProvider.notifier).refreshMe();
      if (!mounted) return;
      setState(() => _feedback = 'Profil rumah tangga berhasil diperbarui.');
      await _load();
    } catch (e) {
      if (mounted) setState(() => _error = mapApiErrorToIndonesian(e));
    } finally {
      if (mounted) setState(() => _savingProfile = false);
    }
  }

  Future<void> _changeRole(HouseholdMemberItem member, String newRole) async {
    final UserHouseholdSummary? active = ref.read(authControllerProvider).activeHousehold;
    if (active == null) return;
    setState(() {
      _error = null;
      _feedback = null;
    });
    try {
      await ref.read(apiServiceProvider).updateMemberRole(
            active.householdId,
            member.membershipId,
            newRole,
          );
      if (!mounted) return;
      setState(() => _feedback = 'Peran ${member.displayName} berhasil diperbarui.');
      await _load();
    } catch (e) {
      if (mounted) setState(() => _error = mapApiErrorToIndonesian(e));
    }
  }

  Future<void> _removeMember(HouseholdMemberItem member) async {
    final UserHouseholdSummary? active = ref.read(authControllerProvider).activeHousehold;
    if (active == null) return;
    final bool ok = await showAdaptiveConfirmDialog(
      context,
      title: 'Keluarkan Anggota?',
      message: '${member.displayName} tidak akan lagi bisa melihat data rumah tangga ini.',
      confirmLabel: 'Keluarkan',
      isDestructive: true,
    );
    if (!ok) return;
    try {
      await ref.read(apiServiceProvider).removeMember(active.householdId, member.membershipId);
      if (!mounted) return;
      setState(() => _feedback = '${member.displayName} dikeluarkan dari rumah tangga.');
      await _load();
    } catch (e) {
      if (mounted) setState(() => _error = mapApiErrorToIndonesian(e));
    }
  }

  Future<void> _createInvitation() async {
    final UserHouseholdSummary? active = ref.read(authControllerProvider).activeHousehold;
    if (active == null) return;
    setState(() {
      _creatingInvite = true;
      _error = null;
      _feedback = null;
    });
    try {
      final CreateInvitationResponse res = await ref.read(apiServiceProvider).createInvitation(
            active.householdId,
            invitedEmail: _inviteEmailCtrl.text.trim().isEmpty
                ? null
                : _inviteEmailCtrl.text.trim(),
            role: _inviteRole,
          );
      if (!mounted) return;
      _inviteEmailCtrl.clear();
      setState(() {
        _createdInvite = res;
        _feedback = 'Kode undangan berhasil dibuat. Bagikan secara manual ke anggota keluarga.';
      });
      await _load();
    } catch (e) {
      if (mounted) setState(() => _error = mapApiErrorToIndonesian(e));
    } finally {
      if (mounted) setState(() => _creatingInvite = false);
    }
  }

  Future<void> _revokeInvitation(HouseholdInvitationItem inv) async {
    final UserHouseholdSummary? active = ref.read(authControllerProvider).activeHousehold;
    if (active == null) return;
    final bool ok = await showAdaptiveConfirmDialog(
      context,
      title: 'Batalkan Undangan?',
      message: 'Kode undangan ini tidak dapat digunakan lagi setelah dibatalkan.',
      confirmLabel: 'Batalkan Undangan',
      isDestructive: true,
    );
    if (!ok) return;
    try {
      await ref.read(apiServiceProvider).revokeInvitation(active.householdId, inv.id);
      if (!mounted) return;
      setState(() {
        if (_createdInvite?.invitation.id == inv.id) {
          _createdInvite = null;
        }
        _feedback = 'Undangan berhasil dibatalkan.';
      });
      await _load();
    } catch (e) {
      if (mounted) setState(() => _error = mapApiErrorToIndonesian(e));
    }
  }

  Future<void> _copyText(String text, String snack) async {
    await Clipboard.setData(ClipboardData(text: text));
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(snack)));
  }

  String? _buildInviteUrl(String token) {
    final String? base = ref.read(appEnvProvider).webAppUrl;
    if (base == null || base.isEmpty) return null;
    return '$base/onboarding?invite=${Uri.encodeQueryComponent(token)}';
  }

  Future<void> _shareInvite(String token) async {
    final String hhName = _household?.name ?? 'rumah tangga ZenQua';
    final String? inviteLink = _buildInviteUrl(token);
    final String shareBody = inviteLink != null
        ? 'Undangan bergabung ke $hhName di ZenQua.\nKode undangan: $token\nTautan: $inviteLink'
        : 'Undangan bergabung ke $hhName di ZenQua.\nBuka menu Gabung Rumah di aplikasi ZenQua lalu masukkan kode undangan:\n$token';
    await SharePlus.instance.share(
      ShareParams(
        text: shareBody,
        subject: 'Undangan Rumah Tangga ZenQua',
      ),
    );
  }

  String _invitationStatusLabel(String status) {
    switch (status) {
      case 'PENDING':
        return 'Menunggu';
      case 'ACCEPTED':
        return 'Diterima';
      case 'REVOKED':
        return 'Dibatalkan';
      case 'EXPIRED':
        return 'Kedaluwarsa';
      default:
        return status;
    }
  }

  String _auditActionLabel(String action) {
    switch (action) {
      case 'METER_CREATED':
        return 'Meteran ditambahkan';
      case 'METER_UPDATED':
        return 'Pengaturan meteran diperbarui';
      case 'METER_STATUS_CHANGED':
        return 'Status meteran diubah';
      case 'READING_RESET_CONFIRMED':
        return 'Konfirmasi meteran kembali ke nol';
      case 'READING_UPDATED':
        return 'Catatan meteran dikoreksi';
      case 'READING_DELETED':
        return 'Catatan meteran dihapus';
      case 'GOAL_CREATED':
        return 'Target harian baru disimpan';
      case 'INVITATION_CREATED':
        return 'Undangan keluarga dibuat';
      case 'INVITATION_REVOKED':
        return 'Undangan dibatalkan';
      case 'INVITATION_ACCEPTED':
        return 'Anggota baru bergabung';
      case 'MEMBER_ROLE_UPDATED':
        return 'Peran anggota diubah';
      case 'MEMBER_REMOVED':
        return 'Anggota dikeluarkan';
      default:
        return 'Aktivitas rumah tangga';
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
    final bool isOwner = _household?.isOwner ?? auth.activeHousehold?.isOwner ?? false;
    final String currentUserId = auth.profile?.userId ?? '';

    return Scaffold(
      appBar: AppBar(title: const Text('Pengaturan Rumah Tangga')),
      body: RefreshIndicator.adaptive(
        onRefresh: _load,
        child: _loading
            ? const LoadingStateView(label: 'Memuat pengaturan rumah tangga...')
            : ListView(
                padding: const EdgeInsets.fromLTRB(16, 12, 16, 36),
                children: <Widget>[
                  if (_error != null) ...<Widget>[
                    ErrorStateBanner(message: _error!, onRetry: _load),
                    const SizedBox(height: 12),
                  ],
                  if (_feedback != null) ...<Widget>[
                    InfoBanner(tone: BadgeTone.success, message: _feedback!),
                    const SizedBox(height: 12),
                  ],
                  if (!isOwner) ...<Widget>[
                    const OwnerOnlyNotice(),
                    const SizedBox(height: 12),
                  ],

                  // 1. Household Profile Card
                  Card(
                    child: Padding(
                      padding: const EdgeInsets.all(16),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: <Widget>[
                          const Text(
                            'Profil Rumah Tangga',
                            style: TextStyle(
                              fontSize: 16,
                              fontWeight: FontWeight.w800,
                              color: ZenQuaTokens.brandDeep,
                            ),
                          ),
                          const SizedBox(height: 12),
                          TextField(
                            controller: _nameCtrl,
                            enabled: isOwner,
                            decoration: const InputDecoration(labelText: 'Nama Rumah Tangga'),
                          ),
                          const SizedBox(height: 12),
                          DropdownButtonFormField<String>(
                            initialValue: _timezone,
                            isExpanded: true,
                            decoration: const InputDecoration(labelText: 'Zona Waktu'),
                            items: _kTimezones
                                .map(
                                  (({String value, String label}) tz) => DropdownMenuItem<String>(
                                    value: tz.value,
                                    child: Text(tz.label, overflow: TextOverflow.ellipsis),
                                  ),
                                )
                                .toList(),
                            onChanged: isOwner
                                ? (String? v) {
                                    if (v != null) setState(() => _timezone = v);
                                  }
                                : null,
                          ),
                          if (isOwner) ...<Widget>[
                            const SizedBox(height: 14),
                            FilledButton(
                              onPressed: _savingProfile ? null : _saveHousehold,
                              child: Text(
                                _savingProfile ? 'Menyimpan...' : CopyCatalog.t('action.save'),
                              ),
                            ),
                          ],
                        ],
                      ),
                    ),
                  ),
                  const SizedBox(height: 16),

                  // 2. Members List
                  AdaptiveSectionCard(
                    header: 'Anggota Keluarga (${_members.length})',
                    children: _members.map((HouseholdMemberItem m) {
                      final bool isSelf = m.userId == currentUserId;
                      return Padding(
                        padding: const EdgeInsets.all(14),
                        child: Row(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: <Widget>[
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: <Widget>[
                                  Text(
                                    isSelf ? '${m.displayName} (Anda)' : m.displayName,
                                    style: const TextStyle(
                                      fontWeight: FontWeight.w700,
                                      fontSize: 15,
                                      color: ZenQuaTokens.textPrimary,
                                    ),
                                  ),
                                  const SizedBox(height: 4),
                                  Wrap(
                                    spacing: 6,
                                    runSpacing: 4,
                                    children: <Widget>[
                                      StatusBadge(
                                        label: m.role == 'OWNER'
                                            ? CopyCatalog.t('role.owner')
                                            : CopyCatalog.t('role.member'),
                                        tone: m.role == 'OWNER'
                                            ? BadgeTone.info
                                            : BadgeTone.neutral,
                                      ),
                                      if (m.joinedAt.isNotEmpty)
                                        Text(
                                          'Bergabung ${formatShortDateTime(m.joinedAt)}',
                                          style: const TextStyle(
                                            fontSize: 12,
                                            color: ZenQuaTokens.textMuted,
                                          ),
                                        ),
                                    ],
                                  ),
                                ],
                              ),
                            ),
                            if (isOwner && !isSelf)
                              PopupMenuButton<String>(
                                tooltip: 'Ubah anggota',
                                onSelected: (String action) {
                                  if (action == 'TOGGLE_ROLE') {
                                    unawaited(
                                      _changeRole(m, m.role == 'OWNER' ? 'MEMBER' : 'OWNER'),
                                    );
                                  } else if (action == 'REMOVE') {
                                    unawaited(_removeMember(m));
                                  }
                                },
                                itemBuilder: (BuildContext ctx) => <PopupMenuEntry<String>>[
                                  PopupMenuItem<String>(
                                    value: 'TOGGLE_ROLE',
                                    child: Text(
                                      m.role == 'OWNER'
                                          ? 'Jadikan Anggota Keluarga'
                                          : 'Jadikan Pemilik Rumah',
                                    ),
                                  ),
                                  const PopupMenuItem<String>(
                                    value: 'REMOVE',
                                    child: Text(
                                      'Keluarkan dari Rumah',
                                      style: TextStyle(color: ZenQuaTokens.statusDangerFg),
                                    ),
                                  ),
                                ],
                              ),
                          ],
                        ),
                      );
                    }).toList(),
                  ),

                  // 3. Invitations (OWNER only — mandatory DEMO MODE label per DEC-012)
                  if (isOwner) ...<Widget>[
                    const SizedBox(height: 16),
                    Card(
                      child: Padding(
                        padding: const EdgeInsets.all(16),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: <Widget>[
                            Wrap(
                              spacing: 8,
                              runSpacing: 6,
                              crossAxisAlignment: WrapCrossAlignment.center,
                              children: <Widget>[
                                const Text(
                                  'Undang Anggota Keluarga',
                                  style: TextStyle(
                                    fontSize: 16,
                                    fontWeight: FontWeight.w800,
                                    color: ZenQuaTokens.brandDeep,
                                  ),
                                ),
                                StatusBadge(
                                  label: CopyCatalog.t('invite.demoModeTag'),
                                  tone: BadgeTone.warning,
                                ),
                              ],
                            ),
                            const SizedBox(height: 10),
                            InfoBanner(
                              tone: BadgeTone.warning,
                              message: CopyCatalog.t('invite.demoModeHint'),
                            ),
                            const SizedBox(height: 14),
                            TextField(
                              controller: _inviteEmailCtrl,
                              keyboardType: TextInputType.emailAddress,
                              decoration: const InputDecoration(
                                labelText: 'Email Penerima (opsional)',
                                hintText: 'keluarga@contoh.com',
                              ),
                            ),
                            const SizedBox(height: 10),
                            DropdownButtonFormField<String>(
                              initialValue: _inviteRole,
                              isExpanded: true,
                              decoration: const InputDecoration(labelText: 'Peran Undangan'),
                              items: <DropdownMenuItem<String>>[
                                DropdownMenuItem<String>(
                                  value: 'MEMBER',
                                  child: Text(CopyCatalog.t('role.member')),
                                ),
                                DropdownMenuItem<String>(
                                  value: 'OWNER',
                                  child: Text(CopyCatalog.t('role.owner')),
                                ),
                              ],
                              onChanged: (String? v) {
                                if (v != null) setState(() => _inviteRole = v);
                              },
                            ),
                            const SizedBox(height: 12),
                            FilledButton(
                              onPressed: _creatingInvite ? null : _createInvitation,
                              child: Text(
                                _creatingInvite ? 'Membuat undangan...' : 'Buat Kode Undangan',
                              ),
                            ),
                            if (_createdInvite != null) ...<Widget>[
                              const SizedBox(height: 14),
                              Container(
                                padding: const EdgeInsets.all(12),
                                decoration: BoxDecoration(
                                  color: ZenQuaTokens.brandPrimarySoft,
                                  borderRadius: BorderRadius.circular(12),
                                  border: Border.all(color: ZenQuaTokens.brandPrimary),
                                ),
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.stretch,
                                  children: <Widget>[
                                    const Text(
                                      'Kode Undangan Sekali Tampil',
                                      style: TextStyle(
                                        fontWeight: FontWeight.w800,
                                        color: ZenQuaTokens.brandDeep,
                                      ),
                                    ),
                                    const SizedBox(height: 6),
                                    SelectableText(
                                      _createdInvite!.inviteToken,
                                      style: const TextStyle(
                                        fontWeight: FontWeight.w700,
                                        fontSize: 13.5,
                                        color: ZenQuaTokens.textPrimary,
                                      ),
                                    ),
                                    const SizedBox(height: 10),
                                    Wrap(
                                      spacing: 8,
                                      runSpacing: 8,
                                      children: <Widget>[
                                        if (_buildInviteUrl(_createdInvite!.inviteToken) != null)
                                          OutlinedButton.icon(
                                            onPressed: () => _copyText(
                                              _buildInviteUrl(_createdInvite!.inviteToken)!,
                                              'Tautan undangan disalin.',
                                            ),
                                            icon: const Icon(Icons.link, size: 18),
                                            label: Text(CopyCatalog.t('action.copyLink')),
                                          ),
                                        OutlinedButton.icon(
                                          onPressed: () => _copyText(
                                            _createdInvite!.inviteToken,
                                            'Kode undangan disalin.',
                                          ),
                                          icon: const Icon(Icons.copy, size: 18),
                                          label: const Text('Salin Kode'),
                                        ),
                                        FilledButton.icon(
                                          onPressed: () =>
                                              _shareInvite(_createdInvite!.inviteToken),
                                          icon: const Icon(Icons.share_outlined, size: 18),
                                          label: const Text('Bagikan'),
                                        ),
                                      ],
                                    ),
                                  ],
                                ),
                              ),
                            ],
                            if (_invitations != null &&
                                _invitations!.data.isNotEmpty) ...<Widget>[
                              const SizedBox(height: 16),
                              const Divider(),
                              const SizedBox(height: 10),
                              const Text(
                                'Daftar Undangan',
                                style: TextStyle(
                                  fontWeight: FontWeight.w700,
                                  color: ZenQuaTokens.brandDeep,
                                ),
                              ),
                              const SizedBox(height: 8),
                              ..._invitations!.data.map((HouseholdInvitationItem inv) {
                                final bool pending = inv.status == 'PENDING';
                                return ListTile(
                                  contentPadding: EdgeInsets.zero,
                                  title: Text(
                                    inv.invitedEmail?.isNotEmpty == true
                                        ? inv.invitedEmail!
                                        : 'Undangan Tautan Bebas',
                                    style: const TextStyle(
                                      fontWeight: FontWeight.w600,
                                      fontSize: 14,
                                    ),
                                  ),
                                  subtitle: Text(
                                    '${inv.role == 'OWNER' ? CopyCatalog.t('role.owner') : CopyCatalog.t('role.member')} · Berlaku s/d ${formatShortDateTime(inv.expiresAt)}',
                                    style: const TextStyle(fontSize: 12.5),
                                  ),
                                  trailing: pending
                                      ? TextButton(
                                          onPressed: () => _revokeInvitation(inv),
                                          child: const Text(
                                            'Batalkan',
                                            style: TextStyle(color: ZenQuaTokens.statusDangerFg),
                                          ),
                                        )
                                      : StatusBadge(
                                          label: _invitationStatusLabel(inv.status),
                                          tone: BadgeTone.neutral,
                                        ),
                                );
                              }),
                            ],
                          ],
                        ),
                      ),
                    ),
                    if (_auditLogs.isNotEmpty) ...<Widget>[
                      const SizedBox(height: 16),
                      AdaptiveSectionCard(
                        header: 'Catatan Aktivitas Penting',
                        children: _auditLogs.map((AuditLogItem log) {
                          return ListTile(
                            dense: true,
                            title: Text(
                              _auditActionLabel(log.action),
                              style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 14),
                            ),
                            subtitle: Text(
                              formatShortDateTime(log.createdAt),
                              style: const TextStyle(fontSize: 12.5),
                            ),
                          );
                        }).toList(),
                      ),
                    ],
                  ],
                ],
              ),
      ),
    );
  }
}
