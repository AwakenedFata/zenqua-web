import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

enum AppEnvironment { local, test, staging, production }

@immutable
class AppEnv {
  const AppEnv({
    required this.environment,
    required this.apiBaseUrl,
    this.supabaseUrl = 'https://replace-with-your-project.supabase.co',
    this.supabaseAnonKey = '',
    this.webAppUrl,
  });

  final AppEnvironment environment;
  final String apiBaseUrl;
  final String supabaseUrl;
  final String supabaseAnonKey;
  final String? webAppUrl;

  bool get supabaseConfigured =>
      !supabaseUrl.contains('replace-with-') &&
      supabaseAnonKey.isNotEmpty &&
      !supabaseAnonKey.contains('replace-with-');

  static String? _normalizeOptionalWebAppUrl(String raw) {
    final String trimmed = raw.trim();
    if (trimmed.isEmpty) return null;
    final Uri? parsed = Uri.tryParse(trimmed);
    if (parsed == null || parsed.host.isEmpty) return null;
    if (parsed.scheme != 'https' && parsed.scheme != 'http') return null;
    if (parsed.host.contains('replace-with-')) return null;
    return trimmed.endsWith('/') ? trimmed.substring(0, trimmed.length - 1) : trimmed;
  }

  static String _normalizeHttpUrl(String raw, String fieldName) {
    final String trimmed = raw.trim();
    final Uri? parsed = Uri.tryParse(trimmed);
    if (parsed == null ||
        (parsed.scheme != 'http' && parsed.scheme != 'https') ||
        parsed.host.isEmpty) {
      throw FormatException('$fieldName must be a valid http or https URL');
    }
    return trimmed.endsWith('/') ? trimmed.substring(0, trimmed.length - 1) : trimmed;
  }

  static AppEnv fromValues({
    required String rawEnv,
    required String rawApiBaseUrl,
    String rawSupabaseUrl = 'https://replace-with-your-project.supabase.co',
    String rawSupabaseAnonKey = '',
    String rawWebAppUrl = '',
  }) {
    final AppEnvironment env = switch (rawEnv.trim().toLowerCase()) {
      'test' => AppEnvironment.test,
      'staging' => AppEnvironment.staging,
      'production' => AppEnvironment.production,
      _ => AppEnvironment.local,
    };

    return AppEnv(
      environment: env,
      apiBaseUrl: _normalizeHttpUrl(rawApiBaseUrl, 'API_BASE_URL'),
      supabaseUrl: _normalizeHttpUrl(rawSupabaseUrl, 'SUPABASE_URL'),
      supabaseAnonKey: rawSupabaseAnonKey.trim(),
      webAppUrl: _normalizeOptionalWebAppUrl(rawWebAppUrl),
    );
  }

  static AppEnv fromCompileTimeDefines() {
    const String rawEnv = String.fromEnvironment('APP_ENV', defaultValue: 'local');
    const String rawUrl = String.fromEnvironment(
      'API_BASE_URL',
      defaultValue: 'http://10.0.2.2:4000/api/v1',
    );
    const String rawSupabaseUrl = String.fromEnvironment(
      'SUPABASE_URL',
      defaultValue: 'https://replace-with-your-project.supabase.co',
    );
    const String rawSupabaseAnonKey = String.fromEnvironment(
      'SUPABASE_ANON_KEY',
      defaultValue: '',
    );
    const String rawWebAppUrl = String.fromEnvironment(
      'WEB_APP_URL',
      defaultValue: '',
    );
    return AppEnv.fromValues(
      rawEnv: rawEnv,
      rawApiBaseUrl: rawUrl,
      rawSupabaseUrl: rawSupabaseUrl,
      rawSupabaseAnonKey: rawSupabaseAnonKey,
      rawWebAppUrl: rawWebAppUrl,
    );
  }
}

final Provider<AppEnv> appEnvProvider = Provider<AppEnv>(
  (Ref ref) => AppEnv.fromCompileTimeDefines(),
);
