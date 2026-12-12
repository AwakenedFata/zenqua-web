import 'dart:convert';
import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:zenqua_mobile/core/models/domain_models.dart';
import 'package:zenqua_mobile/core/network/api_client.dart';

class _MockAdapter implements HttpClientAdapter {
  _MockAdapter(this.handler);

  final ResponseBody Function(RequestOptions options) handler;
  RequestOptions? lastOptions;

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    lastOptions = options;
    return handler(options);
  }

  @override
  void close({bool force = false}) {}
}

ResponseBody _jsonResponse(
  int statusCode,
  Map<String, dynamic> body, {
  Map<String, List<String>>? headers,
}) {
  return ResponseBody.fromString(
    jsonEncode(body),
    statusCode,
    headers: <String, List<String>>{
      Headers.contentTypeHeader: <String>['application/json'],
      ...?headers,
    },
  );
}

void main() {
  group('mapApiErrorToIndonesian', () {
    test('maps domain error codes to plain Indonesian messages', () {
      expect(
        mapApiErrorToIndonesian(
          const ZenQuaApiException(
            statusCode: 422,
            code: 'RESET_CONFIRMATION_REQUIRED',
            message: 'raw',
          ),
        ),
        contains('lebih kecil dari catatan sebelumnya'),
      );
      expect(
        mapApiErrorToIndonesian(
          const ZenQuaApiException(
            statusCode: 403,
            code: 'FORBIDDEN',
            message: 'raw',
          ),
        ),
        'Pengaturan ini hanya bisa diubah oleh Pemilik Rumah.',
      );
      expect(
        mapApiErrorToIndonesian(
          const ZenQuaApiException(
            statusCode: 429,
            code: 'RATE_LIMIT_EXCEEDED',
            message: 'raw',
            retryAfterSeconds: 45,
          ),
        ),
        contains('45 detik'),
      );
      expect(
        mapApiErrorToIndonesian(Exception('socket closed')),
        'Data gagal dimuat. Periksa internet Anda, lalu ketuk Coba Lagi.',
      );
    });
  });

  group('ZenQuaApiService', () {
    test('attaches Bearer token and x-request-id on API calls', () async {
      final _MockAdapter adapter = _MockAdapter(
        (RequestOptions opts) => _jsonResponse(200, <String, dynamic>{
          'profile': <String, dynamic>{
            'userId': 'u-1',
            'displayName': 'Budi',
            'preferredUnit': 'LITER',
          },
          'households': <dynamic>[],
        }),
      );
      final Dio dio = Dio(BaseOptions(baseUrl: 'http://localhost:3001/api/v1'))
        ..interceptors.add(RequestIdInterceptor())
        ..httpClientAdapter = adapter;

      final ZenQuaApiService api = ZenQuaApiService(
        dio: dio,
        tokenProvider: () => 'jwt-token-123',
      );

      final MeResponse me = await api.getMe();
      expect(me.profile.displayName, 'Budi');
      expect(adapter.lastOptions?.headers['Authorization'], 'Bearer jwt-token-123');
      expect(adapter.lastOptions?.headers[kRequestIdHeader], isNotEmpty);
    });

    test('parses 422 RESET_CONFIRMATION_REQUIRED into ZenQuaApiException', () async {
      final _MockAdapter adapter = _MockAdapter(
        (RequestOptions opts) => _jsonResponse(422, <String, dynamic>{
          'error': <String, dynamic>{
            'code': 'RESET_CONFIRMATION_REQUIRED',
            'message': 'Meter reset confirmation required',
            'requestId': 'req-reset-1',
          },
        }),
      );
      final Dio dio = Dio(BaseOptions(baseUrl: 'http://localhost:3001/api/v1'))
        ..httpClientAdapter = adapter;
      final ZenQuaApiService api = ZenQuaApiService(dio: dio, tokenProvider: () => 'tok');

      await expectLater(
        () => api.createReading(
          'hh-1',
          'm-1',
          recordedAt: '2026-12-09T08:00:00Z',
          rawValue: '10',
          rawUnit: 'CUBIC_METER',
        ),
        throwsA(
          isA<ZenQuaApiException>()
              .having((ZenQuaApiException e) => e.statusCode, 'statusCode', 422)
              .having((ZenQuaApiException e) => e.code, 'code', 'RESET_CONFIRMATION_REQUIRED')
              .having((ZenQuaApiException e) => e.requestId, 'requestId', 'req-reset-1'),
        ),
      );
    });

    test('handles CSV export filename extraction and 429 Retry-After', () async {
      final _MockAdapter okAdapter = _MockAdapter(
        (RequestOptions opts) => ResponseBody.fromString(
          'date,liters\n2026-12-08,420\n',
          200,
          headers: <String, List<String>>{
            Headers.contentTypeHeader: <String>['text/csv; charset=utf-8'],
            'content-disposition': <String>['attachment; filename="laporan-des.csv"'],
          },
        ),
      );
      final Dio okDio = Dio(BaseOptions(baseUrl: 'http://localhost:3001/api/v1'))
        ..httpClientAdapter = okAdapter;
      final CsvDownloadResult csv = await ZenQuaApiService(
        dio: okDio,
        tokenProvider: () => 'tok',
      ).downloadReportCsv('hh-1');
      expect(csv.filename, 'laporan-des.csv');
      expect(csv.content, contains('2026-12-08,420'));

      final _MockAdapter limitAdapter = _MockAdapter(
        (RequestOptions opts) => _jsonResponse(
          429,
          <String, dynamic>{
            'error': <String, dynamic>{
              'code': 'RATE_LIMIT_EXCEEDED',
              'message': 'Too many CSV exports',
            },
          },
          headers: <String, List<String>>{
            'retry-after': <String>['60'],
          },
        ),
      );
      final Dio limitDio = Dio(BaseOptions(baseUrl: 'http://localhost:3001/api/v1'))
        ..httpClientAdapter = limitAdapter;
      await expectLater(
        () => ZenQuaApiService(dio: limitDio, tokenProvider: () => 'tok')
            .downloadReportCsv('hh-1'),
        throwsA(
          isA<ZenQuaApiException>()
              .having((ZenQuaApiException e) => e.statusCode, 'statusCode', 429)
              .having((ZenQuaApiException e) => e.retryAfterSeconds, 'retryAfterSeconds', 60),
        ),
      );
    });

    test('sanitizes malicious Content-Disposition CSV filenames against path traversal (SEC-MED-1)', () {
      expect(
        ZenQuaApiService.sanitizeCsvFilename('attachment; filename="zenqua-laporan-2026-12.csv"'),
        'zenqua-laporan-2026-12.csv',
      );
      expect(
        ZenQuaApiService.sanitizeCsvFilename('attachment; filename="../../etc/evil.csv"'),
        'zenqua-laporan-pemakaian-air.csv',
      );
      expect(
        ZenQuaApiService.sanitizeCsvFilename(r'attachment; filename="..\windows\evil.csv"'),
        'zenqua-laporan-pemakaian-air.csv',
      );
      expect(
        ZenQuaApiService.sanitizeCsvFilename('attachment; filename="payload.exe"'),
        'zenqua-laporan-pemakaian-air.csv',
      );
      expect(
        ZenQuaApiService.sanitizeCsvFilename('attachment; filename="a/b/c.csv"'),
        'zenqua-laporan-pemakaian-air.csv',
      );
    });
  });
}
