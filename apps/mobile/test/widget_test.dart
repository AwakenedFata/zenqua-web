import 'dart:convert';
import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:flutter/cupertino.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:zenqua_mobile/app.dart';
import 'package:zenqua_mobile/core/auth/auth_controller.dart';
import 'package:zenqua_mobile/core/auth/supabase_auth_client.dart';
import 'package:zenqua_mobile/core/copy/copy_catalog.dart';
import 'package:zenqua_mobile/core/network/api_client.dart';
import 'package:zenqua_mobile/core/widgets/underwater_backdrop.dart';
import 'package:zenqua_mobile/features/alerts/presentation/alerts_screen.dart';
import 'package:zenqua_mobile/features/goals/presentation/goals_screen.dart';
import 'package:zenqua_mobile/features/help/presentation/help_screen.dart';
import 'package:zenqua_mobile/features/meters/presentation/meter_form_screen.dart';
import 'package:zenqua_mobile/features/readings/presentation/add_reading_screen.dart';
import 'package:zenqua_mobile/features/settings/presentation/household_settings_screen.dart';
import 'package:zenqua_mobile/features/settings/presentation/profile_settings_screen.dart';

class _FakeSessionStorage implements SessionStorage {
  _FakeSessionStorage([this._session]);

  AuthSession? _session;

  @override
  Future<AuthSession?> read() async => _session;

  @override
  Future<void> write(AuthSession? session) async {
    _session = session;
  }
}

class _FakeDevicePrefsStore implements DevicePrefsStore {
  _FakeDevicePrefsStore({this.powerSaver = false, this.activeHouseholdId});

  bool powerSaver;
  String? activeHouseholdId;

  @override
  Future<bool?> readPowerSaver() async => powerSaver;

  @override
  Future<void> writePowerSaver(bool enabled) async {
    powerSaver = enabled;
  }

  @override
  Future<String?> readActiveHouseholdId() async => activeHouseholdId;

  @override
  Future<void> writeActiveHouseholdId(String? householdId) async {
    activeHouseholdId = householdId;
  }
}

class _FakeZenQuaBackendAdapter implements HttpClientAdapter {
  _FakeZenQuaBackendAdapter({this.role = 'OWNER'});

  final String role;
  bool resetConfirmReceived = false;
  final List<Map<String, dynamic>> _invitations = <Map<String, dynamic>>[];
  int _inviteCounter = 0;

  ResponseBody _json(int code, Map<String, dynamic> body) {
    return ResponseBody.fromString(
      jsonEncode(body),
      code,
      headers: const <String, List<String>>{
        Headers.contentTypeHeader: <String>['application/json'],
      },
    );
  }

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    final String path = options.path;
    final String method = options.method.toUpperCase();

    if (method == 'GET' && path == '/me') {
      return _json(200, <String, dynamic>{
        'profile': <String, dynamic>{
          'userId': 'user-1',
          'displayName': role == 'OWNER' ? 'Budi Santoso' : 'Siti Rahma',
          'preferredUnit': 'LITER',
        },
        'households': <Map<String, dynamic>>[
          <String, dynamic>{
            'membershipId': 'mem-1',
            'householdId': 'hh-1',
            'name': 'Rumah Keluarga Budi',
            'timezone': 'Asia/Jakarta',
            'role': role,
            'joinedAt': '2026-11-01T00:00:00Z',
          },
        ],
      });
    }

    if (method == 'GET' && path == '/households/hh-1/dashboard') {
      return _json(200, <String, dynamic>{
        'household': <String, dynamic>{
          'id': 'hh-1',
          'name': 'Rumah Keluarga Budi',
          'timezone': 'Asia/Jakarta',
        },
        'period': '14d',
        'analytics': <String, dynamic>{
          'timezone': 'Asia/Jakarta',
          'fromDate': '2026-11-26',
          'toDate': '2026-12-09',
          'periodDays': 14,
          'contributingMetersCount': 1,
          'excludedSubMetersCount': 1,
          'totalLiters': '6340',
          'dailyAverageLiters': '452.9',
          'dataMeasurementKind': 'MEASURED',
          'dataMeasurementLabel': 'Catatan Langsung',
          'activeTargetLitersPerDay': '500',
          'targetStatus': 'ON_TRACK',
          'priorPeriodComparison': <String, dynamic>{
            'status': 'AVAILABLE',
            'previousTotalLiters': '6900',
            'deltaPercent': -8.1,
          },
          'series': <Map<String, dynamic>>[
            <String, dynamic>{
              'date': '2026-12-07',
              'liters': '430',
              'targetLiters': '500',
              'measurementKind': 'MEASURED',
              'measurementLabel': 'Catatan Langsung',
            },
            <String, dynamic>{
              'date': '2026-12-08',
              'liters': '460',
              'targetLiters': '500',
              'measurementKind': 'ESTIMATED',
              'measurementLabel': 'Perkiraan Harian',
            },
            <String, dynamic>{
              'date': '2026-12-09',
              'liters': '740',
              'targetLiters': '500',
              'measurementKind': 'MEASURED',
              'measurementLabel': 'Catatan Langsung',
            },
          ],
          'perMeterBreakdown': <Map<String, dynamic>>[
            <String, dynamic>{
              'waterMeterId': 'm-1',
              'meterName': 'Meteran PDAM Utama',
              'locationLabel': 'Halaman Depan',
              'contributesToHouseholdTotal': true,
              'meterRoleLabel': 'Meteran Utama',
              'totalLiters': '6340',
              'dailyAverageLiters': '452.9',
              'measurementKind': 'MEASURED',
              'measurementLabel': 'Catatan Langsung',
            },
          ],
          'lastReadingAt': '2026-12-09T01:00:00Z',
        },
        'forecast': <String, dynamic>{
          'forecastSufficiencyStatus': 'USABLE',
          'projectedTotalLiters': '13587',
          'label': 'Perkiraan Bulan Ini',
          'coverageNote': 'Berdasarkan 10 hari catatan berkala.',
        },
        'meterBaselines': <Map<String, dynamic>>[
          <String, dynamic>{
            'waterMeterId': 'm-1',
            'meterName': 'Meteran PDAM Utama',
            'contributesToHouseholdTotal': true,
            'meterRoleLabel': 'Meteran Utama',
            'anomalyBaselineStatus': 'READY',
            'validIntervalsCount': 9,
            'requiredIntervals': 7,
            'label': 'Pemantauan Aktif',
            'baselineMedianLitersPerDay': 420.0,
          },
          <String, dynamic>{
            'waterMeterId': 'm-2',
            'meterName': 'Keran Taman',
            'contributesToHouseholdTotal': false,
            'meterRoleLabel': 'Meteran Tambahan',
            'anomalyBaselineStatus': 'INSUFFICIENT_BASELINE',
            'validIntervalsCount': 3,
            'requiredIntervals': 7,
            'label': 'Pola normal: 3 dari 7 catatan',
            'baselineMedianLitersPerDay': null,
          },
        ],
        'openAlertsSummary': <String, dynamic>{
          'openCount': 1,
          'latestAlert': <String, dynamic>{
            'id': 'al-1',
            'meterName': 'Meteran PDAM Utama',
            'title': 'Pemakaian Lebih Tinggi dari Biasanya',
            'message': 'Pemakaian 740 L/hari lebih tinggi dari kebiasaan 420 L/hari.',
          },
        },
        'topRecommendations': <Map<String, dynamic>>[
          <String, dynamic>{
            'id': 'rec-1',
            'priority': 1,
            'title': 'Periksa Kebocoran Halus di Tangki Toilet',
            'summary': 'Cek aliran air di toilet saat tidak dipakai untuk memastikan tidak ada rembesan.',
            'actionSteps': <String>['Dengarkan suara aliran di tangki toilet.'],
            'status': 'ACTIVE',
            'evidenceSnapshot': <String, dynamic>{'basisType': 'HOUSEHOLD_DATA'},
          },
        ],
      });
    }

    if (method == 'GET' && path == '/households/hh-1/meters') {
      return _json(200, <String, dynamic>{
        'data': <Map<String, dynamic>>[
          <String, dynamic>{
            'id': 'm-1',
            'householdId': 'hh-1',
            'name': 'Meteran PDAM Utama',
            'locationLabel': 'Halaman Depan',
            'sourceUnit': 'CUBIC_METER',
            'contributesToHouseholdTotal': true,
            'isActive': true,
            'readingsCount': 10,
            'latestReading': <String, dynamic>{
              'id': 'r-10',
              'recordedAt': '2026-12-08T01:00:00Z',
              'rawValue': '125.450',
              'rawUnit': 'CUBIC_METER',
              'canonicalLiters': '125450',
              'qualityStatus': 'VALID',
            },
          },
        ],
        'pagination': <String, dynamic>{
          'page': 1,
          'pageSize': 100,
          'totalItems': 1,
          'totalPages': 1,
        },
      });
    }

    if (method == 'GET' && path == '/households/hh-1/meters/m-1') {
      return _json(200, <String, dynamic>{
        'meter': <String, dynamic>{
          'id': 'm-1',
          'householdId': 'hh-1',
          'name': 'Meteran PDAM Utama',
          'locationLabel': 'Halaman Depan',
          'sourceUnit': 'CUBIC_METER',
          'contributesToHouseholdTotal': true,
          'isActive': true,
          'readingsCount': 10,
          'latestReading': <String, dynamic>{
            'id': 'r-10',
            'recordedAt': '2026-12-08T01:00:00Z',
            'rawValue': '125.450',
            'rawUnit': 'CUBIC_METER',
            'canonicalLiters': '125450',
            'qualityStatus': 'VALID',
          },
        },
      });
    }

    if (method == 'POST' && path == '/households/hh-1/meters/m-1/readings') {
      final Map<String, dynamic> body =
          options.data is Map ? Map<String, dynamic>.from(options.data as Map<dynamic, dynamic>) : <String, dynamic>{};
      final bool confirmReset = body['confirmReset'] == true;
      if (!confirmReset) {
        return _json(422, <String, dynamic>{
          'error': <String, dynamic>{
            'code': 'RESET_CONFIRMATION_REQUIRED',
            'message': 'Lower reading requires reset confirmation',
          },
        });
      }
      resetConfirmReceived = true;
      return _json(201, <String, dynamic>{
        'reading': <String, dynamic>{
          'id': 'r-11',
          'waterMeterId': 'm-1',
          'recordedAt': body['recordedAt'] ?? '2026-12-09T08:00:00Z',
          'rawValue': body['rawValue'] ?? '10',
          'rawUnit': 'CUBIC_METER',
          'canonicalLiters': '10000',
          'qualityStatus': 'RESET_CONFIRMED',
          'recordedByUserId': 'user-1',
        },
        'anomalyEvaluation': <String, dynamic>{
          'anomalyBaselineStatus': 'READY',
          'label': 'Pemantauan Aktif',
        },
      });
    }

    if (method == 'GET' && path == '/households/hh-1/alerts') {
      return _json(200, <String, dynamic>{
        'alerts': <Map<String, dynamic>>[
          <String, dynamic>{
            'id': 'al-1',
            'meterName': 'Meteran PDAM Utama',
            'severity': 'MEDIUM',
            'status': 'OPEN',
            'title': 'Pemakaian Lebih Tinggi dari Biasanya',
            'statusLabel': 'Pemakaian tidak biasa (kemungkinan anomali)',
            'message': 'Terdeteksi pemakaian 740 L/hari dibanding kebiasaan 420 L/hari.',
            'triggeredAt': '2026-12-09T01:00:00Z',
            'evidenceSnapshot': <String, dynamic>{
              'meterName': 'Meteran PDAM Utama',
              'intervalStartAt': '2026-12-08T01:00:00Z',
              'intervalEndAt': '2026-12-09T01:00:00Z',
              'deltaLiters': '740',
              'actualRateLitersPerDay': 740.0,
              'baselineMedianLitersPerDay': 420.0,
              'baselineIntervalCount': 9,
              'relativeRatio': 1.76,
              'absoluteDeltaLitersPerDay': 320.0,
              'triggerReason': 'Laju pemakaian melebihi batas atas kebiasaan meteran.',
            },
          },
        ],
        'meterBaselines': <Map<String, dynamic>>[
          <String, dynamic>{
            'waterMeterId': 'm-1',
            'meterName': 'Meteran PDAM Utama',
            'contributesToHouseholdTotal': true,
            'meterRoleLabel': 'Meteran Utama',
            'anomalyBaselineStatus': 'READY',
            'validIntervalsCount': 9,
            'requiredIntervals': 7,
            'label': 'Pemantauan Aktif',
            'baselineMedianLitersPerDay': 420.0,
          },
        ],
        'pagination': <String, dynamic>{
          'page': 1,
          'pageSize': 30,
          'totalItems': 1,
          'totalPages': 1,
        },
      });
    }

    if (method == 'GET' && path == '/households/hh-1') {
      return _json(200, <String, dynamic>{
        'household': <String, dynamic>{
          'id': 'hh-1',
          'name': 'Rumah Keluarga Budi',
          'timezone': 'Asia/Jakarta',
          'role': role,
        },
      });
    }

    if (method == 'GET' && path == '/households/hh-1/members') {
      return _json(200, <String, dynamic>{
        'data': <Map<String, dynamic>>[
          <String, dynamic>{
            'membershipId': 'mem-1',
            'userId': 'user-1',
            'displayName': role == 'OWNER' ? 'Budi Santoso' : 'Siti Rahma',
            'role': role,
            'joinedAt': '2026-11-01T00:00:00Z',
          },
        ],
      });
    }

    if (method == 'GET' && path == '/households/hh-1/invitations') {
      return _json(200, <String, dynamic>{
        'data': _invitations,
        'demoMode': true,
        'deliveryNotice': CopyCatalog.t('invite.demoModeHint'),
      });
    }

    if (method == 'POST' && path == '/households/hh-1/invitations') {
      _inviteCounter += 1;
      final Map<String, dynamic> created = <String, dynamic>{
        'id': 'inv-$_inviteCounter',
        'invitedEmail': 'keluarga@contoh.com',
        'role': 'MEMBER',
        'status': 'PENDING',
        'expiresAt': '2026-12-12T00:00:00Z',
      };
      _invitations.add(created);
      return _json(201, <String, dynamic>{
        'invitation': created,
        'inviteToken': 'ZENQUA-DEMO-TOKEN-$_inviteCounter',
        'demoMode': true,
      });
    }

    if (method == 'DELETE' && path.startsWith('/households/hh-1/invitations/')) {
      final String id = path.split('/').last;
      _invitations.removeWhere((Map<String, dynamic> i) => i['id'] == id);
      return _json(200, <String, dynamic>{'revoked': true});
    }

    if (method == 'GET' && path == '/ai/quota-status') {
      return _json(200, <String, dynamic>{
        'aiEnabled': true,
        'groqConfigured': true,
        'activeMode': 'GROQ_ACTIVE',
        'model': 'openai/gpt-oss-20b',
        'circuitState': 'CLOSED',
        'circuitRetryAfterSeconds': 0,
        'userHourly': <String, dynamic>{'used': 1, 'limit': 15, 'remaining': 14},
        'globalDaily': <String, dynamic>{'used': 2, 'limit': 200, 'remaining': 198},
        'householdDaily': <String, dynamic>{'used': 1, 'limit': 30, 'remaining': 29},
        'recentHouseholdStats': <String, dynamic>{
          'totalCallsLast24h': 1,
          'fallbackCallsLast24h': 0,
          'avgLatencyMs': 950,
          'totalTokensLast24h': 420,
        },
        'limits': <String, dynamic>{
          'maxOutputTokens': 768,
          'maxUserMessageChars': 600,
          'historyWindowMessages': 6,
          'maxConcurrentRequests': 3,
          'recommendationCacheTtlHours': 6,
        },
      });
    }

    if (method == 'GET' && path == '/households/hh-1/chat/sessions') {
      return _json(200, <String, dynamic>{'data': <dynamic>[]});
    }

    if (method == 'POST' && path == '/households/hh-1/chat/sessions') {
      return _json(201, <String, dynamic>{
        'session': <String, dynamic>{
          'id': 'sess-1',
          'title': 'Percakapan Baru',
          'createdAt': '2026-12-09T07:00:00Z',
          'updatedAt': '2026-12-09T07:00:00Z',
        },
      });
    }

    if (method == 'POST' && path == '/households/hh-1/chat/sessions/sess-1/messages') {
      return _json(201, <String, dynamic>{
        'session': <String, dynamic>{
          'id': 'sess-1',
          'title': 'Kenapa pemakaian air minggu ini lebih tinggi?',
          'createdAt': '2026-12-09T07:00:00Z',
          'updatedAt': '2026-12-09T07:01:00Z',
        },
        'userMessage': <String, dynamic>{
          'id': 'msg-1',
          'role': 'USER',
          'content': 'Kenapa pemakaian air minggu ini lebih tinggi dari biasanya?',
          'fallbackUsed': false,
          'createdAt': '2026-12-09T07:01:00Z',
        },
        'assistantMessage': <String, dynamic>{
          'id': 'msg-2',
          'role': 'ASSISTANT',
          'content': 'Pemakaian Anda 740 L/hari lebih tinggi dari kebiasaan normal 420 L/hari.',
          'fallbackUsed': false,
          'createdAt': '2026-12-09T07:01:01Z',
        },
        'aiMeta': <String, dynamic>{
          'status': 'SUCCESS',
          'model': 'openai/gpt-oss-20b',
          'fallbackUsed': false,
          'latencyMs': 950,
          'retryAfterSeconds': null,
        },
      });
    }

    if (method == 'GET' && path == '/households/hh-1/goals') {
      return _json(200, <String, dynamic>{
        'householdTimezone': 'Asia/Jakarta',
        'activeGoal': <String, dynamic>{
          'id': 'goal-1',
          'targetLitersPerDay': '500',
          'effectiveFrom': '2026-12-01',
        },
        'history': <Map<String, dynamic>>[
          <String, dynamic>{
            'id': 'goal-1',
            'targetLitersPerDay': '500',
            'effectiveFrom': '2026-12-01',
          },
        ],
      });
    }

    if (method == 'GET' && path == '/households/hh-1/audit-logs') {
      return _json(200, <String, dynamic>{
        'data': <Map<String, dynamic>>[
          <String, dynamic>{
            'id': 'log-1',
            'action': 'METER_CREATED',
            'entityType': 'WaterMeter',
            'createdAt': '2026-12-01T01:00:00Z',
          },
        ],
      });
    }

    return _json(404, <String, dynamic>{
      'error': <String, dynamic>{'code': 'NOT_FOUND', 'message': 'Unhandled path: $method $path'},
    });
  }

  @override
  void close({bool force = false}) {}
}

AuthSession _validSession() => AuthSession(
      accessToken: 'fake-access-token',
      refreshToken: 'fake-refresh-token',
      expiresAt: (DateTime.now().millisecondsSinceEpoch ~/ 1000) + 3600,
      userId: 'user-1',
      email: 'budi@contoh.com',
      displayName: 'Budi Santoso',
    );

Dio _fakeDio(_FakeZenQuaBackendAdapter adapter) {
  final Dio dio = Dio(BaseOptions(baseUrl: 'http://localhost:3001/api/v1'));
  dio.httpClientAdapter = adapter;
  return dio;
}

/// Bounded frame pump for full-app tests where root UnderwaterBackdrop ticks live at VSync.
Future<void> _pumpUiFrames(WidgetTester tester, {int count = 8}) async {
  for (int i = 0; i < count; i++) {
    await tester.pump(const Duration(milliseconds: 50));
  }
}

void main() {
  testWidgets('Screen 1 Welcome renders, toggles Hemat Baterai, and opens Help Efisiensi & AI',
      (WidgetTester tester) async {
    final _FakeDevicePrefsStore prefs = _FakeDevicePrefsStore(powerSaver: false);
    final _FakeZenQuaBackendAdapter adapter = _FakeZenQuaBackendAdapter();

    tester.view.physicalSize = const Size(390, 844);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          sessionStorageProvider.overrideWithValue(_FakeSessionStorage()),
          devicePrefsStoreProvider.overrideWithValue(prefs),
          apiDioProvider.overrideWithValue(_fakeDio(adapter)),
        ],
        child: const ZenQuaApp(platformOverride: TargetPlatform.android),
      ),
    );
    // Underwater shader ticks while Hemat Baterai is off; pump frames explicitly before toggling
    await tester.pump(const Duration(milliseconds: 120));
    await tester.pump(const Duration(milliseconds: 120));

    expect(find.text('ZenQua'), findsWidgets);
    expect(find.text('Data contoh'), findsOneWidget);
    expect(find.text('Hemat Baterai'), findsOneWidget);

    await tester.tap(find.text('Hemat Baterai'));
    // Once Hemat Baterai is active, the underwater animation pauses so pumpAndSettle completes!
    await tester.pumpAndSettle();

    expect(find.text('Hemat Baterai: Aktif'), findsOneWidget);
    expect(prefs.powerSaver, isTrue);

    // Navigate to public Screen 18 Help & verify approved Efisiensi & AI panel (DEC-023)
    const String helpCta = 'Pelajari Panduan & Efisiensi & AI';
    await tester.scrollUntilVisible(
      find.text(helpCta),
      200,
      scrollable: find.byType(Scrollable).first,
    );
    await tester.tap(find.text(helpCta));
    await tester.pumpAndSettle();

    await tester.scrollUntilVisible(
      find.text('Efisiensi & AI'),
      300,
      scrollable: find.byType(Scrollable).first,
    );
    expect(find.text('Efisiensi & AI'), findsOneWidget);
    expect(find.textContaining('kWh'), findsNothing);
    expect(find.textContaining('CO2'), findsNothing);
  });

  testWidgets('Android phone shell uses Material 3 NavigationBar + contextual FAB + scales at 1.3x',
      (WidgetTester tester) async {
    final _FakeZenQuaBackendAdapter adapter = _FakeZenQuaBackendAdapter();

    tester.view.physicalSize = const Size(390, 844);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          sessionStorageProvider.overrideWithValue(_FakeSessionStorage(_validSession())),
          devicePrefsStoreProvider.overrideWithValue(_FakeDevicePrefsStore(activeHouseholdId: 'hh-1')),
          apiDioProvider.overrideWithValue(_fakeDio(adapter)),
        ],
        child: const MediaQuery(
          data: MediaQueryData(
            size: Size(390, 844),
            textScaler: TextScaler.linear(1.3),
          ),
          child: ZenQuaApp(platformOverride: TargetPlatform.android),
        ),
      ),
    );
    await _pumpUiFrames(tester);

    expect(find.byType(UnderwaterBackdrop), findsOneWidget);
    expect(find.byType(NavigationBar), findsOneWidget);
    expect(find.byType(CupertinoTabBar), findsNothing);
    expect(find.byType(FloatingActionButton), findsOneWidget);
    expect(find.text('Catat Meteran'), findsWidgets);
    expect(find.text('6.340 L'), findsOneWidget);
    expect(find.text('Perkiraan Bulan Ini'), findsOneWidget);

    await tester.scrollUntilVisible(
      find.text('Pemantauan Aktif'),
      260,
      scrollable: find.byType(Scrollable).first,
    );
    expect(find.text('Pemantauan Aktif'), findsOneWidget);
    await tester.scrollUntilVisible(
      find.text('Pola normal: 3 dari 7 catatan'),
      200,
      scrollable: find.byType(Scrollable).first,
    );
    expect(find.text('Pola normal: 3 dari 7 catatan'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets('iOS phone shell uses native CupertinoTabBar without Android FAB',
      (WidgetTester tester) async {
    final _FakeZenQuaBackendAdapter adapter = _FakeZenQuaBackendAdapter();

    tester.view.physicalSize = const Size(390, 844);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          sessionStorageProvider.overrideWithValue(_FakeSessionStorage(_validSession())),
          devicePrefsStoreProvider.overrideWithValue(_FakeDevicePrefsStore(activeHouseholdId: 'hh-1')),
          apiDioProvider.overrideWithValue(_fakeDio(adapter)),
        ],
        child: const ZenQuaApp(platformOverride: TargetPlatform.iOS),
      ),
    );
    await _pumpUiFrames(tester);

    expect(find.byType(UnderwaterBackdrop), findsOneWidget);
    expect(find.byType(CupertinoTabBar), findsOneWidget);
    expect(find.byType(NavigationBar), findsNothing);
    expect(find.byType(FloatingActionButton), findsNothing);
    expect(find.byIcon(CupertinoIcons.add_circled_solid), findsOneWidget);

    // Switch to Tab 4 Tirta AI and verify live Phase 6B chat UI, quota pill & privacy notice
    await tester.tap(find.text('Tirta AI'));
    await _pumpUiFrames(tester);
    expect(find.text('Tanya Tirta AI'), findsOneWidget);
    expect(find.text(CopyCatalog.t('ai.privacyNotice')), findsOneWidget);
    expect(find.text('Kuota AI hari ini: 29/30'), findsOneWidget);

    await tester.tap(find.text('Kenapa pemakaian air minggu ini lebih tinggi dari biasanya?'));
    await _pumpUiFrames(tester);
    expect(
      find.text('Pemakaian Anda 740 L/hari lebih tinggi dari kebiasaan normal 420 L/hari.'),
      findsOneWidget,
    );
  });

  testWidgets('Tablet width (>= 600dp) adapts cleanly to Material 3 NavigationRail',
      (WidgetTester tester) async {
    final _FakeZenQuaBackendAdapter adapter = _FakeZenQuaBackendAdapter();

    tester.view.physicalSize = const Size(840, 1024);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          sessionStorageProvider.overrideWithValue(_FakeSessionStorage(_validSession())),
          devicePrefsStoreProvider.overrideWithValue(_FakeDevicePrefsStore(activeHouseholdId: 'hh-1')),
          apiDioProvider.overrideWithValue(_fakeDio(adapter)),
        ],
        child: const ZenQuaApp(platformOverride: TargetPlatform.android),
      ),
    );
    await _pumpUiFrames(tester);

    expect(find.byType(UnderwaterBackdrop), findsOneWidget);
    expect(find.byType(NavigationRail), findsOneWidget);
    expect(find.byType(NavigationBar), findsNothing);
  });

  testWidgets('Screen 9 AddReading triggers adaptive Reset confirmation on 422',
      (WidgetTester tester) async {
    final _FakeZenQuaBackendAdapter adapter = _FakeZenQuaBackendAdapter();

    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          sessionStorageProvider.overrideWithValue(_FakeSessionStorage(_validSession())),
          devicePrefsStoreProvider.overrideWithValue(_FakeDevicePrefsStore(activeHouseholdId: 'hh-1')),
          apiDioProvider.overrideWithValue(_fakeDio(adapter)),
        ],
        child: MaterialApp(
          theme: ThemeData(platform: TargetPlatform.android),
          home: const AddReadingScreen(),
        ),
      ),
    );
    await tester.pumpAndSettle();

    // Enter a reading lower than 125.450 m³
    await tester.enterText(find.byType(TextField).first, '10');
    await tester.pumpAndSettle();
    expect(find.textContaining('10.000 L'), findsOneWidget);

    await tester.tap(find.text('Simpan Catatan'));
    await tester.pumpAndSettle();

    // Adaptive confirmation dialog appears for Meteran Baru / Kembali ke Nol
    expect(find.text('Meteran Baru / Kembali ke Nol'), findsOneWidget);
    await tester.tap(find.text('Konfirmasi Meteran Baru'));
    await tester.pumpAndSettle();

    expect(adapter.resetConfirmReceived, isTrue);
  });

  testWidgets('Screen 13 Alerts uses non-diagnostic copy and expands comparison evidence',
      (WidgetTester tester) async {
    final _FakeZenQuaBackendAdapter adapter = _FakeZenQuaBackendAdapter();

    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          sessionStorageProvider.overrideWithValue(_FakeSessionStorage(_validSession())),
          devicePrefsStoreProvider.overrideWithValue(_FakeDevicePrefsStore(activeHouseholdId: 'hh-1')),
          apiDioProvider.overrideWithValue(_fakeDio(adapter)),
        ],
        child: const MaterialApp(home: AlertsScreen()),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('Pemakaian Lebih Tinggi dari Biasanya'), findsOneWidget);
    expect(find.text('Pemakaian tidak biasa (kemungkinan anomali)'), findsOneWidget);
    expect(find.textContaining('pipa bocor terdeteksi'), findsNothing);

    await tester.tap(find.text('Rincian Perbandingan'));
    await tester.pumpAndSettle();
    expect(find.textContaining('740 L/hari'), findsWidgets);
    expect(find.textContaining('420 L/hari'), findsWidgets);
  });

  testWidgets('Screen 16 Household Settings enforces OWNER vs MEMBER RBAC and [DEMO MODE] label',
      (WidgetTester tester) async {
    // 1. OWNER flow: sees [DEMO MODE — Email Not Sent], creates & revokes invite (clears one-time card)
    final _FakeZenQuaBackendAdapter ownerAdapter = _FakeZenQuaBackendAdapter(role: 'OWNER');
    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          sessionStorageProvider.overrideWithValue(_FakeSessionStorage(_validSession())),
          devicePrefsStoreProvider.overrideWithValue(_FakeDevicePrefsStore(activeHouseholdId: 'hh-1')),
          apiDioProvider.overrideWithValue(_fakeDio(ownerAdapter)),
        ],
        child: const MaterialApp(home: HouseholdSettingsScreen()),
      ),
    );
    await tester.pumpAndSettle();

    final Finder hhScroll = find.byType(Scrollable).first;
    await tester.scrollUntilVisible(
      find.text('[DEMO MODE — Email Not Sent]'),
      300,
      scrollable: hhScroll,
    );
    expect(find.text('[DEMO MODE — Email Not Sent]'), findsOneWidget);

    await tester.scrollUntilVisible(
      find.text('Buat Kode Undangan'),
      200,
      scrollable: hhScroll,
    );
    await tester.ensureVisible(find.text('Buat Kode Undangan'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Buat Kode Undangan'));
    await tester.pumpAndSettle();
    expect(find.text('Kode Undangan Sekali Tampil'), findsOneWidget);
    expect(find.text('ZENQUA-DEMO-TOKEN-1'), findsOneWidget);

    await tester.scrollUntilVisible(
      find.text('Batalkan'),
      200,
      scrollable: hhScroll,
    );
    await tester.ensureVisible(find.text('Batalkan'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Batalkan'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Batalkan Undangan'));
    await tester.pumpAndSettle();
    expect(find.text('Kode Undangan Sekali Tampil'), findsNothing);

    // 2. MEMBER flow (fresh ProviderScope via distinct Key): sees owner-only notice and NO invite creation UI
    final _FakeZenQuaBackendAdapter memberAdapter = _FakeZenQuaBackendAdapter(role: 'MEMBER');
    await tester.pumpWidget(
      ProviderScope(
        key: const ValueKey<String>('member-settings-scope'),
        overrides: [
          sessionStorageProvider.overrideWithValue(_FakeSessionStorage(_validSession())),
          devicePrefsStoreProvider.overrideWithValue(_FakeDevicePrefsStore(activeHouseholdId: 'hh-1')),
          apiDioProvider.overrideWithValue(_fakeDio(memberAdapter)),
        ],
        child: const MaterialApp(home: HouseholdSettingsScreen()),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('Pengaturan ini hanya bisa diubah oleh Pemilik Rumah.'), findsOneWidget);
    expect(find.text('Buat Kode Undangan'), findsNothing);
  });

  testWidgets('Phase 7 A11y: ProfileSettings SwitchListTile, MeterForm radio semantics, and 2.0x text scaling zero overflow',
      (WidgetTester tester) async {
    final _FakeZenQuaBackendAdapter adapter = _FakeZenQuaBackendAdapter();

    tester.view.physicalSize = const Size(390, 844);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    // 1. ProfileSettings uses merged SwitchListTile.adaptive & survives 2.0x text scaling
    await tester.pumpWidget(
      ProviderScope(
        key: const ValueKey<String>('p7-profile-2x'),
        overrides: [
          sessionStorageProvider.overrideWithValue(_FakeSessionStorage(_validSession())),
          devicePrefsStoreProvider.overrideWithValue(_FakeDevicePrefsStore(activeHouseholdId: 'hh-1')),
          apiDioProvider.overrideWithValue(_fakeDio(adapter)),
        ],
        child: const MaterialApp(
          home: MediaQuery(
            data: MediaQueryData(size: Size(390, 844), textScaler: TextScaler.linear(2.0)),
            child: ProfileSettingsScreen(),
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();
    expect(find.byType(SwitchListTile), findsOneWidget);
    expect(tester.takeException(), isNull);

    // 2. GoalsScreen & HelpScreen survive 2.0x text scaling with zero RenderFlex overflow
    await tester.pumpWidget(
      ProviderScope(
        key: const ValueKey<String>('p7-goals-2x'),
        overrides: [
          sessionStorageProvider.overrideWithValue(_FakeSessionStorage(_validSession())),
          devicePrefsStoreProvider.overrideWithValue(_FakeDevicePrefsStore(activeHouseholdId: 'hh-1')),
          apiDioProvider.overrideWithValue(_fakeDio(adapter)),
        ],
        child: const MaterialApp(
          home: MediaQuery(
            data: MediaQueryData(size: Size(390, 844), textScaler: TextScaler.linear(2.0)),
            child: GoalsScreen(),
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text('Target Harian Aktif'), findsOneWidget);
    expect(tester.takeException(), isNull);

    await tester.pumpWidget(
      ProviderScope(
        key: const ValueKey<String>('p7-help-2x'),
        overrides: [
          sessionStorageProvider.overrideWithValue(_FakeSessionStorage(_validSession())),
          devicePrefsStoreProvider.overrideWithValue(_FakeDevicePrefsStore(activeHouseholdId: 'hh-1')),
          apiDioProvider.overrideWithValue(_fakeDio(adapter)),
        ],
        child: const MaterialApp(
          home: MediaQuery(
            data: MediaQueryData(size: Size(390, 844), textScaler: TextScaler.linear(2.0)),
            child: HelpScreen(),
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();
    expect(tester.takeException(), isNull);

    // 3. MeterFormScreen exposes mutually-exclusive radio Semantics on role choice cards
    final SemanticsHandle semHandle = tester.ensureSemantics();
    await tester.pumpWidget(
      ProviderScope(
        key: const ValueKey<String>('p7-meter-form'),
        overrides: [
          sessionStorageProvider.overrideWithValue(_FakeSessionStorage(_validSession())),
          devicePrefsStoreProvider.overrideWithValue(_FakeDevicePrefsStore(activeHouseholdId: 'hh-1')),
          apiDioProvider.overrideWithValue(_fakeDio(adapter)),
        ],
        child: const MaterialApp(home: MeterFormScreen()),
      ),
    );
    await tester.pumpAndSettle();
    expect(
      find.bySemanticsLabel(RegExp('Meteran Utama')),
      findsWidgets,
    );
    semHandle.dispose();
    expect(tester.takeException(), isNull);
  });
}
