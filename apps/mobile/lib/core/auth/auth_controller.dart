import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:zenqua_mobile/core/auth/supabase_auth_client.dart';
import 'package:zenqua_mobile/core/config/app_env.dart';
import 'package:zenqua_mobile/core/models/domain_models.dart';
import 'package:zenqua_mobile/core/network/api_client.dart';

const String _kPowerSaverPrefKey = 'zenqua.powerSaver.v1';
const String _kActiveHouseholdPrefKey = 'zenqua.activeHouseholdId.v1';

enum AuthStatus { loading, authenticated, unauthenticated }

abstract class DevicePrefsStore {
  Future<bool?> readPowerSaver();
  Future<void> writePowerSaver(bool enabled);
  Future<String?> readActiveHouseholdId();
  Future<void> writeActiveHouseholdId(String? householdId);
}

class SharedPrefsDeviceStore implements DevicePrefsStore {
  @override
  Future<bool?> readPowerSaver() async {
    try {
      final SharedPreferences prefs = await SharedPreferences.getInstance();
      return prefs.getBool(_kPowerSaverPrefKey);
    } catch (_) {
      return null;
    }
  }

  @override
  Future<void> writePowerSaver(bool enabled) async {
    try {
      final SharedPreferences prefs = await SharedPreferences.getInstance();
      await prefs.setBool(_kPowerSaverPrefKey, enabled);
    } catch (_) {
      // ignore
    }
  }

  @override
  Future<String?> readActiveHouseholdId() async {
    try {
      final SharedPreferences prefs = await SharedPreferences.getInstance();
      return prefs.getString(_kActiveHouseholdPrefKey);
    } catch (_) {
      return null;
    }
  }

  @override
  Future<void> writeActiveHouseholdId(String? householdId) async {
    try {
      final SharedPreferences prefs = await SharedPreferences.getInstance();
      if (householdId == null) {
        await prefs.remove(_kActiveHouseholdPrefKey);
      } else {
        await prefs.setString(_kActiveHouseholdPrefKey, householdId);
      }
    } catch (_) {
      // ignore
    }
  }
}

@immutable
class AuthState {
  const AuthState({
    this.status = AuthStatus.loading,
    this.session,
    this.profile,
    this.households = const <UserHouseholdSummary>[],
    this.activeHouseholdId,
    this.authError,
    this.powerSaver = false,
  });

  final AuthStatus status;
  final AuthSession? session;
  final UserProfile? profile;
  final List<UserHouseholdSummary> households;
  final String? activeHouseholdId;
  final String? authError;
  final bool powerSaver;

  UserHouseholdSummary? get activeHousehold {
    if (households.isEmpty) return null;
    for (final UserHouseholdSummary h in households) {
      if (h.householdId == activeHouseholdId) return h;
    }
    return households.first;
  }

  String get preferredUnit => profile?.preferredUnit ?? 'LITER';

  AuthState copyWith({
    AuthStatus? status,
    AuthSession? session,
    bool clearSession = false,
    UserProfile? profile,
    bool clearProfile = false,
    List<UserHouseholdSummary>? households,
    String? activeHouseholdId,
    bool clearActiveHousehold = false,
    String? authError,
    bool clearAuthError = false,
    bool? powerSaver,
  }) {
    return AuthState(
      status: status ?? this.status,
      session: clearSession ? null : (session ?? this.session),
      profile: clearProfile ? null : (profile ?? this.profile),
      households: households ?? this.households,
      activeHouseholdId:
          clearActiveHousehold ? null : (activeHouseholdId ?? this.activeHouseholdId),
      authError: clearAuthError ? null : (authError ?? this.authError),
      powerSaver: powerSaver ?? this.powerSaver,
    );
  }
}

final Provider<SessionStorage> sessionStorageProvider = Provider<SessionStorage>(
  (Ref ref) => SecureSessionStorage(),
);

final Provider<DevicePrefsStore> devicePrefsStoreProvider = Provider<DevicePrefsStore>(
  (Ref ref) => SharedPrefsDeviceStore(),
);

final Provider<SupabaseAuthClient> supabaseAuthClientProvider = Provider<SupabaseAuthClient>(
  (Ref ref) => SupabaseAuthClient(
    env: ref.watch(appEnvProvider),
    storage: ref.watch(sessionStorageProvider),
  ),
);

class AuthController extends Notifier<AuthState> {
  @override
  AuthState build() {
    unawaited(_bootstrap());
    return const AuthState(status: AuthStatus.loading);
  }

  Future<void> _bootstrap() async {
    final DevicePrefsStore prefs = ref.read(devicePrefsStoreProvider);
    final SupabaseAuthClient authClient = ref.read(supabaseAuthClientProvider);

    final bool savedPowerSaver = (await prefs.readPowerSaver()) ?? false;
    final AuthSession? stored = await authClient.loadSession();

    if (stored == null) {
      state = state.copyWith(
        status: AuthStatus.unauthenticated,
        powerSaver: savedPowerSaver,
        clearSession: true,
        clearProfile: true,
        households: const <UserHouseholdSummary>[],
        clearActiveHousehold: true,
        clearAuthError: true,
      );
      return;
    }

    AuthSession usable = stored;
    if (stored.isExpiringSoon && stored.refreshToken.isNotEmpty) {
      final AuthSession? refreshed = await authClient.refreshSession(stored.refreshToken);
      if (refreshed == null) {
        await authClient.saveSession(null);
        state = state.copyWith(
          status: AuthStatus.unauthenticated,
          powerSaver: savedPowerSaver,
          clearSession: true,
        );
        return;
      }
      usable = refreshed;
    }

    state = state.copyWith(session: usable, powerSaver: savedPowerSaver);
    await _loadMeForSession(usable);
  }

  Future<MeResponse?> _loadMeForSession(AuthSession activeSession) async {
    final ZenQuaApiService api = ZenQuaApiService(
      dio: ref.read(apiDioProvider),
      tokenProvider: () => activeSession.accessToken,
    );
    final DevicePrefsStore prefs = ref.read(devicePrefsStoreProvider);

    try {
      final MeResponse me = await api.getMe();
      final String? savedHh = await prefs.readActiveHouseholdId();
      String? chosenId;
      for (final UserHouseholdSummary h in me.households) {
        if (h.householdId == savedHh) {
          chosenId = h.householdId;
          break;
        }
      }
      chosenId ??= me.households.isNotEmpty ? me.households.first.householdId : null;
      if (chosenId != null) {
        await prefs.writeActiveHouseholdId(chosenId);
      }

      state = state.copyWith(
        status: AuthStatus.authenticated,
        session: activeSession,
        profile: me.profile,
        households: me.households,
        activeHouseholdId: chosenId,
        clearActiveHousehold: chosenId == null,
        clearAuthError: true,
      );
      return me;
    } on ZenQuaApiException catch (e) {
      if (e.statusCode == 401) {
        await ref.read(supabaseAuthClientProvider).saveSession(null);
        state = state.copyWith(
          status: AuthStatus.unauthenticated,
          clearSession: true,
          clearProfile: true,
          households: const <UserHouseholdSummary>[],
          clearActiveHousehold: true,
          clearAuthError: true,
        );
        return null;
      }
      state = state.copyWith(
        status: AuthStatus.authenticated,
        session: activeSession,
        authError: mapApiErrorToIndonesian(e),
      );
      return null;
    } catch (_) {
      state = state.copyWith(
        status: AuthStatus.authenticated,
        session: activeSession,
        authError: 'Data gagal dimuat. Periksa internet Anda, lalu ketuk Coba Lagi.',
      );
      return null;
    }
  }

  Future<MeResponse?> applySession(AuthSession session) async {
    await ref.read(supabaseAuthClientProvider).saveSession(session);
    state = state.copyWith(status: AuthStatus.loading, session: session, clearAuthError: true);
    return _loadMeForSession(session);
  }

  Future<MeResponse?> refreshMe() async {
    final AuthSession? current = state.session;
    if (current == null) return null;
    return _loadMeForSession(current);
  }

  Future<void> setActiveHouseholdId(String householdId) async {
    await ref.read(devicePrefsStoreProvider).writeActiveHouseholdId(householdId);
    state = state.copyWith(activeHouseholdId: householdId);
  }

  Future<void> setPowerSaver(bool enabled) async {
    await ref.read(devicePrefsStoreProvider).writePowerSaver(enabled);
    state = state.copyWith(powerSaver: enabled);
  }

  Future<void> togglePowerSaver() => setPowerSaver(!state.powerSaver);

  Future<void> signOut() async {
    final String? token = state.session?.accessToken;
    await ref.read(devicePrefsStoreProvider).writeActiveHouseholdId(null);
    await ref.read(supabaseAuthClientProvider).signOut(token);
    state = AuthState(status: AuthStatus.unauthenticated, powerSaver: state.powerSaver);
  }
}

final NotifierProvider<AuthController, AuthState> authControllerProvider =
    NotifierProvider<AuthController, AuthState>(AuthController.new);

final Provider<ZenQuaApiService> apiServiceProvider = Provider<ZenQuaApiService>((Ref ref) {
  final String? token = ref.watch(authControllerProvider.select((AuthState s) => s.session?.accessToken));
  return ZenQuaApiService(
    dio: ref.watch(apiDioProvider),
    tokenProvider: () => token,
  );
});
