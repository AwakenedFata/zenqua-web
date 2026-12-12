import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:zenqua_mobile/core/routing/app_router.dart';
import 'package:zenqua_mobile/core/theme/zenqua_tokens.dart';

class ZenQuaApp extends ConsumerWidget {
  const ZenQuaApp({super.key, this.platformOverride});

  /// Optional platform override for cross-platform widget verification (iOS vs Android).
  final TargetPlatform? platformOverride;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final GoRouter router = ref.watch(appRouterProvider);

    return MaterialApp.router(
      title: 'ZenQua',
      debugShowCheckedModeBanner: false,
      theme: buildZenQuaLightTheme(platform: platformOverride),
      routerConfig: router,
    );
  }
}
