import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:zenqua_mobile/core/auth/auth_controller.dart';
import 'package:zenqua_mobile/core/widgets/state_views.dart';
import 'package:zenqua_mobile/features/alerts/presentation/alerts_screen.dart';
import 'package:zenqua_mobile/features/analytics/presentation/analytics_report_screen.dart';
import 'package:zenqua_mobile/features/assistant/presentation/assistant_screen.dart';
import 'package:zenqua_mobile/features/auth/presentation/reset_password_screen.dart';
import 'package:zenqua_mobile/features/auth/presentation/sign_in_screen.dart';
import 'package:zenqua_mobile/features/auth/presentation/sign_up_screen.dart';
import 'package:zenqua_mobile/features/dashboard/presentation/dashboard_screen.dart';
import 'package:zenqua_mobile/features/goals/presentation/goals_screen.dart';
import 'package:zenqua_mobile/features/help/presentation/help_screen.dart';
import 'package:zenqua_mobile/features/meters/presentation/meter_detail_screen.dart';
import 'package:zenqua_mobile/features/meters/presentation/meter_form_screen.dart';
import 'package:zenqua_mobile/features/meters/presentation/meters_screen.dart';
import 'package:zenqua_mobile/features/onboarding/presentation/onboarding_screen.dart';
import 'package:zenqua_mobile/features/readings/presentation/add_reading_screen.dart';
import 'package:zenqua_mobile/features/readings/presentation/reading_history_screen.dart';
import 'package:zenqua_mobile/features/recommendations/presentation/recommendations_screen.dart';
import 'package:zenqua_mobile/features/settings/presentation/household_settings_screen.dart';
import 'package:zenqua_mobile/features/settings/presentation/more_hub_screen.dart';
import 'package:zenqua_mobile/features/settings/presentation/profile_settings_screen.dart';
import 'package:zenqua_mobile/features/shell/presentation/adaptive_app_shell.dart';
import 'package:zenqua_mobile/features/welcome/presentation/welcome_screen.dart';

class _RouterRefreshNotifier extends ChangeNotifier {
  void trigger() => notifyListeners();
}

final GlobalKey<NavigatorState> _rootNavigatorKey = GlobalKey<NavigatorState>(
  debugLabel: 'zenqua-root-nav',
);

const Set<String> _kPublicPaths = <String>{
  '/welcome',
  '/auth/sign-in',
  '/auth/sign-up',
  '/auth/reset-password',
  '/auth/update-password',
  '/help',
};

final Provider<GoRouter> appRouterProvider = Provider<GoRouter>((Ref ref) {
  final _RouterRefreshNotifier refreshListenable = _RouterRefreshNotifier();
  ref.listen<AuthState>(
    authControllerProvider,
    (AuthState? previous, AuthState next) => refreshListenable.trigger(),
  );
  ref.onDispose(refreshListenable.dispose);

  return GoRouter(
    navigatorKey: _rootNavigatorKey,
    initialLocation: '/welcome',
    refreshListenable: refreshListenable,
    redirect: (BuildContext context, GoRouterState state) {
      final AuthState auth = ref.read(authControllerProvider);
      final String loc = state.matchedLocation;

      if (auth.status == AuthStatus.loading) {
        return loc == '/splash' ? null : '/splash';
      }

      if (auth.status == AuthStatus.unauthenticated) {
        if (_kPublicPaths.contains(loc)) return null;
        return '/welcome';
      }

      // Authenticated
      if (auth.households.isEmpty && auth.authError == null) {
        if (loc == '/onboarding' || loc == '/help') return null;
        return '/onboarding';
      }

      if (loc == '/splash' || loc == '/welcome' || loc.startsWith('/auth/')) {
        return '/dashboard';
      }
      return null;
    },
    routes: <RouteBase>[
      GoRoute(
        path: '/splash',
        builder: (BuildContext context, GoRouterState state) =>
            const Scaffold(body: LoadingStateView(label: 'Menyiapkan ZenQua...')),
      ),
      // Screen 1: Welcome
      GoRoute(
        path: '/welcome',
        name: 'welcome',
        builder: (BuildContext context, GoRouterState state) => const WelcomeScreen(),
      ),
      // Screen 2: Sign In
      GoRoute(
        path: '/auth/sign-in',
        name: 'sign-in',
        builder: (BuildContext context, GoRouterState state) => const SignInScreen(),
      ),
      // Screen 3: Sign Up
      GoRoute(
        path: '/auth/sign-up',
        name: 'sign-up',
        builder: (BuildContext context, GoRouterState state) => const SignUpScreen(),
      ),
      // Screen 4: Reset Password & Recovery Target
      GoRoute(
        path: '/auth/reset-password',
        name: 'reset-password',
        builder: (BuildContext context, GoRouterState state) => const ResetPasswordScreen(),
      ),
      GoRoute(
        path: '/auth/update-password',
        name: 'update-password',
        builder: (BuildContext context, GoRouterState state) => UpdatePasswordScreen(
          recoveryToken: state.uri.queryParameters['token'] ?? '',
        ),
      ),
      // Screen 5: Onboarding (Create or Join Household)
      GoRoute(
        path: '/onboarding',
        name: 'onboarding',
        builder: (BuildContext context, GoRouterState state) => OnboardingScreen(
          initialInviteToken: state.uri.queryParameters['invite'] ?? '',
        ),
      ),

      // Authenticated 5-Section Adaptive Shell (Screens 6, 7, 11, 15 + Tab 5 More Hub)
      StatefulShellRoute.indexedStack(
        builder: (
          BuildContext context,
          GoRouterState state,
          StatefulNavigationShell navigationShell,
        ) =>
            AdaptiveAppShell(navigationShell: navigationShell),
        branches: <StatefulShellBranch>[
          // Tab 1: Dashboard (Screen 6)
          StatefulShellBranch(
            routes: <RouteBase>[
              GoRoute(
                path: '/dashboard',
                name: 'dashboard',
                builder: (BuildContext context, GoRouterState state) => const DashboardScreen(),
              ),
            ],
          ),
          // Tab 2: Meters (Screen 7)
          StatefulShellBranch(
            routes: <RouteBase>[
              GoRoute(
                path: '/meters',
                name: 'meters',
                builder: (BuildContext context, GoRouterState state) => const MetersScreen(),
              ),
            ],
          ),
          // Tab 3: Analytics & Reports (Screen 11)
          StatefulShellBranch(
            routes: <RouteBase>[
              GoRoute(
                path: '/analytics',
                name: 'analytics',
                builder: (BuildContext context, GoRouterState state) =>
                    const AnalyticsReportScreen(),
              ),
            ],
          ),
          // Tab 4: Tirta AI Assistant (Screen 15)
          StatefulShellBranch(
            routes: <RouteBase>[
              GoRoute(
                path: '/assistant',
                name: 'assistant',
                builder: (BuildContext context, GoRouterState state) => const AssistantScreen(),
              ),
            ],
          ),
          // Tab 5: Lainnya Hub
          StatefulShellBranch(
            routes: <RouteBase>[
              GoRoute(
                path: '/more',
                name: 'more',
                builder: (BuildContext context, GoRouterState state) => const MoreHubScreen(),
              ),
            ],
          ),
        ],
      ),

      // Push Routes on Root Navigator (preserves native iOS swipe-back & Android predictive back)
      // Screen 8: Create / Edit / Detail Meter
      GoRoute(
        path: '/meters/new',
        parentNavigatorKey: _rootNavigatorKey,
        builder: (BuildContext context, GoRouterState state) => const MeterFormScreen(),
      ),
      GoRoute(
        path: '/meters/:meterId',
        parentNavigatorKey: _rootNavigatorKey,
        builder: (BuildContext context, GoRouterState state) => MeterDetailScreen(
          meterId: state.pathParameters['meterId'] ?? '',
        ),
      ),
      GoRoute(
        path: '/meters/:meterId/edit',
        parentNavigatorKey: _rootNavigatorKey,
        builder: (BuildContext context, GoRouterState state) => MeterFormScreen(
          meterId: state.pathParameters['meterId'],
        ),
      ),
      // Screen 9: Add Meter Reading
      GoRoute(
        path: '/readings/new',
        parentNavigatorKey: _rootNavigatorKey,
        builder: (BuildContext context, GoRouterState state) => AddReadingScreen(
          initialMeterId: state.uri.queryParameters['meterId'] ?? '',
        ),
      ),
      // Screen 10: Reading History
      GoRoute(
        path: '/readings',
        parentNavigatorKey: _rootNavigatorKey,
        builder: (BuildContext context, GoRouterState state) => ReadingHistoryScreen(
          initialMeterId: state.uri.queryParameters['meterId'] ?? '',
        ),
      ),
      // Screen 12: Water-Saving Goals
      GoRoute(
        path: '/goals',
        parentNavigatorKey: _rootNavigatorKey,
        builder: (BuildContext context, GoRouterState state) => const GoalsScreen(),
      ),
      // Screen 13: Alerts & Anomaly History
      GoRoute(
        path: '/alerts',
        parentNavigatorKey: _rootNavigatorKey,
        builder: (BuildContext context, GoRouterState state) => const AlertsScreen(),
      ),
      // Screen 14: Recommendations
      GoRoute(
        path: '/recommendations',
        parentNavigatorKey: _rootNavigatorKey,
        builder: (BuildContext context, GoRouterState state) => const RecommendationsScreen(),
      ),
      // Screen 16: Household Settings
      GoRoute(
        path: '/settings/household',
        parentNavigatorKey: _rootNavigatorKey,
        builder: (BuildContext context, GoRouterState state) => const HouseholdSettingsScreen(),
      ),
      // Screen 17: Profile & Preferences
      GoRoute(
        path: '/settings/profile',
        parentNavigatorKey: _rootNavigatorKey,
        builder: (BuildContext context, GoRouterState state) => const ProfileSettingsScreen(),
      ),
      // Screen 18: Help & Efisiensi & AI
      GoRoute(
        path: '/help',
        parentNavigatorKey: _rootNavigatorKey,
        builder: (BuildContext context, GoRouterState state) => const HelpScreen(),
      ),
    ],
  );
});
