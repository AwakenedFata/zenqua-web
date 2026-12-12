# Naskah Demo Langsung UAS — ZenQua (*Smart Water Conservation*)

**Mata Kuliah:** Green Computing and Sustainable AI  
**Produk:** ZenQua (Web Next.js + Mobile Flutter + NestJS API + Supabase PostgreSQL + Tirta AI via Groq)  
**Durasi Target:** 8–10 menit (termasuk cadangan tanya-jawab)  
**Lingkungan Demo Resmi (`DEC-021` Approved Option A):** Dedicated Staging Environment  
- **Web Staging (Vercel):** https://zenqua-app.vercel.app  
- **API Staging (Railway Southeast Asia):** https://zenqua-web-production.up.railway.app  
- **Database & Auth Staging:** Supabase Staging (`zenqua-staging`, `ap-southeast-1`, PostgreSQL `17.12`, Data API nonaktif)  
- **Source & CI/CD (GitHub):** https://github.com/AwakenedFata/zenqua-web  

> **Aturan Integritas Demo (`AGENTS.md`, `R-12`):** Tampilkan hanya metrik teknis terukur nyata (latensi API, ukuran shader gzipped, batas token/kuota AI, jumlah baris & tes RLS/BOLA). Jangan mengklaim angka penghematan listrik (`kWh`), emisi karbon (`CO2e`), atau rupiah tagihan yang tidak diukur secara empiris.

---

## 1. Persiapan 10 Menit Sebelum Presentasi

1. **Verifikasi 2 Endpoint Kesehatan Backend (di browser atau PowerShell):**
   - Buka https://zenqua-web-production.up.railway.app/api/v1/health -> pastikan `200 OK` (`status: "ok"`, `environment: "staging"`).
   - Buka https://zenqua-web-production.up.railway.app/api/v1/health/ready -> pastikan `200 OK` (`checks.database: "up"`).
   - *(Penting untuk Supabase Free Tier — Risiko S-07:)* Panggilan `/health/ready` juga memastikan proyek Supabase Staging dalam keadaan aktif (tidak paused).
2. **Buka 3 Tab Browser (Chrome, layar 1440px atau proyektor 1280px+):**
   - **Tab 1:** https://zenqua-app.vercel.app (belum login — untuk menunjukkan halaman pembuka, efek air WebGL2 `5,67 KB` gz, dan tombol **`Hemat Baterai`**).
   - **Tab 2:** https://zenqua-app.vercel.app/auth/sign-in (siap login menggunakan akun Staging Anda yang sudah memiliki **`Rumah Demo Staging`** dengan 11 catatan PDAM utama, 1 meteran tambahan, target `450 L/hari`, perkiraan `Perkiraan Bulan Ini`, dan 1 peringatan anomali `750` vs `420 L/hari`).
   - **Tab 3:** https://github.com/AwakenedFata/zenqua-web/actions (menunjukkan GitHub Actions CI `4/4` hijau termasuk `flutter build ios --no-codesign` di `macos-latest` per `DEC-010`).
3. **Opsional — Siapkan HP Android (APK Staging):**
   - Buka aplikasi Flutter **ZenQua** yang di-build mengarah ke `https://zenqua-web-production.up.railway.app/api/v1` dengan akun Staging yang sama untuk menunjukkan **paritas data identik** Web vs. Mobile secara langsung.
4. **Pastikan Tidak Ada File `.env` Terbuka di Layar Proyektor:** Tutup tab `.env` atau dashboard yang menampilkan API key sebelum berbagi layar.

---

## 2. Alur Presentasi & Demo Langsung (8–10 Menit)

### Menit 0:00–1:15 — Pengantar Masalah, Arsitektur & Green Computing Visual (`Tab 1`)
- **Tunjukkan:** Halaman pembuka https://zenqua-app.vercel.app.
- **Sorotan Utama:**
  - ZenQua adalah platform konservasi air rumah tangga lintas platform (Next.js Web + Flutter Mobile) yang berbagi **satu backend modular monolith NestJS (`/api/v1`)** dan **satu PostgreSQL per lingkungan** agar perhitungan Web dan Mobile tidak pernah berbeda.
  - Efek visual bawah air pada halaman pembuka memakai **single-pass raw WebGL2 GLSL (`5,67 KB` gzipped di Web, `2,75 KB` gzipped di Flutter)** — menghindari Three.js/React Three Fiber (~180–200 KB), dibatasi `<= 30 FPS`, otomatis jeda saat tab tidak terlihat, dan **nol shader** di seluruh halaman pemantauan harian (`DEC-024`).
- **Aksi Langsung:** Klik tombol **`Hemat Baterai`** di bilah atas -> tunjukkan efek air langsung berhenti (`data-water-mode="power-saver"`, konteks WebGL2 dilepas bersih lewat `WEBGL_lose_context`) -> klik lagi untuk mengembalikan.

### Menit 1:15–2:45 — Login Nyata & Ringkasan Air (`Tab 2` -> `/dashboard`)
- **Aksi Langsung:** Masuk ke akun Staging -> buka **`Ringkasan Air`** (`/dashboard`) pada **`Rumah Demo Staging`**.
- **Sorotan Utama:**
  - Tunjukkan **angka total terhitung server** (`m³` dan `Liter`, presisi `DECIMAL`, `1 m³ = 1.000 L`) serta **Target Harian (`450 L/hari`)**.
  - Tunjukkan pemisahan transparan pada grafik harian: **`Catatan Langsung`** (batang solid) vs. **`Perkiraan Harian`** (batang arsir saat catatan berjarak lebih dari 1 hari) — sistem tidak pernah memalsukan sensor IoT.
  - Tunjukkan **`Perkiraan Bulan Ini`** yang status kesiapannya (`forecast_sufficiency_status`) terpisah dari progres baseline anomali per meteran (`Pola normal: X dari 7 catatan`, `DEC-014`).
  - *(Jika HP Android siap:)* Tunjukkan layar tab **`Ringkasan`** di Flutter dengan akun yang sama — angka total, rata-rata harian, perkiraan bulanan, dan jumlah peringatan identik 100%, namun navigasi memakai pola native Android/iOS (`DEC-008`, `docs/platform-parity.md`).

### Menit 2:45–4:15 — Anti Hitung Ganda (`Meteran`) & Validasi Reset Meteran (`Catat Meteran`)
- **Aksi Langsung:**
  1. Buka **`Meteran`** (`/meters`) -> tunjukkan pemisahan **`Meteran Utama`** (*Dihitung ke total rumah*) dan **`Meteran Tambahan`** (*Dipantau terpisah, tidak dihitung ganda*, `DEC-016`).
  2. Klik **`Catat Meteran`** (`/readings/new`) -> pilih `Meteran Utama`, masukkan angka **lebih kecil** dari catatan terakhir (misalnya `1` m³) -> klik **`Simpan Catatan`**.
  3. Tunjukkan bahwa server **menolak (`HTTP 422`)** secara eksplisit dan memunculkan dialog konfirmasi **`Meteran Baru / Kembali ke Nol`** (`DEC-009`), bukan diam-diam menghitung selisih negatif atau nol. Klik **`Batal`** (agar data demo tetap rapi).

### Menit 4:15–5:30 — Deteksi Anomali Terkalibrasi & Laporan Ekspor (`/alerts` & `/analytics`)
- **Aksi Langsung:**
  1. Buka **`Peringatan`** (`/alerts`) -> klik **`Rincian Perbandingan`** pada peringatan aktif (`750 L/hari` vs. kebiasaan normal `420 L/hari`).
  2. Tekankan dua poin akademik penting:
     - Batas selisih minimum `100 L/hari` **dikalibrasi secara empiris** melalui 24 skenario benchmark (`F1 = 1.000`, `DEC-014`), bukan angka tebakan.
     - Bahasa peringatan secara konsisten menyebut **`Pemakaian tidak biasa (kemungkinan anomali)`** dan menegaskan *"Bukan pasti pipa bocor"* agar tidak menyesatkan pengguna.
  3. Buka **`Laporan`** (`/analytics`) -> tunjukkan grafik periode, tombol **`Cetak / Simpan PDF`** (tata letak A4 bersih), dan klik **`Unduh Tabel (CSV)`** -> sebutkan bahwa CSV sudah dilindungi RBAC rumah tangga, rate-limit, dan **sanitasi anti-injeksi formula** (`DEC-012`).

### Menit 5:30–7:00 — Sustainable AI (`Tirta AI`) & Transparansi `Efisiensi & AI` (`/assistant` & `/help`)
- **Aksi Langsung:**
  1. Buka **`Tirta AI`** (`/assistant`) -> kirim 1 pertanyaan singkat Bahasa Indonesia, misalnya: *"Kenapa pemakaian air saya melonjak minggu ini dan langkah praktis apa yang paling cepat dicoba?"*
  2. Jelaskan arsitektur **Sustainable AI** selagi balasan masuk (`~1–2 detik` dari Groq `openai/gpt-oss-20b` MoE dengan `reasoning_effort: low`):
     - API key Groq hanya di backend; **tidak ada nama, email, atau alamat** yang dikirim ke LLM (`Privasi terjaga`).
     - AI **tidak pernah dipakai untuk aritmetika** — semua angka dihitung deterministik di backend, LLM hanya menyusun penjelasan Bahasa Indonesia dengan output JSON tervalidasi skema.
     - AI **tidak pernah dipanggil pasif** saat membuka dashboard atau refresh halaman; rekomendasi di-cache `6 jam` di PostgreSQL (`-17,6%` latensi p99 di benchmark Phase 7).
     - Dilindungi kuota per pengguna/rumah tangga/harian, circuit breaker, dan **fallback deterministik otomatis** (`Saran praktis (tanpa AI)`).
  3. Buka **`Bantuan & Efisiensi`** (`/help`, Layar 18) -> tunjukkan panel **`Efisiensi & AI`** (`DEC-023`) yang menampilkan kuota harian terpakai/tersisa, nama model aktif, batas token, dan latensi nyata tanpa klaim karbon fiktif.

### Menit 7:00–8:30 — Keamanan Multi-Tenant (`FORCE RLS`), CI/CD & Penutup (`Tab 3`)
- **Tunjukkan (`Tab 3`):** GitHub Actions CI hijau (`4/4` job: `Secret & Env Hygiene`, `Node Monorepo + PostgreSQL FORCE RLS Groups A–D`, `Flutter Android`, `Flutter iOS macos-latest --no-codesign`).
- **Ringkas Bukti Keamanan & Pengujian:**
  - **Pertahanan berlapis (`DEC-013`, `DEC-019`, `ADR-005`):** Supabase Data API dimatikan penuh (`HTTP 503 PGRST002`), role runtime `zenqua_app_runtime` non-owner `NOBYPASSRLS` tanpa hak DDL, `ENABLE + FORCE ROW LEVEL SECURITY` di seluruh 13 tabel, dan bukti isolasi lintas rumah tangga `5/5` BOLA `403` langsung pada Supabase Staging.
  - **Cakupan uji & kualitas:** `120` tes otomatis (96 Node + 24 Flutter), `91,72%` V8 line coverage mesin domain, `0` kerentanan audit dependensi, `0` kebocoran rahasia.

---

## 3. Rencana Cadangan Saat Presentasi (Contingency Playbook)

| Kondisi Tak Terduga di Ruang Sidang | Respons Cepat (Tetap Profesional & Terukur) |
|---|---|
| **Groq terkena rate limit (`HTTP 429`) atau lambat** | Jadikan ini **demonstrasi langsung ketahanan Sustainable AI**: tunjukkan spanduk **`Tirta AI sedang sibuk — lihat saran praktis di bawah`** dan jelaskan bahwa fitur inti (dashboard, peringatan, laporan, saran deterministik) tetap bekerja 100% tanpa error 500. |
| **Koneksi Wi-Fi kampus lambat / putus** | Tunjukkan hasil laporan terukur di [`docs/UAS_TECHNICAL_REPORT.md`](UAS_TECHNICAL_REPORT.md), [`docs/GREEN_COMPUTING.md`](GREEN_COMPUTING.md), dan jalankan stack lokal (`pnpm --filter @zenqua/api start` + `pnpm --filter @zenqua/web dev` terhadap Docker PostgreSQL lokal). |
| **Dosen bertanya tentang isolasi Production vs. Demo** | Tunjukkan `DEC-018` & `DEC-021` Option A: data demo hanya boleh hidup di `APP_ENV=staging`; skrip `prisma:seed` secara eksplisit menolak `APP_ENV=production` (`exit 1`), dan Production memakai proyek Supabase + Custom SMTP (`DEC-020`) terpisah. |
| **Dosen bertanya tentang penghematan karbon (`CO2` / `kWh`)** | Jawab jujur sesuai prinsip ilmiah (`R-12`): kami tidak mengarang klaim `kWh`/`CO2` tanpa meteran daya hardware; kami melaporkan metrik teknis yang benar-benar diukur (ukuran shader `5,67 KB`/`2,75 KB` gz, pengurangan `p99` `-17,6%`, batas token `768`, cache TTL `6 jam`, dan 0 panggilan AI pasif). |

---

## 4. Pertanyaan Antisipasi Penguji (Q&A Singkat)

1. **"Mengapa memakai Modular Monolith, bukan Microservices?"**  
   Satu tim/skala UAS membutuhkan konsistensi transaksi ACID + `FORCE RLS` lintas modul tanpa overhead jaringan, serialisasi, dan konsumsi resource ekstra dari banyak container (*Green Computing* + `DEC-002`).
2. **"Mengapa tidak memakai Three.js untuk efek air?"**  
   Three.js + React Three Fiber menambah ~180–200 KB JavaScript dan hanya berjalan di Web. Single-pass GLSL WebGL2 (`5,67 KB` gz) + Flutter `FragmentProgram` (`2,75 KB` gz) memberi kualitas optik yang konsisten lintas platform dengan overhead GPU dan bandwidth jauh lebih kecil (`DEC-024`).
3. **"Bagaimana memastikan tidak ada kebocoran data antar rumah tangga?"**  
   Setiap request terautentikasi memverifikasi JWT `ES256` via JWKS, lalu menjalankan urutan transaksi 8-langkah fail-closed (`set_config('app.current_user_id', ..., true)` -> cek keanggotaan DB -> `set_config('app.current_household_id', ..., true)`) menggunakan role `NOBYPASSRLS` dengan `FORCE ROW LEVEL SECURITY` aktif di seluruh 13 tabel (`ADR-005`), dibuktikan oleh test suite Groups A–D serta uji BOLA langsung di Staging.
4. **"Apa yang terjadi jika pengguna mencatat 3 hari sekali, apakah datanya tetap valid?"**  
   Ya — server membagi selisih kumulatif secara proporsional per hari dan menandainya secara eksplisit sebagai **`Perkiraan Harian`**, sementara baseline anomali per meteran tetap memakai laju L/hari dari minimal 7 interval valid berturut-turut (`DEC-014`).
