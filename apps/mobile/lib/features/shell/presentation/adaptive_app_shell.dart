import 'package:flutter/cupertino.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:zenqua_mobile/core/auth/auth_controller.dart';
import 'package:zenqua_mobile/core/copy/copy_catalog.dart';
import 'package:zenqua_mobile/core/theme/zenqua_tokens.dart';

/// Platform-adaptive 5-section navigation shell (docs/platform-parity.md, DEC-008):
/// - iOS: Translucent CupertinoTabBar (sections only, never actions; honors Hemat Baterai fallback).
/// - Android < 600dp: Material 3 NavigationBar + single contextual FAB on Ringkasan & Meteran tabs.
/// - Android / Tablet >= 600dp: Material 3 NavigationRail (never stretches phone bar on tablet).
class AdaptiveAppShell extends ConsumerWidget {
  const AdaptiveAppShell({
    super.key,
    required this.navigationShell,
  });

  final StatefulNavigationShell navigationShell;

  void _goBranch(int index) {
    navigationShell.goBranch(
      index,
      initialLocation: index == navigationShell.currentIndex,
    );
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final bool cupertino = isCupertinoPlatform(context);
    final bool powerSaver = ref.watch(authControllerProvider.select((AuthState s) => s.powerSaver));
    final bool isExpanded = MediaQuery.sizeOf(context).width >= 600;
    final int currentIndex = navigationShell.currentIndex;

    // Tablet / expanded width (>= 600dp): NavigationRail
    if (isExpanded) {
      return Scaffold(
        body: SafeArea(
          child: Row(
            children: <Widget>[
              NavigationRail(
                selectedIndex: currentIndex,
                onDestinationSelected: _goBranch,
                labelType: NavigationRailLabelType.all,
                backgroundColor: powerSaver
                    ? ZenQuaTokens.surfaceSidebar
                    : const Color(0xECEDF3F0),
                indicatorColor: ZenQuaTokens.brandPrimarySoft,
                leading: Padding(
                  padding: const EdgeInsets.symmetric(vertical: 12),
                  child: FloatingActionButton.small(
                    heroTag: 'rail-add-reading',
                    tooltip: CopyCatalog.t('reading.addCta'),
                    backgroundColor: ZenQuaTokens.brandPrimary,
                    foregroundColor: Colors.white,
                    onPressed: () => context.push('/readings/new'),
                    child: const Icon(Icons.add),
                  ),
                ),
                destinations: <NavigationRailDestination>[
                  const NavigationRailDestination(
                    icon: Icon(Icons.water_drop_outlined),
                    selectedIcon: Icon(Icons.water_drop),
                    label: Text('Ringkasan'),
                  ),
                  const NavigationRailDestination(
                    icon: Icon(Icons.speed_outlined),
                    selectedIcon: Icon(Icons.speed),
                    label: Text('Meteran'),
                  ),
                  NavigationRailDestination(
                    icon: const Icon(Icons.bar_chart_outlined),
                    selectedIcon: const Icon(Icons.bar_chart),
                    label: Text(CopyCatalog.t('report.navLabel')),
                  ),
                  NavigationRailDestination(
                    icon: const Icon(Icons.auto_awesome_outlined),
                    selectedIcon: const Icon(Icons.auto_awesome),
                    label: Text(CopyCatalog.t('brand.assistantName')),
                  ),
                  const NavigationRailDestination(
                    icon: Icon(Icons.grid_view_outlined),
                    selectedIcon: Icon(Icons.grid_view),
                    label: Text('Lainnya'),
                  ),
                ],
              ),
              const VerticalDivider(width: 1),
              Expanded(child: navigationShell),
            ],
          ),
        ),
      );
    }

    // iOS Phone: Apple HIG translucent CupertinoTabBar (5 sections, zero actions in tab bar)
    if (cupertino) {
      return Scaffold(
        body: navigationShell,
        bottomNavigationBar: CupertinoTabBar(
          currentIndex: currentIndex,
          onTap: _goBranch,
          activeColor: ZenQuaTokens.brandPrimary,
          inactiveColor: ZenQuaTokens.textSecondary,
          backgroundColor: powerSaver
              ? ZenQuaTokens.surfaceElevated
              : const Color(0xDCFFFFFF),
          border: const Border(top: BorderSide(color: ZenQuaTokens.borderSubtle, width: 0.7)),
          items: <BottomNavigationBarItem>[
            const BottomNavigationBarItem(
              icon: Icon(CupertinoIcons.drop),
              activeIcon: Icon(CupertinoIcons.drop_fill),
              label: 'Ringkasan',
            ),
            const BottomNavigationBarItem(
              icon: Icon(CupertinoIcons.gauge),
              label: 'Meteran',
            ),
            BottomNavigationBarItem(
              icon: const Icon(CupertinoIcons.chart_bar),
              activeIcon: const Icon(CupertinoIcons.chart_bar_fill),
              label: CopyCatalog.t('report.navLabel'),
            ),
            BottomNavigationBarItem(
              icon: const Icon(CupertinoIcons.sparkles),
              label: CopyCatalog.t('brand.assistantName'),
            ),
            const BottomNavigationBarItem(
              icon: Icon(CupertinoIcons.square_grid_2x2),
              activeIcon: Icon(CupertinoIcons.square_grid_2x2_fill),
              label: 'Lainnya',
            ),
          ],
        ),
      );
    }

    // Android Phone: Material 3 NavigationBar + single contextual FAB on Ringkasan & Meteran only
    final bool showFab = currentIndex == 0 || currentIndex == 1;
    return Scaffold(
      body: navigationShell,
      floatingActionButton: showFab
          ? FloatingActionButton.extended(
              heroTag: 'android-add-reading-fab',
              backgroundColor: ZenQuaTokens.brandPrimary,
              foregroundColor: Colors.white,
              onPressed: () => context.push('/readings/new'),
              icon: const Icon(Icons.add),
              label: Text(CopyCatalog.t('reading.addCta')),
            )
          : null,
      bottomNavigationBar: NavigationBar(
        selectedIndex: currentIndex,
        onDestinationSelected: _goBranch,
        destinations: <NavigationDestination>[
          const NavigationDestination(
            icon: Icon(Icons.water_drop_outlined),
            selectedIcon: Icon(Icons.water_drop),
            label: 'Ringkasan',
          ),
          const NavigationDestination(
            icon: Icon(Icons.speed_outlined),
            selectedIcon: Icon(Icons.speed),
            label: 'Meteran',
          ),
          NavigationDestination(
            icon: const Icon(Icons.bar_chart_outlined),
            selectedIcon: const Icon(Icons.bar_chart),
            label: CopyCatalog.t('report.navLabel'),
          ),
          NavigationDestination(
            icon: const Icon(Icons.auto_awesome_outlined),
            selectedIcon: const Icon(Icons.auto_awesome),
            label: CopyCatalog.t('brand.assistantName'),
          ),
          const NavigationDestination(
            icon: Icon(Icons.grid_view_outlined),
            selectedIcon: Icon(Icons.grid_view),
            label: 'Lainnya',
          ),
        ],
      ),
    );
  }
}
