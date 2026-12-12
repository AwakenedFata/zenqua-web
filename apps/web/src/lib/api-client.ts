import { type ApiErrorDetail, type ErrorResponse } from '@zenqua/api-contract';
import { getWebPublicEnv } from './env';

export type VolumeUnit = 'LITER' | 'CUBIC_METER';
export type HouseholdRole = 'OWNER' | 'MEMBER';
export type ReadingQualityStatus = 'VALID' | 'SUSPECT_RESET' | 'METER_REPLACED' | 'CORRECTED';
export type AlertStatus = 'OPEN' | 'ACKNOWLEDGED' | 'DISMISSED';
export type AlertSeverity = 'LOW' | 'MEDIUM' | 'HIGH';
export type RecommendationStatus = 'ACTIVE' | 'COMPLETED' | 'DISMISSED';
export type RecommendationFeedback = 'HELPFUL' | 'NOT_HELPFUL' | 'COMPLETED';
export type ForecastSufficiencyStatus = 'INSUFFICIENT' | 'LOW_CONFIDENCE' | 'USABLE';
export type AnomalyBaselineStatus = 'INSUFFICIENT_BASELINE' | 'RESET_PENDING' | 'READY';
export type MeasurementKind = 'MEASURED' | 'ESTIMATED';
export type AggregateMeasurementKind = 'MEASURED' | 'ESTIMATED' | 'MIXED' | 'NONE';
export type DashboardPeriod = '7d' | '14d' | '30d' | 'this_month';
export type AnalyticsPeriod = '7d' | '14d' | '30d' | 'this_month' | 'last_month';

export interface PaginationMeta {
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
}

export interface UserProfile {
  userId: string;
  displayName: string;
  preferredUnit: VolumeUnit;
  createdAt?: string;
  updatedAt?: string;
}

export interface UserHouseholdSummary {
  membershipId: string;
  householdId: string;
  name: string;
  timezone: string;
  role: HouseholdRole;
  joinedAt: string;
}

export interface MeResponse {
  profile: UserProfile;
  households: UserHouseholdSummary[];
}

export interface HouseholdDetail {
  id: string;
  name: string;
  timezone: string;
  role: HouseholdRole;
  createdByUserId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface HouseholdMemberItem {
  membershipId: string;
  userId: string;
  displayName: string;
  role: HouseholdRole;
  status: string;
  joinedAt: string;
}

export interface HouseholdInvitationItem {
  id: string;
  householdId: string;
  invitedEmail: string | null;
  role: HouseholdRole;
  status: 'PENDING' | 'ACCEPTED' | 'REVOKED' | 'EXPIRED';
  expiresAt: string;
  acceptedAt?: string | null;
  createdAt: string;
}

export interface InvitationsListResponse {
  data: HouseholdInvitationItem[];
  demoMode: boolean;
  deliveryNotice: string | null;
}

export interface CreateInvitationResponse {
  invitation: HouseholdInvitationItem;
  inviteToken: string;
  demoMode: boolean;
  deliveryNotice: string | null;
}

export interface WaterMeterItem {
  id: string;
  householdId: string;
  name: string;
  locationLabel: string | null;
  sourceUnit: VolumeUnit;
  sourceType: string;
  contributesToHouseholdTotal: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  readingsCount?: number;
  latestReading?: {
    id: string;
    recordedAt: string;
    rawValue: string;
    rawUnit: VolumeUnit;
    canonicalLiters: string;
    qualityStatus: ReadingQualityStatus;
  } | null;
}

export interface MeterReadingItem {
  id: string;
  householdId: string;
  waterMeterId: string;
  recordedAt: string;
  rawValue: string;
  rawUnit: VolumeUnit;
  canonicalLiters: string;
  source: string;
  qualityStatus: ReadingQualityStatus;
  notes: string | null;
  recordedByUserId: string;
  createdAt: string;
  updatedAt: string;
}

export interface AnomalyEvidenceSnapshot {
  householdId: string;
  waterMeterId: string;
  meterName: string;
  contributesToHouseholdTotal: boolean;
  startReadingId: string;
  endReadingId: string;
  intervalStartAt: string;
  intervalEndAt: string;
  durationDays: number;
  deltaLiters: string;
  actualRateLitersPerDay: number;
  baselineMedianLitersPerDay: number;
  baselineIntervalCount: number;
  relativeMultiplier: number;
  minAbsoluteDeltaLpd: number;
  relativeRatio: number;
  absoluteDeltaLitersPerDay: number;
  triggerReason: string;
  statusLabel: string;
  nonDiagnosticNotice: string;
}

export interface CreateReadingResponse {
  reading: MeterReadingItem;
  anomalyEvaluation: {
    anomalyBaselineStatus: AnomalyBaselineStatus;
    validIntervalsCount: number;
    requiredIntervals: number;
    label: string;
    baselineMedianLitersPerDay: number | null;
    latestIntervalRateLitersPerDay: number | null;
  };
  triggeredAlert: {
    id: string;
    severity: AlertSeverity;
    status: AlertStatus;
    title: string;
    statusLabel: string;
    message: string;
    evidenceSnapshot: AnomalyEvidenceSnapshot;
    triggeredAt: string;
  } | null;
}

export interface ConsumptionGoalItem {
  id: string;
  householdId: string;
  targetLitersPerDay: string;
  effectiveFrom: string;
  createdByUserId: string;
  createdAt: string;
}

export interface GoalsListResponse {
  householdTimezone: string;
  activeGoal: ConsumptionGoalItem | null;
  history: ConsumptionGoalItem[];
}

export interface AuditLogItem {
  id: string;
  householdId: string | null;
  actorUserId: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  requestId: string;
  metadata: Record<string, unknown> | null;
  createdAt: string;
}

export interface DailySeriesBucket {
  date: string;
  liters: string;
  targetLiters: string | null;
  measurementKind: MeasurementKind | 'NONE';
  measurementLabel: 'Catatan Langsung' | 'Perkiraan Harian' | null;
  intervalSpanDaysMax: number;
  contributingIntervalCount: number;
}

export interface MeterBreakdownRow {
  waterMeterId: string;
  meterName: string;
  locationLabel: string | null;
  sourceUnit: VolumeUnit;
  contributesToHouseholdTotal: boolean;
  meterRoleLabel: 'Meteran Utama' | 'Meteran Tambahan';
  isActive: boolean;
  totalLiters: string;
  dailyAverageLiters: string | null;
  measurementKind: AggregateMeasurementKind;
  measurementLabel: 'Catatan Langsung' | 'Perkiraan Harian' | 'Campuran' | null;
  validIntervalsInPeriod: number;
  measuredSpanDaysInPeriod: number;
  lastReadingAt: string | null;
}

export interface PriorPeriodComparison {
  status: 'AVAILABLE' | 'INSUFFICIENT_PRIOR_DATA';
  previousFromDate: string;
  previousToDate: string;
  previousTotalLiters: string | null;
  deltaLiters: string | null;
  deltaPercent: number | null;
}

export interface HouseholdAnalyticsResult {
  timezone: string;
  fromDate: string;
  toDate: string;
  periodDays: number;
  contributingMetersCount: number;
  excludedSubMetersCount: number;
  totalLiters: string;
  dailyAverageLiters: string | null;
  measuredDaysInPeriod: number;
  measuredIntervalsInPeriod: number;
  dataMeasurementKind: AggregateMeasurementKind;
  dataMeasurementLabel: 'Catatan Langsung' | 'Perkiraan Harian' | 'Campuran' | null;
  activeTargetLitersPerDay: string | null;
  periodTargetLiters: string | null;
  targetVarianceLiters: string | null;
  targetStatus: 'ON_TARGET' | 'OVER_TARGET' | 'NO_TARGET';
  priorPeriodComparison: PriorPeriodComparison;
  series: DailySeriesBucket[];
  perMeterBreakdown: MeterBreakdownRow[];
  lastReadingAt: string | null;
}

export interface ForecastResult {
  forecastSufficiencyStatus: ForecastSufficiencyStatus;
  projectedTotalLiters: string | null;
  measuredDailyAverageLiters: string | null;
  alreadyMeasuredPeriodLiters: string;
  remainingDaysInPeriod: number;
  measuredIntervals: number;
  measuredSpanDays: number;
  isEstimated: true;
  label: 'Perkiraan Belum Tersedia' | 'Perkiraan Awal' | 'Perkiraan Bulan Ini';
  coverageNote: string;
}

export interface MeterAnomalyBaseline {
  waterMeterId: string;
  meterName: string;
  contributesToHouseholdTotal: boolean;
  meterRoleLabel: 'Meteran Utama' | 'Meteran Tambahan';
  anomalyBaselineStatus: AnomalyBaselineStatus;
  validIntervalsCount: number;
  requiredIntervals: number;
  label: string;
  baselineMedianLitersPerDay: number | null;
  latestIntervalRateLitersPerDay: number | null;
  relativeMultiplier: number;
  minAbsoluteDeltaLpd: number;
}

export interface RecommendationItem {
  id: string;
  source: 'RULES' | 'AI_ENRICHED';
  priority: number;
  title: string;
  summary: string;
  actionSteps: string[];
  evidenceSnapshot: Record<string, unknown> | null;
  status: RecommendationStatus;
  expiresAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface RecommendationsListResponse {
  recommendations: RecommendationItem[];
  cacheHit: boolean;
  sourceMode: 'RULES_ONLY' | 'AI_ASSISTED';
  sourceTag: string;
}

export interface DashboardResponse {
  household: { id: string; name: string; timezone: string };
  period: DashboardPeriod;
  analytics: HouseholdAnalyticsResult;
  forecast: ForecastResult;
  meterBaselines: MeterAnomalyBaseline[];
  openAlertsSummary: {
    openCount: number;
    latestAlert: {
      id: string;
      waterMeterId: string;
      meterName: string;
      severity: AlertSeverity;
      status: AlertStatus;
      title: string;
      message: string;
      triggeredAt: string;
    } | null;
  };
  topRecommendations: RecommendationItem[];
  recommendationsCacheHit: boolean;
  recommendationsSourceMode: 'RULES_ONLY' | 'AI_ASSISTED';
}

export interface AnalyticsResponse {
  household: { id: string; name: string; timezone: string };
  scope: 'HOUSEHOLD_CONTRIBUTING' | 'SINGLE_METER';
  filterWaterMeterId: string | null;
  analytics: HouseholdAnalyticsResult;
  forecast: ForecastResult;
  meterBaselines: MeterAnomalyBaseline[];
}

export interface AlertItem {
  id: string;
  householdId: string;
  waterMeterId: string;
  meterName: string;
  contributesToHouseholdTotal: boolean;
  severity: AlertSeverity;
  status: AlertStatus;
  title: string;
  statusLabel: string;
  message: string;
  evidenceSnapshot: AnomalyEvidenceSnapshot | null;
  triggeredAt: string;
  acknowledgedByUserId: string | null;
  acknowledgedAt: string | null;
  createdAt: string;
}

export interface AlertsListResponse {
  alerts: AlertItem[];
  meterBaselines: MeterAnomalyBaseline[];
  pagination: PaginationMeta;
}

export interface ReportSummaryResponse {
  reportTitle: string;
  generatedAt: string;
  household: { id: string; name: string; timezone: string };
  period: {
    fromDate: string;
    toDate: string;
    periodDays: number;
  };
  transparencyNotice: string;
  csvExportAvailable: boolean;
  summary: {
    contributingMetersCount: number;
    excludedSubMetersCount: number;
    totalLiters: string;
    dailyAverageLiters: string | null;
    dataMeasurementKind: AggregateMeasurementKind;
    dataMeasurementLabel: 'Catatan Langsung' | 'Perkiraan Harian' | 'Campuran' | null;
    activeTargetLitersPerDay: string | null;
    periodTargetLiters: string | null;
    targetVarianceLiters: string | null;
    targetStatus: 'ON_TARGET' | 'OVER_TARGET' | 'NO_TARGET';
    priorPeriodComparison: PriorPeriodComparison;
  };
  forecast: ForecastResult;
  perMeterBreakdown: MeterBreakdownRow[];
  meterBaselines: MeterAnomalyBaseline[];
  dailySeries: DailySeriesBucket[];
  alertsSummary: {
    totalInPeriod: number;
    openCount: number;
    items: Array<{
      id: string;
      waterMeterId: string;
      meterName: string;
      severity: AlertSeverity;
      status: AlertStatus;
      title: string;
      statusLabel: string;
      message: string;
      triggeredAt: string;
    }>;
  };
}

export interface AiQuotaStatusResponse {
  aiEnabled: boolean;
  groqConfigured: boolean;
  activeMode: 'GROQ_ACTIVE' | 'RULES_FALLBACK_ONLY' | 'CIRCUIT_OPEN';
  model: string;
  circuitState: 'CLOSED' | 'OPEN' | 'HALF_OPEN';
  circuitRetryAfterSeconds: number;
  userHourly: { used: number; limit: number; remaining: number };
  householdDaily: { used: number; limit: number; remaining: number } | null;
  recentHouseholdStats: {
    totalCallsLast24h: number;
    fallbackCallsLast24h: number;
    avgLatencyMs: number | null;
    totalTokensLast24h: number;
  } | null;
  limits: {
    maxOutputTokens: number;
    maxUserMessageChars: number;
    historyWindowMessages: number;
    maxConcurrentRequests: number;
    recommendationCacheTtlHours: number;
  };
}

export interface ChatSessionSummary {
  id: string;
  title: string;
  messageCount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface ChatMessageItem {
  id: string;
  role: 'USER' | 'ASSISTANT' | 'SYSTEM';
  content: string;
  fallbackUsed: boolean;
  createdAt: string;
}

export interface SendChatMessageResponse {
  session: ChatSessionSummary;
  userMessage: ChatMessageItem;
  assistantMessage: ChatMessageItem;
  structured: {
    reply: string;
    suggestedActions: string[];
    disclaimer: string;
  };
  aiMeta: {
    status: string;
    model: string;
    fallbackUsed: boolean;
    latencyMs: number;
    promptTokens: number | null;
    completionTokens: number | null;
    retryAfterSeconds: number | null;
  };
  quota: AiQuotaStatusResponse;
}

export class ApiClientError extends Error {
  readonly status: number;
  readonly code: string;
  readonly requestId: string | null;
  readonly details: ApiErrorDetail[];
  readonly retryAfterSeconds: number | null;

  constructor(params: {
    status: number;
    code: string;
    message: string;
    requestId?: string | null;
    details?: ApiErrorDetail[];
    retryAfterSeconds?: number | null;
  }) {
    super(params.message);
    this.name = 'ApiClientError';
    this.status = params.status;
    this.code = params.code;
    this.requestId = params.requestId ?? null;
    this.details = params.details ?? [];
    this.retryAfterSeconds = params.retryAfterSeconds ?? null;
  }
}

export function mapApiErrorToIndonesian(err: unknown): string {
  if (!(err instanceof ApiClientError)) {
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
      return err.retryAfterSeconds
        ? `Terlalu sering mencoba. Tunggu ${err.retryAfterSeconds} detik lalu coba lagi.`
        : 'Terlalu sering mencoba. Tunggu sebentar lalu coba lagi.';
    case 'CSV_EXPORT_DISABLED':
      return 'Unduh tabel CSV sedang dinonaktifkan sementara oleh pengelola.';
    default:
      return err.message || 'Terjadi kendala pada server. Silakan coba lagi sebentar lagi.';
  }
}

function buildQueryString(params: Record<string, string | number | boolean | undefined | null>) {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== '') {
      sp.set(k, String(v));
    }
  }
  const str = sp.toString();
  return str ? `?${str}` : '';
}

function parseRetryAfter(headerValue: string | null): number | null {
  if (!headerValue) return null;
  const num = Number.parseInt(headerValue, 10);
  return Number.isFinite(num) && num > 0 ? num : null;
}

export class ZenQuaApiClient {
  private readonly baseUrl: string;
  private readonly getToken: () => string | null;

  constructor(getToken: () => string | null, baseUrl?: string) {
    this.getToken = getToken;
    this.baseUrl = (baseUrl ?? getWebPublicEnv().apiBaseUrl).replace(/\/+$/, '');
  }

  private async request<T>(
    method: 'GET' | 'POST' | 'PATCH' | 'DELETE',
    path: string,
    body?: unknown,
  ): Promise<T> {
    const token = this.getToken();
    const headers: Record<string, string> = {
      Accept: 'application/json',
    };
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
    if (body !== undefined) {
      headers['Content-Type'] = 'application/json';
    }

    let response: Response;
    try {
      response = await fetch(`${this.baseUrl}${path}`, {
        method,
        headers,
        body: body !== undefined ? JSON.stringify(body) : undefined,
        cache: 'no-store',
      });
    } catch {
      throw new ApiClientError({
        status: 0,
        code: 'NETWORK_ERROR',
        message: 'Data gagal dimuat. Periksa internet Anda, lalu ketuk Coba Lagi.',
      });
    }

    const retryAfterSeconds = parseRetryAfter(response.headers.get('retry-after'));
    const headerReqId = response.headers.get('x-request-id');

    let parsed: unknown = null;
    try {
      const text = await response.text();
      parsed = text ? (JSON.parse(text) as unknown) : null;
    } catch {
      parsed = null;
    }

    if (!response.ok) {
      const envelope = parsed as Partial<ErrorResponse> | null;
      const errBody = envelope?.error;
      throw new ApiClientError({
        status: response.status,
        code: errBody?.code ?? `HTTP_${response.status}`,
        message: errBody?.message ?? `Permintaan gagal (${response.status}).`,
        requestId: errBody?.requestId ?? headerReqId,
        details: errBody?.details ?? [],
        retryAfterSeconds,
      });
    }

    return parsed as T;
  }

  // --- Users ---
  getMe() {
    return this.request<MeResponse>('GET', '/me');
  }

  updateMe(payload: { displayName?: string; preferredUnit?: VolumeUnit }) {
    return this.request<{ profile: UserProfile }>('PATCH', '/me', payload);
  }

  // --- Households ---
  createHousehold(payload: { name: string; timezone?: string }) {
    return this.request<{ household: HouseholdDetail }>('POST', '/households', payload);
  }

  listHouseholds() {
    return this.request<{ data: HouseholdDetail[] }>('GET', '/households');
  }

  getHousehold(householdId: string) {
    return this.request<{ household: HouseholdDetail }>('GET', `/households/${householdId}`);
  }

  updateHousehold(householdId: string, payload: { name?: string; timezone?: string }) {
    return this.request<{ household: HouseholdDetail }>(
      'PATCH',
      `/households/${householdId}`,
      payload,
    );
  }

  // --- Members ---
  listMembers(householdId: string) {
    return this.request<{ data: HouseholdMemberItem[] }>(
      'GET',
      `/households/${householdId}/members`,
    );
  }

  updateMemberRole(householdId: string, memberId: string, role: HouseholdRole) {
    return this.request<{ member: HouseholdMemberItem }>(
      'PATCH',
      `/households/${householdId}/members/${memberId}`,
      { role },
    );
  }

  removeMember(householdId: string, memberId: string) {
    return this.request<{ removed: boolean; membershipId: string }>(
      'DELETE',
      `/households/${householdId}/members/${memberId}`,
    );
  }

  // --- Invitations ---
  listInvitations(householdId: string) {
    return this.request<InvitationsListResponse>('GET', `/households/${householdId}/invitations`);
  }

  createInvitation(
    householdId: string,
    payload: { invitedEmail?: string; role?: HouseholdRole; expiresInHours?: number },
  ) {
    return this.request<CreateInvitationResponse>(
      'POST',
      `/households/${householdId}/invitations`,
      payload,
    );
  }

  revokeInvitation(householdId: string, invitationId: string) {
    return this.request<{ invitation: { id: string; status: string } }>(
      'DELETE',
      `/households/${householdId}/invitations/${invitationId}`,
    );
  }

  acceptInvitation(token: string) {
    return this.request<{
      membership: { membershipId: string; householdId: string; role: HouseholdRole };
    }>('POST', '/invitations/accept', { token });
  }

  // --- Meters ---
  listMeters(
    householdId: string,
    query: { page?: number; pageSize?: number; activeOnly?: boolean } = {},
  ) {
    return this.request<{ data: WaterMeterItem[]; pagination: PaginationMeta }>(
      'GET',
      `/households/${householdId}/meters${buildQueryString(query)}`,
    );
  }

  getMeter(householdId: string, meterId: string) {
    return this.request<{ meter: WaterMeterItem }>(
      'GET',
      `/households/${householdId}/meters/${meterId}`,
    );
  }

  createMeter(
    householdId: string,
    payload: {
      name: string;
      locationLabel?: string | null;
      sourceUnit: VolumeUnit;
      contributesToHouseholdTotal: boolean;
    },
  ) {
    return this.request<{ meter: WaterMeterItem }>(
      'POST',
      `/households/${householdId}/meters`,
      payload,
    );
  }

  updateMeter(
    householdId: string,
    meterId: string,
    payload: {
      name?: string;
      locationLabel?: string | null;
      sourceUnit?: VolumeUnit;
      contributesToHouseholdTotal?: boolean;
    },
  ) {
    return this.request<{ meter: WaterMeterItem }>(
      'PATCH',
      `/households/${householdId}/meters/${meterId}`,
      payload,
    );
  }

  updateMeterStatus(householdId: string, meterId: string, isActive: boolean) {
    return this.request<{ meter: WaterMeterItem }>(
      'PATCH',
      `/households/${householdId}/meters/${meterId}/status`,
      { isActive },
    );
  }

  // --- Readings ---
  createReading(
    householdId: string,
    meterId: string,
    payload: {
      recordedAt: string;
      rawValue: string;
      rawUnit: VolumeUnit;
      notes?: string | null;
      confirmReset?: boolean;
      resetReason?: string;
    },
  ) {
    return this.request<CreateReadingResponse>(
      'POST',
      `/households/${householdId}/meters/${meterId}/readings`,
      payload,
    );
  }

  listReadings(
    householdId: string,
    query: {
      page?: number;
      pageSize?: number;
      waterMeterId?: string;
      from?: string;
      to?: string;
    } = {},
  ) {
    return this.request<{ data: MeterReadingItem[]; pagination: PaginationMeta }>(
      'GET',
      `/households/${householdId}/readings${buildQueryString(query)}`,
    );
  }

  updateReading(
    householdId: string,
    readingId: string,
    payload: { rawValue?: string; notes?: string | null; correctionReason?: string },
  ) {
    return this.request<{ reading: MeterReadingItem }>(
      'PATCH',
      `/households/${householdId}/readings/${readingId}`,
      payload,
    );
  }

  deleteReading(householdId: string, readingId: string) {
    return this.request<{ deleted: boolean; readingId: string }>(
      'DELETE',
      `/households/${householdId}/readings/${readingId}`,
    );
  }

  // --- Goals ---
  listGoals(householdId: string) {
    return this.request<GoalsListResponse>('GET', `/households/${householdId}/goals`);
  }

  createGoal(householdId: string, payload: { targetLitersPerDay: string; effectiveFrom?: string }) {
    return this.request<{ goal: ConsumptionGoalItem }>(
      'POST',
      `/households/${householdId}/goals`,
      payload,
    );
  }

  // --- Audit Logs ---
  listAuditLogs(householdId: string, query: { page?: number; pageSize?: number } = {}) {
    return this.request<{ data: AuditLogItem[]; pagination: PaginationMeta }>(
      'GET',
      `/households/${householdId}/audit-logs${buildQueryString(query)}`,
    );
  }

  // --- Phase 6A Water Intelligence, Alerts, Recommendations & Reports ---
  getDashboard(householdId: string, period: DashboardPeriod = '14d') {
    return this.request<DashboardResponse>(
      'GET',
      `/households/${householdId}/dashboard${buildQueryString({ period })}`,
    );
  }

  getAnalytics(
    householdId: string,
    query: {
      period?: AnalyticsPeriod;
      from?: string;
      to?: string;
      waterMeterId?: string;
    } = {},
  ) {
    return this.request<AnalyticsResponse>(
      'GET',
      `/households/${householdId}/analytics${buildQueryString(query)}`,
    );
  }

  listAnomalyBaselines(householdId: string) {
    return this.request<{
      householdId: string;
      thresholds: {
        requiredBaselineIntervals: number;
        maxBaselineWindowIntervals: number;
        relativeMultiplier: number;
        minAbsoluteDeltaLpd: number;
      };
      baselines: MeterAnomalyBaseline[];
    }>('GET', `/households/${householdId}/anomalies/baselines`);
  }

  listAlerts(
    householdId: string,
    query: {
      status?: AlertStatus;
      severity?: AlertSeverity;
      waterMeterId?: string;
      page?: number;
      pageSize?: number;
    } = {},
  ) {
    return this.request<AlertsListResponse>(
      'GET',
      `/households/${householdId}/alerts${buildQueryString(query)}`,
    );
  }

  updateAlertStatus(
    householdId: string,
    alertId: string,
    payload: { status: 'ACKNOWLEDGED' | 'DISMISSED'; note?: string },
  ) {
    return this.request<{ alert: AlertItem }>(
      'PATCH',
      `/households/${householdId}/alerts/${alertId}`,
      payload,
    );
  }

  listRecommendations(householdId: string, status: RecommendationStatus = 'ACTIVE') {
    return this.request<RecommendationsListResponse>(
      'GET',
      `/households/${householdId}/recommendations${buildQueryString({ status })}`,
    );
  }

  refreshRecommendations(householdId: string) {
    return this.request<RecommendationsListResponse>(
      'POST',
      `/households/${householdId}/recommendations/refresh`,
    );
  }

  submitRecommendationFeedback(
    householdId: string,
    recommendationId: string,
    feedback: RecommendationFeedback,
  ) {
    return this.request<{ recommendation: RecommendationItem }>(
      'PATCH',
      `/households/${householdId}/recommendations/${recommendationId}/feedback`,
      { feedback },
    );
  }

  getReportSummary(householdId: string, query: { from?: string; to?: string } = {}) {
    return this.request<ReportSummaryResponse>(
      'GET',
      `/households/${householdId}/reports/summary${buildQueryString(query)}`,
    );
  }

  async downloadReportCsv(
    householdId: string,
    query: { from?: string; to?: string; waterMeterId?: string } = {},
  ): Promise<{ filename: string; content: string }> {
    const token = this.getToken();
    const headers: Record<string, string> = {
      Accept: 'text/csv, application/json',
    };
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    let response: Response;
    try {
      response = await fetch(
        `${this.baseUrl}/households/${householdId}/reports/export.csv${buildQueryString(query)}`,
        { method: 'GET', headers, cache: 'no-store' },
      );
    } catch {
      throw new ApiClientError({
        status: 0,
        code: 'NETWORK_ERROR',
        message: 'Data gagal dimuat. Periksa internet Anda, lalu ketuk Coba Lagi.',
      });
    }

    const retryAfterSeconds = parseRetryAfter(response.headers.get('retry-after'));
    if (!response.ok) {
      let parsed: Partial<ErrorResponse> | null = null;
      try {
        parsed = (await response.json()) as Partial<ErrorResponse>;
      } catch {
        parsed = null;
      }
      throw new ApiClientError({
        status: response.status,
        code: parsed?.error?.code ?? `HTTP_${response.status}`,
        message: parsed?.error?.message ?? 'Gagal mengunduh file CSV.',
        requestId: parsed?.error?.requestId ?? response.headers.get('x-request-id'),
        retryAfterSeconds,
      });
    }

    const disposition = response.headers.get('content-disposition') ?? '';
    const match = /filename="?([^";]+)"?/i.exec(disposition);
    const filename = match?.[1] ?? 'zenqua-laporan-pemakaian-air.csv';
    const content = await response.text();
    return { filename, content };
  }

  // --- Phase 6B Groq AI & Tirta AI Chat ---
  getAiQuotaStatus(householdId?: string | null) {
    return this.request<AiQuotaStatusResponse>(
      'GET',
      `/ai/quota-status${buildQueryString({ householdId: householdId ?? undefined })}`,
    );
  }

  listChatSessions(householdId: string) {
    return this.request<{ data: ChatSessionSummary[] }>(
      'GET',
      `/households/${householdId}/chat/sessions`,
    );
  }

  createChatSession(householdId: string, title?: string) {
    return this.request<{ session: ChatSessionSummary }>(
      'POST',
      `/households/${householdId}/chat/sessions`,
      title ? { title } : {},
    );
  }

  getChatMessages(householdId: string, sessionId: string) {
    return this.request<{ session: ChatSessionSummary; messages: ChatMessageItem[] }>(
      'GET',
      `/households/${householdId}/chat/sessions/${sessionId}/messages`,
    );
  }

  sendChatMessage(householdId: string, sessionId: string, content: string) {
    return this.request<SendChatMessageResponse>(
      'POST',
      `/households/${householdId}/chat/sessions/${sessionId}/messages`,
      { content },
    );
  }

  deleteChatSession(householdId: string, sessionId: string) {
    return this.request<{ deleted: boolean; sessionId: string }>(
      'DELETE',
      `/households/${householdId}/chat/sessions/${sessionId}`,
    );
  }
}
