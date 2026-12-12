import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:zenqua_mobile/core/auth/auth_controller.dart';
import 'package:zenqua_mobile/core/config/app_env.dart';
import 'package:zenqua_mobile/core/copy/copy_catalog.dart';
import 'package:zenqua_mobile/core/theme/zenqua_tokens.dart';
import 'package:zenqua_mobile/core/widgets/status_badge.dart';
import 'package:zenqua_mobile/core/widgets/underwater_backdrop.dart';

class AuthChrome extends ConsumerWidget {
  const AuthChrome({
    super.key,
    required this.title,
    required this.subtitle,
    required this.child,
  });

  final String title;
  final String subtitle;
  final Widget child;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final AppEnv env = ref.watch(appEnvProvider);
    final bool powerSaver = ref.watch(authControllerProvider.select((AuthState s) => s.powerSaver));

    return Scaffold(
      body: UnderwaterBackdrop(
        child: SafeArea(
          child: SingleChildScrollView(
            padding: EdgeInsets.fromLTRB(
              18,
              12,
              18,
              24 + MediaQuery.viewInsetsOf(context).bottom,
            ),
            child: Center(
              child: ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: 460),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: <Widget>[
                    Wrap(
                      alignment: WrapAlignment.spaceBetween,
                      spacing: 8,
                      runSpacing: 8,
                      children: <Widget>[
                        LuminousGlassPanel(
                          padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                          borderRadius: 999,
                          child: TextButton.icon(
                            style: TextButton.styleFrom(
                              foregroundColor: ZenQuaTokens.uwInkPrimary,
                              minimumSize: const Size(44, 44),
                            ),
                            onPressed: () {
                              if (context.canPop()) {
                                context.pop();
                              } else {
                                context.go('/welcome');
                              }
                            },
                            icon: const Icon(Icons.arrow_back, size: 18),
                            label: const Text('Kembali'),
                          ),
                        ),
                        LuminousGlassPanel(
                          padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                          borderRadius: 999,
                          child: TextButton.icon(
                            style: TextButton.styleFrom(
                              foregroundColor: ZenQuaTokens.uwInkPrimary,
                              minimumSize: const Size(44, 44),
                            ),
                            onPressed: () =>
                                ref.read(authControllerProvider.notifier).togglePowerSaver(),
                            icon: const Icon(Icons.eco_outlined, size: 17),
                            label: Text(
                              powerSaver
                                  ? CopyCatalog.t('powerSaver.activeLabel')
                                  : CopyCatalog.t('powerSaver.toggleLabel'),
                              style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w700),
                            ),
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 18),
                    Card(
                      elevation: 0,
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(ZenQuaTokens.radiusXl),
                        side: const BorderSide(color: ZenQuaTokens.borderSubtle),
                      ),
                      child: Padding(
                        padding: const EdgeInsets.all(22),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: <Widget>[
                            Text(
                              title,
                              style: const TextStyle(
                                fontSize: 22,
                                fontWeight: FontWeight.w800,
                                color: ZenQuaTokens.textPrimary,
                              ),
                            ),
                            const SizedBox(height: 4),
                            Text(
                              subtitle,
                              style: const TextStyle(
                                fontSize: 14,
                                color: ZenQuaTokens.textSecondary,
                              ),
                            ),
                            const SizedBox(height: 18),
                            if (!env.supabaseConfigured) ...<Widget>[
                              const InfoBanner(
                                tone: BadgeTone.warning,
                                message:
                                    'Layanan autentikasi belum dikonfigurasi pada build ini. Gunakan --dart-define SUPABASE_URL dan SUPABASE_ANON_KEY untuk login langsung.',
                              ),
                              const SizedBox(height: 14),
                            ],
                            child,
                          ],
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
