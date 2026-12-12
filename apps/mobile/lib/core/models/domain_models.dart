import 'package:flutter/foundation.dart';

Map<String, dynamic> _asMap(Object? value) {
  if (value is Map<String, dynamic>) return value;
  if (value is Map) return Map<String, dynamic>.from(value);
  return <String, dynamic>{};
}

List<dynamic> _asList(Object? value) {
  return value is List<dynamic> ? value : <dynamic>[];
}

double? _asDouble(Object? value) {
  if (value == null) return null;
  if (value is num) return value.toDouble();
  return double.tryParse(value.toString());
}

int _asInt(Object? value, [int fallback = 0]) {
  if (value is int) return value;
  if (value is num) return value.toInt();
  return int.tryParse(value?.toString() ?? '') ?? fallback;
}

@immutable
class PaginationMeta {
  const PaginationMeta({
    required this.page,
    required this.pageSize,
    required this.totalItems,
    required this.totalPages,
  });

  final int page;
  final int pageSize;
  final int totalItems;
  final int totalPages;

  factory PaginationMeta.fromJson(Map<String, dynamic> json) => PaginationMeta(
        page: _asInt(json['page'], 1),
        pageSize: _asInt(json['pageSize'], 20),
        totalItems: _asInt(json['totalItems']),
        totalPages: _asInt(json['totalPages'], 1),
      );
}

@immutable
class UserProfile {
  const UserProfile({
    required this.userId,
    required this.displayName,
    required this.preferredUnit,
  });

  final String userId;
  final String displayName;
  final String preferredUnit;

  factory UserProfile.fromJson(Map<String, dynamic> json) => UserProfile(
        userId: (json['userId'] ?? '').toString(),
        displayName: (json['displayName'] ?? 'Pengguna ZenQua').toString(),
        preferredUnit: (json['preferredUnit'] ?? 'LITER').toString(),
      );
}

@immutable
class UserHouseholdSummary {
  const UserHouseholdSummary({
    required this.membershipId,
    required this.householdId,
    required this.name,
    required this.timezone,
    required this.role,
    required this.joinedAt,
  });

  final String membershipId;
  final String householdId;
  final String name;
  final String timezone;
  final String role;
  final String joinedAt;

  bool get isOwner => role == 'OWNER';

  factory UserHouseholdSummary.fromJson(Map<String, dynamic> json) => UserHouseholdSummary(
        membershipId: (json['membershipId'] ?? '').toString(),
        householdId: (json['householdId'] ?? json['id'] ?? '').toString(),
        name: (json['name'] ?? '').toString(),
        timezone: (json['timezone'] ?? 'Asia/Jakarta').toString(),
        role: (json['role'] ?? 'MEMBER').toString(),
        joinedAt: (json['joinedAt'] ?? '').toString(),
      );
}

@immutable
class MeResponse {
  const MeResponse({required this.profile, required this.households});

  final UserProfile profile;
  final List<UserHouseholdSummary> households;

  factory MeResponse.fromJson(Map<String, dynamic> json) => MeResponse(
        profile: UserProfile.fromJson(_asMap(json['profile'])),
        households: _asList(json['households'])
            .map((Object? e) => UserHouseholdSummary.fromJson(_asMap(e)))
            .toList(),
      );
}

@immutable
class HouseholdDetail {
  const HouseholdDetail({
    required this.id,
    required this.name,
    required this.timezone,
    required this.role,
  });

  final String id;
  final String name;
  final String timezone;
  final String role;

  bool get isOwner => role == 'OWNER';

  factory HouseholdDetail.fromJson(Map<String, dynamic> json) => HouseholdDetail(
        id: (json['id'] ?? '').toString(),
        name: (json['name'] ?? '').toString(),
        timezone: (json['timezone'] ?? 'Asia/Jakarta').toString(),
        role: (json['role'] ?? 'MEMBER').toString(),
      );
}

@immutable
class HouseholdMemberItem {
  const HouseholdMemberItem({
    required this.membershipId,
    required this.userId,
    required this.displayName,
    required this.role,
    required this.joinedAt,
  });

  final String membershipId;
  final String userId;
  final String displayName;
  final String role;
  final String joinedAt;

  factory HouseholdMemberItem.fromJson(Map<String, dynamic> json) => HouseholdMemberItem(
        membershipId: (json['membershipId'] ?? json['id'] ?? '').toString(),
        userId: (json['userId'] ?? '').toString(),
        displayName: (json['displayName'] ?? 'Anggota Keluarga').toString(),
        role: (json['role'] ?? 'MEMBER').toString(),
        joinedAt: (json['joinedAt'] ?? '').toString(),
      );
}

@immutable
class HouseholdInvitationItem {
  const HouseholdInvitationItem({
    required this.id,
    required this.invitedEmail,
    required this.role,
    required this.status,
    required this.expiresAt,
  });

  final String id;
  final String? invitedEmail;
  final String role;
  final String status;
  final String expiresAt;

  factory HouseholdInvitationItem.fromJson(Map<String, dynamic> json) => HouseholdInvitationItem(
        id: (json['id'] ?? '').toString(),
        invitedEmail: json['invitedEmail']?.toString(),
        role: (json['role'] ?? 'MEMBER').toString(),
        status: (json['status'] ?? 'PENDING').toString(),
        expiresAt: (json['expiresAt'] ?? '').toString(),
      );
}

@immutable
class InvitationsListResponse {
  const InvitationsListResponse({
    required this.data,
    required this.demoMode,
    this.deliveryNotice,
  });

  final List<HouseholdInvitationItem> data;
  final bool demoMode;
  final String? deliveryNotice;

  factory InvitationsListResponse.fromJson(Map<String, dynamic> json) => InvitationsListResponse(
        data: _asList(json['data'])
            .map((Object? e) => HouseholdInvitationItem.fromJson(_asMap(e)))
            .toList(),
        demoMode: json['demoMode'] == true,
        deliveryNotice: json['deliveryNotice']?.toString(),
      );
}

@immutable
class CreateInvitationResponse {
  const CreateInvitationResponse({
    required this.invitation,
    required this.inviteToken,
    required this.demoMode,
    this.deliveryNotice,
  });

  final HouseholdInvitationItem invitation;
  final String inviteToken;
  final bool demoMode;
  final String? deliveryNotice;

  factory CreateInvitationResponse.fromJson(Map<String, dynamic> json) => CreateInvitationResponse(
        invitation: HouseholdInvitationItem.fromJson(_asMap(json['invitation'])),
        inviteToken: (json['inviteToken'] ?? '').toString(),
        demoMode: json['demoMode'] == true,
        deliveryNotice: json['deliveryNotice']?.toString(),
      );
}

@immutable
class LatestReadingSummary {
  const LatestReadingSummary({
    required this.id,
    required this.recordedAt,
    required this.rawValue,
    required this.rawUnit,
    required this.canonicalLiters,
    required this.qualityStatus,
  });

  final String id;
  final String recordedAt;
  final String rawValue;
  final String rawUnit;
  final String canonicalLiters;
  final String qualityStatus;

  factory LatestReadingSummary.fromJson(Map<String, dynamic> json) => LatestReadingSummary(
        id: (json['id'] ?? '').toString(),
        recordedAt: (json['recordedAt'] ?? '').toString(),
        rawValue: (json['rawValue'] ?? '0').toString(),
        rawUnit: (json['rawUnit'] ?? 'CUBIC_METER').toString(),
        canonicalLiters: (json['canonicalLiters'] ?? '0').toString(),
        qualityStatus: (json['qualityStatus'] ?? 'VALID').toString(),
      );
}

@immutable
class WaterMeterItem {
  const WaterMeterItem({
    required this.id,
    required this.householdId,
    required this.name,
    this.locationLabel,
    required this.sourceUnit,
    required this.contributesToHouseholdTotal,
    required this.isActive,
    this.readingsCount = 0,
    this.latestReading,
  });

  final String id;
  final String householdId;
  final String name;
  final String? locationLabel;
  final String sourceUnit;
  final bool contributesToHouseholdTotal;
  final bool isActive;
  final int readingsCount;
  final LatestReadingSummary? latestReading;

  factory WaterMeterItem.fromJson(Map<String, dynamic> json) => WaterMeterItem(
        id: (json['id'] ?? '').toString(),
        householdId: (json['householdId'] ?? '').toString(),
        name: (json['name'] ?? '').toString(),
        locationLabel: json['locationLabel']?.toString(),
        sourceUnit: (json['sourceUnit'] ?? 'CUBIC_METER').toString(),
        contributesToHouseholdTotal: json['contributesToHouseholdTotal'] != false,
        isActive: json['isActive'] != false,
        readingsCount: _asInt(json['readingsCount']),
        latestReading: json['latestReading'] != null
            ? LatestReadingSummary.fromJson(_asMap(json['latestReading']))
            : null,
      );
}

@immutable
class MeterReadingItem {
  const MeterReadingItem({
    required this.id,
    required this.waterMeterId,
    required this.recordedAt,
    required this.rawValue,
    required this.rawUnit,
    required this.canonicalLiters,
    required this.qualityStatus,
    this.notes,
    required this.recordedByUserId,
  });

  final String id;
  final String waterMeterId;
  final String recordedAt;
  final String rawValue;
  final String rawUnit;
  final String canonicalLiters;
  final String qualityStatus;
  final String? notes;
  final String recordedByUserId;

  factory MeterReadingItem.fromJson(Map<String, dynamic> json) => MeterReadingItem(
        id: (json['id'] ?? '').toString(),
        waterMeterId: (json['waterMeterId'] ?? '').toString(),
        recordedAt: (json['recordedAt'] ?? '').toString(),
        rawValue: (json['rawValue'] ?? '0').toString(),
        rawUnit: (json['rawUnit'] ?? 'CUBIC_METER').toString(),
        canonicalLiters: (json['canonicalLiters'] ?? '0').toString(),
        qualityStatus: (json['qualityStatus'] ?? 'VALID').toString(),
        notes: json['notes']?.toString(),
        recordedByUserId: (json['recordedByUserId'] ?? '').toString(),
      );
}

@immutable
class AnomalyEvidenceSnapshot {
  const AnomalyEvidenceSnapshot({
    required this.meterName,
    required this.intervalStartAt,
    required this.intervalEndAt,
    required this.deltaLiters,
    required this.actualRateLitersPerDay,
    required this.baselineMedianLitersPerDay,
    required this.baselineIntervalCount,
    required this.relativeRatio,
    required this.absoluteDeltaLitersPerDay,
    required this.triggerReason,
  });

  final String meterName;
  final String intervalStartAt;
  final String intervalEndAt;
  final String deltaLiters;
  final double actualRateLitersPerDay;
  final double baselineMedianLitersPerDay;
  final int baselineIntervalCount;
  final double relativeRatio;
  final double absoluteDeltaLitersPerDay;
  final String triggerReason;

  factory AnomalyEvidenceSnapshot.fromJson(Map<String, dynamic> json) => AnomalyEvidenceSnapshot(
        meterName: (json['meterName'] ?? '').toString(),
        intervalStartAt: (json['intervalStartAt'] ?? '').toString(),
        intervalEndAt: (json['intervalEndAt'] ?? '').toString(),
        deltaLiters: (json['deltaLiters'] ?? '0').toString(),
        actualRateLitersPerDay: _asDouble(json['actualRateLitersPerDay']) ?? 0,
        baselineMedianLitersPerDay: _asDouble(json['baselineMedianLitersPerDay']) ?? 0,
        baselineIntervalCount: _asInt(json['baselineIntervalCount']),
        relativeRatio: _asDouble(json['relativeRatio']) ?? 0,
        absoluteDeltaLitersPerDay: _asDouble(json['absoluteDeltaLitersPerDay']) ?? 0,
        triggerReason: (json['triggerReason'] ?? '').toString(),
      );
}

@immutable
class CreateReadingResponse {
  const CreateReadingResponse({
    required this.reading,
    required this.baselineStatus,
    required this.baselineLabel,
    this.triggeredAlertTitle,
    this.triggeredAlertMessage,
  });

  final MeterReadingItem reading;
  final String baselineStatus;
  final String baselineLabel;
  final String? triggeredAlertTitle;
  final String? triggeredAlertMessage;

  factory CreateReadingResponse.fromJson(Map<String, dynamic> json) {
    final Map<String, dynamic> eval = _asMap(json['anomalyEvaluation']);
    final Map<String, dynamic> alert = _asMap(json['triggeredAlert']);
    return CreateReadingResponse(
      reading: MeterReadingItem.fromJson(_asMap(json['reading'])),
      baselineStatus: (eval['anomalyBaselineStatus'] ?? 'INSUFFICIENT_BASELINE').toString(),
      baselineLabel: (eval['label'] ?? '').toString(),
      triggeredAlertTitle: json['triggeredAlert'] != null ? alert['title']?.toString() : null,
      triggeredAlertMessage: json['triggeredAlert'] != null ? alert['message']?.toString() : null,
    );
  }
}

@immutable
class ConsumptionGoalItem {
  const ConsumptionGoalItem({
    required this.id,
    required this.targetLitersPerDay,
    required this.effectiveFrom,
  });

  final String id;
  final String targetLitersPerDay;
  final String effectiveFrom;

  factory ConsumptionGoalItem.fromJson(Map<String, dynamic> json) => ConsumptionGoalItem(
        id: (json['id'] ?? '').toString(),
        targetLitersPerDay: (json['targetLitersPerDay'] ?? '0').toString(),
        effectiveFrom: (json['effectiveFrom'] ?? '').toString(),
      );
}

@immutable
class GoalsListResponse {
  const GoalsListResponse({
    required this.householdTimezone,
    this.activeGoal,
    required this.history,
  });

  final String householdTimezone;
  final ConsumptionGoalItem? activeGoal;
  final List<ConsumptionGoalItem> history;

  factory GoalsListResponse.fromJson(Map<String, dynamic> json) => GoalsListResponse(
        householdTimezone: (json['householdTimezone'] ?? 'Asia/Jakarta').toString(),
        activeGoal: json['activeGoal'] != null
            ? ConsumptionGoalItem.fromJson(_asMap(json['activeGoal']))
            : null,
        history: _asList(json['history'])
            .map((Object? e) => ConsumptionGoalItem.fromJson(_asMap(e)))
            .toList(),
      );
}

@immutable
class AuditLogItem {
  const AuditLogItem({
    required this.id,
    required this.action,
    required this.entityType,
    required this.createdAt,
  });

  final String id;
  final String action;
  final String entityType;
  final String createdAt;

  factory AuditLogItem.fromJson(Map<String, dynamic> json) => AuditLogItem(
        id: (json['id'] ?? '').toString(),
        action: (json['action'] ?? '').toString(),
        entityType: (json['entityType'] ?? '').toString(),
        createdAt: (json['createdAt'] ?? '').toString(),
      );
}

@immutable
class DailySeriesBucket {
  const DailySeriesBucket({
    required this.date,
    required this.liters,
    this.targetLiters,
    required this.measurementKind,
    this.measurementLabel,
  });

  final String date;
  final String liters;
  final String? targetLiters;
  final String measurementKind;
  final String? measurementLabel;

  factory DailySeriesBucket.fromJson(Map<String, dynamic> json) => DailySeriesBucket(
        date: (json['date'] ?? '').toString(),
        liters: (json['liters'] ?? '0').toString(),
        targetLiters: json['targetLiters']?.toString(),
        measurementKind: (json['measurementKind'] ?? 'NONE').toString(),
        measurementLabel: json['measurementLabel']?.toString(),
      );
}

@immutable
class MeterBreakdownRow {
  const MeterBreakdownRow({
    required this.waterMeterId,
    required this.meterName,
    this.locationLabel,
    required this.contributesToHouseholdTotal,
    required this.meterRoleLabel,
    required this.totalLiters,
    this.dailyAverageLiters,
    required this.measurementKind,
    this.measurementLabel,
  });

  final String waterMeterId;
  final String meterName;
  final String? locationLabel;
  final bool contributesToHouseholdTotal;
  final String meterRoleLabel;
  final String totalLiters;
  final String? dailyAverageLiters;
  final String measurementKind;
  final String? measurementLabel;

  factory MeterBreakdownRow.fromJson(Map<String, dynamic> json) => MeterBreakdownRow(
        waterMeterId: (json['waterMeterId'] ?? '').toString(),
        meterName: (json['meterName'] ?? '').toString(),
        locationLabel: json['locationLabel']?.toString(),
        contributesToHouseholdTotal: json['contributesToHouseholdTotal'] != false,
        meterRoleLabel: (json['meterRoleLabel'] ?? 'Meteran Utama').toString(),
        totalLiters: (json['totalLiters'] ?? '0').toString(),
        dailyAverageLiters: json['dailyAverageLiters']?.toString(),
        measurementKind: (json['measurementKind'] ?? 'NONE').toString(),
        measurementLabel: json['measurementLabel']?.toString(),
      );
}

@immutable
class PriorPeriodComparison {
  const PriorPeriodComparison({
    required this.status,
    this.previousTotalLiters,
    this.deltaPercent,
  });

  final String status;
  final String? previousTotalLiters;
  final double? deltaPercent;

  factory PriorPeriodComparison.fromJson(Map<String, dynamic> json) => PriorPeriodComparison(
        status: (json['status'] ?? 'INSUFFICIENT_PRIOR_DATA').toString(),
        previousTotalLiters: json['previousTotalLiters']?.toString(),
        deltaPercent: _asDouble(json['deltaPercent']),
      );
}

@immutable
class HouseholdAnalyticsResult {
  const HouseholdAnalyticsResult({
    required this.timezone,
    required this.fromDate,
    required this.toDate,
    required this.periodDays,
    required this.contributingMetersCount,
    required this.excludedSubMetersCount,
    required this.totalLiters,
    this.dailyAverageLiters,
    required this.dataMeasurementKind,
    this.dataMeasurementLabel,
    this.activeTargetLitersPerDay,
    required this.targetStatus,
    required this.priorPeriodComparison,
    required this.series,
    required this.perMeterBreakdown,
    this.lastReadingAt,
  });

  final String timezone;
  final String fromDate;
  final String toDate;
  final int periodDays;
  final int contributingMetersCount;
  final int excludedSubMetersCount;
  final String totalLiters;
  final String? dailyAverageLiters;
  final String dataMeasurementKind;
  final String? dataMeasurementLabel;
  final String? activeTargetLitersPerDay;
  final String targetStatus;
  final PriorPeriodComparison priorPeriodComparison;
  final List<DailySeriesBucket> series;
  final List<MeterBreakdownRow> perMeterBreakdown;
  final String? lastReadingAt;

  factory HouseholdAnalyticsResult.fromJson(Map<String, dynamic> json) =>
      HouseholdAnalyticsResult(
        timezone: (json['timezone'] ?? 'Asia/Jakarta').toString(),
        fromDate: (json['fromDate'] ?? '').toString(),
        toDate: (json['toDate'] ?? '').toString(),
        periodDays: _asInt(json['periodDays']),
        contributingMetersCount: _asInt(json['contributingMetersCount']),
        excludedSubMetersCount: _asInt(json['excludedSubMetersCount']),
        totalLiters: (json['totalLiters'] ?? '0').toString(),
        dailyAverageLiters: json['dailyAverageLiters']?.toString(),
        dataMeasurementKind: (json['dataMeasurementKind'] ?? 'NONE').toString(),
        dataMeasurementLabel: json['dataMeasurementLabel']?.toString(),
        activeTargetLitersPerDay: json['activeTargetLitersPerDay']?.toString(),
        targetStatus: (json['targetStatus'] ?? 'NO_TARGET').toString(),
        priorPeriodComparison: PriorPeriodComparison.fromJson(
          _asMap(json['priorPeriodComparison']),
        ),
        series: _asList(json['series'])
            .map((Object? e) => DailySeriesBucket.fromJson(_asMap(e)))
            .toList(),
        perMeterBreakdown: _asList(json['perMeterBreakdown'])
            .map((Object? e) => MeterBreakdownRow.fromJson(_asMap(e)))
            .toList(),
        lastReadingAt: json['lastReadingAt']?.toString(),
      );
}

@immutable
class ForecastResult {
  const ForecastResult({
    required this.forecastSufficiencyStatus,
    this.projectedTotalLiters,
    required this.label,
    required this.coverageNote,
  });

  final String forecastSufficiencyStatus;
  final String? projectedTotalLiters;
  final String label;
  final String coverageNote;

  factory ForecastResult.fromJson(Map<String, dynamic> json) => ForecastResult(
        forecastSufficiencyStatus:
            (json['forecastSufficiencyStatus'] ?? 'INSUFFICIENT').toString(),
        projectedTotalLiters: json['projectedTotalLiters']?.toString(),
        label: (json['label'] ?? 'Perkiraan Belum Tersedia').toString(),
        coverageNote: (json['coverageNote'] ?? '').toString(),
      );
}

@immutable
class MeterAnomalyBaseline {
  const MeterAnomalyBaseline({
    required this.waterMeterId,
    required this.meterName,
    required this.contributesToHouseholdTotal,
    required this.meterRoleLabel,
    required this.anomalyBaselineStatus,
    required this.validIntervalsCount,
    required this.requiredIntervals,
    required this.label,
    this.baselineMedianLitersPerDay,
  });

  final String waterMeterId;
  final String meterName;
  final bool contributesToHouseholdTotal;
  final String meterRoleLabel;
  final String anomalyBaselineStatus;
  final int validIntervalsCount;
  final int requiredIntervals;
  final String label;
  final double? baselineMedianLitersPerDay;

  factory MeterAnomalyBaseline.fromJson(Map<String, dynamic> json) => MeterAnomalyBaseline(
        waterMeterId: (json['waterMeterId'] ?? '').toString(),
        meterName: (json['meterName'] ?? '').toString(),
        contributesToHouseholdTotal: json['contributesToHouseholdTotal'] != false,
        meterRoleLabel: (json['meterRoleLabel'] ?? 'Meteran Utama').toString(),
        anomalyBaselineStatus:
            (json['anomalyBaselineStatus'] ?? 'INSUFFICIENT_BASELINE').toString(),
        validIntervalsCount: _asInt(json['validIntervalsCount']),
        requiredIntervals: _asInt(json['requiredIntervals'], 7),
        label: (json['label'] ?? '').toString(),
        baselineMedianLitersPerDay: _asDouble(json['baselineMedianLitersPerDay']),
      );
}

@immutable
class RecommendationItem {
  const RecommendationItem({
    required this.id,
    required this.priority,
    required this.title,
    required this.summary,
    required this.actionSteps,
    required this.status,
    required this.basisType,
    this.feedback,
  });

  final String id;
  final int priority;
  final String title;
  final String summary;
  final List<String> actionSteps;
  final String status;
  final String basisType;
  final String? feedback;

  factory RecommendationItem.fromJson(Map<String, dynamic> json) {
    final Map<String, dynamic> snap = _asMap(json['evidenceSnapshot']);
    return RecommendationItem(
      id: (json['id'] ?? '').toString(),
      priority: _asInt(json['priority'], 3),
      title: (json['title'] ?? '').toString(),
      summary: (json['summary'] ?? '').toString(),
      actionSteps: _asList(json['actionSteps']).map((Object? e) => e.toString()).toList(),
      status: (json['status'] ?? 'ACTIVE').toString(),
      basisType: (snap['basisType'] ?? snap['basis'] ?? 'GENERAL_GUIDE').toString(),
      feedback: snap['feedback']?.toString(),
    );
  }
}

@immutable
class RecommendationsListResponse {
  const RecommendationsListResponse({
    required this.recommendations,
    required this.cacheHit,
    required this.sourceTag,
  });

  final List<RecommendationItem> recommendations;
  final bool cacheHit;
  final String sourceTag;

  factory RecommendationsListResponse.fromJson(Map<String, dynamic> json) =>
      RecommendationsListResponse(
        recommendations: _asList(json['recommendations'])
            .map((Object? e) => RecommendationItem.fromJson(_asMap(e)))
            .toList(),
        cacheHit: json['cacheHit'] == true,
        sourceTag: (json['sourceTag'] ?? 'Saran praktis (tanpa AI)').toString(),
      );
}

@immutable
class LatestOpenAlertBrief {
  const LatestOpenAlertBrief({
    required this.id,
    required this.meterName,
    required this.title,
    required this.message,
  });

  final String id;
  final String meterName;
  final String title;
  final String message;

  factory LatestOpenAlertBrief.fromJson(Map<String, dynamic> json) => LatestOpenAlertBrief(
        id: (json['id'] ?? '').toString(),
        meterName: (json['meterName'] ?? '').toString(),
        title: (json['title'] ?? '').toString(),
        message: (json['message'] ?? '').toString(),
      );
}

@immutable
class DashboardResponse {
  const DashboardResponse({
    required this.householdName,
    required this.householdTimezone,
    required this.period,
    required this.analytics,
    required this.forecast,
    required this.meterBaselines,
    required this.openAlertsCount,
    this.latestOpenAlert,
    required this.topRecommendations,
  });

  final String householdName;
  final String householdTimezone;
  final String period;
  final HouseholdAnalyticsResult analytics;
  final ForecastResult forecast;
  final List<MeterAnomalyBaseline> meterBaselines;
  final int openAlertsCount;
  final LatestOpenAlertBrief? latestOpenAlert;
  final List<RecommendationItem> topRecommendations;

  factory DashboardResponse.fromJson(Map<String, dynamic> json) {
    final Map<String, dynamic> hh = _asMap(json['household']);
    final Map<String, dynamic> alertSum = _asMap(json['openAlertsSummary']);
    return DashboardResponse(
      householdName: (hh['name'] ?? '').toString(),
      householdTimezone: (hh['timezone'] ?? 'Asia/Jakarta').toString(),
      period: (json['period'] ?? '14d').toString(),
      analytics: HouseholdAnalyticsResult.fromJson(_asMap(json['analytics'])),
      forecast: ForecastResult.fromJson(_asMap(json['forecast'])),
      meterBaselines: _asList(json['meterBaselines'])
          .map((Object? e) => MeterAnomalyBaseline.fromJson(_asMap(e)))
          .toList(),
      openAlertsCount: _asInt(alertSum['openCount']),
      latestOpenAlert: alertSum['latestAlert'] != null
          ? LatestOpenAlertBrief.fromJson(_asMap(alertSum['latestAlert']))
          : null,
      topRecommendations: _asList(json['topRecommendations'])
          .map((Object? e) => RecommendationItem.fromJson(_asMap(e)))
          .toList(),
    );
  }
}

@immutable
class AnalyticsResponse {
  const AnalyticsResponse({
    required this.householdName,
    required this.scope,
    required this.analytics,
    required this.forecast,
    required this.meterBaselines,
  });

  final String householdName;
  final String scope;
  final HouseholdAnalyticsResult analytics;
  final ForecastResult forecast;
  final List<MeterAnomalyBaseline> meterBaselines;

  factory AnalyticsResponse.fromJson(Map<String, dynamic> json) {
    final Map<String, dynamic> hh = _asMap(json['household']);
    return AnalyticsResponse(
      householdName: (hh['name'] ?? '').toString(),
      scope: (json['scope'] ?? 'HOUSEHOLD_CONTRIBUTING').toString(),
      analytics: HouseholdAnalyticsResult.fromJson(_asMap(json['analytics'])),
      forecast: ForecastResult.fromJson(_asMap(json['forecast'])),
      meterBaselines: _asList(json['meterBaselines'])
          .map((Object? e) => MeterAnomalyBaseline.fromJson(_asMap(e)))
          .toList(),
    );
  }
}

@immutable
class AlertItem {
  const AlertItem({
    required this.id,
    required this.meterName,
    required this.severity,
    required this.status,
    required this.title,
    required this.statusLabel,
    required this.message,
    required this.triggeredAt,
    this.evidenceSnapshot,
  });

  final String id;
  final String meterName;
  final String severity;
  final String status;
  final String title;
  final String statusLabel;
  final String message;
  final String triggeredAt;
  final AnomalyEvidenceSnapshot? evidenceSnapshot;

  factory AlertItem.fromJson(Map<String, dynamic> json) => AlertItem(
        id: (json['id'] ?? '').toString(),
        meterName: (json['meterName'] ?? '').toString(),
        severity: (json['severity'] ?? 'MEDIUM').toString(),
        status: (json['status'] ?? 'OPEN').toString(),
        title: (json['title'] ?? '').toString(),
        statusLabel: (json['statusLabel'] ?? 'Pemakaian tidak biasa (kemungkinan anomali)').toString(),
        message: (json['message'] ?? '').toString(),
        triggeredAt: (json['triggeredAt'] ?? '').toString(),
        evidenceSnapshot: json['evidenceSnapshot'] != null
            ? AnomalyEvidenceSnapshot.fromJson(_asMap(json['evidenceSnapshot']))
            : null,
      );
}

@immutable
class AlertsListResponse {
  const AlertsListResponse({
    required this.alerts,
    required this.meterBaselines,
    required this.pagination,
  });

  final List<AlertItem> alerts;
  final List<MeterAnomalyBaseline> meterBaselines;
  final PaginationMeta pagination;

  factory AlertsListResponse.fromJson(Map<String, dynamic> json) => AlertsListResponse(
        alerts: _asList(json['alerts'])
            .map((Object? e) => AlertItem.fromJson(_asMap(e)))
            .toList(),
        meterBaselines: _asList(json['meterBaselines'])
            .map((Object? e) => MeterAnomalyBaseline.fromJson(_asMap(e)))
            .toList(),
        pagination: PaginationMeta.fromJson(_asMap(json['pagination'])),
      );
}

@immutable
class ReportSummaryResponse {
  const ReportSummaryResponse({
    required this.reportTitle,
    required this.generatedAt,
    required this.householdName,
    required this.householdTimezone,
    required this.fromDate,
    required this.toDate,
    required this.periodDays,
    required this.transparencyNotice,
    required this.csvExportAvailable,
    required this.totalLiters,
    this.dailyAverageLiters,
    required this.dataMeasurementLabel,
    required this.forecast,
    required this.perMeterBreakdown,
    required this.totalAlertsInPeriod,
  });

  final String reportTitle;
  final String generatedAt;
  final String householdName;
  final String householdTimezone;
  final String fromDate;
  final String toDate;
  final int periodDays;
  final String transparencyNotice;
  final bool csvExportAvailable;
  final String totalLiters;
  final String? dailyAverageLiters;
  final String dataMeasurementLabel;
  final ForecastResult forecast;
  final List<MeterBreakdownRow> perMeterBreakdown;
  final int totalAlertsInPeriod;

  factory ReportSummaryResponse.fromJson(Map<String, dynamic> json) {
    final Map<String, dynamic> hh = _asMap(json['household']);
    final Map<String, dynamic> period = _asMap(json['period']);
    final Map<String, dynamic> sum = _asMap(json['summary']);
    final Map<String, dynamic> alSum = _asMap(json['alertsSummary']);
    return ReportSummaryResponse(
      reportTitle: (json['reportTitle'] ?? 'Laporan Pemakaian Air').toString(),
      generatedAt: (json['generatedAt'] ?? '').toString(),
      householdName: (hh['name'] ?? '').toString(),
      householdTimezone: (hh['timezone'] ?? 'Asia/Jakarta').toString(),
      fromDate: (period['fromDate'] ?? '').toString(),
      toDate: (period['toDate'] ?? '').toString(),
      periodDays: _asInt(period['periodDays']),
      transparencyNotice: (json['transparencyNotice'] ?? '').toString(),
      csvExportAvailable: json['csvExportAvailable'] != false,
      totalLiters: (sum['totalLiters'] ?? '0').toString(),
      dailyAverageLiters: sum['dailyAverageLiters']?.toString(),
      dataMeasurementLabel: (sum['dataMeasurementLabel'] ?? 'Belum ada data').toString(),
      forecast: ForecastResult.fromJson(_asMap(json['forecast'])),
      perMeterBreakdown: _asList(json['perMeterBreakdown'])
          .map((Object? e) => MeterBreakdownRow.fromJson(_asMap(e)))
          .toList(),
      totalAlertsInPeriod: _asInt(alSum['totalInPeriod']),
    );
  }
}

@immutable
class AiQuotaStatus {
  const AiQuotaStatus({
    required this.aiEnabled,
    required this.groqConfigured,
    required this.activeMode,
    required this.model,
    required this.circuitState,
    required this.householdDailyUsed,
    required this.householdDailyLimit,
    required this.householdDailyRemaining,
    required this.hasHouseholdQuota,
    required this.maxOutputTokens,
    required this.maxUserMessageChars,
    required this.historyWindowMessages,
    required this.recommendationCacheTtlHours,
    this.totalCallsLast24h = 0,
    this.fallbackCallsLast24h = 0,
    this.avgLatencyMs,
    this.totalTokensLast24h = 0,
  });

  final bool aiEnabled;
  final bool groqConfigured;
  final String activeMode;
  final String model;
  final String circuitState;
  final int householdDailyUsed;
  final int householdDailyLimit;
  final int householdDailyRemaining;
  final bool hasHouseholdQuota;
  final int maxOutputTokens;
  final int maxUserMessageChars;
  final int historyWindowMessages;
  final int recommendationCacheTtlHours;
  final int totalCallsLast24h;
  final int fallbackCallsLast24h;
  final int? avgLatencyMs;
  final int totalTokensLast24h;

  factory AiQuotaStatus.fromJson(Map<String, dynamic> json) {
    final Map<String, dynamic> hh = _asMap(json['householdDaily']);
    final Map<String, dynamic> limits = _asMap(json['limits']);
    final Map<String, dynamic> recent = _asMap(json['recentHouseholdStats']);
    return AiQuotaStatus(
      aiEnabled: json['aiEnabled'] == true,
      groqConfigured: json['groqConfigured'] == true,
      activeMode: (json['activeMode'] ?? 'RULES_FALLBACK_ONLY').toString(),
      model: (json['model'] ?? 'openai/gpt-oss-20b').toString(),
      circuitState: (json['circuitState'] ?? 'CLOSED').toString(),
      hasHouseholdQuota: json['householdDaily'] != null,
      householdDailyUsed: _asInt(hh['used']),
      householdDailyLimit: _asInt(hh['limit'], 30),
      householdDailyRemaining: _asInt(hh['remaining'], 30),
      maxOutputTokens: _asInt(limits['maxOutputTokens'], 768),
      maxUserMessageChars: _asInt(limits['maxUserMessageChars'], 600),
      historyWindowMessages: _asInt(limits['historyWindowMessages'], 6),
      recommendationCacheTtlHours: _asInt(limits['recommendationCacheTtlHours'], 6),
      totalCallsLast24h: _asInt(recent['totalCallsLast24h']),
      fallbackCallsLast24h: _asInt(recent['fallbackCallsLast24h']),
      avgLatencyMs: recent['avgLatencyMs'] != null ? _asInt(recent['avgLatencyMs']) : null,
      totalTokensLast24h: _asInt(recent['totalTokensLast24h']),
    );
  }
}

@immutable
class ChatSessionItem {
  const ChatSessionItem({
    required this.id,
    required this.title,
    required this.updatedAt,
    this.messageCount = 0,
  });

  final String id;
  final String title;
  final String updatedAt;
  final int messageCount;

  factory ChatSessionItem.fromJson(Map<String, dynamic> json) => ChatSessionItem(
        id: (json['id'] ?? '').toString(),
        title: (json['title'] ?? 'Percakapan Baru').toString(),
        updatedAt: (json['updatedAt'] ?? '').toString(),
        messageCount: _asInt(json['messageCount']),
      );
}

@immutable
class ChatMessageItem {
  const ChatMessageItem({
    required this.id,
    required this.role,
    required this.content,
    required this.fallbackUsed,
    required this.createdAt,
  });

  final String id;
  final String role;
  final String content;
  final bool fallbackUsed;
  final String createdAt;

  factory ChatMessageItem.fromJson(Map<String, dynamic> json) => ChatMessageItem(
        id: (json['id'] ?? '').toString(),
        role: (json['role'] ?? 'ASSISTANT').toString(),
        content: (json['content'] ?? '').toString(),
        fallbackUsed: json['fallbackUsed'] == true,
        createdAt: (json['createdAt'] ?? '').toString(),
      );
}

@immutable
class SendChatMessageResponse {
  const SendChatMessageResponse({
    required this.session,
    required this.userMessage,
    required this.assistantMessage,
    required this.aiStatus,
    required this.fallbackUsed,
    this.retryAfterSeconds,
    this.quota,
  });

  final ChatSessionItem session;
  final ChatMessageItem userMessage;
  final ChatMessageItem assistantMessage;
  final String aiStatus;
  final bool fallbackUsed;
  final int? retryAfterSeconds;
  final AiQuotaStatus? quota;

  factory SendChatMessageResponse.fromJson(Map<String, dynamic> json) {
    final Map<String, dynamic> meta = _asMap(json['aiMeta']);
    return SendChatMessageResponse(
      session: ChatSessionItem.fromJson(_asMap(json['session'])),
      userMessage: ChatMessageItem.fromJson(_asMap(json['userMessage'])),
      assistantMessage: ChatMessageItem.fromJson(_asMap(json['assistantMessage'])),
      aiStatus: (meta['status'] ?? 'SUCCESS').toString(),
      fallbackUsed: meta['fallbackUsed'] == true,
      retryAfterSeconds: meta['retryAfterSeconds'] != null ? _asInt(meta['retryAfterSeconds']) : null,
      quota: json['quota'] != null ? AiQuotaStatus.fromJson(_asMap(json['quota'])) : null,
    );
  }
}
