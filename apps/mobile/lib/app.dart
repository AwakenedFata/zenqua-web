import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:zenqua_mobile/core/auth/auth_controller.dart';
import 'package:zenqua_mobile/core/routing/app_router.dart';
import 'package:zenqua_mobile/core/theme/zenqua_tokens.dart';
import 'package:zenqua_mobile/core/widgets/underwater_backdrop.dart';

class ZenQuaApp extends ConsumerWidget {
  const ZenQuaApp({super.key, this.platformOverride});

  /// Optional platform override for cross-platform widget verification (iOS vs Android).
  final TargetPlatform? platformOverride;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final GoRouter router = ref.watch(appRouterProvider);
    final bool powerSaver = ref.watch(authControllerProvider.select((AuthState s) => s.powerSaver));

    return MaterialApp.router(
      title: 'ZenQua',
      debugShowCheckedModeBanner: false,
      theme: buildZenQuaLightTheme(
        platform: platformOverride,
        unifiedUnderwater: true,
        powerSaver: powerSaver,
      ),
      routerConfig: router,
      builder: (BuildContext context, Widget? child) {
        return UnderwaterBackdrop(
          child: child ?? const SizedBox.shrink(),
        );
      },
    );
  }
}
