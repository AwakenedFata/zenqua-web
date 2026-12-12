# ZenQua — UX Research, Information Architecture & 18-Screen Specification

**Phase:** Phase 3 Revision 1 — Single-Glossary & Decision Sync (2026-12-09)  
**Status:** Approved Baseline (Synced with `DEC-022`, `DEC-023`, `DEC-024` Amended, `DEC-025`)  
**Source of Truth Alignment:** [`docs/PRD.md`](../PRD.md) · [`docs/DECISIONS.md`](../DECISIONS.md) · [`PRODUCT.md`](../../PRODUCT.md) · [`DESIGN.md`](../../DESIGN.md) · [`docs/design/UX_COPY_GUIDELINES.md`](UX_COPY_GUIDELINES.md) · [`docs/design/tokens.json`](tokens.json) · [`docs/design/REFERENCES.md`](REFERENCES.md) · [`docs/platform-parity.md`](../platform-parity.md)  
**Plain-Language UI Copy Rule (Single Authoritative Glossary):** Every user-facing string across all 18 screens MUST follow the single authoritative glossary in [`docs/design/UX_COPY_GUIDELINES.md`](UX_COPY_GUIDELINES.md) (`Catatan Langsung` / `Perkiraan Harian`, `Pola normal: X dari 7 catatan`, `Hemat Baterai`, `Meteran Utama` / `Meteran Tambahan`, dll.) — zero developer/backend/HTTP/statistical jargon or retired copy variants inside end-user screens.  
**Working Names (`DEC-001`, `DEC-017` Approved Option A):** Product `ZenQua`, Conversational Assistant `Tirta AI` (temporary working names).  
**Note on API Endpoints:** Core `/api/v1` CRUD endpoints are locked in Phase 3 ([`docs/API.md`](../API.md)); analytics, forecast, anomaly, rule-based recommendation, alert, and report/CSV endpoints lock in **Phase 6A** (`DEC-025`, before Phase 4); Groq chat & AI quota endpoints lock in **Phase 6B** (after Phase 5). All calculations, conversions, forecasts, anomaly baselines, and authorization checks execute strictly on the NestJS backend.

---

## 1. User Personas & Context of Use

*(Derived strictly from [`docs/PRD.md`](../PRD.md) Section 3.1 and [`PRODUCT.md`](../../PRODUCT.md). Zero fabricated user interviews or customer testimonials.)*

| Persona | Role (`household_members`) | Primary Context & Devices | Core Jobs-to-be-Done | Key Friction & Design Guardrails |
|---|---|---|---|---|
| **Ibu Sari** *(Household Owner)* | `OWNER` | Manages household utilities and monthly water habits. Logs meter readings on Android/iOS phone beside the front-porch PDAM meter; reviews monthly reports, adjusts household targets, and manages family members on laptop browser (Web). | 1. Register main meter + optional garden sub-meter without double-counting.<br>2. Set a realistic daily household liter target.<br>3. Detect unusual usage spikes early and review evidence.<br>4. Print or export a clear monthly household water report.<br>5. Invite family members safely. | High sunlight glare near outdoor meter -> requires `>= 4.5:1` / `>= 6:1` WCAG AA+ contrast (`DESIGN.md`). Confusing main vs. sub-meter aggregation -> needs plain Bahasa Indonesia toggle guidance (`contributes_to_household_total`). |
| **Raka** *(Anggota Keluarga)* | `MEMBER` | Family member or housemate primarily on smartphone (one-handed usage). Opens ZenQua 1–2 times a week to enter a reading or check whether the household is within daily target. | 1. Log a cumulative meter reading in `m³` or `L` in under 30 seconds.<br>2. Verify whether usage is **`Catatan Langsung`** or **`Perkiraan Harian`**.<br>3. View **`Saran Hemat Air`** and ask `Tirta AI` practical water-saving questions in Bahasa Indonesia. | Must never face hidden `403` traps: `OWNER`-only controls (edit target, delete/manage members, household settings) render clearly as read-only or hidden with explicit permission explanation (`Permission` state), while backend guards remain the authoritative control. |
| **Operator Demo UAS** *(Staging Evaluation)* | Isolated Staging Demo Operator (`DEC-021` Proposed) | Evaluates ZenQua across Web and Flutter Mobile simultaneously in Staging using identical accounts and `>= 10` valid intervals per meter (`R-07`). | 1. Verify identical dashboard totals, forecasts, anomaly evidence, and AI responses on Web and Mobile.<br>2. Test graceful AI fallback, meter reset confirmation, and printable/exportable reports. | Must remain strictly isolated from Production data (`DEC-018`, `DEC-021`); synthetic demo banners clearly labeled when applicable (`[DEMO MODE — Email Not Sent]`). |

---

## 2. Core User Journeys

### Journey A — First-Time Activation & Honest Cold Start
1. **Discover (Screen 1 — Landing):** Visitor understands ZenQua's 3-step loop (`Catat -> Pahami -> Hemat`), manual meter approach (no IoT hardware required), and transparent data policy -> clicks `Mulai Sekarang` or `Masuk`.
2. **Authenticate (Screens 2–3):** Signs up via Supabase Auth (`Email`, `Kata Sandi`, `Nama Tampilan`), confirms email (per `DEC-020` environment SMTP policy), signs in.
3. **Onboard (Screen 5 — 3-Step Guided Wizard):**
   - *Step 1:* Create household (`Nama Rumah Tangga`, auto-detected IANA timezone e.g. `Asia/Jakarta`, optional jumlah penghuni).
   - *Step 2:* Set initial household daily target (`target_liters_per_day`, e.g., `450 L/hari` helper reference for 3–4 residents — editable, never locked).
   - *Step 3:* Register first independent main water meter (`Meteran Utama PDAM`, unit `m³` or `L`, `contributes_to_household_total = true`) + optional initial baseline reading.
4. **First Dashboard View (Screen 6):** Displays honest cold-start state: **`Perkiraan Belum Tersedia`** (`forecast_sufficiency_status = INSUFFICIENT`, value `—`, no invented number) and **`Pola normal: 0 dari 7 catatan`** (`anomaly_baseline_status = INSUFFICIENT_BASELINE`) with a direct `Catat Meteran` CTA explaining when forecasts and anomaly monitoring activate.

### Journey B — Routine Logging, Meter Reset Edge Case & Anomaly Investigation
1. **Log Reading (Screen 9):** Member opens `Catat Meteran` (1 tap from Dashboard FAB on Android, `+` toolbar sheet on iOS, or top-bar CTA on Web). Sees previous valid reading (`141,200 m³ pada 5 Des`) right beside **`Angka di Meteran Air`**, enters new dial value (`m³` or `L`) with live **`Total (Liter)`** preview (`1 m³ = 1.000 L`).
2. **Reset / Replacement Guard (Screen 9 Branch):** If user enters a value lower than the previous valid cumulative reading (e.g., `0,450 m³` after meter replacement), ZenQua blocks silent negative consumption and opens an explicit **`Meteran Baru / Kembali ke Nol`** modal explaining that interval continuity will break cleanly and the change will be recorded in history (`quality_status: METER_REPLACED` / reset boundary).
3. **Anomaly Trigger & Evidence Review (Screens 6 & 13):** Once a meter reaches `READY` (**`Pemantauan Aktif`**, `>= 7` valid consecutive intervals) and a new interval exceeds both the relative multiplier and Phase-6A-calibrated minimum absolute delta (`DEC-014`), Dashboard and Alerts surface a non-alarmist heading **`Pemakaian Lebih Tinggi dari Biasanya`** and status **`Pemakaian tidak biasa (kemungkinan anomali)`**. User inspects **`Rincian Perbandingan`** (immutable Evidence Snapshot: meter, normal habit median `L/hari`, actual rate `L/hari`, applied thresholds, interval timestamps), marks alert `Ditinjau` / `Selesai`, and opens `Tirta AI` (Screen 15) for safe inspection checklists without claiming a confirmed pipe leak.

### Journey C — Monthly Review, Printable/Exportable Report & Household Sharing
1. **Review & Export Report (Screen 11 — Laporan Pemakaian Air):** Owner selects period (`7 Hari`, `30 Hari`, `Bulan Ini`, `Rentang Kustom`), reviews total contributing household consumption, **`Catatan Langsung`** vs. **`Perkiraan Harian`** breakdown, and per-meter contribution (clearly distinguishing **`Meteran Utama`** vs. **`Meteran Tambahan`**). Clicks **`Cetak / Simpan PDF`** (clean `@media print` / native print/share layout) or conditional **`Unduh Tabel (CSV)`** (when enabled per `DEC-012` security gates).
2. **Update Daily Target (Screen 12):** Owner sets a new `target_liters_per_day` with `effective_date` in the household timezone; UI explicitly confirms past periods retain historical targets and past readings remain unchanged.
3. **Invite Family Member (Screen 16):** Owner creates a tokenized invite (`MEMBER`). When SMTP is unconfigured, UI displays an unmistakable **`[DEMO MODE — Email Not Sent]`** warning panel with a copyable invite link/code and expiration timestamp so the Owner can share it manually.

---

## 3. Sitemap & Cross-Platform Navigation Architecture

### 3.1 Canonical Sitemap (18 Screens)

```text
Public (Unauthenticated)
├── 1.  /                         Public Landing / Product Introduction
├── 2.  /auth/sign-in             Sign In
├── 3.  /auth/sign-up             Sign Up
└── 4.  /auth/reset-password      Password Reset

Authenticated — No Household Yet
└── 5.  /onboarding               Onboarding Household (3-Step Setup + Accept Invite Link)

Authenticated — Household Workspace (/app)
├── 6.  /dashboard                Main Dashboard (Primary Home)
├── 7.  /meters                   Water Meters List & Detail (/meters/:id)
│   ├── 8.  /meters/new           Add / Edit Meter (/meters/:id/edit)
│   ├── 9.  /readings/new         Add Meter Reading (Accessible globally via Primary CTA)
│   └── 10. /readings             Reading History (Filterable by Meter, Date & Quality Status)
├── 11. /analytics                Analytics & Reports (Printable Report View + Conditional CSV)
├── 12. /goals                    Goals / Household Daily Targets
├── 13. /alerts                   Alerts / Unusual-Usage Anomalies & Evidence Snapshot
├── 14. /recommendations          Smart Recommendations (Rules + Groq + Feedback)
├── 15. /assistant                Tirta AI Chat (Grounded Bahasa Indonesia Assistant)
├── 16. /settings/household       Household Settings & Members (Invitations & Roles)
├── 17. /settings/profile         Profile & Preferences
└── 18. /help                     Help, Methodology, About & Privacy
```

### 3.2 Platform-Native Navigation Architecture (Not Compressed Desktop)

| Aspect | Web (Next.js App Router) | Mobile iOS (Flutter — Apple HIG, `DEC-008`) | Mobile Android (Flutter — Material Design 3) |
|---|---|---|---|
| **Primary Navigation** | Fixed `248px` left sidebar (`>= 1024px`) + floating **Liquid Glass** top utility bar (`backdrop-filter`, solid fallback under `prefers-reduced-transparency` / **`Hemat Baterai`** — `DEC-024`). Collapses into labeled drawer `< 1024px`. | **5-section Cupertino Tab Bar** with native iOS translucent/Liquid Glass navigation-layer chrome (strictly sections, never action triggers; automatically solidifies under Reduce Transparency): `1. Ringkasan`, `2. Meteran`, `3. Laporan`, `4. Tirta AI`, `5. Lainnya`. | **5-destination Material 3 `NavigationBar`** on compact phones (`< 600dp`), upgrading to **`NavigationRail`** on expanded/tablet width (`>= 600dp`) using native Material 3 tonal surface roles (avoiding expensive per-card `BackdropFilter` blur on Android). |
| **Primary Action (`Catat Meteran`)** | Persistent primary button (`button-primary`) in top workspace bar & sidebar header. | `+` action button in `CupertinoNavigationBar` trailing slot (opens native modal sheet with `Batal` / `Simpan`, honoring swipe-down guard if unsaved input exists). | Single contextual Material 3 **`FloatingActionButton`** (`Catat Meteran`) on Dashboard, Meters, and Reading History (never stacked; hidden when unavailable). |
| **Back & Hierarchy** | Breadcrumbs + browser history on sub-views (`Meteran -> Detail -> Riwayat`). | `CupertinoNavigationBar` Large Title collapsing to inline on scroll; **left-edge swipe back preserved** everywhere. | Material `AppBar` with Up arrow + **predictive Android system Back gesture** preserved everywhere. |
| **Secondary Pickers & Filters** | Accessible popovers / inline dropdowns escaping overflow containers; native `<dialog>` for confirmations. | Native Cupertino sheets (`showCupertinoModalPopup` / modal detents), segmented controls, system date/time picker, action sheets. | Material 3 `ModalBottomSheet` (with 48dp drag handle + single-pointer close button), filter chips, Material date/time picker, Material `AlertDialog`. |
| **Settings & Profile Layout** | 2-column form cards with explicit Save/Cancel footer. | **Inset grouped list sections** (`CupertinoListSection.insetGrouped`), Cupertino switches. | Material 3 `ListTile` grouped cards with `Switch` and `SnackBar` save confirmations. |
| **Typography & Touch Floor** | System UI sans (`>= 12px` caption floor), `>= 44px` comfortable click targets (`>= 24x24px` SC 2.5.8 floor). | SF Pro **Dynamic Type** (`11pt` floor, `17pt` body), **`44x44 pt`** minimum hit target, full safe-area insets. | Roboto **`sp` scaling** (`12sp` floor), **`48x48 dp`** minimum hit target (`8dp` min spacing), edge-to-edge system + IME insets. |

---

## 4. Eight Detailed Core User Flows

| # | Flow | Trigger -> Happy Path -> Guardrails & Edge Branches |
|---|---|---|
| **F-01** | **Onboarding Rumah Tangga** | Post-signup user with `0` households lands on Screen 5 -> Step 1 (Nama Rumah Tangga, IANA timezone default `Asia/Jakarta`, optional jumlah penghuni; or switch to `"Punya kode undangan?"` to join existing household via `POST /api/v1/invitations/accept`) -> Step 2 (Target harian rumah tangga `L/hari` with helper range, skippable with clear default notice) -> Step 3 (Tambah meteran utama pertama: nama, lokasi, unit `m³`/`L`, `contributes_to_household_total = true` locked on first main meter + optional reading awal) -> Redirect to Screen 6 Dashboard. *Guard:* Back button preserves form state; interrupted onboarding resumes cleanly on next sign-in. |
| **F-02** | **Pencatatan Angka Meteran (`L`/`m³` & Reset)** | User opens Screen 9 -> Selects meter (defaults to primary active meter if only 1) -> Sees prior valid reading + unit (`m³` or `L`) -> Enters cumulative reading + timestamp (defaults to `Sekarang`, rejects future timestamps > client/server skew, rejects negative values, warns on suspected accidental duplicate within narrow time window) -> Live preview displays backend-aligned canonical conversion (`1 m³ = 1.000 L`) -> **If `raw_value < previous_valid_raw_value`:** blocks silent negative delta and opens **Konfirmasi Reset / Ganti Meteran** dialog requiring explicit choice (`Koreksi angka yang salah ketik` vs. `Konfirmasi reset / penggantian meteran` + optional note -> sets `quality_status: METER_REPLACED` / confirmed reset boundary, logs `audit_logs`, breaks interval cleanly) -> Submit -> Server returns updated reading, interval delta (or reset break), updated `anomaly_baseline_status`, and updated `forecast_sufficiency_status` -> Toast/SnackBar confirmation. |
| **F-03** | **Pemantauan Dashboard** | User opens Screen 6 -> Backend returns server-aggregated household summary across active meters where `contributes_to_household_total = true` -> Displays: (1) Total & daily average with **`Catatan Langsung`** or **`Perkiraan Harian`** badge, (2) Household daily target waterline comparison, (3) Usage chart matching actual granularity (solid **`Catatan Langsung`** vs. hatched **`Perkiraan Harian`**), (4) Independent **`Perkiraan Bulan Ini`** card (**`Perkiraan Belum Tersedia`** `—` / **`Perkiraan Awal`** / **`Perkiraan Bulan Ini`**), (5) Independent **Status Pemantauan** rollup showing active **`Pemakaian tidak biasa (kemungkinan anomali)`** alerts OR per-meter **`Pola normal: X dari 7 catatan`** progress, (6) Top **`Saran Hemat Air`** + last recorded timestamp. |
| **F-04** | **Pengaturan Target Harian (`Goals`)** | `OWNER` opens Screen 12 -> Views active `target_liters_per_day`, effective date, current period cumulative target (sum of day-by-day active targets), and effective-dated history table -> Submits new target + `effective_date` (default today in household timezone) -> Inline notice confirms historical days keep their previous targets and historical readings are never mutated -> `MEMBER` sees read-only target progress + explanation (`"Pengaturan ini hanya bisa diubah oleh Pemilik Rumah."`). |
| **F-05** | **Tinjauan Peringatan & Anomali** | User opens Screen 13 (or clicks Dashboard alert banner) -> Sees per-meter readiness strip (**`Pemantauan Aktif`** / **`Pola normal: X dari 7 catatan`** / **`Perlu Konfirmasi Meteran`**) and filtered alert list -> Selects alert (**`Pemakaian Lebih Tinggi dari Biasanya`** · **`Pemakaian tidak biasa (kemungkinan anomali)`**) -> Opens **`Rincian Perbandingan`** (Evidence Snapshot) showing exact meter name, normal habit median `L/hari`, actual rate `L/hari`, relative ratio, minimum absolute delta threshold applied, interval start/end timestamps, and trigger reason -> Updates status (`Tandai Sudah Dicek`, `Tandai Selesai`, `Abaikan dengan catatan`) -> Optional quick link `"Tanya Tirta AI tentang lonjakan ini"` passing structured alert ID (never raw PII). |
| **F-06** | **Saran Hemat Air** | User opens Screen 14 -> Backend serves cached recommendation snapshot (deterministic rule-based candidates + Groq Bahasa Indonesia phrasing in Phase 6B; deterministic copy + **`Saran praktis (tanpa AI)`** badge when Groq unavailable/disabled) -> Each card separates **`Dari Catatan Rumah Anda`** (server facts) from **`Langkah Mudah Dicoba`** (practical steps) -> User marks `Membantu`, `Kurang Cocok`, or `Tandai Selesai` -> Manual `"Perbarui Saran"` button respects server cache TTL & rate limits (never auto-calls Groq on page render). |
| **F-07** | **Percakapan Tirta AI** | User opens Screen 15 -> Sees grounding banner (`"Tirta AI menjawab berdasarkan ringkasan data rumah tangga Anda tanpa mengirim data pribadi sensitif"`) + 3 starter Indonesian question chips -> Types question (visible character counter enforcing configured length limit) -> Backend strips PII, enforces per-user & global daily budgets, calls Groq -> Assistant replies in plain Bahasa Indonesia citing server aggregates only -> **Mutation guard:** if user asks to change a target or delete a reading, Tirta AI NEVER claims it happened; renders an explicit confirmation card linking to the standard API action -> **Fallback / Limit states:** on HTTP 429 (`Retry-After`), timeout, 5xx, budget exhaustion, or `AI_DISABLED`, shows non-blocking info banner with wait time / deterministic tips while keeping chat history readable. |
| **F-08** | **Undangan Anggota & Tata Kelola** | `OWNER` opens Screen 16 -> Clicks `Undang Anggota` -> Enters invitee email (optional label) & role (`MEMBER`) -> Backend creates `household_invitations` storing SHA-256 `token_hash` + expiry (`DEC-019`) -> **If SMTP unconfigured (`DEC-012`):** UI prominently displays **`[DEMO MODE — Email Not Sent]`** warning card with copyable invite link, short token/code, and expiry timestamp (`"Email tidak dikirim secara otomatis. Salin tautan atau kode di bawah dan bagikan langsung kepada anggota."`) -> Invitee opens link or enters code on Screen 5/16 -> `POST /api/v1/invitations/accept` validates token -> Joins household. `OWNER` can revoke pending invites or remove `MEMBER`s (sole remaining `OWNER` cannot remove self). |

---

## 5. Mandatory Domain UX Behaviors Contract (Non-Negotiable Across Web & Mobile)

| # | Mandatory UX Behavior | Exact UI & Copy Rule (Web + Mobile Parity) |
|---|---|---|
| **M-01** | **Meter Reading Units (`L`/`m³`), Validation & Reset Confirmation** | Always show meter's configured `raw_unit` (`m³` or `L`) inside the input suffix and show live canonical liter preview (`1 m³ = 1.000 L`, decimal-safe, 3 decimal places max). Reject negative numbers (`"Angka meteran tidak boleh negatif"`), future timestamps (`"Waktu pencatatan tidak boleh di masa depan"`), and accidental duplicate warnings. If `new_raw < last_valid_raw`, **never calculate negative usage** — open explicit reset/replacement confirmation modal explaining audit logging (`quality_status: SUSPECT_RESET -> METER_REPLACED`) and clean interval break. |
| **M-02** | **Measured vs. Estimated Labeling** | Every KPI card, chart series, and report row explicitly tags data in plain language as **`Catatan Langsung`** (solid `#0F766E` mark — consecutive daily direct readings) or **`Perkiraan Harian`** (diagonal-hatched `#3B6E8C` mark + info badge — multi-day reading averaged across calendar days). Sparse readings NEVER render fake day-by-day measured spikes. |
| **M-03** | **Per-Meter Anomaly Baseline Progress (`X/7`)** | Exposed independently per meter (`[Backend: anomaly_baseline_status]`) using plain Indonesian copy:<br>- `INSUFFICIENT_BASELINE`: Neutral badge + 7-segment bar reading **`"Pola normal: X dari 7 catatan"`** + helper `"Butuh 7 kali catatan berkala agar sistem mengenali kebiasaan air rumah Anda."` NEVER imply `"Aman / Tidak ada anomali"`.<br>- `RESET_PENDING`: Warning badge **`"Perlu konfirmasi meteran"`** — comparison paused until user confirms.<br>- `READY`: Success badge **`"Pemantauan aktif"`**. |
| **M-04** | **Forecast Display (`forecast_sufficiency_status`)** | Strictly decoupled from anomaly readiness (`[Backend: forecast_sufficiency_status]`):<br>- `INSUFFICIENT`: Display **`—`** (`null`), badge **`Perkiraan belum tersedia`**, helper `"Catat minimal 2 kali dalam 3 hari agar perkiraan bulan ini muncul."`<br>- `LOW_CONFIDENCE`: Display projected liters with **`Perkiraan awal`** warning badge and plain coverage disclosure (e.g., `"Baru dari 4 hari catatan, angkanya masih bisa berubah."`).<br>- `USABLE`: Display projected liters with **`Perkiraan bulan ini`** info badge. |
| **M-05** | **Strict Non-Diagnostic Anomaly Wording** | Use calm everyday heading **`"Pemakaian Lebih Tinggi dari Biasanya"`** paired with mandatory accurate status **`"Pemakaian tidak biasa (kemungkinan anomali)"`** and plain reassurance `"Bukan pasti pipa bocor. Periksa keran, tangki toilet, atau aktivitas rumah pada tanggal tersebut."` NEVER display `"Pipa bocor terdeteksi"` or `"Sensor mendeteksi kebocoran"`. Always pair with expandable **`Rincian Perbandingan`** (immutable Evidence Snapshot). |
| **M-06** | **Sub-Meter Non-Overlapping Guidance** | On Screen 8 (Add/Edit Meter), ask in plain language (`[Backend: contributes_to_household_total]`): `"Apakah air di meteran ini sudah melewati meteran utama?"`<br>- **`Meteran Utama (dihitung ke total rumah)`** (`true`): *"Pilih ini untuk meteran utama PDAM atau sumber air terpisah."*<br>- **`Meteran Tambahan (dipantau terpisah)`** (`false`): *"Pilih ini jika airnya sudah melewati meteran utama (mis. meteran taman atau kamar kos) agar pemakaian tidak terhitung dua kali. Riwayat dan pemantauannya tetap aktif."* |
| **M-07** | **Invitation Demo Mode Notice** | Whenever email delivery is unconfigured (`DEC-012`), Screen 16 MUST display the mandatory tag **`[DEMO MODE — Email Not Sent]`** paired with plain guidance: `"Email undangan belum dikirim otomatis. Salin tautan atau kode di bawah, lalu kirim lewat WhatsApp atau pesan ke anggota keluarga."` |
| **M-08** | **Tirta AI Fallback, Limits & Mutation Safety** | Never auto-invoke AI on dashboard load. Show plain Bahasa Indonesia notices (`"Tirta AI sedang sibuk — coba lagi dalam 45 detik. Sementara itu, lihat saran praktis di bawah."`) without exposing vendor names (`Groq`) or HTTP codes (`429`). Always show an explicit confirmation button before any setting change requested in chat. |
| **M-09** | **Analytics & Reports Printable / Exportable Output (Screen 11)** | Always provide clean **`Laporan Pemakaian Air`** with **`Cetak / Simpan PDF`** (Web `@media print` A4; Mobile native print/share) and conditional **`Unduh Tabel (CSV)`** (gated by `DEC-012` server security controls without exposing jargon like `RBAC` or `formula-injection` to end users). |

---

## 6. Exhaustive 18-Screen Specification (Web & Mobile)

> Every screen below matches [`docs/PRD.md`](../PRD.md) Section 4.2 verbatim (`1` through `18`). All 5 states (`Loading`, `Empty`, `Error`, `Success`, `Permission`) and key Bahasa Indonesia UI copy are explicitly defined.

---

### Screen 1 — Public Landing / Product Introduction
- **Mode & Routes:** `Persuade` · Web: `/` · Mobile: `/welcome` (first launch only when unauthenticated).
- **Purpose & Primary Action:** Immerse visitors immediately in ZenQua's calm underwater theme (`DEC-024` Option A), communicate the hardware-free `Catat -> Pahami -> Hemat` value proposition honestly, and route visitors to Sign Up (`Mulai Sekarang`) or Sign In (`Masuk`).
- **Components:**
  - *Web:* Full-screen underwater background (`100vw x 100vh`) rendered by a single-pass raw **WebGL2 GLSL fragment shader** (**`<= 8 KB` gzipped** budget; measured **`7.62 KB` gzipped**, zero Three.js/R3F per `DEC-024` amended) calibrated to `underwater.avif`: glossy Snell-refracted ocean surface waves above, sunlit tropical cerulean midwater with feathered volumetric god rays, receding coral-sand seabed with Beer-Lambert absorption and domain-warped Voronoi caustic filaments + RGB dispersion below, and interactive pointer/touch refraction ripples (`<= 30 FPS`, `dpr <= 1.5`, auto-pause off-screen/hidden tab, static CSS fallback for `prefers-reduced-motion` / WebGL unavailable). Floating **Luminous Light Apple Liquid Glass** top bar (`rgba(242, 251, 255, 0.62)`, `ZenQua` mark, `Cara Kerja · Fitur · Privasi`, **`Hemat Baterai`** toggle, `Masuk` / `Daftar`); deep-ocean ink editorial hero inside Luminous Light Liquid Glass (`rgba(242, 251, 255, 0.58)`, `#062433` / `#0F384A`, `5.78:1`–`15.62:1` WCAG AA/AAA across darkest wave trough to `#FFFFFF` caustic peak) with calm deep-ocean primary CTA (`#0C4B5C` / `#FFFFFF`, `9.65:1`) and translucent Liquid Glass secondary CTA (`rgba(255, 255, 255, 0.66)`, `8.99:1`–`16.06:1`); below-the-fold solid daylight ledger section (`01 Catat -> 02 Pahami -> 03 Hemat` + lightweight static SVG hydrological chart preview labeled `Data contoh` + transparency/UAS footer).
  - *Mobile (iOS/Android):* Compact single-screen underwater welcome rendered via Flutter native **`ui.FragmentShader` (`FragmentProgram` on Impeller)** with touch ripple feedback, automatic static fallback under Reduce Motion / **`Hemat Baterai`**, crisp value summary, 3 scannable bullets, and thumb-zone primary/secondary CTAs (`Buat Akun`, `Sudah punya akun? Masuk`) inside safe areas.
- **API & Data:** None required (static/SSR; shader lazy-initializes after LCP without blocking first paint).
- **UI States:**
  - `Loading`: Instant SSR static underwater CSS gradient render (`0ms` LCP block); WebGL2 / `FragmentProgram` upgrades progressively post-paint.
  - `Empty`: N/A (editorial static content always bundled).
  - `Error`: If WebGL2 context fails/loses or GPU is software-rendered, degrades silently to the static underwater CSS atmosphere without broken canvas artifacts; if session check fails transiently, remains on Landing with clickable `Masuk` / `Daftar`.
  - `Success`: Full underwater hero + **`Hemat Baterai`** toggle rendered; valid signed-in session auto-redirects to `/dashboard` (or `/onboarding` if no household).
  - `Permission`: Publicly accessible; authenticated users redirect to workspace unless visiting via explicit logo link.
- **Key Bahasa Indonesia Copy:** Hero: `"Pantau dan hemat air rumah tangga, cukup dari angka meteran."` · Subcopy: `"Tanpa alat tambahan. Catat berkala, pahami kebiasaan air keluarga, dan temukan lonjakan lebih awal."` · CTAs: `"Mulai Gratis"`, `"Masuk"`, `"Hemat Baterai"`.

---

### Screen 2 — Sign In
- **Mode & Routes:** `Operate` (Entry over `DEC-024` underwater backdrop) · Web: `/auth/sign-in` · Mobile: `/auth/sign-in`.
- **Purpose & Primary Action:** Authenticate an existing user via Supabase Auth and establish a verified session for NestJS `/api/v1` calls.
- **Components:** Centered high-contrast ledger auth card (`max-width: 420px` Web; full-height scrollable form with IME inset on Mobile) framed over the calm `DEC-024` underwater backdrop (paused/static under `prefers-reduced-motion` or **`Hemat Baterai`**; Liquid Glass applied strictly to outer header/back pill, keeping form inputs solid `#FFFFFF` for guaranteed WCAG 2.2 AA readability), `Email` input (`type="email"`, `autocomplete="email"`), `Kata Sandi` input with accessible show/hide toggle (`aria-pressed`), `Lupa kata sandi?` link (Screen 4), primary `Masuk` button, link `Belum punya akun? Daftar` (Screen 3).
- **API & Data:** Supabase Auth `POST /auth/v1/token?grant_type=password` -> subsequent `GET /api/v1/me` & `GET /api/v1/households` to route to Dashboard or Onboarding.
- **UI States:**
  - `Loading`: Submit button disabled with inline spinner + `"Memeriksa akun..."`; inputs locked to prevent double submit.
  - `Empty`: Clean form with visible labels and focus on `Email` field (Web).
  - `Error`: Non-enumerating auth error (`"Email atau kata sandi tidak sesuai. Periksa kembali dan coba lagi."`), unconfirmed email guidance (`DEC-020`), or rate-limit message (`"Terlalu banyak percobaan masuk. Coba lagi dalam beberapa menit."`). Never wipes typed email.
  - `Success`: Stores session securely (HTTP-only/secure storage on Web; Keychain/Keystore secure storage on Flutter) and routes to Screen 6 (if household exists) or Screen 5 (if `0` households).
  - `Permission`: Public; already signed-in users redirect to Screen 6.
- **Key Bahasa Indonesia Copy:** Title: `"Masuk ke ZenQua"` · CTA: `"Masuk"` · Link: `"Lupa kata sandi?"` · Footer: `"Belum punya akun? Daftar"`.

---

### Screen 3 — Sign Up
- **Mode & Routes:** `Operate` · Web: `/auth/sign-up` · Mobile: `/auth/sign-up`.
- **Purpose & Primary Action:** Create a new user account via Supabase Auth with clear password requirements and honest email-confirmation guidance (`DEC-020`).
- **Components:** `Nama Tampilan` (used for household member list & reading recorder attribution), `Email`, `Kata Sandi` (inline policy checklist: min 8 chars, mixed characters), `Konfirmasi Kata Sandi`, privacy summary notice (minimal data collected, PII stripped before AI), primary `Buat Akun` CTA.
- **API & Data:** Supabase Auth `POST /auth/v1/signup` -> creates profile on first backend bootstrap (`GET /api/v1/me` / `POST /api/v1/households`).
- **UI States:**
  - `Loading`: Disabled primary CTA `"Membuat akun..."`.
  - `Empty`: Default blank form with live inline validation after blur.
  - `Error`: Specific field errors (mismatch, weak password, invalid email format) or safe account-creation error (`"Pendaftaran tidak dapat diproses saat ini. Coba lagi atau gunakan halaman Masuk."`).
  - `Success`: Either displays `"Periksa kotak masuk email Anda untuk konfirmasi akun"` (when email confirmation is active per `DEC-020`) with a resend cooldown button, OR proceeds directly to Screen 5 (Onboarding) when immediate session is issued in staging/local.
  - `Permission`: Public; signed-in users redirect to Screen 6.
- **Key Bahasa Indonesia Copy:** Title: `"Buat Akun ZenQua"` · Privacy note: `"ZenQua hanya menyimpan data minimal untuk memantau pemakaian air rumah tangga Anda."` · CTA: `"Buat Akun"`.

---

### Screen 4 — Password Reset
- **Mode & Routes:** `Operate` · Web: `/auth/reset-password` (+ callback `/auth/update-password`) · Mobile: `/auth/reset-password` (deep-link handled via `go_router`).
- **Purpose & Primary Action:** Allow users to request a password reset email and securely set a new password via Supabase Auth recovery flow.
- **Components:** Step A (`Email` field + `Kirim Tautan Atur Ulang` button + link back to Sign In); Step B (opened via verified recovery link: `Kata Sandi Baru`, `Konfirmasi Kata Sandi Baru`, `Simpan Kata Sandi Baru`).
- **API & Data:** Supabase Auth `POST /auth/v1/recover` and `PUT /auth/v1/user`.
- **UI States:**
  - `Loading`: Button disabled `"Mengirim tautan..."` / `"Menyimpan kata sandi..."`.
  - `Empty`: Clean email request form.
  - `Error`: Expired/invalid recovery link banner (`"Tautan atur ulang sudah kedaluwarsa atau tidak valid. Minta tautan baru."`) or rate-limit wait notice (`DEC-020`).
  - `Success`: Non-enumerating confirmation (`"Jika email terdaftar, tautan atur ulang kata sandi telah dikirim. Periksa kotak masuk atau folder spam Anda."`); after password update -> redirects to Screen 2 with confirmation banner.
  - `Permission`: Step A public; Step B requires valid Supabase recovery token.
- **Key Bahasa Indonesia Copy:** Title: `"Atur Ulang Kata Sandi"` · CTA: `"Kirim Tautan Atur Ulang"` · Back: `"Kembali ke halaman Masuk"`.

---

### Screen 5 — Onboarding Household
- **Mode & Routes:** `Operate` · Web: `/onboarding` · Mobile: `/onboarding`.
- **Purpose & Primary Action:** Guide a newly signed-up user with zero households to either (a) create their first household, daily target, and main water meter in 3 focused steps, or (b) accept an existing household invitation code/link.
- **Components:**
  - Compact 3-step indicator (`1. Rumah Tangga`, `2. Target Harian`, `3. Meteran Pertama` — vertical rail on Web desktop inspired by `REF-03`, horizontal step pills on Mobile).
  - Alternate entry card at top of Step 1: `"Diundang ke rumah tangga lain? Masukkan kode undangan"` (expands token input -> `POST /api/v1/invitations/accept`).
  - Step 1: `Nama Rumah Tangga` (e.g., `"Rumah Keluarga Sari"`), `Zona Waktu` (IANA dropdown defaulting to detected `Asia/Jakarta` / `Asia/Makassar` / `Asia/Jayapura`), optional `Jumlah Penghuni` (helper only).
  - Step 2: `Target Harian Rumah Tangga (Liter/hari)` numeric input with preset chips (`300 L`, `450 L`, `600 L`) — skippable (`Lewati dulu`).
  - Step 3: `Nama Meteran` (default `"Meteran Utama"`), `Lokasi` (optional, e.g., `"Teras Depan"`), `Satuan Meteran` (`m³` or `L`), non-overlapping note explaining this meter counts toward household totals, and optional `Angka Awal Meteran` field.
- **API & Data:** `POST /api/v1/households` (`DEC-019` atomic household + `OWNER` creation), `POST /api/v1/households/:hid/goals`, `POST /api/v1/households/:hid/meters`, optional `POST /api/v1/households/:hid/meters/:mid/readings`, or `POST /api/v1/invitations/accept`.
- **UI States:**
  - `Loading`: Step submit locks controls (`"Menyiapkan rumah tangga..."`); skeleton while checking existing memberships on mount.
  - `Empty`: Default pre-filled smart defaults (`Asia/Jakarta`, unit `m³`).
  - `Error`: Inline validation errors or invalid/expired invite token message (`"Kode undangan tidak valid atau sudah kedaluwarsa. Minta tautan baru kepada Pemilik Rumah."`) without erasing prior step inputs.
  - `Success`: Completes setup and navigates to Screen 6 (Dashboard) with confirmation banner.
  - `Permission`: Requires authenticated session; users who already have a household can still access `/onboarding?mode=create` to add a second household or accept an invite.
- **Key Bahasa Indonesia Copy:** Title: `"Siapkan Rumah Tangga Anda"` · Step 2 helper: `"Target harian berlaku untuk seluruh meteran utama rumah tangga dan dapat diubah kapan saja tanpa mengubah riwayat lama."` · CTA: `"Lanjut"`, `"Selesai & Buka Ringkasan"`.

---

### Screen 6 — Main Dashboard
- **Mode & Routes:** `Operate` · Web: `/dashboard` · Mobile: Tab 1 (`Ringkasan`).
- **Purpose & Primary Action:** Give an immediate, honest snapshot of household water usage, target attainment, forecast sufficiency, per-meter anomaly readiness/alerts, and actionable next steps — with 1-click/1-tap entry to `Catat Meteran`.
- **Components:**
  - *Top Header:* Household switcher (if user belongs to >1 household), period selector (`7 Hari`, `30 Hari`, `Bulan Ini`), last recorded meter timestamp (`"Catatan terakhir: 7 Des 2026, 07:15 WIB"`), primary `Catat Meteran` button (Web) / `+` button (iOS) / FAB (Android).
  - *Active Alert Banner (conditional):* Appears at top only when unresolved anomaly (`Pemakaian tidak biasa / kemungkinan anomali`) or `RESET_PENDING` reading exists -> deep link to Screen 13 / Screen 9.
  - *Asymmetric Primary Row (Web 8+4 cols; Mobile vertical stack):*
    - **Hydrological Usage Chart Card (`DESIGN.md` Signature Component):** Slim rounded daily/interval bars (solid `#0F766E` for **`Catatan Langsung`**, diagonal-hatched `#3B6E8C` for **`Perkiraan Harian`**), horizontal dashed target waterline (`Target: 450 L/hari`), sparse right Y-axis, anomaly highlight marker, and explicit legend (**`Catatan Langsung`** | **`Perkiraan Harian`** | `Target harian`).
    - **Right Status Stack (3 focused cards):**
      1. *Total & Rata-Rata Harian:* KPI figure + explicit unit (`L` & `L/hari`), **`Catatan Langsung`** or **`Perkiraan Harian`** pill, household daily target variance (`Sesuai Target` / `Melebihi Target`), and prior-period comparison when data suffices.
      2. *`Perkiraan Bulan Ini` (`forecast_sufficiency_status`):* Strictly follows Rule `M-04` (`INSUFFICIENT` shows `—` + **`Perkiraan Belum Tersedia`**; `LOW_CONFIDENCE` shows estimate + **`Perkiraan Awal`**; `USABLE` shows estimate + **`Perkiraan Bulan Ini`**).
      3. *Status Pemantauan (`anomaly_baseline_status`):* Summarizes per-meter readiness (e.g., **`"Meteran Utama: Pola normal: 4 dari 7 catatan"`** with 7-segment progress track, OR **`"Pemantauan Aktif · 1 kemungkinan anomali"`** linking to Screen 13).
  - *Secondary Row:* Top 2 **`Saran Hemat Air`** cards (link to Screen 14) + quick prompt card for `Tirta AI` (link to Screen 15).
- **API & Data:** `GET /api/v1/households/:hid/dashboard?period=30d` (Phase 6A; returns `contributing_meters_count`, `excluded_submeters_count`, `total_liters`, `daily_average_liters`, `data_measurement_kind: MEASURED | ESTIMATED | MIXED`, `active_target_liters_per_day`, `period_target_liters`, `series[]`, `prior_period_comparison`, `forecast: { forecast_sufficiency_status, projected_total_liters, measured_days, measured_intervals }`, `meter_baselines[]: { meter_id, meter_name, anomaly_baseline_status, valid_intervals_count, required_intervals: 7 }`, `open_alerts_summary`, `top_recommendations[]`, `last_reading_at`).
- **UI States:**
  - `Loading`: Structured skeleton matching KPI cards and chart height (zero layout shift CLS < 0.1).
  - `Empty`: Two honest sub-states: (a) `0` meters -> prompt `"Tambahkan meteran air pertama Anda"` (Screen 8); (b) `0` or `1` reading -> welcome ledger card showing `"Catat minimal 2 kali agar pemakaian harian mulai muncul"` + **`Pola normal: 0 dari 7 catatan`** + **`Perkiraan Belum Tersedia`** + primary `Catat Meteran` CTA.
  - `Error`: Non-destructive inline error panel (`"Data gagal dimuat. Periksa internet Anda, lalu ketuk Coba Lagi."`) with `Coba Lagi` button and safe request ID in collapsible detail.
  - `Success`: Full dashboard rendered with identical server values across Web and Mobile.
  - `Permission`: Both `OWNER` and `MEMBER` can view; `MEMBER` sees read-only target badge without quick-edit icon; unauthorized household ID returns `403/404` error screen redirecting to user's allowed household list.
- **Key Bahasa Indonesia Copy:** Title: **`"Ringkasan Air Rumah"`** · Primary CTA: **`"Catat Meteran"`** · Additional-meter footnote (when additional meters exist): `"Total rumah hanya menghitung Meteran Utama (X meteran aktif; Y Meteran Tambahan dipantau terpisah)."`

---

### Screen 7 — Water Meters List / Detail
- **Mode & Routes:** `Operate` · Web: `/meters` & `/meters/:meterId` (master-detail split on desktop `>= 1024px`, stacked on narrow screens) · Mobile: Tab 2 (`Meteran`) pushing `/meters/:meterId`.
- **Purpose & Primary Action:** Manage all household meters, clearly distinguishing **`Meteran Utama`** (`contributes_to_household_total = true`) from **`Meteran Tambahan`** (`contributes_to_household_total = false`), inspecting each meter's individual readiness (**`Pola normal: X dari 7 catatan`** / **`Perlu Konfirmasi Meteran`** / **`Pemantauan Aktif`**) and recent readings.
- **Components:**
  - *Meters List:* Cards/list tiles grouped into **`Meteran Utama (Dihitung ke total rumah)`** and **`Meteran Tambahan (Dipantau terpisah)`** plus collapsible `Meteran Nonaktif`. Each row shows name, location, source unit (`m³`/`L`), last reading + timestamp, role badge, and per-meter readiness (**`Pola normal: 4 dari 7 catatan`** / **`Perlu Konfirmasi Meteran`** / **`Pemantauan Aktif`**).
  - *Meter Detail Pane:* Full meter metadata, 7-segment pattern-readiness bar, per-meter mini consumption trend, quick actions (`Catat Meteran`, `Lihat Riwayat`, `Ubah Meteran`, `Nonaktifkan/Aktifkan` for `OWNER`).
- **API & Data:** `GET /api/v1/households/:hid/meters`, `GET /api/v1/households/:hid/meters/:mid`, `PATCH /api/v1/households/:hid/meters/:mid/status`.
- **UI States:**
  - `Loading`: List tile skeletons + detail panel skeleton.
  - `Empty`: `"Belum ada meteran terdaftar. Tambahkan meteran air pertama untuk mulai mencatat pemakaian."` + `Tambah Meteran` CTA (`OWNER`) or `"Pengaturan ini hanya bisa diubah oleh Pemilik Rumah."` (`MEMBER`).
  - `Error`: Inline retry banner with preserved list scroll position.
  - `Success`: Synchronized list & detail with explicit **`Meteran Utama`** vs. **`Meteran Tambahan`** separation.
  - `Permission`: `OWNER` can create/edit/deactivate/reactivate meters; `MEMBER` can view meters and click `Catat Meteran`, while add/edit/deactivate controls are hidden or marked `Khusus Pemilik Rumah`.
- **Key Bahasa Indonesia Copy:** Title: **`"Meteran Air Rumah"`** · CTA: **`"Tambah Meteran"`** · Additional-meter pill: **`"Meteran Tambahan · Dipantau terpisah"`**.

---

### Screen 8 — Add / Edit Meter
- **Mode & Routes:** `Operate` · Web: `/meters/new`, `/meters/:meterId/edit` · Mobile: Modal sheet (iOS) / full-screen form dialog (Android).
- **Purpose & Primary Action:** Register a new manual water meter or update an existing meter's label, location, or aggregation flag without corrupting historical raw readings.
- **Components:** `Nama Meteran` (required, e.g., `"Meteran Utama PDAM"`), `Label Lokasi` (optional, e.g., `"Garasi / Teras"`), `Satuan Meteran` segmented/radio choice (`Meter Kubik (m³)` | `Liter (L)` — locked with explanation once readings exist to prevent silent unit corruption), `Sumber Pencatatan` (read-only badge `Input Manual (MVP)`), **Non-Overlapping Aggregation Card (`contributes_to_household_total`)** with two descriptive radio options (Rule `M-06`), `Simpan Meteran` & `Batal` actions.
- **API & Data:** `POST /api/v1/households/:hid/meters`, `PATCH /api/v1/households/:hid/meters/:mid`.
- **UI States:**
  - `Loading`: Save button disabled `"Menyimpan meteran..."`; edit mode shows form skeleton while fetching meter.
  - `Empty`: Clean creation form defaulting to `m³` and `contributes_to_household_total = true` (if no contributing meter exists) or asking user explicitly when a contributing meter already exists (preventing accidental double-counting!).
  - `Error`: Field-level validation errors (duplicate meter name, required fields) or server conflict error.
  - `Success`: Saves meter, writes audit log, returns to Screen 7 with confirmation notice (`"Meteran berhasil disimpan"`).
  - `Permission`: `OWNER` only. Direct URL access by `MEMBER` renders a clear permission card (`"Pengaturan ini hanya bisa diubah oleh Pemilik Rumah."`) with back button to Screen 7.
- **Key Bahasa Indonesia Copy:** Title: `"Tambah Meteran Air"` / `"Ubah Meteran Air"` · Additional-meter warning: `"Pilih Meteran Tambahan jika air pada meteran ini sudah melewati meteran utama agar total rumah tidak terhitung ganda."`

---

### Screen 9 — Add Meter Reading
- **Mode & Routes:** `Operate` · Web: `/readings/new` (and quick drawer from Dashboard) · Mobile: Modal sheet (iOS) / full-screen bottom-sheet form (Android).
- **Purpose & Primary Action:** Enable fast, error-proof entry of a cumulative meter reading in `L` or `m³` with live canonical conversion and fail-safe reset/replacement confirmation.
- **Components:**
  - `Pilih Meteran` selector (shows unit & last valid reading right underneath so user never switches screens to check).
  - **Reference Strip:** `"Catatan valid terakhir: 141,200 m³ (141.200 L) pada 5 Des 2026, 07:10 WIB"`.
  - **Numeric Input (`DESIGN.md` Meter Reading Field):** `inputMode="decimal"`, `tabular-nums`, explicit unit suffix (`m³` or `L`), live computed canonical preview (`= 142.500 L`) and live estimated interval preview (`+1.300 L dalam 2 hari · ~650 L/hari` when `>= last_valid`).
  - `Waktu Pencatatan` date/time picker (defaults to current household time; native Cupertino/Material pickers on Mobile).
  - `Catatan Opsional` (e.g., `"Cek rutin pagi"`, max 200 chars).
  - **Conditional Confirmation Dialog — Reset / Penggantian Meteran:** Triggered automatically before/on submit when entered value `< previous_valid_raw_value`: displays old value vs. new value, explains negative consumption is never computed, requires explicit selection (`Koreksi Angka` vs. `Konfirmasi Reset / Penggantian Meteran` + mandatory reason checkbox acknowledging audit log & baseline interval break).
- **API & Data:** `POST /api/v1/households/:hid/meters/:mid/readings` (supports explicit `reset_confirmed: true`, `reset_reason`, `quality_status: METER_REPLACED` when confirmed).
- **UI States:**
  - `Loading`: Submit button disabled `"Menyimpan catatan..."`; meter reference strip skeleton on load.
  - `Empty`: If household has `0` active meters, displays empty state redirecting to Screen 8 (`Tambah Meteran`).
  - `Error`: Specific plain-language errors: negative value (`"Angka meteran tidak boleh kurang dari 0"`), future timestamp (`"Waktu pencatatan tidak boleh melebihi waktu saat ini"`), duplicate reading warning (`"Catatan dengan angka dan waktu serupa sudah ada. Periksa riwayat sebelum menyimpan."`), or unconfirmed lower reading prompting the Reset modal. Never wipes user's typed number.
  - `Success`: Displays concise calculation receipt (`"Tersimpan: +1.300 L (Catatan Langsung). Pola normal Meteran Utama: 5 dari 7 catatan."` OR `"Meteran Baru / Kembali ke Nol dikonfirmasi dan dicatat di riwayat."`) and returns to previous screen.
  - `Permission`: Both `OWNER` and `MEMBER` can submit readings for active meters in their household; deactivated meters are locked with explanation.
- **Key Bahasa Indonesia Copy:** Title: **`"Catat Angka Meteran"`** · Field: **`"Angka di Meteran Air"`** · CTA: **`"Simpan Catatan"`** · Reset modal title: **`"Angka Lebih Kecil dari Catatan Terakhir"`** (`Meteran Baru / Kembali ke Nol`).

---

### Screen 10 — Reading History
- **Mode & Routes:** `Operate` · Web: `/readings` · Mobile: Accessed from Tab 2 (`Meteran -> Riwayat`) or Dashboard link.
- **Purpose & Primary Action:** Inspect, filter, and audit the chronological ledger of all recorded readings with raw values, canonical liters, interval deltas, measurement quality statuses, and recorder attribution.
- **Components:** Filter bar (`Semua Meteran` / specific meter, `Rentang Tanggal`, `Status Catatan`: `Semua | Normal | Perlu Cek | Meteran Baru / Kembali ke Nol | Dikoreksi`), cursor/page pagination controls (`20` rows/page — Green Computing bounded fetch). Web displays a clean hairline-bordered `tabular-nums` table (`Tanggal & Waktu`, `Meteran`, `Angka Tercatat`, **`Total (Liter)`**, `Pemakaian`, `Status`, `Pencatat`, `Aksi`); Mobile renders scannable stacked ledger cards with expandable detail sheet. Actions: confirm pending `SUSPECT_RESET`, correct reading (audited), or delete mistaken reading (confirmed & audited, `OWNER` only).
- **API & Data:** `GET /api/v1/households/:hid/readings?waterMeterId=&from=&to=&page=1&pageSize=20`, `PATCH /api/v1/households/:hid/readings/:rid` (audited correction), `DELETE /api/v1/households/:hid/readings/:rid`.
- **UI States:**
  - `Loading`: 5-row table/card skeleton.
  - `Empty`: (a) No readings yet -> `"Belum ada catatan meteran"` + `Catat Meteran Pertama`; (b) Filter yields `0` rows -> `"Tidak ada catatan di tanggal yang dipilih."` + `Tampilkan Semua` button.
  - `Error`: Inline fetch error with `Coba Lagi` (preserves active filter query params).
  - `Success`: Paginated ledger where reset boundaries show a clear horizontal divider (`"— Meteran Baru / Kembali ke Nol — hitungan dilanjutkan dari sini —"`).
  - `Permission`: Both `OWNER` and `MEMBER` view full household reading history; destructive edits/deletions follow backend RBAC rules with clear disabled/hidden state and audit trail notice.
- **Key Bahasa Indonesia Copy:** Title: **`"Riwayat Catatan Meteran"`** · Reset divider: **`"Meteran Baru / Kembali ke Nol — hitungan dilanjutkan dari sini"`** · Column labels: **`"Angka Tercatat (L / m³)"`**, **`"Total (Liter)"`**.

---

### Screen 11 — Analytics and Reports *(Mandatory Printable / Exportable Report Output)*
- **Mode & Routes:** `Operate` · Web: `/analytics` · Mobile: Tab 3 (**`Laporan`**).
- **Purpose & Primary Action:** Provide deeper period-over-period water analytics and generate an honest, verifiable **`Laporan Pemakaian Air`** that users and UAS evaluators can print/save as PDF or export via security-gated CSV (`DEC-012`).
- **Components:**
  - *Filter & Report Toolbar:* Period selector (`7 Hari`, `30 Hari`, `Bulan Ini`, `Bulan Lalu`, `Rentang Kustom` bounded to max 365 days), Meter scope selector (**`Total Rumah (Meteran Utama)`** vs. individual meter/**`Meteran Tambahan`** inspection), **`Cetak / Simpan PDF`** button (always available), and conditional **`Unduh Tabel (CSV)`** button (active only when `DEC-012` controls pass; clearly labeled with bounded row/date policy).
  - *Executive Report Summary Header (visible on screen & `@media print`):* Household name, display timezone (`WIB`/`WITA`/`WIT`), selected date range, generation timestamp, **`Meteran Utama`** count vs. **`Meteran Tambahan`** count, and measurement transparency disclosure (**`Catatan Langsung`** vs. **`Perkiraan Harian`**).
  - *Analytics Blocks:*
    1. KPI Summary Strip: Total Consumption (`L` & `m³`), Daily Average (`L/hari`), Active Target Cumulative Attainment (`%` & delta `L`), Prior-Period Comparison (or `"Periode pembanding belum cukup"`).
    2. Trend Chart: Solid **`Catatan Langsung`** vs. hatched **`Perkiraan Harian`** bars + dashed target waterline + inline annotations (`REF-06`, `REF-07`, `REF-08`).
    3. Per-Meter Contribution Table: Lists each meter's raw span, **`Total (Liter)`**, average `L/hari`, role flag (**`Meteran Utama`** vs. **`Meteran Tambahan`**), and readiness status (**`Pemantauan Aktif`** / **`Pola normal: X dari 7 catatan`**).
    4. Forecast & Anomaly Summary Block: Independent **`Perkiraan Bulan Ini`** status + count/summary of unusual-usage alerts during the period.
  - *Mobile Adaptation:* Vertical scroll of collapsible summary sections; chart optimized with right-aligned sparse Y-axis (`REF-08`); tapping **`Cetak / Simpan PDF`** opens native OS share/print sheet for the formatted report summary.
- **API & Data (Phase 6A):** `GET /api/v1/households/:hid/analytics?from=&to=&meterId=`, `GET /api/v1/households/:hid/reports/summary?from=&to=`, conditional `GET /api/v1/households/:hid/reports/export.csv?from=&to=` (RBAC-checked, rate-limited, bounded rows/days, CSV formula-injection sanitized per `DEC-012`).
- **UI States:**
  - `Loading`: Chart & table skeletons; export button shows `"Menyiapkan laporan..."` while generating.
  - `Empty`: `"Belum cukup catatan di tanggal ini untuk membuat laporan."` + suggestion to expand date range or log reading.
  - `Error`: Fetch error with retry; CSV rate-limit (`429`) shows plain `"Terlalu sering mengunduh. Tunggu sebentar lalu coba lagi."`
  - `Success`: Full interactive analytics + print-ready A4 report layout (`@media print` hides sidebar/buttons, switches to crisp ink-on-white typography, includes table pagination cleanly).
  - `Permission`: Both `OWNER` and `MEMBER` can view analytics and print reports; CSV export respects backend household RBAC (`DEC-012`).
- **Key Bahasa Indonesia Copy:** Title: **`"Laporan Pemakaian Air"`** · CTAs: **`"Cetak / Simpan PDF"`**, **`"Unduh Tabel (CSV)"`** · Transparency footnote: **`"Angka bertanda Perkiraan Harian adalah rata-rata dari beberapa hari catatan, bukan hasil alat pengukur otomatis harian."`**

---

### Screen 12 — Goals / Targets
- **Mode & Routes:** `Operate` · Web: `/goals` · Mobile: Accessed from Dashboard target card or Tab 5 (`Lainnya -> Target Harian`).
- **Purpose & Primary Action:** Configure and track the household-level daily water consumption target (`target_liters_per_day`, canonical liters/day, effective-dated in household timezone — `DEC-014`).
- **Components:**
  - *Active Target Card:* Large KPI (`450 L/hari`), effective date (`Berlaku sejak 1 Des 2026 · Asia/Jakarta`), clear scope statement (`"Dibandingkan terhadap total seluruh meteran independen rumah tangga"`), current-month progress bar (`Terpakai 5.740 L dari target berjalan 6.300 L · Sesuai Target`).
  - *Update Target Form (`OWNER` only):* Numeric input (`L/hari`) + quick contextual helper (`~150 L/orang/hari` informational reference — never presented as a mandatory government quota), `Tanggal Mulai Berlaku` picker (`effective_date`), explanatory callout (`"Mengubah target akan membuat catatan target baru mulai tanggal berlaku. Data pemakaian dan target periode sebelumnya tidak berubah."`), `Simpan Target Baru` CTA.
  - *Effective-Dated Target History Table:* Chronological list of past targets (`Tanggal Berlaku`, `Target Harian`, `Diubah Oleh`).
- **API & Data:** `GET /api/v1/households/:hid/goals`, `POST /api/v1/households/:hid/goals` (`OWNER` only).
- **UI States:**
  - `Loading`: Active target & history skeleton.
  - `Empty`: `"Target harian rumah tangga belum diatur. Tetapkan target agar ZenQua dapat menampilkan progres harian Anda."` + `Atur Target Harian` (`OWNER`).
  - `Error`: Rejects zero/negative/unrealistic values (`"Target harian harus lebih besar dari 0 liter"`), preserves input on network error.
  - `Success`: Updates active target and appends new row to effective-dated history + audit log.
  - `Permission`: `OWNER` creates/updates targets; `MEMBER` views active target, progress, and history with a calm info notice (`"Pengaturan ini hanya bisa diubah oleh Pemilik Rumah."`).
- **Key Bahasa Indonesia Copy:** Title: `"Target Pemakaian Harian"` · CTA: `"Simpan Target Baru"` · History label: `"Riwayat Perubahan Target"`.

---

### Screen 13 — Alerts / Anomalies
- **Mode & Routes:** `Operate` · Web: `/alerts` · Mobile: Accessed from Dashboard alert banner/card or Tab 5 (`Lainnya -> Peringatan`).
- **Purpose & Primary Action:** Surface per-meter unusual-usage alerts transparently with immutable **`Rincian Perbandingan`** (Evidence Snapshot) and honest per-meter readiness (**`Pola normal: X dari 7 catatan`** / **`Perlu Konfirmasi Meteran`** / **`Pemantauan Aktif`**).
- **Components:**
  - *Per-Meter Readiness Strip (Always visible at top):* One compact pill/progress card per active meter showing exact plain-language status (**`Pemantauan Aktif`** / **`Pola normal: 4 dari 7 catatan`** / **`Perlu Konfirmasi Meteran`**). Prevents false sense of safety during cold start.
  - *Alert Filters:* Status (`Aktif`, `Sudah Dicek`, `Selesai`, `Semua`), Meteran, Tingkat Perhatian.
  - *Alert List & **`Rincian Perbandingan`** (Evidence Snapshot) Detail:* Each alert uses heading **`"Pemakaian Lebih Tinggi dari Biasanya"`** and mandatory non-diagnostic status **`"Pemakaian tidak biasa (kemungkinan anomali)"`** + meter name + dates. Expanding/tapping opens the immutable **`Rincian Perbandingan`**:
    - `Meteran`: e.g., `Meteran Utama PDAM`
    - `Rata-rata catatan ini`: e.g., `820 L/hari`
    - `Kebiasaan normal meteran`: e.g., `410 L/hari` (dari 9 catatan terakhir)
    - `Ambang pemicu`: rasio relatif (`>= 1,5x`) & selisih minimum terkalibrasi (Phase 6A `DEC-014`)
    - `Rentang tanggal`: start -> end timestamp
    - `Catatan Penting`: `"Ini menandakan pemakaian lebih tinggi dari biasanya, bukan pasti pipa bocor. Periksa keran, tangki toilet, atau aktivitas rumah pada tanggal tersebut."`
  - *Action Controls:* `Tandai Sudah Dicek`, `Tandai Selesai`, `Tanya Tirta AI` (passes alert reference ID).
- **API & Data (Phase 6A):** `GET /api/v1/households/:hid/alerts?status=&meterId=`, `GET /api/v1/households/:hid/anomalies/baselines`, `PATCH /api/v1/households/:hid/alerts/:aid` (acknowledge/resolve).
- **UI States:**
  - `Loading`: Readiness strip skeleton + 3 alert card skeletons.
  - `Empty`: Two distinct honest empty states: (a) No meters at `READY` yet -> `"Pemantauan lonjakan belum aktif — butuh 7 catatan berkala di setiap meteran"` (shows exact `Pola normal: X dari 7 catatan` bars); (b) At least one meter `READY` and `0` open alerts -> `"Tidak ada pemakaian tidak biasa pada meteran yang pemantauannya sudah aktif."`
  - `Error`: Retry banner preserving filter state.
  - `Success`: Interactive list + **`Rincian Perbandingan`** inspection + status updates persisted to server.
  - `Permission`: Both `OWNER` and `MEMBER` can view alerts, inspect **`Rincian Perbandingan`**, and mark alerts reviewed/resolved (logged in audit trail).
- **Key Bahasa Indonesia Copy:** Title: **`"Peringatan Pemakaian"`** · Heading: **`"Pemakaian Lebih Tinggi dari Biasanya"`** · Mandatory status: **`"Pemakaian tidak biasa (kemungkinan anomali)"`** · Cold-start badge: **`"Pola normal: X dari 7 catatan"`**.

---

### Screen 14 — Recommendations
- **Mode & Routes:** `Operate` · Web: `/recommendations` · Mobile: Accessed from Dashboard or Tab 5 (`Lainnya -> Saran Hemat Air`).
- **Purpose & Primary Action:** Present grounded, practical Bahasa Indonesia water-saving actions generated from deterministic usage facts (Phase 6A) + optional Groq phrasing (Phase 6B, with seamless deterministic fallback), allowing users to provide feedback (`Membantu`, `Kurang Cocok`, `Tandai Selesai`).
- **Components:**
  - *Header & Source Transparency Strip:* Shows generation timestamp, cache validity, source badge (`Dari Catatan Rumah Anda + Tirta AI` OR **`Saran praktis (tanpa AI)`** when Groq is unavailable/disabled), and manual `Perbarui Saran` button (disabled during cooldown/TTL).
  - *Recommendation Cards (max 3–5 prioritized cards to respect cognitive load):* Each card displays Priority tag (`Tinggi` / `Sedang` / `Rutin`), clear action title, **`Dari Catatan Rumah Anda`** (citing actual server-computed facts without fabricated savings % or rupiah costs), **`Langkah Mudah Dicoba`**, and 3 feedback buttons (`Membantu`, `Kurang Cocok`, `Tandai Selesai`).
  - *Completed Archive Tab:* Shows recommendations marked `Selesai`.
- **API & Data (Phase 6A deterministic + Phase 6B Groq phrasing):** `GET /api/v1/households/:hid/recommendations`, `POST /api/v1/households/:hid/recommendations/refresh` (rate/TTL bounded), `PATCH /api/v1/households/:hid/recommendations/:recId/feedback`.
- **UI States:**
  - `Loading`: 3 recommendation card skeletons; manual refresh disables button with `"Menyiapkan saran..."`.
  - `Empty`: When `0` readings exist -> serves general starter household water-saving checklist explicitly labeled **`Saran praktis (tanpa AI)`** + `"Belum berdasarkan catatan meteran Anda"` + CTA `Catat Meteran`.
  - `Error`: If Groq fails/429/timeout -> automatically displays deterministic **`Saran praktis (tanpa AI)`** with calm `status-info` notice (never a blank error page!); only shows retry error if backend API itself is unreachable.
  - `Success`: Cards rendered with interactive feedback buttons reflecting persisted state immediately.
  - `Permission`: Both `OWNER` and `MEMBER` can view and submit recommendation feedback within household scope.
- **Key Bahasa Indonesia Copy:** Title: **`"Saran Hemat Air"`** · Fallback badge: **`"Saran praktis (tanpa AI)"`** · Feedback labels: `"Membantu"`, `"Kurang Cocok"`, `"Tandai Selesai"`.

---

### Screen 15 — Tirta AI Chat
- **Mode & Routes:** `Operate` · Web: `/assistant` · Mobile: Tab 4 (`Tirta AI`).
- **Purpose & Primary Action:** Provide a grounded, Bahasa Indonesia conversational assistant (`Tirta AI` under `ZenQua`, `DEC-017`) that explains the household's aggregated water metrics, anomaly evidence, and conservation practices without fabricating facts or mutating data silently.
- **Components:**
  - *Top Context Header:* Title `Tirta AI`, concise subtitle `"Asisten konservasi air berbasis ringkasan data rumah tangga Anda"`, session selector / `Percakapan Baru` button, privacy micro-link (`"Data pribadi tidak dikirim ke layanan AI"` -> links to Screen 18).
  - *AI Status / Fallback Banner (conditional):* Displays calm `status-info` or `status-warning` banner when Groq hits rate limit (`429` with `Retry-After` countdown), daily household/global budget cap, timeout/5xx, or disabled flag — offering direct fallback links to deterministic Recommendations (Screen 14) and Alerts (Screen 13).
  - *Message Thread:* Clean readable thread (`max-width: 68ch` prose on Web), distinguishing user turns (`brand-primary-soft`) from `Tirta AI` responses (`surface-elevated` + `1px border-subtle`), showing source basis tag (`Berdasarkan data rumah tangga` vs. `Panduan umum konservasi`) and explicit non-diagnosis note whenever anomalies are discussed.
  - *Proposed Mutation Confirmation Card (conditional):* If the user asks Tirta AI to modify a target, meter, or reading, Tirta AI explains it cannot alter data directly and renders an explicit confirmation action card (`"Buka Pengaturan Target"` / `"Konfirmasi Perubahan"`) routing through normal authenticated API endpoints.
  - *Composer Bar:* Multi-line text input (respecting Mobile IME insets), visible character counter (e.g., `0/500`), starter Indonesian prompt chips (shown on new session: `"Kenapa pemakaian minggu ini naik?"`, `"Apakah catatan saya sudah cukup untuk perkiraan bulan ini?"`, `"Tips hemat air untuk kamar mandi"`), and `Kirim` button.
- **API & Data:** `GET /api/v1/households/:hid/chat/sessions`, `POST /api/v1/households/:hid/chat/sessions`, `GET /api/v1/households/:hid/chat/sessions/:sid/messages`, `POST /api/v1/households/:hid/chat/sessions/:sid/messages`.
- **UI States:**
  - `Loading`: Session skeleton on initial open; inline `"Tirta AI sedang menyusun jawaban..."` typing row with cancel/disabled send button during active request (bounded timeout).
  - `Empty`: Welcome card explaining what Tirta AI can and cannot do + 3 starter Indonesian question chips.
  - `Error`: Graceful degradation for Groq 429 (`"Tirta AI sedang sibuk. Coba lagi dalam X detik. Sementara itu, lihat saran praktis di bawah."`), timeout/5xx (`"Tirta AI sedang sibuk — lihat saran praktis di bawah."`), or message-too-long validation — preserves user's draft prompt so nothing is lost.
  - `Success`: Grounded Bahasa Indonesia response appended to session history with scroll-to-latest behavior.
  - `Permission`: Both `OWNER` and `MEMBER` can chat within household scope; chat sessions are strictly tenant-isolated via RLS (`DEC-013`).
- **Key Bahasa Indonesia Copy:** Title: `"Tirta AI"` · Disclaimer: `"Tirta AI membantu menjelaskan data pemakaian air Anda dan bukan alat diagnosis kebocoran pipa."` · Input placeholder: `"Tanyakan tentang pemakaian air atau cara menghemat..."`.

---

### Screen 16 — Household Settings and Members
- **Mode & Routes:** `Operate` · Web: `/settings/household` · Mobile: Tab 5 (`Lainnya -> Pengaturan Rumah Tangga`).
- **Purpose & Primary Action:** Manage household profile (`Nama`, `Zona Waktu IANA`, `Jumlah Penghuni`), view members & roles, invite new members (with mandatory `[DEMO MODE — Email Not Sent]` labeling when SMTP is unconfigured), and remove members safely.
- **Components:**
  - *Household Profile Section:* `Nama Rumah Tangga`, `Zona Waktu (IANA)`, optional `Jumlah Penghuni`, `Simpan Perubahan` (`OWNER` only).
  - *Members List:* Shows `Nama Tampilan` (safe projected `profiles` field per `DEC-019` — never exposing unnecessary PII), role badge (**`Pemilik Rumah`** / **`Anggota Keluarga`**), join date, and `Hapus dari Rumah` button (`OWNER` only; disabled with explanation on the sole remaining `OWNER`).
  - *Member Invitations Section (`OWNER` only):* `Undang Anggota` form (`Email` optional note, role `MEMBER`) -> Pending invitations list with expiry timestamp & `Batalkan Undangan` action.
  - **Mandatory Demo-Mode Invitation Card (`DEC-012`):** When backend reports `delivery_mode: DEMO_NO_SMTP`, displays high-contrast warning card titled **`[DEMO MODE — Email Not Sent]`** containing the generated invite URL, short copyable invite code, `Salin Tautan` button, and expiry timestamp (`Berlaku hingga ...`).
  - *(Note: The **`Efisiensi & AI`** technical metrics panel is placed exclusively on **Screen 18** per approved **`DEC-023` Option A**, keeping Screen 16 uncluttered.)*
- **API & Data:** `GET /api/v1/households/:hid`, `PATCH /api/v1/households/:hid`, `GET /api/v1/households/:hid/members`, `PATCH/DELETE /api/v1/households/:hid/members/:mid`, `GET /api/v1/households/:hid/invitations`, `POST /api/v1/households/:hid/invitations`, `DELETE /api/v1/households/:hid/invitations/:iid`.
- **UI States:**
  - `Loading`: Profile & member list skeletons.
  - `Empty`: Pending invitations list displays `"Belum ada undangan aktif."`
  - `Error`: Prevents removing sole remaining `OWNER` (`"Rumah harus memiliki minimal satu Pemilik Rumah."`); inline validation on household name/timezone.
  - `Success`: Updates saved with confirmation banner + audit log; copy-invite button confirms `"Tautan undangan disalin"`.
  - `Permission`: `OWNER` edits household settings, creates/revokes invites, and removes members; `MEMBER` sees read-only household info and member list (`"Pengaturan ini hanya bisa diubah oleh Pemilik Rumah."`).
- **Key Bahasa Indonesia Copy:** Title: **`"Rumah & Anggota"`** · Demo banner: **`"[DEMO MODE — Email Not Sent] Email undangan belum dikirim otomatis. Salin tautan atau kode di bawah, lalu kirim lewat WhatsApp atau pesan."`**

---

### Screen 17 — Profile / Preferences
- **Mode & Routes:** `Operate` · Web: `/settings/profile` · Mobile: Tab 5 (`Lainnya -> Profil & Pengaturan`).
- **Purpose & Primary Action:** Manage personal account display name, default display unit preference (`L` vs. `m³` for summaries — never altering stored canonical units), **`Hemat Baterai`** visual/shader preference (`DEC-024` amended), household switching, and sign out.
- **Components:** `Nama Tampilan` field (updates caller's own `profiles` row only per `DEC-019`), read-only account `Email`, `Satuan Ringkasan` (`Liter (L)` | `Meter Kubik (m³)`), **`Hemat Baterai (Kurangi Efek Air & Kaca)`** local device toggle (disables WebGL2/Flutter underwater shader and Liquid Glass backdrop blur immediately, synced with OS `prefers-reduced-motion` / `prefers-reduced-transparency`), `Daftar Rumah Saya` switcher + `+ Buat / Gabung Rumah`, `Keamanan Akun` (`Ubah Kata Sandi` link -> Screen 4), and `Keluar dari Akun` button with confirmation. *(Light theme only in MVP per approved **`DEC-022` Option A**; semantic tokens remain ready for post-MVP dark mode.)*
- **API & Data:** `GET /api/v1/me`, `PATCH /api/v1/me`, `GET /api/v1/households`, Supabase Auth `POST /auth/v1/logout`.
- **UI States:**
  - `Loading`: Profile form skeleton; sign-out disables button `"Keluar..."`.
  - `Empty`: Optional fields show clear empty placeholder text (never blank unlabelled boxes).
  - `Error`: Inline validation error on empty/too-long display name; network failure preserves unsaved input.
  - `Success`: Confirmation toast/banner `"Profil berhasil disimpan"`; sign out clears local tokens/cache and returns to Screen 2.
  - `Permission`: Authenticated user edits strictly their own profile (`user_id = app.current_user_id` enforced by RLS).
- **Key Bahasa Indonesia Copy:** Title: **`"Profil & Pengaturan"`** · Toggle: **`"Hemat Baterai (Kurangi Efek Air & Kaca)"`** · Sign-out CTA: `"Keluar dari Akun"` · Unit helper: `"Pilihan ini hanya mengubah tampilan ringkasan; hitungan di server tetap presisi dalam liter."`

---

### Screen 18 — Help / About / Privacy
- **Mode & Routes:** `Read` · Web: `/help` · Mobile: Tab 5 (`Lainnya -> Bantuan & Privasi`).
- **Purpose & Primary Action:** Provide calm, scannable (`65–68ch` prose measure) documentation explaining how ZenQua calculates consumption, why **`Catatan Langsung`** differs from **`Perkiraan Harian`**, how per-meter `7-catatan` normal-pattern readiness and monthly forecast readiness work, how user privacy & PII-stripped AI operate, the approved **`Efisiensi & AI`** technical transparency panel (`DEC-023` Option A), and UAS project disclosures.
- **Components:**
  - *Accordion / Sectioned Guide:*
    1. `Cara Baca Meteran` (including `Meteran Baru / Kembali ke Nol` handling & **`Meteran Utama`** vs. **`Meteran Tambahan`** rule).
    2. `Cara Kerja Hitungan` (plain-language explanation of **`Catatan Langsung`** vs. **`Perkiraan Harian`**, independent **`Perkiraan Bulan Ini`** readiness, and **`Pola normal: X dari 7 catatan`** — inspired by `REF-06` Electricity Maps methodology transparency).
    3. `Privasi & Tirta AI` (explains minimal data storage, strict household isolation, `"Privasi terjaga: nama, email, dan alamat tidak dikirim ke AI."`, and why ZenQua never diagnoses confirmed pipe leaks).
    4. **`Efisiensi & AI` Panel (`DEC-023` Approved Option A):** Compact read-only card displaying strictly measurable technical metrics only — household daily AI request quota used/remaining, active AI mode (`Aktif` vs. **`Saran praktis (tanpa AI)`**), recommendation cache status/TTL, and pagination/payload discipline note (**zero fabricated kWh, energy, or CO2/carbon savings claims** per `R-12`). Populated statically as `"Tirta AI belum diaktifkan (Phase 6B)"` during Phases 4–5 and connected to live `GET /api/v1/ai/quota-status` in Phase 6B.
    5. `Tentang ZenQua` (version info, working-name notice `ZenQua` / `Tirta AI`, UAS *Green Computing and Sustainable AI* academic disclosure, zero fabricated environmental claims).
- **API & Data:** Mostly static/bundled documentation; read-only `GET /api/v1/ai/quota-status` wired in **Phase 6B** (`DEC-023` Option A & `DEC-025`).
- **UI States:**
  - `Loading`: Instant static render; skeleton solely for **`Efisiensi & AI`** quota widget once wired in Phase 6B.
  - `Empty`: N/A (bundled help content always present).
  - `Error`: Static help remains readable even offline; if quota widget fails, shows `"Status kuota AI sedang tidak bisa dimuat"` without affecting reading.
  - `Success`: Clean readable sections with anchor navigation (Web) / expandable inset list sections (iOS) / Material expansion panels (Android).
  - `Permission`: Accessible to both authenticated users (`OWNER`/`MEMBER`) and public visitors on privacy/about summary sections (`Efisiensi & AI` household quota requires active session).
- **Key Bahasa Indonesia Copy:** Title: **`"Bantuan & Privasi"`** · Panel title: **`"Efisiensi & AI"`** · Methodology note: `"ZenQua menampilkan data apa adanya: jika catatan meteran masih sedikit, sistem menampilkan status kecukupan data daripada mengarang perkiraan."`
