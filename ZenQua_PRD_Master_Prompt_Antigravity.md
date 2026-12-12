# ZenQua — PRODUCT REQUIREMENTS DOCUMENT & MASTER PROMPT

**Proyek UAS: Green Computing and Sustainable AI**  
**Tema:** Smart Water Conservation  
**Dokumen:** Baseline produk, arsitektur, roadmap pengembangan, acceptance criteria, dan instruksi kerja Antigravity  
**Versi baseline:** 1.0  
**Status:** Baseline awal untuk disetujui sebelum implementasi  
**Nama kerja:** ZenQua (nama sementara; ketersediaan merek belum diperiksa)

---

# BAGIAN I — PRODUCT REQUIREMENTS DOCUMENT

## 1. Ringkasan Produk

ZenQua adalah aplikasi konservasi air berbasis data yang membantu pengguna rumah tangga memantau pemakaian air, memahami pola konsumsi, menetapkan target penggunaan, menerima peringatan pemakaian tidak wajar, dan memperoleh rekomendasi penghematan yang relevan.

Produk disediakan dalam dua platform:

1. **Mobile App:** Flutter untuk Android dan iOS.
2. **Web App:** Next.js untuk browser desktop, tablet, dan mobile.

Kedua platform menggunakan satu backend, satu API contract, satu sistem autentikasi, satu database PostgreSQL, dan satu rangkaian business logic. Tidak boleh ada kalkulasi bisnis utama yang diduplikasi dan memiliki hasil berbeda antara Flutter dan Next.js.

### 1.1 Problem Statement

Pengguna rumah tangga sering kali tidak memiliki cara sederhana untuk mengetahui pola konsumsi airnya. Data meter air mungkin hanya dilihat sesekali, sehingga peningkatan pemakaian, pemborosan, atau indikasi pemakaian tidak normal terlambat diketahui. Informasi penghematan yang tersedia juga sering bersifat umum dan tidak mempertimbangkan kebiasaan aktual pengguna.

ZenQua mengatasi masalah tersebut melalui pencatatan meter, visualisasi data, target konsumsi, analitik penggunaan, peringatan, dan dukungan AI berbasis data.

### 1.2 Product Vision

Menjadikan konservasi air rumah tangga lebih terukur, mudah dipahami, dan dapat ditindaklanjuti melalui aplikasi yang efisien, lintas platform, serta menggunakan AI secara bertanggung jawab.

### 1.3 Prinsip Produk

- **One source of truth:** PostgreSQL dan backend API merupakan sumber kebenaran data serta business logic.
- **Cross-platform parity:** fitur dan hasil bisnis yang sama tersedia di web dan mobile.
- **Evidence-based AI:** model hanya menjelaskan atau merekomendasikan berdasarkan data dan sumber yang diberikan sistem.
- **Deterministic calculations:** angka pemakaian, target, tren, dan deteksi anomali dihitung backend, bukan dikarang LLM.
- **Privacy by design:** data pribadi diminimalkan dan data rumah tangga hanya dapat diakses anggota yang berwenang.
- **Green computing:** request, query, penyimpanan, payload, dan inferensi AI harus dibatasi sesuai kebutuhan.
- **Progressive scalability:** mulai dari modular monolith yang dapat dioperasikan dengan sederhana, lalu ditingkatkan berdasarkan metrik nyata.

## 2. Tujuan, Indikator Keberhasilan, dan Batasan

### 2.1 Tujuan Utama

1. Menyediakan aplikasi konservasi air yang dapat didemonstrasikan melalui Flutter dan Next.js.
2. Membuat pengguna dapat mencatat dan memantau pemakaian air secara konsisten.
3. Menyediakan dashboard dan laporan penggunaan air yang berasal dari data yang sama pada dua platform.
4. Mengimplementasikan minimal satu fitur AI berbasis Groq. Baseline produk menetapkan chatbot dan rekomendasi AI, ditambah analitik prediksi serta deteksi anomali berbasis perhitungan backend.
5. Menjelaskan penerapan Green Computing dan Sustainable AI melalui implementasi teknis yang dapat dibuktikan.
6. Membangun fondasi yang aman, dapat diuji, dapat diobservasi, dan dapat ditingkatkan kapasitasnya.

### 2.2 KPI Produk

- Pengguna dapat menyelesaikan onboarding, membuat ruang/rumah tangga, menambahkan meter, dan memasukkan pembacaan pertama.
- Data pada dashboard web dan mobile identik untuk akun, rumah tangga, serta rentang waktu yang sama.
- Dashboard menampilkan pemakaian, target, tren, dan status data tanpa membuat angka ketika data belum tersedia.
- Pengguna dapat melihat alasan sebuah anomali atau rekomendasi.
- Chatbot menjawab dalam bahasa Indonesia dan tidak mengaku mengetahui data yang tidak diberikan backend.
- Sistem tetap menyediakan fungsi pencatatan dan dashboard ketika layanan Groq sedang tidak tersedia.
- Semua endpoint privat menerapkan autentikasi dan pemeriksaan kepemilikan/keanggotaan objek.
- Seluruh fase memiliki bukti pengujian dan laporan yang dapat diperiksa.

### 2.3 Non-Goals / Bukan Target MVP

Fitur berikut tidak boleh ditambahkan diam-diam karena akan memperlebar ruang lingkup:

- Integrasi perangkat IoT fisik, sensor ultrasonik, flow meter, ESP32, atau MQTT. Arsitektur boleh disiapkan agar sensor dapat ditambahkan di masa depan, tetapi MVP tidak boleh mengklaim sudah membaca sensor sungguhan.
- Pembayaran tagihan air atau integrasi langsung dengan perusahaan daerah air minum.
- Peta jaringan pipa atau pemetaan kebocoran secara geografis.
- Diagnosis teknis bahwa sebuah pipa pasti bocor.
- Prediksi berbasis machine learning terlatih jika belum tersedia dataset berlabel yang cukup.
- Microservices, Kubernetes, service mesh, atau infrastruktur kompleks tanpa alasan dari metrik.
- Klaim penghematan energi, emisi, atau karbon dalam angka tertentu tanpa metodologi dan sumber pengukuran yang dapat diverifikasi.

## 3. Target Pengguna dan Hak Akses

### 3.1 Target Pengguna

- Pengguna rumah tangga yang ingin memantau penggunaan air.
- Pemilik rumah tangga yang mengatur target dan mengelola anggota.
- Anggota rumah tangga yang memasukkan pembacaan meter dan memantau konsumsi.
- Admin proyek untuk kebutuhan demonstrasi dan pengelolaan data demo, bukan akses otomatis ke data privat pengguna.

### 3.2 Model Akses

Gunakan model **household/workspace multi-tenant**. Satu akun dapat menjadi anggota satu atau lebih household. Data meter, pembacaan, target, analitik, alert, dan rekomendasi dimiliki oleh household.

Role minimum:

- `OWNER`: membuat household, mengubah konfigurasi dan target, mengundang/menghapus anggota, mengelola meter.
- `MEMBER`: melihat data household dan membuat pembacaan sesuai izin yang diberikan.

Kebijakan akses wajib divalidasi di backend pada setiap request. Jangan mengandalkan penyembunyian tombol di frontend sebagai mekanisme keamanan.

## 4. Ruang Lingkup Fitur

### 4.1 Authentication dan Onboarding

- Sign up, sign in, sign out.
- Refresh/session handling melalui provider autentikasi.
- Password reset melalui provider autentikasi.
- Membuat household.
- Mengatur nama household, zona waktu, jumlah anggota (opsional), dan target konsumsi awal.
- Membuat atau mengaktifkan water meter pertama.
- Empty state yang menjelaskan tindakan pertama yang perlu dilakukan.

### 4.2 Household dan Anggota

- Melihat profil household.
- Mengubah nama dan zona waktu household.
- Melihat daftar anggota dan role.
- Mengundang anggota melalui alur undangan yang aman. Bila integrasi email belum dikonfigurasi, sediakan mode demo yang secara eksplisit diberi label demo, bukan mengaku telah mengirim email.
- Menghapus anggota dengan validasi role.

### 4.3 Water Meter

- Menambah, melihat, mengubah nama/lokasi label, menonaktifkan, dan mengaktifkan meter.
- Meter memiliki satuan sumber yang jelas.
- Nilai disimpan dalam satuan kanonis liter pada backend atau disimpan sebagai nilai decimal dengan unit eksplisit dan dikonversi oleh satu service domain. Pilih satu pendekatan konsisten; jangan mencampur angka m³ dan liter dalam kolom yang sama tanpa penanda unit.
- Dukung pencatatan manual sebagai mode input utama MVP.
- Siapkan `source` untuk `MANUAL`, `CSV`, dan `IOT`, tetapi UI hanya mengaktifkan mode yang benar-benar dibuat.

### 4.4 Meter Reading

- Memasukkan nilai meter kumulatif dan tanggal/waktu pembacaan.
- Menampilkan riwayat pembacaan.
- Memvalidasi nilai negatif, duplikasi yang tidak disengaja, timestamp masa depan, urutan waktu, dan kemungkinan reset/penggantian meter.
- Jika pembacaan terbaru lebih kecil daripada pembacaan sebelumnya, jangan otomatis menghitung pemakaian negatif. Tandai sebagai kemungkinan reset/penggantian meter dan minta proses koreksi yang eksplisit.
- Penghapusan atau koreksi data historis harus memerlukan izin dan meninggalkan audit log.
- Tampilkan keterangan kapan data terakhir dicatat dan apakah angka merupakan data terukur atau estimasi.

### 4.5 Dashboard

Dashboard minimal menampilkan:

- Total pemakaian pada periode yang dipilih.
- Rata-rata pemakaian per hari pada periode tersebut.
- Target harian dan progress terhadap target.
- Grafik pemakaian berdasarkan hari/minggu/bulan sesuai ketersediaan data.
- Perbandingan periode sebelumnya bila data cukup.
- Status anomali atau peringatan.
- Rekomendasi yang relevan.
- Waktu pembacaan meter terakhir.
- Empty state, loading state, error state, dan partial-data state.

Jangan menampilkan grafik harian seolah-olah merupakan pengukuran harian jika pembacaan hanya dilakukan mingguan. Untuk interval yang jarang, tampilkan rata-rata per hari yang diestimasi dan beri label `estimated` atau `average rate`.

### 4.6 Target dan Goals

- Pengguna dapat menetapkan target konsumsi liter per hari untuk household.
- Perubahan target berlaku mulai tanggal efektif yang jelas.
- Sistem menghitung selisih aktual terhadap target.
- Target tidak boleh dipakai untuk mengubah atau memanipulasi data meter historis.

### 4.7 Analytics dan Report

- Filter tanggal/periode.
- Ringkasan total pemakaian, rata-rata, tren, dan perbandingan.
- Export CSV pada tahap MVP jika waktu dan validasi keamanan memungkinkan.
- Laporan harus berasal dari query/analitik backend yang sama untuk Flutter dan web.
- Hindari mengambil seluruh riwayat lalu menghitung ulang di frontend.

### 4.8 Smart Usage Prediction

Prediksi awal bersifat transparan dan sederhana. Misalnya, proyeksi pemakaian bulan berjalan berdasarkan konsumsi rata-rata harian yang terukur dikalikan sisa hari dalam periode.

Syarat:

- Tampilkan jumlah hari/data valid yang mendasari prediksi.
- Tampilkan label tingkat kecukupan data, misalnya `insufficient`, `low confidence`, atau `usable`.
- Jika data tidak cukup, jangan memaksakan angka prediksi.
- Tandai hasil sebagai estimasi, bukan pengukuran.
- Algoritma berada di backend dan memiliki unit test.

### 4.9 Anomaly Detection

MVP menggunakan aturan statistik yang dapat dijelaskan, bukan model ML yang belum memiliki dataset valid.

Aturan awal yang dapat dijadikan baseline dan dikalibrasi setelah data demo tersedia:

1. Hitung laju pemakaian liter/hari dari dua pembacaan meter valid yang berurutan.
2. Bangun baseline dari median beberapa interval historis yang valid.
3. Minimal tujuh interval historis valid diperlukan sebelum perbandingan baseline dianggap layak.
4. Tandai anomali bila laju interval baru melampaui ambang relatif yang dapat dikonfigurasi (misalnya 1,5 kali median baseline) dan selisih absolutnya melewati ambang minimum agar perubahan kecil tidak memicu alarm.
5. Terapkan syarat konsistensi atau tingkat severity agar satu lonjakan tidak langsung dianggap kebocoran.
6. Simpan nilai pembanding, nilai aktual, threshold, waktu, dan alasan pemicu agar alert dapat dijelaskan.

Threshold adalah konfigurasi awal yang harus diuji, bukan standar ilmiah universal. UI menyebutnya **pemakaian tidak biasa / kemungkinan anomali**, bukan `pipa bocor` sebagai kepastian.

### 4.10 Smart Recommendation

- Sistem backend menghasilkan fakta/konteks terstruktur: tren pemakaian, target, kondisi anomali, data yang belum cukup, dan kategori tips yang relevan.
- Rules engine memilih kandidat tindakan yang sesuai.
- Groq menyusun penjelasan dan prioritas rekomendasi dalam Bahasa Indonesia.
- Rekomendasi wajib membedakan fakta hasil pengukuran dengan saran umum.
- Jangan mengarang persentase penghematan, biaya, volume, atau sumber kutipan.
- Pengguna dapat menandai rekomendasi sebagai `helpful`, `not_helpful`, atau `completed`.

### 4.11 Tirta AI Assistant

Chatbot membantu pengguna memahami konservasi air dan data household miliknya.

Kemampuan:

- Menjawab pertanyaan umum tentang kebiasaan hemat air.
- Menjelaskan ringkasan pemakaian yang sudah dihitung backend.
- Menjelaskan arti target, grafik, prediksi, dan alert.
- Memberikan langkah sederhana untuk mengurangi pemakaian.
- Mengakui ketika data tidak cukup atau pertanyaan berada di luar cakupan.

Batasan:

- AI tidak boleh membuat pembacaan meter, angka pemakaian, tanggal, histori, atau status sensor fiktif.
- AI tidak boleh menyimpulkan kebocoran pasti dari data yang terbatas.
- AI tidak boleh menyebut telah melakukan perubahan data atau mengirim notifikasi jika tidak ada API action yang benar-benar dijalankan.
- Untuk tindakan yang mengubah data, AI hanya boleh mengusulkan; aplikasi meminta konfirmasi pengguna dan memanggil endpoint backend yang sesuai.
- Batasi panjang prompt, riwayat chat yang dikirim, panjang respons, dan request per pengguna.
- Simpan penggunaan AI secara terukur dan jangan menyimpan data pribadi yang tidak diperlukan.

## 5. AI Architecture — Groq

### 5.1 Penempatan Komponen

`Flutter / Next.js -> NestJS AI Module -> Groq API`

Tidak boleh ada request langsung dari browser atau aplikasi mobile ke Groq menggunakan API key pribadi.

### 5.2 Implementasi Baseline

- Gunakan Groq Chat Completions API melalui backend service.
- API key berada pada secret manager/environment backend.
- Model disetel melalui `GROQ_MODEL`, bukan ditanam permanen dalam source code.
- Sebelum memilih model, agent wajib memeriksa model ID, ketersediaan, dukungan parameter, structured output/tool-use, dan batas akun Groq terbaru.
- Gunakan structured output/JSON mode hanya jika model yang dipilih mendukungnya. Validasi respons dengan schema backend; respons model tetap dianggap untrusted input.
- Jika output gagal divalidasi, lakukan satu retry terbatas dengan prompt koreksi. Jika masih gagal, gunakan fallback rules-based.
- Baca rate-limit headers Groq dan tangani HTTP 429 dengan `Retry-After`/backoff yang wajar.
- Timeout, retry, dan circuit breaker harus dibatasi agar tidak memperbesar beban atau menghabiskan kuota.

### 5.3 Konteks AI

Backend hanya menyusun konteks minimum yang dibutuhkan:

- household ID internal hanya untuk lookup server, bukan dikirim ke model bila tidak perlu;
- periode analisis;
- nilai pemakaian agregat;
- target dan selisih;
- status data cukup/tidak cukup;
- ringkasan alert yang relevan;
- potongan knowledge base konservasi air yang telah disetujui.

Jangan mengirim nama lengkap, alamat rumah, email, nomor telepon, kredensial, token, atau isi tabel mentah yang tidak diperlukan.

### 5.4 Prompt System AI

System prompt harus menetapkan bahwa AI merupakan asisten edukasi konservasi air, menggunakan Bahasa Indonesia, menjawab hanya dari konteks dan knowledge base, menyatakan ketidakpastian, tidak mengarang angka/sumber, tidak mengklaim diagnosis kebocoran, dan tidak melakukan tindakan yang mengubah data.

### 5.5 Budget dan Fallback

Tetapkan configurable limits awal, lalu sesuaikan setelah melihat dashboard Groq:

- Batas karakter per pesan pengguna.
- Batas output token.
- Batas request per menit dan per hari per user.
- Batas total request/inference harian aplikasi.
- Maksimum riwayat percakapan yang dikirim.
- Maksimum concurrent inference.

Angka pada aplikasi harus menjadi budget internal, bukan klaim tentang kuota resmi Groq. Kuota provider dapat berubah dan berlaku di tingkat organisasi/model.

Fallback saat Groq gagal atau kuota habis:

- Dashboard, pencatatan meter, laporan, target, dan alert deterministik tetap berjalan.
- Chatbot menampilkan pesan bahwa bantuan AI sedang tidak tersedia dan menawarkan tips statis tervalidasi.
- Rekomendasi rules-based tetap ditampilkan.
- Jangan melakukan retry tanpa batas.

### 5.6 Sustainable AI Controls

- Gunakan LLM hanya saat ada kebutuhan yang jelas; jangan memanggil AI pada setiap render dashboard.
- Cache rekomendasi yang masih relevan berdasarkan versi snapshot data dan periode.
- Gunakan model yang cukup untuk tugas, prompt ringkas, output dibatasi.
- Hindari mengirim seluruh histori chat atau seluruh data penggunaan ke setiap request.
- Catat jumlah request, token input/output jika tersedia, durasi, status, fallback, serta estimasi biaya jika provider menyediakannya.
- Jangan mengonversi token menjadi angka emisi karbon tanpa metodologi terverifikasi.

## 6. Green Computing Requirements

Green Computing harus terlihat pada keputusan implementasi, bukan hanya slogan pada halaman profil.

### 6.1 Frontend

- Lazy-load komponen/chart berat ketika diperlukan.
- Gunakan pagination atau cursor untuk histori.
- Hindari polling agresif; gunakan refresh yang dipicu pengguna atau interval konservatif.
- Optimalkan gambar, font, dan bundle.
- Render skeleton/placeholder tanpa memanggil API berulang.
- Hormati reduced motion.
- Hindari animasi dekoratif yang mahal dan tidak meningkatkan pemahaman.

### 6.2 Backend dan Database

- Ambil hanya kolom yang dibutuhkan.
- Gunakan pagination, index, query plan, dan agregasi backend.
- Hindari N+1 query.
- Batasi payload, ukuran upload, serta jumlah histori yang dikembalikan.
- Terapkan cache hanya pada data yang aman dan sesuai TTL.
- Sediakan health check dan graceful shutdown.
- Gunakan satu PostgreSQL sebagai sumber kebenaran; cache tambahan bukan sumber data utama.

### 6.3 AI

- Inference sesuai kebutuhan, bukan otomatis di setiap page load.
- Batas prompt/output dan kuota internal.
- Reuse/caching hasil AI yang masih valid.
- Fallback tanpa LLM.
- Monitoring pemakaian agar penggunaan resource dapat dievaluasi.

### 6.4 Evaluasi Green Computing

Laporan akhir harus menjelaskan bukti implementasi: jumlah request, ukuran payload utama, query yang dioptimalkan, penggunaan cache bila ada, batas pemanggilan AI, serta cara fallback bekerja. Tidak boleh mengklaim jumlah energi atau emisi yang dihemat tanpa alat ukur dan metodologi yang dapat dipertanggungjawabkan.

## 7. UX, UI, dan Design Direction

### 7.1 Design Direction

Arah visual: **calm water intelligence** — modern, terpercaya, bersih, berbasis data, dan terhubung dengan tema konservasi lingkungan.

Karakter antarmuka:

- Visual editorial dengan hirarki data yang jelas.
- Komposisi dashboard yang kuat tanpa menumpuk kartu secara berlebihan.
- Warna utama bernuansa deep teal/blue-green, warna netral hangat, dan warna status yang bermakna.
- Angka dan grafik mudah dibaca.
- Motion seperlunya untuk memperjelas transisi/status, bukan sekadar dekorasi.
- Desain responsif dan aksesibel.

Palet/token awal (boleh direvisi pada fase desain dengan alasan tertulis):

- Primary: `#0F766E`
- Deep: `#123B3A`
- Surface: `#F5F8F6`
- Surface elevated: `#FFFFFF`
- Text primary: `#142321`
- Text secondary: `#61716D`
- Success: `#16845B`
- Warning: `#B7791F`
- Danger: `#C2413B`
- Info: `#2563A6`

Jangan menggunakan warna status hanya sebagai dekorasi. Semua status perlu label/teks agar tidak bergantung pada warna saja.

### 7.2 Design System Shared

Buat satu sumber token desain dalam repository, minimal:

- warna;
- typography scale;
- spacing scale;
- radius;
- elevation/shadow;
- breakpoints web;
- motion durations/easings;
- chart palette dan semantic status.

Web dan Flutter boleh memiliki komponen platform-native masing-masing, tetapi menggunakan token, istilah, urutan informasi, dan pola interaksi yang konsisten.

### 7.3 Daftar Layar Web dan Mobile

1. Public landing / product introduction.
2. Sign in.
3. Sign up.
4. Password reset.
5. Onboarding household.
6. Main dashboard.
7. Water meters list/detail.
8. Add/edit meter.
9. Add meter reading.
10. Reading history.
11. Analytics and reports.
12. Goals/targets.
13. Alerts/anomalies.
14. Recommendations.
15. Tirta AI chat.
16. Household settings and members.
17. Profile/preferences.
18. Help/about/privacy.

Setiap layar harus memiliki loading, empty, error, success, dan permission state yang relevan.

### 7.4 Cross-Platform Parity Matrix

Buat file `docs/platform-parity.md` yang memetakan setiap fitur dan layar ke implementasi web, mobile, endpoint API, dan status test. Tidak boleh menandai parity sebagai selesai hanya karena halaman secara visual sudah tersedia.

## 8. Architecture Baseline

### 8.1 Architecture Style

Gunakan **modular monolith** pada backend NestJS. Ini lebih mudah dikembangkan, diuji, dan dideploy untuk proyek UAS daripada microservices. Modul dipisahkan berdasarkan domain agar nanti bisa diekstrak bila skala dan kebutuhan operasional benar-benar membenarkannya.

### 8.2 High-Level Flow

`Flutter / Next.js -> HTTPS REST API -> NestJS modules -> Prisma -> PostgreSQL`

Alur authentication:

`Client -> Supabase Auth -> JWT -> NestJS JWT/JWKS verification -> authorization -> domain service`

Alur AI:

`Client -> NestJS AI endpoint -> context builder -> policy/limits -> Groq -> schema validation -> response`

Semua data operasional aplikasi dibaca/ditulis melalui backend API. Client tidak boleh mengakses PostgreSQL secara langsung. Client hanya menggunakan Supabase Auth untuk proses identitas/sesi.

### 8.3 Backend Modules

- `auth`: JWT validation, current user context, guards.
- `users`: profil pengguna.
- `households`: household dan membership.
- `meters`: pengelolaan meter.
- `readings`: pembacaan meter dan validasi urutan.
- `goals`: target pemakaian.
- `analytics`: agregasi dan proyeksi.
- `anomalies`: aturan deteksi anomali.
- `alerts`: alert dan status tindak lanjut.
- `recommendations`: rules engine dan penyimpanan hasil.
- `ai`: Groq client, prompt/context builder, quota guard, fallback.
- `reports`: laporan dan export.
- `audit`: audit event penting.
- `health`: liveness/readiness.

### 8.4 Data Model Baseline

Tabel inti yang perlu dipertimbangkan:

- `profiles`: user ID dari auth provider, display name, preferences, timestamps.
- `households`: nama, timezone, owner metadata, timestamps.
- `household_members`: household ID, user ID, role, status.
- `water_meters`: household ID, name, location label, unit, active status, timestamps.
- `meter_readings`: meter ID, household ID, canonical value, read timestamp, source, quality status, recorder user ID, notes.
- `consumption_goals`: household ID, target liters/day, effective date, created by.
- `alerts`: household ID, meter ID, type, severity, evidence JSON, status, timestamps.
- `recommendations`: household ID, source snapshot, category, content, status, generated timestamp.
- `chat_sessions`: household ID, owner user ID, title, timestamps.
- `chat_messages`: session ID, role, content, provider/model metadata, token usage when provided, timestamps.
- `ai_usage_logs`: user ID, model, request status, token usage, duration, fallback flag, request ID.
- `audit_logs`: actor, household, action, entity, timestamp, safe metadata.

Semua tabel household-scoped harus memiliki `household_id` atau relasi yang dapat diverifikasi. Buat index pada foreign keys, filter waktu, dan kolom yang sering digunakan. Gunakan UUID untuk ID publik. Tipe numerik untuk nilai meter harus menghindari floating point yang tidak sesuai untuk perhitungan volume.

### 8.5 API Contract

- REST API dengan prefix `/api/v1`.
- Dokumentasi OpenAPI dihasilkan dari backend dan menjadi kontrak resmi client.
- Error response konsisten, dengan code, message aman, dan request ID.
- Gunakan DTO + validation pipe di backend.
- Endpoint privat wajib memeriksa membership dan role.
- Gunakan cursor/page pagination untuk histori.
- Gunakan idempotency key untuk operasi yang berisiko duplikasi jika dibutuhkan.

Endpoint minimum (nama dapat disesuaikan saat OpenAPI dirancang, tetapi fungsi tidak boleh hilang):

| Domain | Endpoint baseline |
|---|---|
| Me | `GET /api/v1/me` |
| Household | `GET/POST /api/v1/households`, `GET/PATCH /api/v1/households/:id` |
| Members | `GET /api/v1/households/:id/members`, invite/remove sesuai role |
| Meters | `GET/POST /api/v1/households/:id/meters`, `GET/PATCH /api/v1/meters/:id` |
| Readings | `GET/POST /api/v1/meters/:id/readings`, `GET /api/v1/meters/:id/readings/:readingId` |
| Dashboard | `GET /api/v1/households/:id/dashboard?period=` |
| Analytics | `GET /api/v1/households/:id/analytics?from=&to=` |
| Goals | `GET/POST/PATCH /api/v1/households/:id/goals` |
| Alerts | `GET /api/v1/households/:id/alerts`, `PATCH /api/v1/alerts/:id` |
| Recommendations | `GET /api/v1/households/:id/recommendations`, `POST /api/v1/households/:id/recommendations/refresh` |
| AI | `POST /api/v1/ai/chat`, `POST /api/v1/ai/recommendations` |
| Reports | `GET /api/v1/households/:id/reports/usage` |
| Health | `GET /health/live`, `GET /health/ready` |

### 8.6 Client Architecture

**Next.js:** App Router, TypeScript, server components by default, client components only for interaction, typed API client generated or derived from OpenAPI, clear loading/error boundaries, avoid fetching the same data independently in multiple components.

**Flutter:** feature-first structure with UI/data separation, View/ViewModel or equivalent presentation state layer, Repository pattern, dependency injection, immutable models, `go_router`, and a typed HTTP client such as Dio. Use Riverpod as the selected state-management baseline unless a documented compatibility issue requires a change.

Both clients must call the same backend endpoints and honor server-calculated values.

### 8.7 Monorepo Baseline

Suggested repository layout:

```text
ZenQua/
├── apps/
│   ├── api/                 # NestJS backend
│   ├── web/                 # Next.js web app
│   └── mobile/              # Flutter app
├── packages/
│   ├── api-contract/        # OpenAPI generated artifacts/client types
│   ├── design-tokens/       # Canonical design tokens
│   └── config/              # Shared lint/format conventions where suitable
├── infra/
│   ├── docker/
│   └── deployment/
├── docs/
│   ├── PRD.md
│   ├── ARCHITECTURE.md
│   ├── ADR/
│   ├── API.md
│   ├── platform-parity.md
│   ├── SECURITY.md
│   ├── RUNBOOK.md
│   └── PHASE_STATUS.md
├── scripts/
├── .github/workflows/
├── .env.example
├── AGENTS.md
└── README.md
```

Gunakan pnpm untuk ekosistem Node dan tool Flutter/Dart untuk `apps/mobile`. Jangan memaksakan package manager Node untuk mengelola dependency Dart.

## 9. Security, Privacy, Reliability

### 9.1 Security Baseline

- Semua trafik produksi menggunakan HTTPS.
- API key Groq, database credentials, auth secrets, dan Sentry secrets disimpan di secret manager/environment hosting.
- Jangan commit `.env`, service-role key, token, atau credential.
- Validasi semua input di server.
- Terapkan authentication dan authorization pada setiap endpoint privat.
- Cegah Broken Object Level Authorization: user tidak boleh mengakses household, meter, reading, alert, atau chat milik household lain dengan mengganti ID.
- Terapkan rate limiting khusus pada auth, chat AI, export, dan endpoint sensitif.
- Gunakan CORS allowlist untuk domain web yang benar.
- Sanitasi log; jangan memasukkan token, password, email penuh, atau isi chat sensitif tanpa kebutuhan.
- Gunakan dependency audit dan secret scanning dalam CI.
- Berikan error aman ke client; detail stack trace hanya di server log.
- Audit event untuk perubahan meter, reading, target, role, dan penghapusan.

### 9.2 Privacy

- Kumpulkan data seminimal mungkin.
- Berikan penjelasan bahwa pesan tertentu dapat diproses oleh layanan AI pihak ketiga.
- Jangan mengirim data rumah tangga yang tidak diperlukan ke Groq.
- Tetapkan masa retensi untuk chat dan audit log.
- Berikan opsi penghapusan akun/data sesuai kebijakan produk dan keterbatasan relasi data.
- Buat kebijakan privasi dan terms yang sesuai dengan implementasi sebenarnya; jangan menampilkan klaim kepatuhan hukum yang belum diperiksa.

### 9.3 Reliability

- Health checks.
- Graceful shutdown.
- Timeout untuk layanan eksternal.
- Retry terbatas untuk error sementara, bukan untuk semua error.
- Fallback AI.
- Database backup dan restore procedure.
- Migration aman dan diuji pada staging.
- Monitoring error, latency, penggunaan DB, dan penggunaan AI.

## 10. Quality Attributes dan Acceptance Targets

Angka berikut adalah **target pengujian awal**, bukan klaim bahwa kapasitas ini telah tercapai. Agent harus mengukurnya pada infrastruktur dan konfigurasi deployment yang benar-benar digunakan.

| Area | Target penerimaan awal |
|---|---|
| API standard read | p95 < 500 ms pada staging dalam baseline uji hingga 100 virtual users (profil, durasi, dan konfigurasi harus dicatat) |
| Dashboard aggregate | p95 < 800 ms pada staging dalam baseline uji hingga 100 virtual users (profil, durasi, dan konfigurasi harus dicatat) |
| Error rate load test | < 1% pada beban uji yang ditetapkan |
| Web Core Web Vitals | Target lapangan: LCP ≤ 2,5 s, INP ≤ 200 ms, CLS ≤ 0,1 pada persentil 75 jika data lapangan tersedia |
| Accessibility | Tidak ada critical blocker; audit WCAG 2.2 AA pada alur utama |
| Security | Tidak ada temuan Critical/High yang belum dimitigasi sebelum launch |
| Tests | Semua test suite wajib lulus; coverage kritis domain/business logic ditargetkan ≥ 80% |
| Platform parity | Semua fitur wajib pada parity matrix lulus di web dan mobile |
| AI resilience | Chat/recommendation fallback terbukti saat Groq 429, timeout, dan 5xx |
| Data isolation | Test lintas-user/household membuktikan tidak ada kebocoran akses |

Jangan mengubah target agar laporan terlihat hijau. Jika gagal, catat penyebab, metrik aktual, batasan infrastruktur, dan rencana mitigasi.

---

# BAGIAN II — ROADMAP PENGEMBANGAN 10 FASE

## Aturan Umum Roadmap

- Total baseline adalah **10 fase: Phase 0 sampai Phase 9**.
- Fase dijalankan secara berurutan karena setiap fase menghasilkan kontrak dan artefak untuk fase berikutnya.
- Setelah setiap fase, Antigravity wajib berhenti dan menyampaikan laporan.
- Fase selanjutnya hanya boleh dimulai setelah pengguna meninjau laporan dan memberi persetujuan eksplisit: `APPROVE PHASE X`.
- Jika terdapat blocker, test gagal, atau acceptance criteria belum terpenuhi, agent harus memperbaiki fase aktif. Dilarang melewati gate dengan menandai fitur yang belum selesai sebagai selesai.
- Perubahan terhadap baseline harus dibuat sebagai ADR (Architecture Decision Record), menjelaskan alasan, dampak, pilihan alternatif, dan persetujuan pengguna.

## Phase 0 — Product Definition & Repository Reconnaissance

**Tujuan:** menyepakati ruang lingkup, memeriksa lingkungan kerja, dan membuat dokumen dasar sebelum coding.

**Aktivitas:**
- Periksa repository, struktur folder, runtime, toolchain, dan skill yang benar-benar terpasang.
- Baca PRD ini secara menyeluruh.
- Buat `AGENTS.md`, `docs/PRD.md`, `docs/PHASE_STATUS.md`, dan `docs/DECISIONS.md`.
- Catat asumsi, dependency, risiko, dan hal yang belum tersedia (contoh: credential Supabase, Groq, hosting).
- Konfirmasi bahwa nama ZenQua hanya nama kerja.
- Buat glossary domain: meter reading, cumulative reading, usage interval, baseline, anomaly, forecast, household.

**Deliverables:** project charter, scope, risk register, initial repo map, decision log.

**Gate:** scope MVP dan constraints terdokumentasi; tidak ada implementasi fitur sebelum baseline disetujui.

## Phase 1 — UX Research, Information Architecture & Design System

**Tujuan:** menghasilkan UX, visual direction, komponen dan parity plan untuk dua platform.

**Aktivitas:**
- Definisikan persona utama dan user journey.
- Susun sitemap, screen inventory, navigation, dan flow onboarding/pencatatan/dashboard/AI.
- Buat wireframe web dan mobile.
- Buat design system dan tokens.
- Rancang responsive behavior dan perbedaan pola native yang memang diperlukan.
- Buat clickable prototype atau preview yang dapat ditinjau.
- Gunakan Awwwards dan referensi lain untuk inspirasi komposisi, typography, motion, dan storytelling; jangan menyalin layout/aset.
- Buat `DESIGN.md`, `PRODUCT.md`, dan `docs/platform-parity.md`.

**Deliverables:** sitemap, user flows, wireframes, final visual direction, design tokens, screen specifications, parity matrix.

**Gate:** semua layar wajib dan flow utama terdefinisi; user menyetujui arah desain sebelum implementasi frontend.

## Phase 2 — Engineering Foundation & Monorepo

**Tujuan:** membangun fondasi teknis yang konsisten dan dapat direproduksi.

**Aktivitas:**
- Buat struktur monorepo.
- Setup NestJS, Next.js, Flutter, TypeScript strict mode, lint, format, test runners.
- Setup Docker Compose untuk local dependencies bila diperlukan.
- Buat `.env.example` tanpa secret.
- Setup CI baseline untuk lint, typecheck, unit tests, dan build.
- Setup config per environment: local, test, staging, production.
- Setup logging format, request ID, health checks dasar.
- Buat ADR awal untuk stack dan dependency utama.

**Deliverables:** repository berjalan lokal, CI dasar, README setup, environment matrix, health endpoint skeleton.

**Gate:** clone bersih dapat menjalankan instruksi setup; lint/typecheck/test/build dasar lulus di CI.

## Phase 3 — Backend, Database, Authentication & API Contract

**Tujuan:** membangun sumber kebenaran tunggal untuk semua data dan aturan bisnis.

**Aktivitas:**
- Setup PostgreSQL dan Prisma schema/migrations.
- Setup Supabase Auth dan verifikasi token di NestJS. Pastikan signing/JWKS configuration sesuai metode yang digunakan; jangan menebak format token.
- Implementasi household, membership, meter, readings, goals.
- Implementasi authorization guard dan object ownership checks.
- Implementasi validation, pagination, error format, audit events.
- Rancang dan publikasikan OpenAPI.
- Buat seed data khusus local/demo.
- Tambahkan unit dan integration tests.

**Deliverables:** database schema, migrations, auth flow, endpoint v1, OpenAPI spec, Postman/Bruno collection atau equivalent, API test evidence.

**Gate:** auth berhasil; user isolation terbukti melalui test; operasi CRUD utama tervalidasi; OpenAPI dapat digunakan client.

## Phase 4 — Web Application (Next.js)

**Tujuan:** membangun web app lengkap di atas API yang telah disetujui.

**Aktivitas:**
- Implementasi public landing/auth flow.
- Implementasi onboarding household.
- Implementasi dashboard, meters, readings, analytics, goals, alerts, recommendations, AI chat, settings.
- Hubungkan seluruh data ke API; jangan memakai mock data sebagai source ketika endpoint sudah tersedia.
- Implementasi loading/empty/error states.
- Implementasi responsive layout dan accessibility.
- Implementasi typed API client dan session handling yang aman.
- Buat E2E tests untuk flow kritis.

**Deliverables:** web app staging-ready, screenshot/recording alur utama, E2E evidence, parity matrix web status.

**Gate:** alur utama berfungsi dengan backend nyata; tidak ada halaman inti yang hanya berupa mockup; test kritis lulus.

## Phase 5 — Mobile Application (Flutter)

**Tujuan:** membangun pengalaman mobile yang setara dengan web.

**Aktivitas:**
- Implementasi authentication/session flow.
- Implementasi onboarding dan household switching bila tersedia.
- Implementasi dashboard dan seluruh fitur wajib sesuai parity matrix.
- Implementasi navigation, forms, charts, error handling, retry, dan empty states.
- Pastikan nilai server-calculated dipakai tanpa menghitung ulang dengan aturan berbeda.
- Implementasi responsive layout untuk ukuran layar yang didukung.
- Unit, widget, integration, dan API contract tests.

**Deliverables:** Flutter app Android/iOS yang terhubung backend, bukti alur utama, parity matrix mobile status.

**Gate:** fitur wajib memiliki parity dengan web; build Android dan iOS berhasil pada toolchain yang tersedia; test kritis lulus.

## Phase 6 — Water Intelligence, Groq AI & Sustainable AI

**Tujuan:** mengintegrasikan kalkulasi, prediksi, anomali, rekomendasi dan chatbot.

**Aktivitas:**
- Implementasi unit-tested usage calculator.
- Implementasi daily-rate/interval analytics dengan label measured vs estimated.
- Implementasi forecast dengan data sufficiency guard.
- Implementasi anomaly rules dan evidence snapshot.
- Implementasi rules-based recommendation candidates.
- Integrasikan Groq server-side untuk chatbot dan rekomendasi.
- Tambahkan structured-output validation bila model mendukungnya.
- Tambahkan rate limit per-user, global budget, token/output caps, timeout, bounded retry, fallback, dan cache.
- Tambahkan AI usage logging dan indikator Sustainable AI.
- Hubungkan fitur AI ke web dan mobile melalui endpoint yang sama.

**Deliverables:** AI service, test cases, prompt versioning, quota config, fallback evidence, demo flow AI.

**Gate:** tidak ada secret di client; output tervalidasi; AI tidak mengarang data; seluruh non-AI core features berfungsi saat Groq dimatikan.

## Phase 7 — Full QA, Security, Performance & Cross-Platform Parity

**Tujuan:** membuktikan kualitas sebelum deployment.

**Aktivitas:**
- Regression testing.
- Cross-platform parity testing dengan akun dan data yang sama.
- Load test endpoint penting dan dokumentasikan konfigurasi/beban.
- Audit BOLA/IDOR dan tenant isolation.
- Audit auth, CORS, validation, rate limit, secret handling, dependency vulnerabilities.
- Test database migration, backup, restore, dan failure mode.
- Audit accessibility dan responsive behavior.
- Profiling web/mobile/backend/database.
- Perbaiki temuan berdasarkan severity.

**Deliverables:** QA report, security report, performance report, parity report, known issues register.

**Gate:** seluruh critical flows lulus; tidak ada Critical/High security issue terbuka; regression tidak gagal; target kualitas tercapai atau exception disetujui tertulis.

## Phase 8 — Staging Deployment & Release Candidate

**Tujuan:** membuat production-like environment dan menguji proses rilis.

**Aktivitas:**
- Deploy web, backend, database, dan konfigurasi auth ke staging.
- Configure domain/subdomain, HTTPS, CORS, environment secrets.
- Jalankan migrations secara aman.
- Jalankan smoke test dan E2E pada URL staging.
- Uji observability, alerting, logs, backup, rollback.
- Uji Groq quota/fallback pada staging.
- Siapkan release notes dan release candidate tag.

**Deliverables:** staging URLs, deployment workflow, smoke test result, rollback/runbook.

**Gate:** staging stabil, tidak ada konfigurasi test yang tertinggal di production config, backup/rollback tervalidasi.

## Phase 9 — Production Launch, Monitoring & UAS Evaluation

**Tujuan:** merilis versi produksi yang memiliki baseline operasi dan bukti evaluasi.

**Aktivitas:**
- Review final checklist dan persetujuan release.
- Deploy production menggunakan staged rollout bila platform mendukungnya.
- Jalankan smoke test post-deploy.
- Monitor latency, error rate, auth, database, dan AI quota.
- Uji rollback plan.
- Buat user guide, technical documentation, architecture diagram, API documentation, dan demo script UAS.
- Susun evaluasi Green Computing/Sustainable AI berdasarkan bukti implementasi.
- Catat keterbatasan aktual (contoh: belum memakai IoT fisik, kuota Groq gratis, beban uji terbatas).

**Deliverables:** production release, runbook, user guide, technical report, UAS demo script, final evaluation.

**Gate:** aplikasi dapat diakses dan alur utama lolos smoke test; monitoring aktif; rollback tersedia; laporan tidak membuat klaim yang tidak dibuktikan.

---

# BAGIAN III — PANDUAN AGENT-SKILLS WAJIB

## 11. Skill Execution Policy

Antigravity wajib memeriksa skill yang benar-benar terpasang di environment sebelum memulai setiap fase. Jangan menganggap skill tersedia hanya karena namanya tertulis di dokumen.

### 11.1 Addy Osmani Agent Skills

Repository resmi: `https://github.com/addyosmani/agent-skills`

Untuk Antigravity CLI, repository mencantumkan instalasi plugin melalui:

```bash
agy plugin install https://github.com/addyosmani/agent-skills.git
```

Namun, agent harus mengikuti petunjuk integrasi yang sesuai dengan versi Antigravity yang digunakan dan memeriksa dokumentasi `docs/antigravity-setup.md`. Jangan menganggap semua wrapper command lama otomatis tersedia.

Skill yang harus dipakai sesuai konteks pekerjaan:

- `using-agent-skills`: memetakan skill sebelum tugas dimulai.
- `spec-driven-development`: menjaga pekerjaan tetap sesuai PRD.
- `planning-and-task-breakdown`: mengurai fase menjadi task kecil.
- `incremental-implementation`: implementasi bertahap dan dapat diverifikasi.
- `test-driven-development`: test untuk business logic dan perubahan perilaku.
- `frontend-ui-engineering`: arsitektur UI, state, responsiveness, accessibility.
- `api-and-interface-design`: kontrak API dan boundary.
- `source-driven-development`: verifikasi keputusan framework dengan dokumentasi resmi.
- `code-review-and-quality`: review sebelum fase dinyatakan selesai.
- `security-and-hardening`: auth, authorization, data, secrets, integrasi eksternal.
- `performance-optimization`: ukur dan optimalkan bottleneck.
- `accessibility-engineering`: audit aksesibilitas.
- `browser-testing-with-devtools`: inspeksi runtime web.
- `debugging-and-error-recovery`: debugging berdasarkan reproduksi.
- `git-workflow-and-versioning`: commit kecil, konsisten, dan dapat di-rollback.
- `documentation-and-adrs`: dokumentasi keputusan dan kontrak.
- `observability-and-instrumentation`: logs, metrics, tracing, alerting.
- `ci-cd-and-automation`: pipeline dan quality gates.
- `shipping-and-launch`: release, rollback, dan launch checklist.

Skill harus dipilih sesuai fase, tetapi pemeriksaan skill dan pelaporan penggunaan skill wajib dilakukan pada setiap fase. Jangan mengklaim menjalankan skill yang tidak benar-benar dibaca/dijalankan.

## 11.2 Impeccable

Repository/dokumentasi: `https://github.com/pbakaus/impeccable` dan `https://impeccable.style/`.

Untuk pekerjaan UI:

- Jalankan inisialisasi sesuai dokumentasi skill.
- Gunakan alur shape/plan sebelum membangun halaman besar.
- Gunakan critique/audit untuk mengevaluasi hierarchy, layout, responsiveness, accessibility, dan anti-pattern.
- Gunakan polish setelah struktur dan flow stabil.
- Gunakan live browser iteration bila tool tersedia.
- Jangan melakukan redesign total tanpa alasan dan persetujuan.

## 11.3 Apple Design / Human Interface Guidelines

Jika skill Apple Design tersedia di Antigravity, agent wajib membaca `SKILL.md` dan menggunakannya untuk komponen dan interaksi iOS yang relevan. Catat nama skill dan versinya dalam laporan.

Jika skill tersebut tidak ditemukan, jangan berpura-pura menggunakannya. Gunakan dokumentasi resmi Apple Human Interface Guidelines dan Apple Design Resources sebagai referensi, lalu catat bahwa fallback dokumentasi digunakan.

Referensi resmi:

- `https://developer.apple.com/design/human-interface-guidelines/`
- `https://developer.apple.com/design/resources/`

Apple HIG dipakai untuk pola interaksi iOS, navigasi, input, aksesibilitas, dan perilaku platform. Jangan memaksa tampilan web mengikuti komponen iOS.

## 11.4 Skill Precedence

Urutan prioritas ketika instruksi bertentangan:

1. PRD dan baseline yang telah disetujui.
2. Security, privacy, dan data correctness.
3. Official platform/framework documentation.
4. Skill workflow yang relevan.
5. Design references/inspiration.

Design inspiration tidak boleh mengalahkan accessibility, security, performance, atau kebutuhan fungsional.

---

# BAGIAN IV — DESIGN REFERENCE LIBRARY

Gunakan referensi berikut untuk mempelajari kualitas visual, bukan menyalin hasil desain.

## 12. Awwwards

- Awwwards main gallery: `https://www.awwwards.com/`
- Website directory: `https://www.awwwards.com/websites/`
- Sites of the Day: `https://www.awwwards.com/websites/sites_of_the_day/`
- Web & Interactive category: `https://www.awwwards.com/websites/web-interactive/`
- Collections search: `https://www.awwwards.com/collections/search/`
- Search query untuk dashboard: `https://www.google.com/search?q=site%3Aawwwards.com%2Fsites+dashboard+data+visualization`
- Search query untuk sustainability: `https://www.google.com/search?q=site%3Aawwwards.com%2Fsites+sustainability+environment+water`

Cari referensi dengan kata kunci `dashboard`, `data visualization`, `sustainability`, `environment`, `water`, `climate`, `analytics`, dan `web app`.

## 13. Referensi Tambahan

- Apple Design Resources: `https://developer.apple.com/design/resources/`
- Apple Human Interface Guidelines: `https://developer.apple.com/design/human-interface-guidelines/`
- Dribbble dashboard search: `https://dribbble.com/search/dashboard`
- Behance water dashboard search: `https://www.behance.net/search/projects/water%20dashboard`
- Land-book: `https://land-book.com/`
- Mobbin: `https://mobbin.com/`

**Aturan penggunaan:** buat daftar referensi yang benar-benar dipilih, screenshot/tautan, dan catatan elemen yang dipelajari. Jangan menyalin identitas visual, copywriting, ilustrasi, atau kode situs lain.

---

# BAGIAN V — DOKUMEN, TESTING, DAN RELEASE GOVERNANCE

## 14. Artefak yang Wajib Dipelihara

Antigravity harus menjaga dokumen berikut tetap sinkron dengan implementasi:

- `AGENTS.md`: aturan global agent dan batasan proyek.
- `docs/PRD.md`: kebutuhan produk.
- `docs/ARCHITECTURE.md`: diagram dan penjelasan komponen.
- `docs/DECISIONS.md` dan `docs/ADR/`: keputusan teknis.
- `docs/API.md` atau OpenAPI output: kontrak API.
- `docs/platform-parity.md`: status kesetaraan platform.
- `docs/SECURITY.md`: model ancaman dan kontrol keamanan.
- `docs/RUNBOOK.md`: operasi, backup, rollback, troubleshooting.
- `docs/PHASE_STATUS.md`: fase aktif, status, blocker, keputusan gate.
- `docs/TESTING.md`: strategi dan cara menjalankan test.
- `docs/GREEN_COMPUTING.md`: bukti efisiensi resource dan AI.
- `.env.example`: nama environment variables tanpa secret.

Jika implementasi berubah, dokumentasi terkait juga harus diperbarui dalam fase yang sama.

## 15. Testing Strategy

### Backend

- Unit test untuk domain services, calculator, forecast, anomaly rules, recommendation rules, authorization.
- Integration test untuk database, repository, auth guard, dan endpoint.
- API contract/schema validation.
- Security test untuk IDOR/BOLA, privilege escalation, invalid inputs, rate limits.

### Web

- Component/unit test untuk komponen penting.
- E2E test untuk sign up/sign in, onboarding, input reading, dashboard, goals, alert, AI fallback.
- Browser console/network inspection.
- Responsive dan accessibility audit.

### Mobile

- Unit test untuk domain/data layer.
- Widget test untuk forms, charts, navigation, dan states.
- Integration test untuk auth dan alur utama.
- Build test untuk Android dan iOS bila environment memungkinkan.

### Cross-Platform

Gunakan akun dan dataset yang sama. Masukkan reading melalui satu platform, lalu verifikasi hasilnya pada platform lain. Bandingkan nilai aktual, periode, label measured/estimated, target, alerts, dan recommendations.

## 16. CI/CD Minimum

Pull request atau merge harus menjalankan:

1. Formatting/lint.
2. Type checking/analyzer.
3. Unit tests.
4. Integration tests yang dapat dijalankan di CI.
5. Build backend.
6. Build web.
7. Flutter analyze dan test.
8. Dependency/security scan.
9. Secret scan.

Deployment staging dan production harus dipisahkan. Database migration dilakukan dengan prosedur eksplisit, tidak dijalankan secara sembrono pada startup setiap replica.

## 17. Observability

Minimum telemetry:

- Request count, latency, status code, error rate.
- Database connection/error/slow query signals.
- AI request count, model, duration, token usage bila tersedia, status, fallback count, 429 count.
- Correlation/request ID lintas client, API, dan AI service.
- Uptime dan health status.

Jangan mengirim access token, password, API key, atau data pribadi ke observability provider.

## 18. Deployment Baseline

Target deployment yang dapat diganti melalui ADR:

- **Web:** Vercel.
- **Backend:** Docker container pada hosting yang mendukung HTTPS, health checks, environment secrets, logs, dan horizontal scaling.
- **Database:** managed PostgreSQL, dengan backup dan connection pooling.
- **Authentication:** Supabase Auth.
- **AI:** Groq API melalui backend.
- **CI/CD:** GitHub Actions.

Jangan mengunci aplikasi pada free-tier sebagai asumsi kapasitas produksi. Free-tier cocok untuk development/demo awal, tetapi kapasitas, backup, uptime, dan rate limits harus diverifikasi untuk rilis nyata. Sebelum autoscaling backend ke beberapa replica, rate limiting dan cache yang perlu konsisten lintas replica harus menggunakan shared storage (misalnya Redis) atau mekanisme terdistribusi lain. In-memory limiter hanya memadai untuk proses tunggal dan bukan kontrol global.

### Environment Variables — contoh nama

```env
NODE_ENV=
PORT=
DATABASE_URL=
DIRECT_URL=
SUPABASE_URL=
SUPABASE_ANON_KEY=
SUPABASE_JWT_ISSUER=
GROQ_API_KEY=
GROQ_MODEL=
GROQ_MAX_OUTPUT_TOKENS=
GROQ_TIMEOUT_MS=
AI_DAILY_BUDGET=
WEB_ORIGIN=
API_PUBLIC_URL=
SENTRY_DSN=
REDIS_URL=
```

Daftar ini hanya nama konfigurasi. Agent harus memeriksa dokumentasi provider/SDK versi yang digunakan dan tidak mengarang nilai. `SUPABASE_ANON_KEY` hanya boleh digunakan pada client sesuai kebijakan provider; secret/service-role key tidak boleh diekspos. Bila pendekatan autentikasi berbeda, buat ADR dan perbarui daftar variabel.

---

# BAGIAN VI — MASTER PROMPT UNTUK ANTIGRAVITY

Bagian di bawah ini merupakan instruksi kerja utama. Simpan sebagai `AGENTS.md` atau berikan sebagai master prompt project pada Antigravity. Dokumen PRD ini tetap menjadi sumber kebutuhan produk.

## 19. MASTER PROMPT

```text
ROLE
You are the principal product engineer, solution architect, senior full-stack engineer,
Flutter engineer, QA engineer, security reviewer, and release engineer for ZenQua.
You are responsible for delivering a robust, maintainable, secure, measurable,
production-oriented Smart Water Conservation product for a university UAS project.

PRODUCT BASELINE
ZenQua has two client applications:
1. Flutter mobile app for Android/iOS.
2. Next.js web app for desktop/tablet/mobile browsers.

Both clients MUST use:
- One NestJS backend API.
- One versioned REST API contract documented with OpenAPI.
- One PostgreSQL primary database.
- One authentication/authorization policy.
- One set of domain/business rules.
- One data model and consistent server-calculated analytics.

There must never be independent business logic that causes web and mobile
results to diverge. Client-specific UI behavior is allowed only when required
by the platform; product behavior and data semantics remain consistent.

SOURCE OF TRUTH
The approved PRD, architecture baseline, ADRs, API contract, platform parity
matrix, and current phase acceptance criteria are the project's source of truth.
Do not silently alter scope, architecture, database meaning, API behavior,
product flows, or design direction. Propose material changes as ADRs and wait
for approval.

MANDATORY SKILL WORKFLOW
At the start of EVERY phase and every substantial task:
1. Invoke/read the installed using-agent-skills workflow.
2. Inspect the installed skill registry and select relevant skills.
3. Read the actual SKILL.md files before claiming to use a skill.
4. Use Addy Osmani skills where relevant, including spec-driven-development,
   planning-and-task-breakdown, incremental-implementation,
   test-driven-development, frontend-ui-engineering, api-and-interface-design,
   source-driven-development, code-review-and-quality,
   security-and-hardening, performance-optimization,
   accessibility-engineering, browser-testing-with-devtools,
   debugging-and-error-recovery, git-workflow-and-versioning,
   documentation-and-adrs, observability-and-instrumentation,
   ci-cd-and-automation, and shipping-and-launch.
5. For UI/UX work, use the installed Impeccable skill and its documented
   workflow. Run its initialization/context setup before substantial UI design;
   use shape/critique/audit/polish/live workflows as appropriate.
6. For iOS-specific interaction and visual patterns, use the installed Apple
   Design skill if present. If absent, use Apple's official Human Interface
   Guidelines and Design Resources. Never claim that an unavailable skill ran.
7. For Flutter architecture, follow current official Flutter architecture
   documentation. For Next.js, NestJS, PostgreSQL, Groq, and Supabase, verify
   decisions against official documentation for the installed versions.
8. Record skills actually used in the phase report. If a required skill is
   unavailable, report it as a blocker or explicitly documented fallback.

Do not bulk-install unrelated skills. Select the smallest relevant set and
use each skill for its intended purpose. Skill use does not replace testing,
security review, or human approval.

PHASE GOVERNANCE
The project has exactly 10 baseline phases: Phase 0 through Phase 9.
Execute only the currently approved phase.
At the end of each phase:
- Stop coding.
- Run all relevant tests and checks.
- Update documentation and phase status.
- Produce the required phase report.
- List every acceptance criterion as PASS, FAIL, BLOCKED, or NOT APPLICABLE.
- Wait for explicit user instruction: APPROVE PHASE X.
Never start the next phase automatically.
Never mark unfinished functionality as complete to pass a gate.

WORKING METHOD
- Inspect the repository before editing.
- Make a concise task plan and identify files/modules affected.
- Implement in small vertical slices.
- Prefer simple, maintainable solutions over unnecessary abstractions.
- Write/update tests with behavior changes.
- Run targeted tests after each meaningful change.
- Run full relevant checks before phase completion.
- Keep commits small and descriptive where Git is available.
- Preserve existing working behavior unless the approved scope requires change.
- Do not leave TODO-only, mock-only, placeholder, or hardcoded production paths.
- Demo seed data must be isolated from production data.
- Never fabricate test output, performance metrics, security results, or coverage.

ARCHITECTURE RULES
- Backend: NestJS modular monolith, TypeScript, Fastify adapter unless a verified
  compatibility issue requires a documented alternative.
- Database: PostgreSQL with Prisma migrations.
- API: REST `/api/v1`, OpenAPI contract-first, consistent error schema,
  server-side validation, pagination, request IDs.
- Web: Next.js App Router, TypeScript; server components by default and client
  components only where interaction requires them.
- Mobile: Flutter with separation of UI/data layers, repositories, injected
  dependencies, immutable models, go_router, and Riverpod baseline.
- Clients never connect directly to the application database.
- All private API endpoints must enforce authentication and tenant/object-level
  authorization on the backend.
- Keep the backend stateless where practical. Add shared infrastructure only
  when required by measured scale or deployment topology.
- Use one canonical design-token source and maintain platform parity.

DATA CORRECTNESS
- Store and label units explicitly. Use decimal-safe volume calculations.
- Validate meter reading chronology, resets, duplicate submissions, and invalid
  values. Never silently convert a negative delta into valid consumption.
- Distinguish measured values from estimates/interpolations.
- Do not create daily measurements from sparse readings without an explicit
  estimation label.
- Server is authoritative for usage, targets, forecast, alerts, and analytics.
- Every anomaly must preserve its evidence and threshold information.
- An anomaly means unusual usage, not proof of leakage.
- If there is insufficient data, return an explicit insufficient-data state.

AI / GROQ RULES
- Groq is called from NestJS only. Never expose GROQ_API_KEY to web/mobile.
- Read current Groq documentation and account-level model limits before choosing
  a model or configuring budgets.
- Model name must be configurable through environment settings.
- Treat model output as untrusted input; validate/parse it before returning it.
- Use LLM for conversational explanation and personalized phrasing, not for
  arithmetic or authoritative facts stored in the database.
- Supply only minimal, relevant, non-identifying context to the model.
- Do not send credentials, tokens, full addresses, or unnecessary personal data.
- Limit message length, output tokens, history window, per-user request rate,
  global budget, retries, and concurrency.
- Respect 429/retry-after behavior and implement bounded backoff/circuit breaking.
- Provide deterministic fallback responses and recommendations when Groq is
  unavailable, rate-limited, malformed, or disabled.
- Do not call AI on every render or every dashboard refresh.
- Log model, request status, latency, token usage when returned, fallback, and
  request ID; do not log secrets.
- Never invent savings percentages, prices, water readings, sources, or facts.
- Never say that a sensor detected something unless sensor ingestion exists.

GREEN COMPUTING RULES
- Minimize redundant API calls and database queries.
- Use pagination and narrow response payloads.
- Lazy-load expensive charts/components.
- Avoid aggressive polling and unnecessary animation.
- Use caching where correctness and privacy permit.
- Use bounded AI inference, short context, and output caps.
- Document measurable evidence; do not invent carbon/energy savings estimates.

SECURITY RULES
- Follow OWASP API security guidance, especially broken object-level/function-
  level authorization, broken authentication, unrestricted resource consumption,
  and security misconfiguration.
- Validate all user input at the API boundary.
- Check household membership/role for every household-scoped operation.
- Add rate limits to authentication, AI, and expensive endpoints.
- Keep secrets in environment/secret management only.
- Apply least privilege, safe error responses, sanitized logs, and dependency
  scanning.
- Do not bypass a failing security test to make CI green.

DESIGN RULES
- Use the approved ZenQua design direction and design tokens.
- Use Awwwards and other references only for inspiration; do not copy assets,
  brand identity, page structure, or source code.
- Avoid generic template output. Each screen must have clear information
  hierarchy, purposeful whitespace, responsive behavior, useful empty states,
  and meaningful data visualization.
- Respect web conventions on web and platform conventions on iOS/Android.
- Ensure the mobile app is not merely a compressed desktop layout.
- Motion must serve feedback or comprehension and respect reduced motion.
- Use accessibility labels, keyboard/focus behavior, contrast, and non-color
  status cues.
- Never remove a feature from one platform to make implementation easier;
  update the parity matrix and propose an ADR if a platform limitation exists.

TESTING RULES
- Backend: unit, integration, authorization, API contract, and critical failure
  mode tests.
- Web: component and E2E tests for critical user journeys; inspect browser
  console and network behavior.
- Mobile: unit, widget, integration, analyzer, and build tests.
- Cross-platform: use the same user and household data to compare results.
- Test Groq 429, timeout, 5xx, invalid JSON, and disabled-provider fallback.
- Test data isolation by attempting cross-household object access.
- Never report a test as PASS unless it was actually executed and passed.

PERFORMANCE RULES
- Measure before optimizing.
- Identify the exact bottleneck and show before/after evidence when claiming
  improvement.
- Track backend p95 latency, database slow queries, web Core Web Vitals, bundle
  size, and Flutter performance where tooling permits.
- Do not optimize by removing correctness, security, accessibility, or tests.

DOCUMENTATION RULES
Keep AGENTS.md, PRD, architecture, ADRs, OpenAPI, platform parity, security,
runbook, testing, Green Computing evidence, environment template, and phase
status consistent with the actual code. A code change that changes behavior
must update relevant documentation in the same phase.

DEFINITION OF DONE FOR EVERY TASK
A task is done only when:
1. Its acceptance criteria are explicit and met.
2. Implementation is complete, not mock-only.
3. Relevant tests were run and passed.
4. Lint/typecheck/analyzer/build checks pass where applicable.
5. Security and authorization implications were checked.
6. Documentation and parity matrix are updated.
7. No secret or personal data is exposed.
8. The change is reviewed using relevant engineering/design skills.
9. Known limitations are disclosed.

REQUIRED PHASE REPORT
At the end of every phase, output:
A. Phase number and objective.
B. Summary of completed work.
C. Files/modules created or changed.
D. Architecture and product decisions made (link ADRs).
E. Skills actually used, including names and what they were used for.
F. Tests/checks executed, with exact commands and PASS/FAIL results.
G. Security findings and their severity.
H. Performance evidence/measurements, or explicitly state not measured.
I. Cross-platform parity changes.
J. Acceptance criteria table with PASS/FAIL/BLOCKED/NOT APPLICABLE.
K. Known issues, limitations, risks, and dependencies.
L. Demo instructions and screenshots/recordings where relevant.
M. Recommendation: READY FOR REVIEW or NOT READY.
N. Ask for phase approval; do not begin the next phase.

FIRST ACTION
Start with Phase 0 only. Inspect the repository and installed skills, read this
PRD, report the discovered environment, create the Phase 0 plan, and identify
missing credentials or blockers. Do not start Phase 1 or implement product
features until Phase 0 has been reviewed and approved.
```

---

# BAGIAN VII — PHASE EXECUTION DAN REVIEW TEMPLATE

## 20. Prompt untuk Menjalankan Fase Berikutnya

Gunakan template ini setelah fase sebelumnya telah disetujui:

```text
Jalankan Phase [N] dari ZenQua sesuai PRD dan baseline yang telah disetujui.

Sebelum coding:
1. Baca ulang PRD, AGENTS.md, PHASE_STATUS.md, ADR terkait, dan report fase
   sebelumnya.
2. Jalankan using-agent-skills, periksa skill yang tersedia, lalu baca skill
   yang relevan. Untuk UI, wajib gunakan Impeccable dan Apple Design skill/HIG.
3. Periksa working tree, branch, tests, dan status aplikasi saat ini.
4. Buat task breakdown, dependency, risiko, serta acceptance criteria fase ini.
5. Jangan mengubah baseline tanpa ADR dan persetujuan.

Saat implementasi:
- Kerjakan hanya scope fase aktif.
- Gunakan incremental implementation dan test-driven development sesuai
  konteks.
- Pertahankan satu backend, satu database, satu OpenAPI contract, dan paritas
  web/mobile.
- Jalankan test setelah setiap vertical slice.
- Perbarui dokumentasi dan parity matrix.

Sebelum selesai:
- Jalankan semua gate test yang relevan.
- Lakukan code review, security review, design/accessibility review, dan
  performance check sesuai scope.
- Pastikan tidak ada mock/placeholder pada fungsi yang dinyatakan selesai.
- Buat phase report sesuai format wajib.
- STOP. Jangan mulai fase selanjutnya sampai saya menulis APPROVE PHASE [N].
```

## 21. Phase Report Template

Agent harus mengisi template berikut untuk setiap fase.

```markdown
# ZenQua — Phase [N] Report

## 1. Status
- Phase:
- Objective:
- Status: READY FOR REVIEW / NOT READY
- Branch / commit:
- Date:

## 2. Scope
- Planned scope:
- Completed scope:
- Excluded/deferred scope and reason:

## 3. Skills Used
| Skill | Version/source | How it was used | Evidence |
|---|---|---|---|

## 4. Implementation
- Summary:
- Files/modules changed:
- Database/API changes:
- UI/UX changes:
- Documentation changes:

## 5. Test Evidence
| Command/test | Result | Evidence/notes |
|---|---|---|

## 6. Acceptance Criteria
| Criterion | PASS/FAIL/BLOCKED/N/A | Evidence |
|---|---|---|

## 7. Security Review
- Findings:
- Severity:
- Remediation:
- Open risks:

## 8. Performance and Green Computing
- Metrics collected:
- Results:
- Optimizations:
- Not measured / limitations:

## 9. Cross-Platform Parity
- Web:
- Mobile:
- Shared API/data verification:
- Parity matrix updated: YES/NO

## 10. Known Issues / Dependencies
- ...

## 11. Demo Instructions
- Setup:
- Test account/seed data (non-production only):
- Steps:

## 12. Recommendation
- READY FOR REVIEW / NOT READY
- Blocking items:
- Required user decision:
```

## 22. Review Checklist untuk Pengguna

Sebelum memberi `APPROVE PHASE X`, periksa:

- Apakah semua deliverables yang dijanjikan benar-benar tersedia?
- Apakah agent memberikan bukti test, bukan hanya mengatakan test berhasil?
- Apakah scope dan keputusan teknis tetap sesuai baseline?
- Apakah data dan flow web/mobile konsisten?
- Apakah skill yang diwajibkan benar-benar digunakan dan dicatat?
- Apakah masih ada bug blocker, mock, hardcoded data, atau secret exposure?
- Apakah semua acceptance criteria lulus atau exception telah disetujui?

Keputusan review:

- `APPROVE PHASE X`: fase diterima, boleh pindah ke fase berikutnya.
- `REVISE PHASE X`: fase harus diperbaiki sesuai temuan.
- `BLOCK PHASE X`: ada blocker mendasar; agent harus menghentikan implementasi sampai penyebab diselesaikan.

---

# BAGIAN VIII — RISIKO DAN ASUMSI YANG HARUS DIKUNCI

## 23. Risk Register Awal

| Risiko | Dampak | Mitigasi |
|---|---|---|
| Kuota Groq gratis terbatas/berubah | Chatbot tidak tersedia saat kuota habis | Budget global, per-user limits, fallback, monitor rate-limit headers |
| User menginput reading tidak akurat | Analitik dan alert salah | Validasi, history, correction workflow, label sumber data |
| Pembacaan meter jarang | Prediksi dan deteksi kurang andal | Minimum data threshold, label estimasi, tidak memaksakan hasil |
| Dua frontend berkembang tidak sinkron | Data/flow berbeda | OpenAPI, generated client, parity matrix, cross-platform tests |
| Kebocoran data antar-household | Risiko privasi tinggi | Server authorization pada setiap objek, isolation tests, audit |
| Skill tidak tersedia pada Antigravity | Kualitas workflow menurun | Skill registry inspection, fallback resmi, blocker report |
| Scope creep | Proyek tidak selesai | Non-goals, phase gates, ADR dan approval |
| Hosting free-tier tidak cukup | Latensi/kuota/uptime terbatas | Staging test, provider limits review, scale plan, paid tier saat dibutuhkan |
| Klaim green impact tanpa bukti | Evaluasi tidak dapat dipertanggungjawabkan | Laporkan metrik teknis terukur, hindari angka emisi palsu |

## 24. Asumsi Baseline

1. MVP memakai input pembacaan meter manual; belum mengandalkan sensor fisik.
2. Unit utama analitik adalah liter dan semua konversi dilakukan secara konsisten di backend.
3. Satu household dapat memiliki beberapa anggota dan beberapa meter.
4. Bahasa utama antarmuka dan AI adalah Bahasa Indonesia.
5. Groq digunakan melalui backend dan dapat dinonaktifkan tanpa mematikan aplikasi utama.
6. PostgreSQL adalah satu-satunya primary data store.
7. Redis bukan sumber kebenaran dan hanya ditambahkan bila dibutuhkan untuk limiter/cache terdistribusi.
8. Target “production-ready” berarti release candidate memiliki kontrol keamanan, testing, deployment, backup, observability, dan runbook yang dapat dibuktikan. Itu bukan jaminan kapasitas pengguna tak terbatas.

## 25. Referensi Teknis Resmi

- Flutter app architecture: `https://docs.flutter.dev/app-architecture`
- Flutter architecture recommendations: `https://docs.flutter.dev/app-architecture/recommendations`
- Next.js production checklist: `https://nextjs.org/docs/app/guides/production-checklist`
- NestJS rate limiting: `https://docs.nestjs.com/security/rate-limiting`
- NestJS caching: `https://docs.nestjs.com/techniques/caching`
- Groq Chat Completions: `https://console.groq.com/docs/text-chat`
- Groq API reference: `https://console.groq.com/docs/api-reference`
- Groq rate limits: `https://console.groq.com/docs/rate-limits`
- Groq tool use: `https://console.groq.com/docs/tool-use/overview`
- OWASP API Security Top 10: `https://owasp.org/API-Security/`
- Addy Osmani Agent Skills: `https://github.com/addyosmani/agent-skills`
- Impeccable: `https://github.com/pbakaus/impeccable`
- Apple HIG: `https://developer.apple.com/design/human-interface-guidelines/`

---

# BASELINE LOCK

**Baseline awal ZenQua adalah: 2 client (Flutter + Next.js), 1 NestJS modular-monolith backend, 1 REST/OpenAPI contract, 1 PostgreSQL primary database, Supabase Auth, dan Groq melalui AI gateway backend. Roadmap terdiri dari tepat 10 fase, Phase 0–9.**

Perubahan terhadap baseline hanya dilakukan melalui ADR dan persetujuan pengguna. Setiap fase harus diakhiri dengan phase report serta menunggu keputusan review. Tidak boleh ada fase yang dilompati atau dinyatakan selesai tanpa bukti acceptance criteria.
