# ZenQua — REST API Reference (`/api/v1`)

**Phase:** Phase 3 + Phase 6A + Phase 6B Baseline (`0.5.0-phase6b`, 2026-12-09)  
**Machine-Readable Spec:** [`packages/api-contract/openapi.yaml`](../packages/api-contract/openapi.yaml) · Runtime endpoint: `GET /api/v1/openapi.json`  
**Importable Client Collection:** [`docs/api/zenqua-v1.postman_collection.json`](api/zenqua-v1.postman_collection.json) (`44/44` endpoints)

---

## 1. Authentication, Headers & Isolation Rules

- **Authentication (`DEC-003`):** Every endpoint except `/health`, `/health/ready`, and `/openapi.json` requires `Authorization: Bearer <Supabase_JWT>`. NestJS verifies the JWT signature against `SUPABASE_JWKS_URL` using `jose` (`iss`, `aud`, `exp`, UUID `sub`). Missing/invalid tokens fail closed with `401 UNAUTHORIZED`.
- **Correlation ID:** Optional client `x-request-id` (`^[A-Za-z0-9._-]{1,64}$`) is sanitized or replaced with UUIDv4 and echoed on every HTTP response and structured log line.
- **Tenant & Role Enforcement (`DEC-013`, `DEC-019`):** Every `/households/:householdId/*` request runs inside a single Prisma interactive transaction (`zenqua_app_runtime`, `NOBYPASSRLS`) executing the mandatory 8-step fail-closed RLS bootstrap (`app.current_user_id` -> `household_members` -> verified `app.current_household_id`). Cross-household access or `MEMBER` attempts on `OWNER`-only operations roll back cleanly and return `403 FORBIDDEN`.
- **Canonical Safe Error Envelope:**
  ```json
  {
    "error": {
      "code": "RESET_CONFIRMATION_REQUIRED",
      "message": "Reading value is lower than the prior cumulative reading. Confirm a meter reset or replacement explicitly.",
      "requestId": "req-123",
      "timestamp": "2026-12-08T13:40:00.000Z",
      "details": [{ "field": "confirmReset", "message": "..." }]
    }
  }
  ```

---

## 2. Phase 3 Endpoint Summary (`/api/v1`)

| Group | Method & Path | Role | Key Business Rules |
|---|---|---|---|
| **Health** | `GET /health`, `GET /health/ready`, `GET /openapi.json` | Public | Liveness, live DB readiness (`SELECT 1`), and OpenAPI 3.1 JSON |
| **Users** | `GET /me`, `PATCH /me` | Authenticated | Caller's own profile (`displayName`, `preferredUnit`) & active households |
| **Households** | `POST /households`, `GET /households` | Authenticated | Atomic `create_household_with_owner` (`DEC-019`), IANA timezone check |
| **Households** | `GET /households/:hid`, `PATCH /households/:hid` | `MEMBER` / `OWNER` | `PATCH` restricted to `OWNER` + `audit_logs` |
| **Members** | `GET /households/:hid/members`, `PATCH/DELETE .../members/:mid` | `MEMBER` / `OWNER` | Safe co-member `displayName` projection only; sole-`OWNER` downgrade/removal blocked (`409 SOLE_OWNER_REQUIRED`) |
| **Invitations** | `GET/POST /households/:hid/invitations`, `DELETE .../invitations/:iid` | `OWNER` | SHA-256 `token_hash` only; returns one-time `inviteToken` + `[DEMO MODE — Email Not Sent]` when `SMTP_CONFIGURED=false` (`DEC-012`) |
| **Invitations** | `POST /invitations/accept` | Authenticated | Audited `accept_household_invitation` (`DEC-019`); fails closed (`404`) without leaking household existence |
| **Meters** | `GET /households/:hid/meters`, `GET .../meters/:mid` | `MEMBER` | Paginated; returns `contributesToHouseholdTotal` (`DEC-016`) & `readingsCount` |
| **Meters** | `POST /households/:hid/meters`, `PATCH .../meters/:mid`, `PATCH .../meters/:mid/status` | `OWNER` | Locks `sourceUnit` (`409 METER_UNIT_LOCKED`) once any reading exists; audit logged |
| **Readings** | `POST /households/:hid/meters/:mid/readings` | `MEMBER` | Decimal-safe `1 m³ = 1,000 L` (`DEC-009`), rejects negative/future/duplicate/unit-mismatch, requires explicit `confirmReset` + `resetReason` (`422 RESET_CONFIRMATION_REQUIRED`) when lower than prior reading; runs per-meter anomaly evaluation inside the same `tx` and persists immutable `Alert` if triggered (`DEC-014`) |
| **Readings** | `GET /households/:hid/readings`, `PATCH/DELETE .../readings/:rid` | `MEMBER` / `OWNER` or Recorder | Paginated & filterable (`waterMeterId`, `from`, `to`); `PATCH` marks `CORRECTED`; `DELETE` restricted to `OWNER`; all mutations audit logged |
| **Goals** | `GET /households/:hid/goals`, `POST /households/:hid/goals` | `MEMBER` / `OWNER` | Effective-dated household daily target (`targetLitersPerDay`, `DEC-014`) in household IANA timezone; immutable history |
| **Audit** | `GET /households/:hid/audit-logs` | `OWNER` | Paginated read-only view of append-only `audit_logs` |

---

## 3. Phase 6A Water Intelligence, Alerts, Recommendations & Reports (`/api/v1` — Zero Groq, `DEC-025`)

| Group | Method & Path | Role | Key Business Rules |
|---|---|---|---|
| **Dashboard** | `GET /households/:hid/dashboard?period=` | `MEMBER` | Server-aggregated contributing meters only (`DEC-016`); daily series labeled `Catatan Langsung` vs. `Perkiraan Harian`; independent `forecast` (`forecastSufficiencyStatus` + `projectedTotalLiters: null` on `INSUFFICIENT`) & per-meter `meterBaselines`; `openAlertsSummary`; top 2 cached rule-based recommendations |
| **Analytics** | `GET /households/:hid/analytics` | `MEMBER` | Preset `period` (`7d`/`14d`/`30d`/`this_month`/`last_month`) or custom `from`..`to` (max 365 days), optional `waterMeterId` (supports inspecting `Meteran Tambahan` individually), effective-dated day-by-day target sum (`DEC-014`), prior-period comparison, per-meter breakdown |
| **Anomalies** | `GET /households/:hid/anomalies/baselines` | `MEMBER` | Per-meter `anomalyBaselineStatus` (`INSUFFICIENT_BASELINE` `Pola normal: X dari 7 catatan`, `RESET_PENDING`, `READY`), median L/day, and calibrated thresholds (`1.5x` & `+100 L/day`, `DEC-014`) |
| **Alerts** | `GET /households/:hid/alerts`, `PATCH .../alerts/:aid` | `MEMBER` | Paginated non-diagnostic alerts (`Pemakaian Lebih Tinggi dari Biasanya` · `Pemakaian tidak biasa (kemungkinan anomali)`, immutable `evidenceSnapshot`), status transition `OPEN -> ACKNOWLEDGED / DISMISSED` with audit log |
| **Recommendations** | `GET /households/:hid/recommendations`, `POST .../refresh`, `PATCH .../:recId/feedback` | `MEMBER` | Deterministic rule candidates (`RULES`) cached 6 hours (never invoking AI on passive `GET`); explicit `POST .../refresh` optionally refines Bahasa Indonesia phrasing via Groq (`AI_ENRICHED` -> `Disusun dengan Tirta AI`) with automatic fallback to `RULES` (`Saran praktis (tanpa AI)`); `HELPFUL`/`NOT_HELPFUL`/`COMPLETED` feedback audit logged |
| **Reports** | `GET /households/:hid/reports/summary` | `MEMBER` | Structured `Laporan Pemakaian Air` for Web `@media print` A4 & Mobile native PDF/share with transparency disclosure, per-meter table, forecast, and period alerts |
| **CSV Export** | `GET /households/:hid/reports/export.csv` | `MEMBER` | Conditional `DEC-012` security-gated export: household RLS/RBAC, per-user rate limit (`429` + `Retry-After`), max 365 days / 5,000 rows, formula-injection neutralization (`=`, `+`, `-`, `@`, `\t`, `\r`), `X-Content-Type-Options: nosniff`, and `REPORT_CSV_EXPORTED` audit log |

---

## 4. Phase 6B Groq AI Gateway, Tirta AI Chat & Quota Transparency (`/api/v1` — `DEC-004`, `DEC-017`, `DEC-023`, `DEC-025`)

| Group | Method & Path | Role | Key Business Rules |
|---|---|---|---|
| **AI Quota & Efficiency** | `GET /ai/quota-status?householdId=` | Authenticated (`MEMBER` if `householdId` given) | Powers Screen 18 **`Efisiensi & AI`** (`DEC-023` Option A) and Screen 15 quota pill. Returns strictly measurable technical data (`activeMode`, `model`, `circuitState`, user hourly & household daily remaining quota, 24h calls/fallbacks/tokens/avg latency, token & cache limits — zero fabricated kWh/CO2 claims). |
| **Chat Sessions** | `GET /households/:hid/chat/sessions`, `POST .../chat/sessions`, `DELETE .../chat/sessions/:sid` | `MEMBER` (Own sessions only) | Scoped to `(householdId, userId)` under `FORCE RLS` + private co-member isolation (`404` for other members' sessions, `403` for non-members). Max 20 recent sessions per list. |
| **Chat Messages** | `GET /households/:hid/chat/sessions/:sid/messages`, `POST .../messages` | `MEMBER` (Own sessions only) | Server-side Groq gateway (`openai/gpt-oss-20b` default, env-configurable `GROQ_MODEL`, `reasoning_effort='low'`, strict `json_schema`). Strips all PII before inference, enforces message char cap (`600`), bounded history (`6` msgs), concurrency cap (`3`), per-user hourly limit (`15`), household daily budget (`30`), global daily budget (`200`), circuit breaker, 1 bounded JSON correction retry, HTTP `429 Retry-After` handling, deterministic Bahasa Indonesia fallback (`fallbackUsed: true`), and persists `ai_usage_logs`. External HTTP call executes **outside** DB transactions. |
