import 'package:flutter/cupertino.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:zenqua_mobile/core/auth/auth_controller.dart';
import 'package:zenqua_mobile/core/copy/copy_catalog.dart';
import 'package:zenqua_mobile/core/theme/zenqua_tokens.dart';
import 'package:zenqua_mobile/core/widgets/status_badge.dart';
import 'package:zenqua_mobile/core/widgets/underwater_backdrop.dart';

/// Screen 1: Public Welcome / Product Introduction (`/welcome`).
/// Native FragmentProgram underwater atmosphere + Luminous Light Liquid Glass hero +
/// thumb-zone CTAs + instant Hemat Baterai toggle (DEC-024 Option A Amended).
class WelcomeScreen extends ConsumerWidget {
  const WelcomeScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final AuthState auth = ref.watch(authControllerProvider);
    final bool isSignedIn = auth.status == AuthStatus.authenticated;

    return Scaffold(
      body: UnderwaterBackdrop(
        child: SafeArea(
          child: SingleChildScrollView(
            padding: const EdgeInsets.fromLTRB(18, 12, 18, 28),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: <Widget>[
                // Top Luminous Liquid Glass Header Pill
                LuminousGlassPanel(
                  padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
                  borderRadius: 24,
                  child: SizedBox(
                    width: double.infinity,
                    child: Wrap(
                      alignment: WrapAlignment.spaceBetween,
                      crossAxisAlignment: WrapCrossAlignment.center,
                      spacing: 8,
                      runSpacing: 4,
                      children: <Widget>[
                        Row(
                          mainAxisSize: MainAxisSize.min,
                          children: <Widget>[
                            Container(
                              width: 32,
                              height: 32,
                              decoration: BoxDecoration(
                                color: ZenQuaTokens.uwCtaPrimary,
                                borderRadius: BorderRadius.circular(10),
                              ),
                              child: const Icon(
                                CupertinoIcons.drop_fill,
                                color: Colors.white,
                                size: 18,
                              ),
                            ),
                            const SizedBox(width: 10),
                            Text(
                              CopyCatalog.t('brand.productName'),
                              style: const TextStyle(
                                fontSize: 17,
                                fontWeight: FontWeight.w800,
                                color: ZenQuaTokens.uwInkPrimary,
                              ),
                            ),
                          ],
                        ),
                        TextButton.icon(
                          style: TextButton.styleFrom(
                            foregroundColor: ZenQuaTokens.uwInkPrimary,
                            minimumSize: const Size(44, 44),
                            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
                          ),
                          onPressed: () =>
                              ref.read(authControllerProvider.notifier).togglePowerSaver(),
                          icon: const Icon(Icons.eco_outlined, size: 17),
                          label: Text(
                            auth.powerSaver
                                ? CopyCatalog.t('powerSaver.activeLabel')
                                : CopyCatalog.t('powerSaver.toggleLabel'),
                            style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w700),
                          ),
                        ),
                      ],
                    ),
                  ),
                ),

                const SizedBox(height: 20),

                // Main Hero Liquid Glass Card
                LuminousGlassPanel(
                  padding: const EdgeInsets.all(22),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: <Widget>[
                      const StatusBadge(
                        tone: BadgeTone.info,
                        label: 'Pemantauan Air Rumah Tangga',
                        showIcon: false,
                      ),
                      const SizedBox(height: 12),
                      const Text(
                        'Pahami air rumah Anda, hemat dari catatan meteran harian.',
                        style: TextStyle(
                          fontSize: 26,
                          height: 1.18,
                          fontWeight: FontWeight.w800,
                          color: ZenQuaTokens.uwInkPrimary,
                          letterSpacing: -0.4,
                        ),
                      ),
                      const SizedBox(height: 12),
                      Text(
                        auth.powerSaver
                            ? 'Mode hemat baterai aktif agar perangkat lebih irit daya. Catat angka meteran secara berkala tanpa sensor tambahan.'
                            : 'Sentuh air untuk melihat riak cahaya. Cukup catat angka meteran berkala untuk memantau pemakaian harian, lonjakan, dan saran hemat air.',
                        style: const TextStyle(
                          fontSize: 15,
                          height: 1.5,
                          color: ZenQuaTokens.uwInkSecondary,
                        ),
                      ),
                      const SizedBox(height: 20),
                      if (isSignedIn)
                        SizedBox(
                          width: double.infinity,
                          child: FilledButton(
                            style: FilledButton.styleFrom(
                              backgroundColor: ZenQuaTokens.uwCtaPrimary,
                            ),
                            onPressed: () => context.go('/dashboard'),
                            child: const Text('Buka Ringkasan Air'),
                          ),
                        )
                      else ...<Widget>[
                        SizedBox(
                          width: double.infinity,
                          child: FilledButton(
                            style: FilledButton.styleFrom(
                              backgroundColor: ZenQuaTokens.uwCtaPrimary,
                            ),
                            onPressed: () => context.push('/auth/sign-up'),
                            child: const Text('Mulai Catat Air Sekarang'),
                          ),
                        ),
                        const SizedBox(height: 10),
                        SizedBox(
                          width: double.infinity,
                          child: OutlinedButton(
                            style: OutlinedButton.styleFrom(
                              backgroundColor: Colors.white.withValues(alpha: 0.78),
                              foregroundColor: ZenQuaTokens.uwInkPrimary,
                              side: const BorderSide(color: ZenQuaTokens.glassUwBorder),
                            ),
                            onPressed: () => context.push('/auth/sign-in'),
                            child: const Text('Sudah Punya Akun? Masuk'),
                          ),
                        ),
                      ],
                    ],
                  ),
                ),

                const SizedBox(height: 16),

                // Solid Daylight Sample Preview Card (Explicit Data contoh label)
                Card(
                  child: Padding(
                    padding: const EdgeInsets.all(18),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: <Widget>[
                        const Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: <Widget>[
                            Expanded(
                              child: Text(
                                'Catat, Pahami, dan Hemat',
                                style: TextStyle(
                                  fontSize: 16,
                                  fontWeight: FontWeight.w700,
                                  color: ZenQuaTokens.textPrimary,
                                ),
                              ),
                            ),
                            StatusBadge(
                              tone: BadgeTone.neutral,
                              label: 'Data contoh',
                              showIcon: false,
                            ),
                          ],
                        ),
                        const SizedBox(height: 10),
                        Text(
                          '• Memisahkan ${CopyCatalog.t('measurement.direct')} dan ${CopyCatalog.t('measurement.dailyEstimate')} secara jujur.\n'
                          '• ${CopyCatalog.t('meter.additionalLabel')} dipantau terpisah tanpa hitungan ganda.\n'
                          '• Peringatan lonjakan aktif setelah 7 catatan berkala per meteran.',
                          style: const TextStyle(
                            fontSize: 13.5,
                            height: 1.55,
                            color: ZenQuaTokens.textSecondary,
                          ),
                        ),
                        const SizedBox(height: 12),
                        Align(
                          alignment: Alignment.centerLeft,
                          child: TextButton(
                            onPressed: () => context.push('/help'),
                            child: Text('Pelajari Panduan & ${CopyCatalog.t('efficiency.panelTitle')}'),
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
