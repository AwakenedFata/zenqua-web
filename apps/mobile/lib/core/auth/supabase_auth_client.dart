import 'dart:convert';

import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:zenqua_mobile/core/config/app_env.dart';

const String _kSessionKey = 'zenqua.auth.session.v1';

@immutable
class AuthSession {
  const AuthSession({
    required this.accessToken,
    required this.refreshToken,
    required this.expiresAt,
    required this.userId,
    required this.email,
    this.displayName,
  });

  final String accessToken;
  final String refreshToken;
  final int expiresAt;
  final String userId;
  final String email;
  final String? displayName;

  bool get isExpiringSoon {
    final int nowSec = DateTime.now().millisecondsSinceEpoch ~/ 1000;
    return expiresAt <= nowSec + 90;
  }

  Map<String, dynamic> toJson() => <String, dynamic>{
        'accessToken': accessToken,
        'refreshToken': refreshToken,
        'expiresAt': expiresAt,
        'userId': userId,
        'email': email,
        'displayName': displayName,
      };

  static AuthSession? fromStoredJson(String raw) {
    try {
      final Object? decoded = jsonDecode(raw);
      if (decoded is! Map) return null;
      final String token = (decoded['accessToken'] ?? '').toString();
      final String uid = (decoded['userId'] ?? '').toString();
      if (token.isEmpty || uid.isEmpty) return null;
      return AuthSession(
        accessToken: token,
        refreshToken: (decoded['refreshToken'] ?? '').toString(),
        expiresAt: (decoded['expiresAt'] as num?)?.toInt() ?? 0,
        userId: uid,
        email: (decoded['email'] ?? '').toString(),
        displayName: decoded['displayName']?.toString(),
      );
    } catch (_) {
      return null;
    }
  }
}

class AuthClientException implements Exception {
  const AuthClientException(this.message, {this.statusCode = 0});

  final String message;
  final int statusCode;

  @override
  String toString() => 'AuthClientException($statusCode): $message';
}

abstract class SessionStorage {
  Future<AuthSession?> read();
  Future<void> write(AuthSession? session);
}

class SecureSessionStorage implements SessionStorage {
  SecureSessionStorage([FlutterSecureStorage? storage])
      : _storage = storage ??
            const FlutterSecureStorage(
              aOptions: AndroidOptions(encryptedSharedPreferences: true),
              iOptions: IOSOptions(accessibility: KeychainAccessibility.first_unlock),
            );

  final FlutterSecureStorage _storage;

  @override
  Future<AuthSession?> read() async {
    try {
      final String? raw = await _storage.read(key: _kSessionKey);
      if (raw == null || raw.isEmpty) return null;
      return AuthSession.fromStoredJson(raw);
    } catch (_) {
      return null;
    }
  }

  @override
  Future<void> write(AuthSession? session) async {
    try {
      if (session == null) {
        await _storage.delete(key: _kSessionKey);
      } else {
        await _storage.write(key: _kSessionKey, value: jsonEncode(session.toJson()));
      }
    } catch (_) {
      // Ignore storage errors cleanly
    }
  }
}

/// Lean Supabase GoTrue Auth-Only Client (DEC-003, DEC-013):
/// Calls ONLY `/auth/v1/*` via Dio — NEVER includes PostgREST/Data API client code.
class SupabaseAuthClient {
  SupabaseAuthClient({
    required this.env,
    required this.storage,
    Dio? dio,
  }) : _dio = dio ??
            Dio(
              BaseOptions(
                connectTimeout: const Duration(seconds: 8),
                receiveTimeout: const Duration(seconds: 12),
                validateStatus: (_) => true,
              ),
            );

  final AppEnv env;
  final SessionStorage storage;
  final Dio _dio;

  Future<AuthSession?> loadSession() => storage.read();
  Future<void> saveSession(AuthSession? session) => storage.write(session);

  Map<String, String> _headers({String? bearerToken}) => <String, String>{
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        if (env.supabaseAnonKey.isNotEmpty) 'apikey': env.supabaseAnonKey,
        if (bearerToken != null && bearerToken.isNotEmpty) 'Authorization': 'Bearer $bearerToken',
      };

  AuthSession? _parseTokenResponse(Map<String, dynamic> data) {
    final String token = (data['access_token'] ?? '').toString();
    final Object? userObj = data['user'];
    if (token.isEmpty || userObj is! Map) return null;
    final String uid = (userObj['id'] ?? '').toString();
    if (uid.isEmpty) return null;
    final int nowSec = DateTime.now().millisecondsSinceEpoch ~/ 1000;
    final int expiresAt = (data['expires_at'] as num?)?.toInt() ??
        (nowSec + ((data['expires_in'] as num?)?.toInt() ?? 3600));
    final Object? meta = userObj['user_metadata'];
    String? displayName;
    if (meta is Map) {
      displayName = (meta['display_name'] ?? meta['full_name'])?.toString();
    }
    return AuthSession(
      accessToken: token,
      refreshToken: (data['refresh_token'] ?? '').toString(),
      expiresAt: expiresAt,
      userId: uid,
      email: (userObj['email'] ?? '').toString(),
      displayName: displayName,
    );
  }

  String _mapFriendlyError(int status, String rawMsg, String context) {
    final String lower = rawMsg.toLowerCase();
    if (status == 429 || lower.contains('rate limit')) {
      return 'Terlalu banyak percobaan. Tunggu beberapa menit lalu coba lagi.';
    }
    if (context == 'signin') {
      if (lower.contains('email not confirmed')) {
        return 'Email akun Anda belum dikonfirmasi. Periksa kotak masuk atau folder spam Anda.';
      }
      return 'Email atau kata sandi belum cocok. Cek kembali lalu coba lagi.';
    }
    if (context == 'signup') {
      if (lower.contains('already registered') || lower.contains('exists')) {
        return 'Pendaftaran tidak dapat diproses. Jika sudah punya akun, silakan masuk.';
      }
      if (lower.contains('password')) {
        return 'Kata sandi belum memenuhi syarat keamanan minimal 8 karakter.';
      }
      return 'Pendaftaran belum bisa diproses saat ini. Coba lagi sebentar.';
    }
    return 'Permintaan pemulihan belum bisa diproses saat ini. Periksa koneksi Anda lalu coba lagi.';
  }

  Future<({int status, Map<String, dynamic> data})> _post(
    String path, {
    Map<String, dynamic>? body,
    String? bearerToken,
    String method = 'POST',
  }) async {
    try {
      final Response<dynamic> res = await _dio.request<dynamic>(
        '${env.supabaseUrl}/auth/v1$path',
        data: body,
        options: Options(method: method, headers: _headers(bearerToken: bearerToken)),
      );
      final Map<String, dynamic> map = res.data is Map
          ? Map<String, dynamic>.from(res.data as Map<dynamic, dynamic>)
          : <String, dynamic>{};
      return (status: res.statusCode ?? 0, data: map);
    } on DioException {
      throw const AuthClientException(
        'Tidak dapat terhubung ke layanan autentikasi. Periksa koneksi internet Anda.',
      );
    }
  }

  Future<AuthSession> signInWithPassword(String email, String password) async {
    final ({int status, Map<String, dynamic> data}) res = await _post(
      '/token?grant_type=password',
      body: <String, dynamic>{'email': email.trim(), 'password': password},
    );
    if (res.status < 200 || res.status >= 300) {
      final String raw =
          (res.data['error_description'] ?? res.data['msg'] ?? res.data['message'] ?? '')
              .toString();
      throw AuthClientException(
        _mapFriendlyError(res.status, raw, 'signin'),
        statusCode: res.status,
      );
    }
    final AuthSession? session = _parseTokenResponse(res.data);
    if (session == null) {
      throw AuthClientException('Sesi masuk tidak valid. Coba masuk kembali.', statusCode: res.status);
    }
    await storage.write(session);
    return session;
  }

  Future<({AuthSession? session, bool confirmationRequired})> signUpWithEmail({
    required String email,
    required String password,
    required String displayName,
  }) async {
    final ({int status, Map<String, dynamic> data}) res = await _post(
      '/signup',
      body: <String, dynamic>{
        'email': email.trim(),
        'password': password,
        'data': <String, dynamic>{'display_name': displayName.trim()},
      },
    );
    if (res.status < 200 || res.status >= 300) {
      final String raw =
          (res.data['error_description'] ?? res.data['msg'] ?? res.data['message'] ?? '')
              .toString();
      throw AuthClientException(
        _mapFriendlyError(res.status, raw, 'signup'),
        statusCode: res.status,
      );
    }
    final AuthSession? session = _parseTokenResponse(res.data);
    if (session != null) {
      await storage.write(session);
      return (session: session, confirmationRequired: false);
    }
    return (session: null, confirmationRequired: true);
  }

  Future<AuthSession?> refreshSession(String refreshToken) async {
    if (refreshToken.isEmpty) return null;
    try {
      final ({int status, Map<String, dynamic> data}) res = await _post(
        '/token?grant_type=refresh_token',
        body: <String, dynamic>{'refresh_token': refreshToken},
      );
      if (res.status < 200 || res.status >= 300) return null;
      final AuthSession? session = _parseTokenResponse(res.data);
      if (session != null) await storage.write(session);
      return session;
    } catch (_) {
      return null;
    }
  }

  Future<void> requestPasswordRecovery(String email) async {
    final ({int status, Map<String, dynamic> data}) res = await _post(
      '/recover',
      body: <String, dynamic>{'email': email.trim()},
    );
    if (res.status == 429) {
      final String raw =
          (res.data['error_description'] ?? res.data['msg'] ?? res.data['message'] ?? '')
              .toString();
      throw AuthClientException(_mapFriendlyError(res.status, raw, 'reset'), statusCode: 429);
    }
  }

  Future<void> updatePasswordWithToken(String recoveryToken, String newPassword) async {
    final ({int status, Map<String, dynamic> data}) res = await _post(
      '/user',
      method: 'PUT',
      bearerToken: recoveryToken,
      body: <String, dynamic>{'password': newPassword},
    );
    if (res.status < 200 || res.status >= 300) {
      throw AuthClientException(
        res.status == 401
            ? 'Tautan pemulihan sudah kedaluwarsa atau tidak valid. Minta tautan baru.'
            : 'Gagal memperbarui kata sandi. Coba lagi sebentar.',
        statusCode: res.status,
      );
    }
  }

  Future<void> signOut(String? accessToken) async {
    await storage.write(null);
    if (accessToken == null || accessToken.isEmpty) return;
    try {
      await _post('/logout', bearerToken: accessToken);
    } catch (_) {
      // Local session is already cleared
    }
  }
}
