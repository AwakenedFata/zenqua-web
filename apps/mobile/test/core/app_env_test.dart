import 'package:flutter_test/flutter_test.dart';
import 'package:zenqua_mobile/core/config/app_env.dart';
import 'package:zenqua_mobile/core/theme/zenqua_tokens.dart';

void main() {
  group('AppEnv', () {
    test('normalizes valid environment and trims trailing slash', () {
      final AppEnv env = AppEnv.fromValues(
        rawEnv: 'staging',
        rawApiBaseUrl: 'https://api-staging.zenqua.example/api/v1/',
        rawSupabaseUrl: 'https://proj.supabase.co/',
        rawSupabaseAnonKey: 'anon-key-example',
      );

      expect(env.environment, AppEnvironment.staging);
      expect(env.apiBaseUrl, 'https://api-staging.zenqua.example/api/v1');
      expect(env.supabaseUrl, 'https://proj.supabase.co');
      expect(env.supabaseConfigured, isTrue);
    });

    test('reports supabaseConfigured=false when credentials are absent', () {
      final AppEnv env = AppEnv.fromValues(
        rawEnv: 'local',
        rawApiBaseUrl: 'http://10.0.2.2:3001/api/v1',
      );
      expect(env.supabaseConfigured, isFalse);
    });

    test('rejects non-HTTP(S) API URLs', () {
      expect(
        () => AppEnv.fromValues(
          rawEnv: 'local',
          rawApiBaseUrl: 'ftp://invalid.example/api',
        ),
        throwsFormatException,
      );
    });
  });

  group('ZenQuaTokens', () {
    test('matches canonical Phase 1 Rev 2 WCAG-revised hex values', () {
      expect(ZenQuaTokens.version, '1.2.0-phase1-rev2');
      expect(ZenQuaTokens.brandPrimary.toARGB32(), 0xFF0F766E);
      expect(ZenQuaTokens.statusWarningFg.toARGB32(), 0xFF8A560B);
      expect(ZenQuaTokens.statusSuccessFg.toARGB32(), 0xFF116B49);
      expect(ZenQuaTokens.statusDangerFg.toARGB32(), 0xFFB33630);
      expect(ZenQuaTokens.uwShallow.toARGB32(), 0xFF22A3D4);
      expect(ZenQuaTokens.uwInkPrimary.toARGB32(), 0xFF062433);
    });
  });
}
