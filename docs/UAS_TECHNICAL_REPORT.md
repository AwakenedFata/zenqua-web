# Laporan Teknis UAS — ZenQua (*Smart Water Conservation*)

**Mata Kuliah:** Green Computing and Sustainable AI  
**Produk:** ZenQua *(Nama Kerja; Asisten Percakapan: `Tirta AI` — `DEC-017`)*  
**Versi Rilis:** `0.8.0-rc1` (Phase 9 — 2026-12-12)  
**Repositori & CI/CD:** https://github.com/AwakenedFata/zenqua-web  
**Lingkungan Staging Publik Aktif (`DEC-021` Option A):**  
- Web (Vercel): https://zenqua-app.vercel.app  
- API (Railway Southeast Asia): https://zenqua-web-production.up.railway.app  
- Database & Auth: Supabase Staging (`zenqua-staging`, `ap-southeast-1`, PostgreSQL `17.12`)  

> **Prinsip Kejujuran Ilmiah (`R-12`, `AGENTS.md` §10):** Seluruh angka latensi, ukuran bundle/shader, cakupan pengujian, metrik kalibrasi `F1`, dan konsumsi token pada laporan ini berasal dari eksekusi dan pengukuran langsung. Klaim penghematan listrik (`kWh`), emisi karbon (`CO2e`), atau penghematan biaya rupiah (`Rp`) yang tidak diukur secara empiris secara sengaja **tidak dicantumkan**.

---

## 1. Latar Belakang & Rumusan Masalah

Pemborosan air rumah tangga di Indonesia sering tidak disadari hingga tagihan bulanan melonjak karena mayoritas rumah tangga belum memiliki meteran IoT otomatis dan hanya mengandalkan pembacaan meteran fisik secara berkala. Solusi konservasi air rumah tangga yang realistis harus mampu:
1. Bekerja akurat menggunakan **pencatatan meteran manual** (tanpa memalsukan sensor IoT atau mengubah jeda catatan multi-hari menjadi pengukuran harian seolah-olah otomatis).
2. Menjaga **konsistensi penuh lintas platform** antara aplikasi **Web (Next.js)** dan **Mobile (Flutter Android/iOS)** tanpa divergensi logika perhitungan.
3. Mencegah **kebocoran data lintas rumah tangga** (multi-tenant isolation) dari tingkat API hingga tingkat baris database (`FORCE ROW LEVEL SECURITY`).
4. Menerapkan prinsip **Green Computing** dan **Sustainable AI** secara terukur — membuktikan bahwa antarmuka modern dan asisten AI berbasis LLM dapat dijalankan dengan jejak komputasi, payload jaringan, serta panggilan inferensi yang terukur, terbatas, dan tetap berfungsi 100% saat AI mati atau dibatasi kuota.

---

## 2. Arsitektur Sistem

ZenQua menerapkan arsitektur **Single Modular Monolith Backend** dengan **Two Native/Web Clients** (`DEC-002`, `ADR-001`–`ADR-005`):

```text
[Next.js 16.5 Web Client]        [Flutter 3.47.2 Mobile Client]
  (Vercel, apps/web)              (Android M3 / iOS HIG, apps/mobile)
          \                                 /
           \--- Supabase Auth (ES256) -----/   (Auth ONLY — Data API DISABLED)
           \                               /
            v                             v
    [NestJS 12 ESM + Fastify 5 Modular Monolith API (/api/v1)]
             (Railway Southeast Asia, apps/api)
              |  - OpenAPI 3.1 Contract (44 endpoints)
              |  - Fail-Closed 8-Step Transaction-Scoped RLS
              |  - Deterministic Water Intelligence Engine (Phase 6A)
              |  - Sustainable Groq AI Gateway (Phase 6B)
              +--------------------+----------------------+
                                   |                      |
                                   v                      v
        [PostgreSQL 17.12 (Supabase Staging)]      [Groq Cloud API]
          - Prisma 7.10.1 + @prisma/adapter-pg       (openai/gpt-oss-20b)
          - zenqua_migrator (DDL, port 5432)         - Server-side ONLY
          - zenqua_app_runtime (NOBYPASSRLS, DML)    - PII Stripped
          - 13/13 tables ENABLE + FORCE RLS          - Schema-validated JSON
```

### Keputusan Arsitektur Kunci (`docs/DECISIONS.md` & `docs/ADR/`)
- **Modular Monolith vs. Microservices (`DEC-002`, `ADR-002`):** Menghindari overhead jaringan antar-layanan, menjaga transaksi ACID lintas modul (terutama bootstrap RLS 8-langkah), dan menekan konsumsi memori/CPU infrastruktur (1 container API).
- **Dual-Toolchain Monorepo (`DEC-006`, `ADR-001`):** `pnpm 9.15.4` dengan `ignore-scripts=true` (`.npmrc`) untuk ekosistem TypeScript (`apps/api`, `apps/web`, `packages/*`), serta toolchain native `flutter`/`dart` untuk `apps/mobile`.
- **Single Copy & Token Source (`packages/copy-catalog`, `packages/design-tokens`):** Seluruh terminologi Bahasa Indonesia awam (`Catatan Langsung`, `Perkiraan Harian`, `Pemakaian tidak biasa (kemungkinan anomali)`, `Hemat Baterai`) dan token kontras WCAG 2.2 AA disinkronkan dan diverifikasi oleh tes otomatis pada Web maupun Flutter.
- **Isolasi 4 Lingkungan (`DEC-018`, `DEC-021`, `ADR-004`):** `local` (Docker PG 16 port `5433`), `test` (CI/lokal terisolasi), `staging` (Supabase Staging + Railway + Vercel — host resmi demo UAS per `DEC-021` Option A), dan `production` (terpisah penuh, bebas data demo; `prisma:seed` menolak `APP_ENV=production` dengan `exit 1`).

---

## 3. Keamanan Multi-Tenant & Pertahanan Berlapis (`DEC-013`, `DEC-019`, `ADR-005`)

Untuk memitigasi risiko OWASP API Top 10 (terutama **BOLA/IDOR**, **BFLA**, dan **Security Misconfiguration**), ZenQua menerapkan pertahanan berlapis hingga tingkat engine PostgreSQL:

1. **Penonaktifan Supabase Data API (PostgREST):** Data API dimatikan penuh di Supabase Staging (`HTTP 503 PGRST002`), seluruh grant tabel dan fungsi `SECURITY DEFINER` dicabut dari role `anon` dan `authenticated` (`GROUP_C3` `0` privilege). Klien tidak pernah mengakses database secara langsung.
2. **Pemisahan Role Database (`zenqua_migrator` vs. `zenqua_app_runtime`):**
   - `zenqua_migrator` (`DIRECT_URL`, port `5432`, hanya untuk CLI migrasi eksplisit — tidak pernah dipakai di runtime container).
   - `zenqua_app_runtime` (`DATABASE_URL`, non-superuser, `NOBYPASSRLS`, non-owner atas 13/13 tabel, 0 hak DDL, append-only pada `audit_logs`).
3. **Urutan Bootstrap RLS 8-Langkah Fail-Closed (`TenantDbService`):**
   - Verifikasi JWT asimetris `ES256` via JWKS (`jose`) -> mulai transaksi interaktif Prisma (`tx`) -> `set_config('app.current_user_id', sub, true)` -> query `household_members` milik sendiri di bawah policy bootstrap -> validasi keanggotaan & peran (`OWNER`/`MEMBER`) -> `set_config('app.current_household_id', verifiedHid, true)` -> seluruh query tenant berjalan dalam `tx` yang sama -> commit/rollback.
   - Operasi non-bootstrap (pembuatan rumah pertama + `OWNER`, penerimaan undangan bertoken SHA-256 terikat email) ditangani oleh fungsi `SECURITY DEFINER` teraudit dengan `SET search_path = pg_catalog, public` (`DEC-019`, `Migration 0003` & `0004`).
4. **Hardening Web, API & Ekspor:**
   - Strict `Content-Security-Policy` di Vercel (`connect-src` hanya mengizinkan origin Railway & Supabase Staging), `Strict-Transport-Security` (`max-age=31536000; includeSubDomains`), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`.
   - CORS allowlist eksplisit di Railway (terverifikasi hanya menerima `https://zenqua-app.vercel.app` dan menolak origin asing seperti `https://evil.example.com`).
   - Ekspor CSV dilindungi RBAC, rate limit, dan netralisasi formula injection (`=`, `+`, `-`, `@`, `\t`, `\r`) (`DEC-012`), serta sanitasi filename `Content-Disposition` pada mobile (`SEC-MED-1`).

### Bukti Verifikasi Keamanan Terukur
- **Automated RLS & Security Suites (`Groups A–D`):** 100% lulus pada lokal dan CI GitHub Actions (termasuk isolasi tanpa klausa `WHERE`, rollback clearing, pool `max: 1` anti-leak, request paralel, BOLA `403`, dan BFLA `403`).
- **Live Managed Supabase Staging Audit (`scripts/verify-staging.mjs`):** `GROUP_C1_RUNTIME_ROLE`, `GROUP_C2_FORCE_RLS` (13/13 tabel), `GROUP_C3_ANON_AUTH_DENIAL`, `DATA_API_HTTP_DENIAL` (`PGRST002`/`PGRST303`), dan `AUTH_JWKS_ENDPOINT` (`ES256`) semua **PASS**; ditambah **`5/5` uji BOLA lintas rumah tangga langsung di Staging mengembalikan `HTTP 403`**.
- **Supply Chain & Secret Hygiene:** `pnpm audit --audit-level=high` = **`0` kerentanan**; `scripts/check-secrets.mjs` = **`0` temuan** dari `432` file workspace; `.npmrc` `ignore-scripts=true`.

---

## 4. Mesin Kecerdasan Air Deterministik & Kalibrasi Anomali (Phase 6A)

Seluruh perhitungan analitik berjalan deterministik di server (`DECIMAL` presisi, `1 m³ = 1.000 L`) dengan **`91,72%` V8 line coverage**:

1. **Integritas Catatan & Reset Meteran (`DEC-009`):** Nilai mentah + satuan asal disimpan berdampingan dengan `canonical_liters`. Penurunan angka kumulatif ditolak dengan `HTTP 422 RESET_CONFIRMATION_REQUIRED` sampai pengguna mengonfirmasi `SUSPECT_RESET` atau `METER_REPLACED` (tercatat di `audit_logs`), sehingga batas reset tidak pernah menghasilkan konsumsi negatif.
2. **Agregasi Anti Hitung Ganda (`DEC-016`):** Total rumah tangga, target harian, dan perkiraan bulanan hanya menjumlahkan meteran aktif dengan `contributes_to_household_total = true` (`Meteran Utama`). Sub-meter (`Meteran Tambahan`) tetap memiliki riwayat dan baseline anomali per meteran sendiri.
3. **Transparansi Pengukuran vs. Estimasi:** Interval catatan multi-hari dibagi proporsional per hari dan selalu diberi label eksplisit **`Perkiraan Harian`** (berbeda dari **`Catatan Langsung`**).
4. **Dekoupling Kesiapan Perkiraan & Anomali (`DEC-014`):**
   - `forecast_sufficiency_status` (`INSUFFICIENT` | `LOW_CONFIDENCE` | `USABLE`) dihitung di level rumah tangga.
   - `anomaly_baseline_status` (`INSUFFICIENT_BASELINE` | `RESET_PENDING` | `READY`) dihitung **per meteran** menggunakan median `>= 7` interval valid berturut-turut (batas reset dikecualikan).
5. **Kalibrasi Empiris Ambang Anomali (`DEC-014`):** Melalui sweep 7 kandidat `minAbsoluteDeltaLpd` (`25`–`200 L/hari`) pada 24 skenario benchmark (`anomaly-calibration.benchmark.test.ts`), nilai **`100 L/hari`** mencapai **`Precision = 1,000`, `Recall = 1,000`, `F1 = 1,000`** (`TP = 10, FP = 0, TN = 14, FN = 0`), sekaligus menghilangkan 6 false positive rumah tangga pemakaian rendah yang muncul pada ambang `25 L/hari`. Setiap peringatan menyimpan *immutable evidence snapshot* (`Rincian Perbandingan`) dan bahasa non-diagnostik (`Pemakaian tidak biasa (kemungkinan anomali)`).

---

## 5. Green Computing & Sustainable AI (Bukti Terukur)

### 5.1 Arsitektur Sustainable AI (`Tirta AI` via Groq — Phase 6B)
- **Model MoE Ringan:** `openai/gpt-oss-20b` (21B total / 3,6B parameter aktif) dengan `reasoning_effort: "low"` — jauh lebih hemat komputasi dibandingkan model dense 70B/120B, dengan waktu respons terukur **`1.233 ms`–`1.426 ms`** dan total **`986`–`1.627` token/panggilan**.
- **Nol Panggilan AI Pasif:** Membuka Dashboard atau Saran (`GET /dashboard`, `GET /recommendations`) tidak pernah memicu inferensi Groq. Rekomendasi di-cache `6 jam` di PostgreSQL dan hanya diperbarui secara eksplisit (`POST /recommendations/refresh`) atau saat percakapan aktif (`POST /chat/sessions/:id/messages`).
- **Pembatasan Ketat & Anti Retry-Storm:** Pesan pengguna maks `600` karakter, jendela riwayat `6` giliran, output maks `768` token, konteks JSON teragregasi bebas PII, kuota `15`/jam/user, `30`/hari/rumah tangga, `200`/hari global, konkuensi maks `3`, `0` retry pada `HTTP 429` (menghormati `Retry-After`), circuit breaker (`3` kegagalan beruntun -> cooldown `60 detik`), dan fallback instan ke aturan deterministik (`Saran praktis (tanpa AI)`).
- **Transparansi Pengguna (`DEC-023`):** Layar 18 (`Bantuan & Efisiensi`) menampilkan panel **`Efisiensi & AI`** dengan kuota, model aktif, token, dan latensi nyata.

### 5.2 Efisiensi Komputasi Backend, Web & Mobile
| Dimensi Green Computing | Teknik yang Diterapkan | Hasil Pengukuran Nyata |
|---|---|---|
| **Efek Visual Air Lintas Platform (`DEC-024`)** | Single-pass raw WebGL2 GLSL (`water-shader.ts`) + Flutter `FragmentProgram` (`underwater.frag`); tanpa Three.js (~180–200 KB); hanya pada halaman Landing/Auth; `<= 30 FPS`, `dpr <= 1.5`, auto-pause, `Hemat Baterai` + `WEBGL_lose_context` | Web shader: **`5,67 KB` (`5.802 B`) gz** (`<= 8 KB` budget); Mobile shader: **`2,75 KB` (`2.819 B`) gz**; `0` shader di 14 layar pemantauan harian |
| **Optimasi Lock-Free Cache Backend (`PERF-B-2/4`)** | Fast-path baca cache rekomendasi lock-free + `createManyAndReturn` + `computeMeterBaselines` ringan di `/alerts` | `/dashboard` 20-way concurrent `p99` turun **`-17,6%`** (`865,40 ms -> 712,68 ms`), `0,00%` error pada `960` request |
| **Latensi Cloud Staging Nyata (Railway SG + Supabase SG + Vercel)** | Co-lokasi API Railway `Southeast Asia` dengan Supabase Staging `ap-southeast-1` (`n=10`/endpoint, `70` request total, `0%` error) | `/api/v1/health/ready` (query PG 17.12 nyata): **`p50 26,7 ms`, `p95 49,1 ms`**; `/api/v1/health`: **`p95 96,5 ms`**; Vercel `/`: **`p50 30,7 ms`, `p95 106,7 ms`**; `/help`: **`p95 38,1 ms`** |
| **Live Browser Core Web Vitals (Vercel Staging & Lokal)** | Server Components default, 0 webfont CDN eksternal, 0 polling timer, lazy WebGL2 + `dpr <= 1.5` | **Live Vercel Staging (`/`, `1440×900`, HTTP/2):** **`TTFB 25,8 ms`**, **`FCP 288,0 ms`**, **`LCP 288,0 ms`**, **`CLS 0,0000`**, **`0`** console/CSP/CORS error pada `125` request; **`1,5×` DPR cap** terkonfirmasi pada layar mobile `3×`. Lokal (Phase 7): Landing `LCP 256 ms` / Dashboard `LCP 184 ms`, `CLS 0,028` |
| **Efisiensi Mobile Rendering (`PERF-M-1/2`)** | `ValueNotifier<int>` tanpa `setState` 30 FPS, `RepaintBoundary`, `TextPainter.dispose()`, fetch paralel `.wait`, cache `_meters` | `flutter analyze` **`0` isu**, `24/24` tes PASS (termasuk skalabilitas teks `2,0x` nol overflow & uji jeda ticker `Hemat Baterai`), CI `macos-latest` iOS build **`PASS`** (`DEC-010`) |

### 5.3 Hasil Inspeksi Chrome DevTools Live pada Vercel Staging (`https://zenqua-app.vercel.app`)
Inspeksi langsung dengan profil terisolasi (`isolatedContext`, read-only, tanpa kredensial) pada `2026-12-12`:
- **Landing `/` (`1440×900`):** `200 OK` (`h2`, `transferSize 6.064 B`), `TTFB 25,8 ms`, `FCP/LCP 288,0 ms`, `CLS 0`, `DOMContentLoaded 260,4 ms`. Tombol **`Hemat Baterai`** beralih bersih `live <-> power-saver <-> live` dengan `0` error.
- **`/auth/sign-in`, `/help` (Layar 18) & `/dashboard` (unauth):** Seluruhnya `200 OK`, copy Bahasa Indonesia utuh, hierarki heading bersih, panel **`Efisiensi & AI`** bebas klaim `kWh`/`CO2` fiktif, dan `/dashboard` unauth diarahkan aman ke `/auth/sign-in` tanpa error `401`/crash.
- **Audit Console & Network Sesi Penuh:** **`125` request (`97 × 200`, `28 × 304`, `0 >= 400`), `0` pelanggaran CORS, `0` pelanggaran CSP, `0` console error, `0` console warning.**
- **Temuan & Perbaikan Responsif Mobile `390×844` (Phase 9):** Inspeksi live mendeteksi `scrollWidth = 390 <= 390` (nol horizontal overflow) serta DPR clamping `1,5×` pada layar `3×`, sekaligus menemukan tumpang-tindih `44,7 px` antara bilah navigasi `.landing-nav` (3 baris di `390px`) dan `.landing-eyebrow` akibat `paddingTop: 104` inline. Cacat tersebut langsung diperbaiki secara bedah pada commit `6eee3ac` (`LandingView.tsx` + `globals.css`: header mobile 2 baris rapi + `padding-top: 184px` pada `<= 640px`) dan diverifikasi ulang secara live di Vercel (`hard reload`): clearance bersih **`+72,67 px`** (mode `live`, `nav.bottom = 111,33 px < hero.top = 184,00 px`) dan **`+28,67 px`** (mode `Hemat Baterai: Aktif`, `nav.bottom = 155,33 px < hero.top = 184,00 px`), `scrollWidth = 390 <= 390`, `0` error console/network/CSP.

---

## 6. Kualitas, Pengujian, Paritas Lintas Platform & CI/CD

| Gerbang Kualitas | Bukti Terverifikasi |
|---|---|
| **Automated Test Suite** | **`120/120` tes otomatis PASS** (`78` API termasuk RLS Groups A–D + kalibrasi anomali + failure-mode Groq, `11` Web, `7` shared packages, `24` Flutter Mobile) |
| **GitHub Actions CI/CD** | Run `48952181102` (https://github.com/AwakenedFata/zenqua-web/actions/runs/48952181102) **`4/4` GREEN**: `Secret & Env Hygiene`, `Node Monorepo + PostgreSQL FORCE RLS`, `Flutter Android Debug APK`, dan **`macos-latest` `flutter build ios --no-codesign` (`DEC-010`)** |
| **Paritas Web vs. Mobile** | Terverifikasi live untuk akun identik (`sari@demo.zenqua.local` di lokal & `Rumah Demo Staging` di Supabase Staging): angka total, rata-rata harian, perkiraan bulanan, anomali, CSV, dan kuota AI identik 100%; glosarium `id.json` identik 100% via tes otomatis |
| **Aksesibilitas (WCAG 2.2 AA)** | Token kontras diaudit ulang (`4,5:1+`), label status non-warna wajib, `20/20` rute Web memiliki `<title>` unik (WCAG 2.4.2), `ModalDialog` focus trap & `Escape` restoration, `0px` horizontal overflow pada viewport `390px`, dan Flutter `2,0x` text scaling tanpa overflow |

---

## 7. Keterbatasan Jujur & Ancaman Validitas (*Threats to Validity*)

1. **Lingkungan Publik Aktif Saat Ini adalah Staging (`DEC-018`, `DEC-020`, `DEC-021`):** Demo UAS secara resmi berjalan di cloud Staging (`zenqua-app.vercel.app` + `zenqua-web-production.up.railway.app` + `zenqua-staging`). Promosi ke **Production publik terpisah** masih menunggu penyediaan proyek Supabase Production mandiri, Custom SMTP berdomain terverifikasi (`DEC-020`), dan Root CA `sslmode=verify-full` (checklist lengkap tersedia di [`docs/RUNBOOK.md`](RUNBOOK.md) Bagian 6).
2. **Pengukuran Energi Hardware:** Tidak ada pengukuran daya listrik fisik (`kWh`/Wattmeter) maupun kalkulasi emisi karbon (`CO2e`) untuk cloud Railway/Vercel/Groq; evaluasi Green Computing dibatasi secara ketat pada efisiensi perangkat lunak terukur.
3. **Perangkat Fisik Mobile & Screen Reader Native:** Kompilasi iOS diverifikasi via `macos-latest` CI (`--no-codesign`) dan Android debug APK terkompilasi penuh, namun profiling GPU Impeller 30 FPS pada perangkat fisik serta uji TalkBack/VoiceOver langsung belum dilakukan pada hardware fisik.
4. **Sensitivitas Schema Groq pada `RECOMMENDATION_PHRASING`:** Pada uji live Staging, `TIRTA_CHAT` lolos pada percobaan pertama (`fallbackUsed: false`), sedangkan `RECOMMENDATION_PHRASING` kadang terjatuh bersih ke fallback deterministik saat model `openai/gpt-oss-20b` melewatkan batas skema array; sistem tetap 100% fungsional tanpa error ke pengguna.
5. **Pencatatan Manual:** Akurasi harian bergantung pada keteraturan pengguna mencatat meteran fisik; bila jeda pencatatan lebar, grafik dengan jujur menampilkan label `Perkiraan Harian`.

---

## 8. Daftar Artefak Utama Proyek

- Persyaratan & Keputusan: [`docs/PRD.md`](PRD.md) · [`docs/DECISIONS.md`](DECISIONS.md) · [`docs/ADR/`](ADR/)
- Arsitektur, Kontrak API & Keamanan: [`docs/ARCHITECTURE.md`](ARCHITECTURE.md) · [`docs/API.md`](API.md) · [`packages/api-contract/openapi.yaml`](../packages/api-contract/openapi.yaml) · [`docs/SECURITY.md`](SECURITY.md)
- Desain & Paritas: [`PRODUCT.md`](../PRODUCT.md) · [`DESIGN.md`](../DESIGN.md) · [`docs/platform-parity.md`](platform-parity.md)
- Green Computing, Pengujian & Operasi: [`docs/GREEN_COMPUTING.md`](GREEN_COMPUTING.md) · [`docs/TESTING.md`](TESTING.md) · [`docs/RUNBOOK.md`](RUNBOOK.md) · [`docs/USER_GUIDE.md`](USER_GUIDE.md) · [`docs/UAS_DEMO_SCRIPT.md`](UAS_DEMO_SCRIPT.md)
- Laporan Fase 0–9: [`docs/reports/`](reports/)
