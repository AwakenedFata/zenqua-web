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

/// Screen 17: Profile, Display Unit, Hemat Baterai & Household Switcher (`/settings/profile`).
class ProfileSettingsScreen extends ConsumerStatefulWidget {
  const ProfileSettingsScreen({super.key});

  @override
  ConsumerState<ProfileSettingsScreen> createState() => _ProfileSettingsScreenState();
}

class _ProfileSettingsScreenState extends ConsumerState<ProfileSettingsScreen> {
  final TextEditingController _displayNameCtrl = TextEditingController();
  String _preferredUnit = 'LITER';
  bool _initialized = false;
  bool _saving = false;
  String? _error;
  String? _feedback;

  @override
  void dispose() {
    _displayNameCtrl.dispose();
    super.dispose();
  }

  void _syncFromProfile(UserProfile? profile) {
    if (_initialized || profile == null) return;
    _initialized = true;
    _displayNameCtrl.text = profile.displayName;
    _preferredUnit = profile.preferredUnit;
  }

  Future<void> _saveProfile() async {
    final String name = _displayNameCtrl.text.trim();
    if (name.length < 2) {
      setState(() => _error = 'Nama tampilan minimal 2 karakter.');
      return;
    }
    setState(() {
      _saving = true;
      _error = null;
      _feedback = null;
    });
    try {
      await ref.read(apiServiceProvider).updateMe(
            displayName: name,
            preferredUnit: _preferredUnit,
          );
      await ref.read(authControllerProvider.notifier).refreshMe();
      if (mounted) setState(() => _feedback = 'Profil dan satuan pilihan berhasil disimpan.');
    } catch (e) {
      if (mounted) setState(() => _error = mapApiErrorToIndonesian(e));
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  Future<void> _confirmSignOut() async {
    final bool ok = await showAdaptiveConfirmDialog(
      context,
      title: 'Keluar dari Akun?',
      message: 'Anda perlu masuk kembali untuk melihat dan mencatat meteran air rumah Anda.',
      confirmLabel: 'Keluar',
      isDestructive: true,
    );
    if (!ok) return;
    await ref.read(authControllerProvider.notifier).signOut();
    if (mounted) context.go('/welcome');
  }

  @override
  Widget build(BuildContext context) {
    final AuthState auth = ref.watch(authControllerProvider);
    _syncFromProfile(auth.profile);

    return Scaffold(
      appBar: AppBar(title: const Text('Profil & Preferensi')),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(16, 12, 16, 36),
        children: <Widget>[
          if (_error != null) ...<Widget>[
            ErrorStateBanner(message: _error!),
            const SizedBox(height: 12),
          ],
          if (_feedback != null) ...<Widget>[
            InfoBanner(tone: BadgeTone.success, message: _feedback!),
            const SizedBox(height: 12),
          ],

          // 1. Profile & Preferred Unit
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: <Widget>[
                  const Text(
                    'Identitas & Satuan',
                    style: TextStyle(
                      fontSize: 16,
                      fontWeight: FontWeight.w800,
                      color: ZenQuaTokens.brandDeep,
                    ),
                  ),
                  const SizedBox(height: 12),
                  TextField(
                    controller: _displayNameCtrl,
                    textCapitalization: TextCapitalization.words,
                    decoration: const InputDecoration(labelText: 'Nama Tampilan'),
                  ),
                  const SizedBox(height: 12),
                  DropdownButtonFormField<String>(
                    initialValue: _preferredUnit,
                    isExpanded: true,
                    decoration: const InputDecoration(labelText: 'Satuan Ringkasan Pilihan'),
                    items: const <DropdownMenuItem<String>>[
                      DropdownMenuItem<String>(
                        value: 'LITER',
                        child: Text('Liter (L)', overflow: TextOverflow.ellipsis),
                      ),
                      DropdownMenuItem<String>(
                        value: 'CUBIC_METER',
                        child: Text('Meter kubik (m³)', overflow: TextOverflow.ellipsis),
                      ),
                    ],
                    onChanged: (String? v) {
                      if (v != null) setState(() => _preferredUnit = v);
                    },
                  ),
                  const SizedBox(height: 14),
                  FilledButton(
                    onPressed: _saving ? null : _saveProfile,
                    child: Text(_saving ? 'Menyimpan...' : CopyCatalog.t('action.save')),
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 16),

          // 2. Hemat Baterai & Light-only Theme Info (DEC-022 & DEC-024)
          AdaptiveSectionCard(
            header: 'Tampilan & Hemat Daya',
            children: <Widget>[
              SwitchListTile.adaptive(
                contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 6),
                title: Text(
                  CopyCatalog.t('powerSaver.settingsLabel'),
                  style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 14.5),
                ),
                subtitle: const Text(
                  'Menghentikan animasi latar air di halaman sambutan & masuk serta memakai warna padat hemat baterai.',
                  style: TextStyle(fontSize: 13, color: ZenQuaTokens.textSecondary),
                ),
                value: auth.powerSaver,
                activeTrackColor: ZenQuaTokens.brandPrimary,
                onChanged: (bool val) {
                  ref.read(authControllerProvider.notifier).setPowerSaver(val);
                },
              ),
              const ListTile(
                contentPadding: EdgeInsets.symmetric(horizontal: 16, vertical: 6),
                title: Text(
                  'Tema Tampilan',
                  style: TextStyle(fontWeight: FontWeight.w700, fontSize: 14.5),
                ),
                subtitle: Text(
                  'Tema Terang aktif untuk keterbacaan angka meteran dan laporan harian.',
                  style: TextStyle(fontSize: 13, color: ZenQuaTokens.textSecondary),
                ),
                trailing: StatusBadge(label: 'Tema Terang', tone: BadgeTone.neutral),
              ),
            ],
          ),
          const SizedBox(height: 16),

          // 3. Household Switcher
          AdaptiveSectionCard(
            header: 'Rumah Tangga Aktif',
            children: <Widget>[
              ...auth.households.map((UserHouseholdSummary h) {
                final bool selected = h.householdId == auth.activeHousehold?.householdId;
                return ListTile(
                  title: Text(
                    h.name,
                    style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 14.5),
                  ),
                  subtitle: Text(
                    '${formatTimezoneLabel(h.timezone)} · ${h.isOwner ? CopyCatalog.t('role.owner') : CopyCatalog.t('role.member')}',
                    style: const TextStyle(fontSize: 12.5),
                  ),
                  trailing: selected
                      ? const StatusBadge(label: 'Aktif', tone: BadgeTone.success)
                      : TextButton(
                          onPressed: () {
                            ref
                                .read(authControllerProvider.notifier)
                                .setActiveHouseholdId(h.householdId);
                            ScaffoldMessenger.of(context).showSnackBar(
                              SnackBar(content: Text('Beralih ke ${h.name}.')),
                            );
                          },
                          child: const Text('Pilih'),
                        ),
                );
              }),
              ListTile(
                leading: const Icon(Icons.add_home_outlined, color: ZenQuaTokens.brandPrimary),
                title: const Text(
                  'Buat atau Gabung Rumah Lain',
                  style: TextStyle(
                    fontWeight: FontWeight.w700,
                    color: ZenQuaTokens.brandPrimary,
                  ),
                ),
                onTap: () => context.push('/onboarding'),
              ),
            ],
          ),
          const SizedBox(height: 20),

          // 4. Sign Out
          OutlinedButton.icon(
            style: OutlinedButton.styleFrom(
              foregroundColor: ZenQuaTokens.statusDangerFg,
              side: const BorderSide(color: ZenQuaTokens.statusDangerBorder),
            ),
            onPressed: _confirmSignOut,
            icon: const Icon(Icons.logout),
            label: const Text('Keluar dari Akun'),
          ),
        ],
      ),
    );
  }
}
