import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:zenqua_mobile/core/config/app_env.dart';
import 'package:zenqua_mobile/core/models/domain_models.dart';

const String kRequestIdHeader = 'x-request-id';

class RequestIdInterceptor extends Interceptor {
  int _counter = 0;

  @override
  void onRequest(RequestOptions options, RequestInterceptorHandler handler) {
    _counter += 1;
    options.headers.putIfAbsent(
      kRequestIdHeader,
      () => 'mob-${DateTime.now().millisecondsSinceEpoch}-$_counter',
    );
    handler.next(options);
  }
}

class ZenQuaApiException implements Exception {
  const ZenQuaApiException({
    required this.statusCode,
    required this.code,
    required this.message,
    this.requestId,
    this.retryAfterSeconds,
  });

  final int statusCode;
  final String code;
  final String message;
  final String? requestId;
  final int? retryAfterSeconds;

  @override
  String toString() => 'ZenQuaApiException($statusCode, $code): $message';
}

String mapApiErrorToIndonesian(Object err) {
  if (err is! ZenQuaApiException) {
    return 'Data gagal dimuat. Periksa internet Anda, lalu ketuk Coba Lagi.';
  }
  switch (err.code) {
    case 'UNAUTHORIZED':
      return 'Sesi masuk Anda telah berakhir. Silakan masuk kembali.';
    case 'FORBIDDEN':
      return 'Pengaturan ini hanya bisa diubah oleh Pemilik Rumah.';
    case 'RESET_CONFIRMATION_REQUIRED':
      return 'Angka ini lebih kecil dari catatan sebelumnya. Konfirmasi jika meteran diganti atau kembali ke nol.';
    case 'DUPLICATE_READING_TIMESTAMP':
      return 'Sudah ada catatan pada waktu yang sama untuk meteran ini. Ubah menitnya lalu simpan kembali.';
    case 'FUTURE_TIMESTAMP_FORBIDDEN':
      return 'Waktu pencatatan tidak boleh lebih maju dari waktu sekarang.';
    case 'UNIT_MISMATCH':
      return 'Satuan catatan harus sama dengan satuan meteran yang dipilih.';
    case 'METER_INACTIVE':
      return 'Meteran ini sedang nonaktif. Aktifkan kembali sebelum mencatat angka baru.';
    case 'METER_UNIT_LOCKED':
      return 'Satuan meteran tidak dapat diubah karena sudah memiliki catatan pemakaian.';
    case 'SOLE_OWNER_REQUIRED':
      return 'Rumah tangga harus memiliki minimal satu Pemilik Rumah yang aktif.';
    case 'INVITATION_INVALID_OR_EXPIRED':
      return 'Kode undangan tidak valid atau sudah kedaluwarsa.';
    case 'ALREADY_HOUSEHOLD_MEMBER':
      return 'Akun Anda sudah terdaftar sebagai anggota rumah ini.';
    case 'GOAL_DATE_CONFLICT':
      return 'Target harian untuk tanggal berlaku tersebut sudah pernah dibuat. Pilih tanggal lain.';
    case 'DATE_RANGE_TOO_LARGE':
      return 'Rentang tanggal terlalu panjang. Pilih rentang maksimal 365 hari.';
    case 'RATE_LIMIT_EXCEEDED':
    case 'TOO_MANY_REQUESTS':
      return err.retryAfterSeconds != null
          ? 'Terlalu sering mencoba. Tunggu ${err.retryAfterSeconds} detik lalu coba lagi.'
          : 'Terlalu sering mencoba. Tunggu sebentar lalu coba lagi.';
    case 'CSV_EXPORT_DISABLED':
      return 'Unduh tabel CSV sedang dinonaktifkan sementara oleh pengelola.';
    default:
      return err.message.isNotEmpty
          ? err.message
          : 'Terjadi kendala pada server. Silakan coba lagi sebentar lagi.';
  }
}

Dio createApiDio(AppEnv env) {
  final Dio dio = Dio(
    BaseOptions(
      baseUrl: env.apiBaseUrl,
      connectTimeout: const Duration(seconds: 8),
      receiveTimeout: const Duration(seconds: 15),
      headers: const <String, String>{
        'Accept': 'application/json',
        'Content-Type': 'application/json',
      },
    ),
  );
  dio.interceptors.add(RequestIdInterceptor());
  return dio;
}

class CsvDownloadResult {
  const CsvDownloadResult({required this.filename, required this.content});

  final String filename;
  final String content;
}

class ZenQuaApiService {
  ZenQuaApiService({
    required this.dio,
    required this.tokenProvider,
  });

  final Dio dio;
  final String? Function() tokenProvider;

  Options _authOptions({ResponseType responseType = ResponseType.json}) {
    final String? token = tokenProvider();
    return Options(
      responseType: responseType,
      headers: <String, String>{
        if (token != null && token.isNotEmpty) 'Authorization': 'Bearer $token',
      },
    );
  }

  ZenQuaApiException _wrapDioError(DioException e) {
    final int status = e.response?.statusCode ?? 0;
    final String? retryHeader = e.response?.headers.value('retry-after');
    final int? retryAfter = retryHeader != null ? int.tryParse(retryHeader) : null;
    final String? reqIdHeader = e.response?.headers.value(kRequestIdHeader);

    final Object? data = e.response?.data;
    if (data is Map) {
      final Object? errObj = data['error'];
      if (errObj is Map) {
        return ZenQuaApiException(
          statusCode: status,
          code: (errObj['code'] ?? 'HTTP_$status').toString(),
          message: (errObj['message'] ?? 'Permintaan gagal ($status).').toString(),
          requestId: errObj['requestId']?.toString() ?? reqIdHeader,
          retryAfterSeconds: retryAfter,
        );
      }
    }
    return ZenQuaApiException(
      statusCode: status,
      code: status == 0 ? 'NETWORK_ERROR' : 'HTTP_$status',
      message: status == 0
          ? 'Data gagal dimuat. Periksa internet Anda, lalu ketuk Coba Lagi.'
          : 'Permintaan gagal ($status).',
      requestId: reqIdHeader,
      retryAfterSeconds: retryAfter,
    );
  }

  Future<Map<String, dynamic>> _requestJson(
    String method,
    String path, {
    Map<String, dynamic>? query,
    Object? body,
  }) async {
    try {
      final Response<dynamic> res = await dio.request<dynamic>(
        path,
        data: body,
        queryParameters: query == null
            ? null
            : Map<String, dynamic>.fromEntries(
                query.entries.where(
                  (MapEntry<String, dynamic> e) =>
                      e.value != null && e.value.toString().isNotEmpty,
                ),
              ),
        options: _authOptions().copyWith(method: method),
      );
      if (res.data is Map<String, dynamic>) {
        return res.data as Map<String, dynamic>;
      }
      if (res.data is Map) {
        return Map<String, dynamic>.from(res.data as Map<dynamic, dynamic>);
      }
      return <String, dynamic>{};
    } on DioException catch (e) {
      throw _wrapDioError(e);
    }
  }

  // --- Users ---
  Future<MeResponse> getMe() async => MeResponse.fromJson(await _requestJson('GET', '/me'));

  Future<UserProfile> updateMe({String? displayName, String? preferredUnit}) async {
    final Map<String, dynamic> data = await _requestJson(
      'PATCH',
      '/me',
      body: <String, dynamic>{
        'displayName': ?displayName,
        'preferredUnit': ?preferredUnit,
      },
    );
    return UserProfile.fromJson(
      Map<String, dynamic>.from(data['profile'] as Map<dynamic, dynamic>),
    );
  }

  // --- Households ---
  Future<HouseholdDetail> createHousehold({required String name, String timezone = 'Asia/Jakarta'}) async {
    final Map<String, dynamic> data = await _requestJson(
      'POST',
      '/households',
      body: <String, dynamic>{'name': name, 'timezone': timezone},
    );
    return HouseholdDetail.fromJson(
      Map<String, dynamic>.from(data['household'] as Map<dynamic, dynamic>),
    );
  }

  Future<HouseholdDetail> getHousehold(String householdId) async {
    final Map<String, dynamic> data = await _requestJson('GET', '/households/$householdId');
    return HouseholdDetail.fromJson(
      Map<String, dynamic>.from(data['household'] as Map<dynamic, dynamic>),
    );
  }

  Future<HouseholdDetail> updateHousehold(
    String householdId, {
    String? name,
    String? timezone,
  }) async {
    final Map<String, dynamic> data = await _requestJson(
      'PATCH',
      '/households/$householdId',
      body: <String, dynamic>{
        'name': ?name,
        'timezone': ?timezone,
      },
    );
    return HouseholdDetail.fromJson(
      Map<String, dynamic>.from(data['household'] as Map<dynamic, dynamic>),
    );
  }

  // --- Members ---
  Future<List<HouseholdMemberItem>> listMembers(String householdId) async {
    final Map<String, dynamic> data = await _requestJson('GET', '/households/$householdId/members');
    final List<dynamic> list = data['data'] as List<dynamic>? ?? <dynamic>[];
    return list
        .map((Object? e) => HouseholdMemberItem.fromJson(Map<String, dynamic>.from(e as Map<dynamic, dynamic>)))
        .toList();
  }

  Future<void> updateMemberRole(String householdId, String memberId, String role) async {
    await _requestJson(
      'PATCH',
      '/households/$householdId/members/$memberId',
      body: <String, dynamic>{'role': role},
    );
  }

  Future<void> removeMember(String householdId, String memberId) async {
    await _requestJson('DELETE', '/households/$householdId/members/$memberId');
  }

  // --- Invitations ---
  Future<InvitationsListResponse> listInvitations(String householdId) async {
    return InvitationsListResponse.fromJson(
      await _requestJson('GET', '/households/$householdId/invitations'),
    );
  }

  Future<CreateInvitationResponse> createInvitation(
    String householdId, {
    String? invitedEmail,
    String role = 'MEMBER',
    int expiresInHours = 72,
  }) async {
    return CreateInvitationResponse.fromJson(
      await _requestJson(
        'POST',
        '/households/$householdId/invitations',
        body: <String, dynamic>{
          if (invitedEmail != null && invitedEmail.isNotEmpty) 'invitedEmail': invitedEmail,
          'role': role,
          'expiresInHours': expiresInHours,
        },
      ),
    );
  }

  Future<void> revokeInvitation(String householdId, String invitationId) async {
    await _requestJson('DELETE', '/households/$householdId/invitations/$invitationId');
  }

  Future<String> acceptInvitation(String token) async {
    final Map<String, dynamic> data = await _requestJson(
      'POST',
      '/invitations/accept',
      body: <String, dynamic>{'token': token},
    );
    final Map<String, dynamic> membership =
        Map<String, dynamic>.from(data['membership'] as Map<dynamic, dynamic>);
    return (membership['householdId'] ?? '').toString();
  }

  // --- Meters ---
  Future<({List<WaterMeterItem> data, PaginationMeta pagination})> listMeters(
    String householdId, {
    int page = 1,
    int pageSize = 100,
    bool? activeOnly,
  }) async {
    final Map<String, dynamic> data = await _requestJson(
      'GET',
      '/households/$householdId/meters',
      query: <String, dynamic>{
        'page': page,
        'pageSize': pageSize,
        'activeOnly': ?activeOnly,
      },
    );
    final List<dynamic> list = data['data'] as List<dynamic>? ?? <dynamic>[];
    return (
      data: list
          .map((Object? e) => WaterMeterItem.fromJson(Map<String, dynamic>.from(e as Map<dynamic, dynamic>)))
          .toList(),
      pagination: PaginationMeta.fromJson(
        Map<String, dynamic>.from(data['pagination'] as Map<dynamic, dynamic>? ?? <String, dynamic>{}),
      ),
    );
  }

  Future<WaterMeterItem> getMeter(String householdId, String meterId) async {
    final Map<String, dynamic> data = await _requestJson('GET', '/households/$householdId/meters/$meterId');
    return WaterMeterItem.fromJson(
      Map<String, dynamic>.from(data['meter'] as Map<dynamic, dynamic>),
    );
  }

  Future<WaterMeterItem> createMeter(
    String householdId, {
    required String name,
    String? locationLabel,
    required String sourceUnit,
    required bool contributesToHouseholdTotal,
  }) async {
    final Map<String, dynamic> data = await _requestJson(
      'POST',
      '/households/$householdId/meters',
      body: <String, dynamic>{
        'name': name,
        'locationLabel': locationLabel,
        'sourceUnit': sourceUnit,
        'contributesToHouseholdTotal': contributesToHouseholdTotal,
      },
    );
    return WaterMeterItem.fromJson(
      Map<String, dynamic>.from(data['meter'] as Map<dynamic, dynamic>),
    );
  }

  Future<WaterMeterItem> updateMeter(
    String householdId,
    String meterId, {
    String? name,
    String? locationLabel,
    String? sourceUnit,
    bool? contributesToHouseholdTotal,
  }) async {
    final Map<String, dynamic> data = await _requestJson(
      'PATCH',
      '/households/$householdId/meters/$meterId',
      body: <String, dynamic>{
        'name': ?name,
        'locationLabel': locationLabel,
        'sourceUnit': ?sourceUnit,
        'contributesToHouseholdTotal': ?contributesToHouseholdTotal,
      },
    );
    return WaterMeterItem.fromJson(
      Map<String, dynamic>.from(data['meter'] as Map<dynamic, dynamic>),
    );
  }

  Future<void> updateMeterStatus(String householdId, String meterId, bool isActive) async {
    await _requestJson(
      'PATCH',
      '/households/$householdId/meters/$meterId/status',
      body: <String, dynamic>{'isActive': isActive},
    );
  }

  // --- Readings ---
  Future<CreateReadingResponse> createReading(
    String householdId,
    String meterId, {
    required String recordedAt,
    required String rawValue,
    required String rawUnit,
    String? notes,
    bool confirmReset = false,
    String? resetReason,
  }) async {
    return CreateReadingResponse.fromJson(
      await _requestJson(
        'POST',
        '/households/$householdId/meters/$meterId/readings',
        body: <String, dynamic>{
          'recordedAt': recordedAt,
          'rawValue': rawValue,
          'rawUnit': rawUnit,
          if (notes != null && notes.isNotEmpty) 'notes': notes,
          if (confirmReset) 'confirmReset': true,
          if (confirmReset && resetReason != null) 'resetReason': resetReason,
        },
      ),
    );
  }

  Future<({List<MeterReadingItem> data, PaginationMeta pagination})> listReadings(
    String householdId, {
    int page = 1,
    int pageSize = 20,
    String? waterMeterId,
    String? from,
    String? to,
  }) async {
    final Map<String, dynamic> data = await _requestJson(
      'GET',
      '/households/$householdId/readings',
      query: <String, dynamic>{
        'page': page,
        'pageSize': pageSize,
        if (waterMeterId != null && waterMeterId.isNotEmpty) 'waterMeterId': waterMeterId,
        if (from != null && from.isNotEmpty) 'from': from,
        if (to != null && to.isNotEmpty) 'to': to,
      },
    );
    final List<dynamic> list = data['data'] as List<dynamic>? ?? <dynamic>[];
    return (
      data: list
          .map((Object? e) => MeterReadingItem.fromJson(Map<String, dynamic>.from(e as Map<dynamic, dynamic>)))
          .toList(),
      pagination: PaginationMeta.fromJson(
        Map<String, dynamic>.from(data['pagination'] as Map<dynamic, dynamic>? ?? <String, dynamic>{}),
      ),
    );
  }

  Future<void> updateReading(
    String householdId,
    String readingId, {
    String? rawValue,
    String? notes,
    String? correctionReason,
  }) async {
    await _requestJson(
      'PATCH',
      '/households/$householdId/readings/$readingId',
      body: <String, dynamic>{
        'rawValue': ?rawValue,
        'notes': notes,
        if (correctionReason != null && correctionReason.length >= 3)
          'correctionReason': correctionReason,
      },
    );
  }

  Future<void> deleteReading(String householdId, String readingId) async {
    await _requestJson('DELETE', '/households/$householdId/readings/$readingId');
  }

  // --- Goals ---
  Future<GoalsListResponse> listGoals(String householdId) async {
    return GoalsListResponse.fromJson(await _requestJson('GET', '/households/$householdId/goals'));
  }

  Future<void> createGoal(
    String householdId, {
    required String targetLitersPerDay,
    String? effectiveFrom,
  }) async {
    await _requestJson(
      'POST',
      '/households/$householdId/goals',
      body: <String, dynamic>{
        'targetLitersPerDay': targetLitersPerDay,
        if (effectiveFrom != null && effectiveFrom.isNotEmpty) 'effectiveFrom': effectiveFrom,
      },
    );
  }

  // --- Audit Logs ---
  Future<List<AuditLogItem>> listAuditLogs(String householdId, {int pageSize = 10}) async {
    final Map<String, dynamic> data = await _requestJson(
      'GET',
      '/households/$householdId/audit-logs',
      query: <String, dynamic>{'page': 1, 'pageSize': pageSize},
    );
    final List<dynamic> list = data['data'] as List<dynamic>? ?? <dynamic>[];
    return list
        .map((Object? e) => AuditLogItem.fromJson(Map<String, dynamic>.from(e as Map<dynamic, dynamic>)))
        .toList();
  }

  // --- Phase 6A Water Intelligence, Alerts, Recommendations & Reports ---
  Future<DashboardResponse> getDashboard(String householdId, {String period = '14d'}) async {
    return DashboardResponse.fromJson(
      await _requestJson(
        'GET',
        '/households/$householdId/dashboard',
        query: <String, dynamic>{'period': period},
      ),
    );
  }

  Future<AnalyticsResponse> getAnalytics(
    String householdId, {
    String? period,
    String? from,
    String? to,
    String? waterMeterId,
  }) async {
    return AnalyticsResponse.fromJson(
      await _requestJson(
        'GET',
        '/households/$householdId/analytics',
        query: <String, dynamic>{
          'period': ?period,
          'from': ?from,
          'to': ?to,
          if (waterMeterId != null && waterMeterId.isNotEmpty) 'waterMeterId': waterMeterId,
        },
      ),
    );
  }

  Future<List<MeterAnomalyBaseline>> listAnomalyBaselines(String householdId) async {
    final Map<String, dynamic> data =
        await _requestJson('GET', '/households/$householdId/anomalies/baselines');
    final List<dynamic> list = data['baselines'] as List<dynamic>? ?? <dynamic>[];
    return list
        .map((Object? e) => MeterAnomalyBaseline.fromJson(Map<String, dynamic>.from(e as Map<dynamic, dynamic>)))
        .toList();
  }

  Future<AlertsListResponse> listAlerts(
    String householdId, {
    String? status,
    String? severity,
    int page = 1,
    int pageSize = 30,
  }) async {
    return AlertsListResponse.fromJson(
      await _requestJson(
        'GET',
        '/households/$householdId/alerts',
        query: <String, dynamic>{
          if (status != null && status.isNotEmpty) 'status': status,
          if (severity != null && severity.isNotEmpty) 'severity': severity,
          'page': page,
          'pageSize': pageSize,
        },
      ),
    );
  }

  Future<void> updateAlertStatus(String householdId, String alertId, String status) async {
    await _requestJson(
      'PATCH',
      '/households/$householdId/alerts/$alertId',
      body: <String, dynamic>{'status': status},
    );
  }

  Future<RecommendationsListResponse> listRecommendations(
    String householdId, {
    String status = 'ACTIVE',
  }) async {
    return RecommendationsListResponse.fromJson(
      await _requestJson(
        'GET',
        '/households/$householdId/recommendations',
        query: <String, dynamic>{'status': status},
      ),
    );
  }

  Future<RecommendationsListResponse> refreshRecommendations(String householdId) async {
    return RecommendationsListResponse.fromJson(
      await _requestJson('POST', '/households/$householdId/recommendations/refresh'),
    );
  }

  Future<void> submitRecommendationFeedback(
    String householdId,
    String recommendationId,
    String feedback,
  ) async {
    await _requestJson(
      'PATCH',
      '/households/$householdId/recommendations/$recommendationId/feedback',
      body: <String, dynamic>{'feedback': feedback},
    );
  }

  Future<ReportSummaryResponse> getReportSummary(
    String householdId, {
    String? from,
    String? to,
  }) async {
    return ReportSummaryResponse.fromJson(
      await _requestJson(
        'GET',
        '/households/$householdId/reports/summary',
        query: <String, dynamic>{
          'from': ?from,
          'to': ?to,
        },
      ),
    );
  }

  /// Extracts a safe basename `.csv` filename from a `Content-Disposition` header,
  /// strictly blocking path traversal (`/`, `\`, `..`) and control characters (SEC-MED-1).
  static String sanitizeCsvFilename(String? contentDisposition) {
    const String fallback = 'zenqua-laporan-pemakaian-air.csv';
    if (contentDisposition == null || contentDisposition.isEmpty) return fallback;
    final RegExpMatch? match =
        RegExp(r'filename="?([^";\r\n]+)"?', caseSensitive: false).firstMatch(contentDisposition);
    final String raw = match?.group(1)?.trim() ?? '';
    if (raw.isEmpty) return fallback;
    // Reject any path separators or parent traversal segments
    if (raw.contains('/') || raw.contains(r'\') || raw.contains('..')) {
      return fallback;
    }
    if (!RegExp(r'^[A-Za-z0-9._-]{1,120}\.csv$', caseSensitive: false).hasMatch(raw)) {
      return fallback;
    }
    return raw;
  }

  Future<CsvDownloadResult> downloadReportCsv(
    String householdId, {
    String? from,
    String? to,
    String? waterMeterId,
  }) async {
    try {
      final Response<String> res = await dio.get<String>(
        '/households/$householdId/reports/export.csv',
        queryParameters: <String, dynamic>{
          if (from != null && from.isNotEmpty) 'from': from,
          if (to != null && to.isNotEmpty) 'to': to,
          if (waterMeterId != null && waterMeterId.isNotEmpty) 'waterMeterId': waterMeterId,
        },
        options: _authOptions(responseType: ResponseType.plain).copyWith(
          headers: <String, String>{
            'Accept': 'text/csv, application/json',
            if ((tokenProvider() ?? '').isNotEmpty) 'Authorization': 'Bearer ${tokenProvider()}',
          },
        ),
      );
      final String filename = sanitizeCsvFilename(res.headers.value('content-disposition'));
      return CsvDownloadResult(filename: filename, content: res.data ?? '');
    } on DioException catch (e) {
      throw _wrapDioError(e);
    }
  }

  // --- Phase 6B Groq AI & Tirta AI Chat ---
  Future<AiQuotaStatus> getAiQuotaStatus({String? householdId}) async {
    return AiQuotaStatus.fromJson(
      await _requestJson(
        'GET',
        '/ai/quota-status',
        query: <String, dynamic>{
          if (householdId != null && householdId.isNotEmpty) 'householdId': householdId,
        },
      ),
    );
  }

  Future<List<ChatSessionItem>> listChatSessions(String householdId) async {
    final Map<String, dynamic> data =
        await _requestJson('GET', '/households/$householdId/chat/sessions');
    final List<dynamic> list = data['data'] as List<dynamic>? ?? <dynamic>[];
    return list
        .map(
          (Object? e) => ChatSessionItem.fromJson(Map<String, dynamic>.from(e as Map<dynamic, dynamic>)),
        )
        .toList();
  }

  Future<ChatSessionItem> createChatSession(String householdId, {String? title}) async {
    final Map<String, dynamic> data = await _requestJson(
      'POST',
      '/households/$householdId/chat/sessions',
      body: <String, dynamic>{'title': ?title},
    );
    return ChatSessionItem.fromJson(
      Map<String, dynamic>.from(data['session'] as Map<dynamic, dynamic>),
    );
  }

  Future<({ChatSessionItem session, List<ChatMessageItem> messages})> getChatMessages(
    String householdId,
    String sessionId,
  ) async {
    final Map<String, dynamic> data =
        await _requestJson('GET', '/households/$householdId/chat/sessions/$sessionId/messages');
    final List<dynamic> list = data['messages'] as List<dynamic>? ?? <dynamic>[];
    return (
      session: ChatSessionItem.fromJson(
        Map<String, dynamic>.from(data['session'] as Map<dynamic, dynamic>),
      ),
      messages: list
          .map(
            (Object? e) =>
                ChatMessageItem.fromJson(Map<String, dynamic>.from(e as Map<dynamic, dynamic>)),
          )
          .toList(),
    );
  }

  Future<SendChatMessageResponse> sendChatMessage(
    String householdId,
    String sessionId,
    String content,
  ) async {
    return SendChatMessageResponse.fromJson(
      await _requestJson(
        'POST',
        '/households/$householdId/chat/sessions/$sessionId/messages',
        body: <String, dynamic>{'content': content},
      ),
    );
  }

  Future<void> deleteChatSession(String householdId, String sessionId) async {
    await _requestJson('DELETE', '/households/$householdId/chat/sessions/$sessionId');
  }
}

final Provider<Dio> apiDioProvider = Provider<Dio>((Ref ref) {
  final AppEnv env = ref.watch(appEnvProvider);
  final Dio dio = createApiDio(env);
  ref.onDispose(() => dio.close());
  return dio;
});
