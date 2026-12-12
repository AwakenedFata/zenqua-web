# ZenQua — Supabase Staging Bootstrap & Verification Runbook

**Status:** Ready for Operator Execution (`DEC-011`, `DEC-013`, `DEC-015`, `DEC-018`, `DEC-019`, `DEC-020`, `ADR-005`)  
**Companion Files:** [`infra/supabase/bootstrap-roles.sql`](bootstrap-roles.sql) · [`scripts/verify-staging.mjs`](../../scripts/verify-staging.mjs) · [`infra/deployment/README.md`](../deployment/README.md) · [`docs/SECURITY.md`](../../docs/SECURITY.md)

> **Catatan Kejujuran Dokumen:** Runbook ini **tidak menebak nama tombol atau urutan menu UI Supabase Dashboard** (karena tata letak dashboard Supabase berubah antar rilis). Setiap langkah menyebutkan **kebutuhan konfigurasi resmi** yang harus dilakukan operator mengacu pada dokumentasi resmi Supabase (<https://supabase.com/docs>).

---

## 1. Prasyarat & Batas Keamanan

1. Buat **satu proyek Supabase terpisah khusus untuk Staging** (`DEC-018` Approved Option A). Jangan pernah berbagi proyek, kredensial Auth, atau database dengan Production.
2. Siapkan dua password acak kuat (minimal 24 karakter, berbeda satu sama lain) di password manager Anda:
   - Password untuk role **`zenqua_migrator`** (dipakai **hanya** di `DIRECT_URL` untuk `prisma migrate deploy`).
   - Password untuk role **`zenqua_app_runtime`** (dipakai di `DATABASE_URL` untuk runtime NestJS API).
3. **DILARANG** menyimpan kredensial nyata, JWT, atau password ke dalam Git atau mengedit `infra/supabase/bootstrap-roles.sql` secara permanen. Simpan kredensial lokal hanya di `.env` (sudah diblokir `.gitignore:2`).

---

## 2. Langkah Bootstrap & Migrasi Staging

### Langkah 1 — Nonaktifkan Supabase Data API (PostgREST) (`DEC-013`)
Di konfigurasi API proyek Supabase Staging Anda (rujuk dokumentasi resmi Supabase mengenai *Disabling the Data API*):
1. **Nonaktifkan Data API** secara keseluruhan.
2. Pastikan opsi **otomatis mengekspos tabel baru** (*auto-expose new tables*) dalam keadaan **nonaktif**.
3. Pastikan skema `public` **tidak tercantum** pada daftar *Exposed Schemas*.
4. Catat nilai `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_JWT_ISSUER` (`<SUPABASE_URL>/auth/v1`), dan `SUPABASE_JWKS_URL` (`<SUPABASE_URL>/auth/v1/.well-known/jwks.json`).

### Langkah 2A — Jalankan Bootstrap Role (`infra/supabase/bootstrap-roles.sql`)
1. Buka sesi SQL admin proyek Staging (`postgres`) melalui SQL Editor Supabase atau `psql`.
2. Salin isi [`infra/supabase/bootstrap-roles.sql`](bootstrap-roles.sql) ke sesi SQL tersebut, lalu ganti dua placeholder berikut **hanya di sesi sementara** (jangan simpan kembali ke file Git):
   - `REPLACE_WITH_STRONG_MIGRATOR_PASSWORD`
   - `REPLACE_WITH_STRONG_RUNTIME_PASSWORD`
3. Eksekusi skrip dan periksa dua tabel hasil verifikasi di akhir output:
   - `zenqua_migrator` & `zenqua_app_runtime`: `rolsuper = false`, `rolbypassrls = false`, `rolcreatedb = false`, `rolcreaterole = false`.
   - `migrator_schema_usage = true`, `migrator_schema_create = true`.
   - `runtime_schema_usage = true`, **`runtime_schema_create = false`** (nol DDL).

### Langkah 2B — Hanya Jika Muncul `NOTICE` Soal `ALTER DEFAULT PRIVILEGES`
Jika Langkah 2A menampilkan `NOTICE: ACTION REQUIRED ... FOR ROLE zenqua_migrator` (aturan `CREATEROLE` PostgreSQL 15/16+ pada role non-superuser), konek langsung sebagai `zenqua_migrator` (memakai `DIRECT_URL`) lalu jalankan 3 pernyataan berikut sebelum migrasi:
```sql
ALTER DEFAULT PRIVILEGES FOR ROLE zenqua_migrator IN SCHEMA public
  REVOKE ALL ON TABLES FROM PUBLIC, anon, authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE zenqua_migrator IN SCHEMA public
  REVOKE ALL ON SEQUENCES FROM PUBLIC, anon, authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE zenqua_migrator IN SCHEMA public
  REVOKE ALL ON FUNCTIONS FROM PUBLIC, anon, authenticated;
```

### Langkah 3 — Isi Variabel Staging di `.env` Lokal Anda
Ambil string koneksi proyek Supabase Staging (rujuk dokumentasi resmi Supabase mengenai *Connecting to your database* — `DEC-015`):
- **Pilih Direct Connection port `5432`** (bila host Anda memiliki konektivitas IPv6) **ATAU Supavisor Session Pooler port `5432`** (untuk host IPv4-only).
- **DILARANG** memakai Supavisor Transaction Pooler port **`6543`** untuk `DIRECT_URL` (`prisma migrate deploy`), dan jangan pakai port `6543` untuk `DATABASE_URL` sebelum uji kompatibilitas `Prisma 7 + PrismaPg` eksplisit (`DEC-015`).
- Isi `.env` lokal Anda (mengacu pada [`.env.example`](../../.env.example)):
  - `APP_ENV=staging`
  - `DIRECT_URL` (dengan kredensial `zenqua_migrator`, port `5432`, tambah `?uselibpqcompat=true&sslmode=require` untuk `node-postgres` + Supavisor atau root CA resmi Supabase `sslmode=verify-full`)
  - `DATABASE_URL` (dengan kredensial `zenqua_app_runtime`, port `5432`, tambah `?uselibpqcompat=true&sslmode=require` untuk `node-postgres` + Supavisor atau root CA resmi Supabase `sslmode=verify-full`)
  - `SUPABASE_URL`, `SUPABASE_ANON_KEY` (`sb_publishable_...` atau legacy anon key — jangan pernah `service_role`/`sb_secret_...`), `SUPABASE_JWT_ISSUER`, `SUPABASE_JWKS_URL`, `SUPABASE_JWT_AUDIENCE=authenticated`
  - *(Opsional untuk smoke test live `/me`)* `STAGING_TEST_JWT` (access token JWT asli dari satu akun uji Staging) dan `API_PUBLIC_URL` (URL API Staging atau `http://localhost:4000` saat menjalankan API lokal terhadap Staging).

### Langkah 4 — Jalankan Migrasi Prisma 7 Immutable via `DIRECT_URL`
```powershell
pnpm --filter @zenqua/api prisma:validate
pnpm --filter @zenqua/api prisma:migrate:deploy
```
Pastikan keempat migrasi (`202612080001_init_domain_schema`, `202612080002_rls_policies_and_security_definer`, `202612080003_security_definer_owner_rls_policies`, dan `202612090004_invite_email_binding_and_private_chat_rls`) tereksekusi bersih sebagai `zenqua_migrator` tanpa error.

### Langkah 5 — Jalankan Skrip Verifikasi Otomatis Staging
Jalankan **HANYA setelah** `.env` diisi kredensial Staging:
```powershell
# Jalankan Group C catalog audit + HTTP Data API denial probe + JWKS check (+ /me jika STAGING_TEST_JWT diisi)
node scripts/verify-staging.mjs

# Atau wajibkan smoke test JWT + /me (gagal jika STAGING_TEST_JWT belum diisi):
node scripts/verify-staging.mjs --require-jwt
```

### Langkah 6 — Email Transaksional Staging (`DEC-020`) & Seed Demo (`DEC-021`)
- Untuk email konfirmasi pendaftaran dan reset password di Staging, ikuti **`DEC-020`**: konfigurasi Custom SMTP (Resend/Brevo + SPF/DKIM) direkomendasikan; bila domain belum siap, gunakan akun uji pra-buat atau fallback Staging-only sementara (**tidak pernah** di Production) dan pastikan `SMTP_CONFIGURED=false` agar UI menampilkan `[DEMO MODE — Email Not Sent]`.
- Demo seed (`pnpm --filter @zenqua/api prisma:seed`) **hanya** boleh dijalankan pada `APP_ENV=local` atau `APP_ENV=staging` (diblokir keras di `APP_ENV=production`).

---

## 3. Risiko Nyata yang WAJIB Diuji & Diamati di Supabase Staging

Daftar risiko di bawah berasal dari perbedaan nyata antara PostgreSQL Docker lokal dan managed Supabase PostgreSQL, sehingga **wajib diuji langsung saat kredensial Staging tersedia**:

| # | Risiko Teknis di Staging | Gejala yang Mungkin Muncul | Cara Uji & Mitigasi |
|---|---|---|---|
| **S-01** | **Non-superuser `postgres` vs. `supabase_admin` ownership & default privileges** | Peringatan `WARNING: no privileges could be revoked` saat `REVOKE` pada `public`, atau error `must be member of role` pada `ALTER DEFAULT PRIVILEGES FOR ROLE zenqua_migrator`. | Jalankan `bootstrap-roles.sql`, ikuti Langkah 2B bila `NOTICE` muncul, dan pastikan Check Group C3 di `verify-staging.mjs` membuktikan `anon`/`authenticated` memiliki `false` di semua 13 tabel & 2 fungsi `SECURITY DEFINER`. |
| **S-02** | **Format username custom role di Supavisor Session Pooler (`5432`)** | Autentikasi gagal (`Tenant or user not found` / `password authentication failed`) saat memakai `zenqua_app_runtime` lewat host pooler IPv4. | Pada Supavisor pooler, username umumnya berbentuk `zenqua_app_runtime.<project_ref>` (berbeda dari koneksi Direct IPv6 yang memakai `zenqua_app_runtime` polos). Uji koneksi `DATABASE_URL` dan `DIRECT_URL` melalui `verify-staging.mjs` & `prisma migrate deploy` sebelum mengunci env. |
| **S-03** | **Objek bawaan / ekstensi di skema `public` saat `Migration 0002` *(Terbukti di Phase 8 PG 17)*** | Supabase PostgreSQL 17 memasang fungsi event trigger `public.rls_auto_enable()` milik `postgres` di skema `public`, sehingga `REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public` gagal `ERROR 42501` saat dijalankan oleh `zenqua_migrator`. | Diperbaiki di `Migration 0002` (Phase 8): mencabut hak secara eksplisit hanya pada 13 tabel ZenQua, `_prisma_migrations`, sequence milik `current_user`, dan 7 fungsi ZenQua — sehingga `Migration 0002–0004` lolos bersih pada PostgreSQL 17 Supabase tanpa menyentuh fungsi sistem Supabase. |
| **S-04** | **Versi PostgreSQL Staging (PG 15 / PG 17 vs. lokal PG 16) + `Migration 0003`** | Perubahan perilaku `FORCE ROW LEVEL SECURITY`, `SECURITY DEFINER`, atau `pg_catalog.gen_random_uuid()`. | Jalankan `verify-staging.mjs` (Check C1–C3) dan uji end-to-end pembuatan household + accept invitation di Staging. |
| **S-05** | **Semantik penolakan HTTP Data API (`/rest/v1/*`) *(Terbukti di Phase 8)*** | Ketika **Enable Data API** dimatikan melalui dashboard Supabase modern, PostgREST mengembalikan `HTTP 503` dengan payload spesifik `{"code":"PGRST002"}` (*no exposed schemas*) pada `/rest/v1/*` (sementara `/rest/v1/` root mengembalikan `401`). | `verify-staging.mjs` menerima `401`/`403`/`404` serta `503` **khusus bila `code === "PGRST002"`** (menolak `503` generik, menolak `2xx`, dan menolak array JSON), dipasangkan dengan Group C3 di katalog PostgreSQL yang membuktikan `anon`/`authenticated` memiliki nol grant di 13/13 tabel. |
| **S-06** | **Algoritma penandatanganan JWT Auth Staging (`ES256`/`RS256` vs. legacy `HS256`)** | Endpoint `/.well-known/jwks.json` mengembalikan `{"keys": []}` jika proyek masih menggunakan legacy HS256 secret, menyebabkan `JwtVerifierService` menolak semua token (`401`). | `verify-staging.mjs` Check 3A langsung memeriksa bahwa `SUPABASE_JWKS_URL` mengembalikan `>= 1` kunci publik asimetris aktif, dan Check 3B menguji `jose` `jwtVerify` dengan JWT asli Staging. Jika proyek masih HS256, aktifkan kunci JWT asimetris di pengaturan Auth proyek Supabase sebelum lanjut. |
| **S-07** | **Batas Free-Tier Supabase Staging (`DEC-018`)** | Proyek free-tier dapat ter-pause setelah tidak aktif, dan jumlah koneksi pool terbatas. | Pastikan proyek dalam keadaan aktif sebelum sesi uji/demo UAS dan pertahankan `DB_POOL_MAX` tetap kecil (default `10`). |
| **S-08** | **Jangan mencabut `CONNECT ON DATABASE` dari `PUBLIC` pada managed Supabase *(Temuan Nyata Phase 8)*** | Jika menjalankan `REVOKE ALL ON DATABASE postgres FROM PUBLIC`, role internal non-superuser Supabase (`supabase_auth_admin`, `authenticator`, `pgbouncer`) kehilangan akses koneksi dan Supabase Auth langsung mengembalikan `503 Service Unavailable`. | Sudah diperbaiki di `infra/supabase/bootstrap-roles.sql` (Phase 8): hanya mencabut hak `public` schema/table/sequence/function dari `PUBLIC`/`anon`/`authenticated`, bukan `CONNECT ON DATABASE`. Jika pernah tercabut, pulihkan dengan `GRANT CONNECT ON DATABASE postgres TO PUBLIC;`. |
| **S-09** | **TLS `node-postgres` (`pg`) terhadap sertifikat Supavisor *(Temuan Nyata Phase 8)*** | `?sslmode=require` polos pada `pg-connection-string` memicu `self-signed certificate in certificate chain` saat terkoneksi ke Supavisor Session Pooler (`5432`). | Gunakan `?uselibpqcompat=true&sslmode=require` pada `DATABASE_URL`/`DIRECT_URL` (atau pasang Root CA resmi Supabase + `sslmode=verify-full` untuk Production). |
| **S-10** | **Prisma 7 `CREATE SCHEMA IF NOT EXISTS "public"` membutuhkan `CREATE ON DATABASE` untuk `zenqua_migrator` *(Temuan Nyata Phase 8)*** | `prisma migrate deploy` gagal dengan `ERROR 42501: permission denied for database postgres` pada baris 2 migrasi `0001` meskipun `zenqua_migrator` sudah punya `CREATE ON SCHEMA public`. | PostgreSQL memeriksa hak `CREATE` tingkat database sebelum mengecek apakah skema `public` sudah ada. `bootstrap-roles.sql` kini memberi `GRANT CONNECT, CREATE ON DATABASE postgres TO zenqua_migrator` (hanya role migrasi; `zenqua_app_runtime` tetap nol `CREATE` di database maupun skema). |
