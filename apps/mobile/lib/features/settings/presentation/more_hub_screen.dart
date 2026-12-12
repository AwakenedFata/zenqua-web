import 'package:flutter/cupertino.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:zenqua_mobile/core/auth/auth_controller.dart';
import 'package:zenqua_mobile/core/copy/copy_catalog.dart';
import 'package:zenqua_mobile/core/format/id_format.dart';
import 'package:zenqua_mobile/core/models/domain_models.dart';
import 'package:zenqua_mobile/core/theme/zenqua_tokens.dart';
import 'package:zenqua_mobile/core/widgets/adaptive_controls.dart';
import 'package:zenqua_mobile/core/widgets/status_badge.dart';

/// Tab 5 Hub (`Lainnya` -> `/more`): links cleanly to Screens 10, 12, 13, 14, 16, 17, 18.
class MoreHubScreen extends ConsumerWidget {
  const MoreHubScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final AuthState auth = ref.watch(authControllerProvider);
    final UserProfile? profile = auth.profile;
    final UserHouseholdSummary? hh = auth.activeHousehold;
    final bool cupertino = isCupertinoPlatform(context);

    Widget navRow({
      required IconData icon,
      required String title,
      required String subtitle,
      required String route,
    }) {
      return ListTile(
        minTileHeight: 58,
        leading: Container(
          width: 36,
          height: 36,
          decoration: BoxDecoration(
            color: ZenQuaTokens.brandPrimarySoft,
            borderRadius: BorderRadius.circular(10),
          ),
          child: Icon(icon, size: 20, color: ZenQuaTokens.brandPrimary),
        ),
        title: Text(
          title,
          style: const TextStyle(
            fontWeight: FontWeight.w700,
            fontSize: 15,
            color: ZenQuaTokens.textPrimary,
          ),
        ),
        subtitle: Text(
          subtitle,
          style: const TextStyle(fontSize: 13, color: ZenQuaTokens.textSecondary),
        ),
        trailing: Icon(
          cupertino ? CupertinoIcons.chevron_forward : Icons.chevron_right,
          size: 20,
          color: ZenQuaTokens.textMuted,
        ),
        onTap: () => context.push(route),
      );
    }

    return Scaffold(
      appBar: AppBar(
        title: const Text('Lainnya', style: TextStyle(fontWeight: FontWeight.w800)),
      ),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(16, 12, 16, 36),
        children: <Widget>[
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Row(
                children: <Widget>[
                  CircleAvatar(
                    radius: 24,
                    backgroundColor: ZenQuaTokens.brandPrimarySoft,
                    foregroundColor: ZenQuaTokens.brandPrimary,
                    child: Text(
                      (profile?.displayName.isNotEmpty == true ? profile!.displayName[0] : 'Z')
                          .toUpperCase(),
                      style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 18),
                    ),
                  ),
                  const SizedBox(width: 14),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: <Widget>[
                        Text(
                          profile?.displayName ?? 'Pengguna ZenQua',
                          style: const TextStyle(
                            fontSize: 16,
                            fontWeight: FontWeight.w800,
                            color: ZenQuaTokens.brandDeep,
                          ),
                        ),
                        const SizedBox(height: 4),
                        if (hh != null)
                          Wrap(
                            spacing: 6,
                            runSpacing: 4,
                            crossAxisAlignment: WrapCrossAlignment.center,
                            children: <Widget>[
                              Text(
                                '${hh.name} · ${formatTimezoneLabel(hh.timezone)}',
                                style: const TextStyle(
                                  fontSize: 13,
                                  color: ZenQuaTokens.textSecondary,
                                ),
                              ),
                              StatusBadge(
                                label: hh.isOwner
                                    ? CopyCatalog.t('role.owner')
                                    : CopyCatalog.t('role.member'),
                                tone: hh.isOwner ? BadgeTone.info : BadgeTone.neutral,
                              ),
                            ],
                          ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 16),
          AdaptiveSectionCard(
            header: 'Pemantauan & Hemat Air',
            children: <Widget>[
              navRow(
                icon: cupertino ? CupertinoIcons.list_bullet : Icons.history,
                title: CopyCatalog.t('reading.historyTitle'),
                subtitle: 'Lihat, koreksi, atau hapus catatan angka meteran',
                route: '/readings',
              ),
              navRow(
                icon: cupertino ? CupertinoIcons.flag : Icons.flag_outlined,
                title: 'Target Pemakaian Harian',
                subtitle: 'Atur batas hemat air rumah tangga Anda',
                route: '/goals',
              ),
              navRow(
                icon: cupertino ? CupertinoIcons.bell : Icons.notifications_outlined,
                title: 'Peringatan Pemakaian',
                subtitle: 'Pantau lonjakan dan status pola normal meteran',
                route: '/alerts',
              ),
              navRow(
                icon: cupertino ? CupertinoIcons.lightbulb : Icons.tips_and_updates_outlined,
                title: CopyCatalog.t('recommendations.title'),
                subtitle: 'Saran praktis dan kebiasaan hemat air',
                route: '/recommendations',
              ),
            ],
          ),
          const SizedBox(height: 18),
          AdaptiveSectionCard(
            header: 'Pengaturan & Bantuan',
            children: <Widget>[
              navRow(
                icon: cupertino ? CupertinoIcons.house : Icons.home_work_outlined,
                title: 'Pengaturan Rumah Tangga',
                subtitle: 'Nama rumah, anggota keluarga, dan undangan',
                route: '/settings/household',
              ),
              navRow(
                icon: cupertino ? CupertinoIcons.person_crop_circle : Icons.person_outline,
                title: 'Profil & Preferensi',
                subtitle: 'Nama tampilan, satuan, Hemat Baterai, ganti rumah',
                route: '/settings/profile',
              ),
              navRow(
                icon: cupertino ? CupertinoIcons.question_circle : Icons.help_outline,
                title: 'Panduan & Efisiensi',
                subtitle: 'Cara baca meteran, privasi, dan panel Efisiensi & AI',
                route: '/help',
              ),
            ],
          ),
        ],
      ),
    );
  }
}
