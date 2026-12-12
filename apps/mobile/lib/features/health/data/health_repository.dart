import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:zenqua_mobile/core/network/api_client.dart';

@immutable
class ApiHealthStatus {
  const ApiHealthStatus({
    required this.status,
    required this.service,
    required this.version,
    required this.environment,
    required this.requestId,
  });

  final String status;
  final String service;
  final String version;
  final String environment;
  final String requestId;

  factory ApiHealthStatus.fromJson(Map<String, dynamic> json) {
    return ApiHealthStatus(
      status: json['status']?.toString() ?? 'unknown',
      service: json['service']?.toString() ?? 'unknown',
      version: json['version']?.toString() ?? '0.0.0',
      environment: json['environment']?.toString() ?? 'local',
      requestId: json['requestId']?.toString() ?? '',
    );
  }
}

class HealthRepository {
  const HealthRepository(this._dio);

  final Dio _dio;

  Future<ApiHealthStatus> checkLiveness() async {
    final Response<Map<String, dynamic>> response =
        await _dio.get<Map<String, dynamic>>('/health');
    final Map<String, dynamic>? body = response.data;
    if (body == null) {
      throw const FormatException('Empty health response body');
    }
    return ApiHealthStatus.fromJson(body);
  }
}

final Provider<HealthRepository> healthRepositoryProvider =
    Provider<HealthRepository>((Ref ref) {
  final Dio dio = ref.watch(apiDioProvider);
  return HealthRepository(dio);
});
