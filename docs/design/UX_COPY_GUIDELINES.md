# ZenQua — Kamus Istilah Resmi Tunggal & Pedoman Bahasa UI (Web & Mobile)

**Status:** Kamus Istilah Resmi Tunggal (Diseragamkan pada Phase 3 Revisi 1 — 2026-12-09)  
**Skill Acuan:** Impeccable [`clarify.md`](../../.agent/skills/impeccable/reference/clarify.md) · [`DESIGN.md`](../../DESIGN.md) · [`PRODUCT.md`](../../PRODUCT.md) · [`UX_ARCHITECTURE.md`](UX_ARCHITECTURE.md) · [`platform-parity.md`](../platform-parity.md)  
**Tujuan:** Menetapkan **SATU kamus istilah resmi** bagi seluruh teks UI Web (Next.js) dan Mobile (Flutter) agar bahasa antarmuka sederhana, seragam, mudah dipahami pengguna awam rumah tangga Indonesia, bebas jargon developer/statistik/HTTP, dan 100% patuh pada aturan kejujuran data [`docs/PRD.md`](../PRD.md).

---

## 1. Enam Prinsip Bahasa UI ZenQua

1. **Berbicara Seperti Tetangga yang Cermat, Bukan Programmer:** Gunakan Bahasa Indonesia sehari-hari yang sopan, hangat, dan langsung ke inti. Dilarang menampilkan nama kolom database, kode enum, kode HTTP, nama vendor AI, atau istilah arsitektur di layar pengguna.
2. **Satu Ide, Satu Kalimat Pendek:** Jika judul sudah menjelaskan keadaannya, jangan mengulang hal yang sama di paragraf di bawahnya.
3. **Satu Konsep = Satu Istilah Resmi (Tanpa Varian):** Web dan Mobile wajib memakai istilah persis sama dari **Section 2**. Varian lama (`Terukur`, `Estimasi`, `Prakiraan`, `Mode Hemat Daya`, `Efek Tenang`, `Simpan Pembacaan`, `Ekspor CSV`, `Sub-meter`, `Bukti Perhitungan`) dinyatakan **USANG dan DILARANG** dipakai pada teks UI pengguna.
4. **Tombol Menyebut Hasil Nyata:** Hindari label kabur (`OK`, `Ya`, `Submit`, `Proses`). Gunakan kata kerja + objek (`Simpan Catatan`, `Simpan Target`, `Hapus dari Rumah`, `Koreksi Angka`).
5. **Pesan Error Memulihkan, Bukan Menyalahkan:** Setiap pesan gagal menjawab singkat: **(1) apa yang terjadi**, **(2) kenapa (jika membantu)**, dan **(3) langkah perbaikan**, tanpa menghapus ketikan pengguna.
6. **Jujur Tanpa Menakut-nakuti (Patuh PRD):** Tetap bedakan **`Catatan Langsung`** vs. **`Perkiraan Harian`**, tetap tampilkan **`Pola normal: X dari 7 catatan`** sebelum pemantauan aktif, jangan pernah menulis `"Pipa bocor"`, dan selalu pertahankan penanda wajib **`[DEMO MODE — Email Not Sent]`** saat email belum aktif (`DEC-012`).

---

## 2. Kamus Istilah Resmi Tunggal ZenQua (Single Authoritative Glossary)

> **Aturan Keras:** Kolom **Istilah Resmi UI (WAJIB)** adalah satu-satunya teks yang boleh tampil di antarmuka pengguna Web (Phase 4) dan Flutter (Phase 5). Kolom **Varian Usang / Teknis (DILARANG di UI)** hanya boleh muncul pada kode backend, skema API, dan dokumentasi rekayasa internal.

| Kunci Konsep | Istilah Resmi UI (WAJIB — Web & Mobile) | Varian Usang / Teknis (DILARANG di UI Pengguna) | Catatan Kepatuhan PRD / ADR |
|---|---|---|---|
| Data pengukuran langsung harian | **`Catatan Langsung`** | `Terukur`, `Terukur langsung`, `MEASURED` | Membedakan pemakaian harian langsung (`#0F766E` solid). |
| Data rata-rata multi-hari | **`Perkiraan Harian`** *(opsional durasi: `Perkiraan Harian (rata-rata 3 hari)`)* | `Estimasi`, `Estimasi · Rata-rata harian`, `Rata-rata Harian (Perkiraan)`, `ESTIMATED` | Membedakan rata-rata interval multi-hari (`#3B6E8C` arsir diagonal). |
| Proyeksi belum cukup data | **`Perkiraan Belum Tersedia`** *(nilai: `—`)* | `Prakiraan: Data belum cukup`, `INSUFFICIENT` | Tetap `null` (`—`), dilarang mengarang angka (`DEC-014`). |
| Proyeksi data awal | **`Perkiraan Awal`** | `Kepercayaan rendah (Estimasi)`, `LOW_CONFIDENCE` | Disertai keterangan jumlah hari catatan (`DEC-014`). |
| Proyeksi siap pakai | **`Perkiraan Bulan Ini`** | `Prakiraan Periode`, `Estimasi tersedia`, `USABLE` | Tetap menyertakan penanda bahwa angka bersifat perkiraan (`DEC-014`). |
| Progres pola normal meteran | **`Pola normal: X dari 7 catatan`** | `Baseline X/7 interval valid`, `INSUFFICIENT_BASELINE` | Memenuhi aturan progres `X/7` tanpa jargon statistik (`DEC-014`). |
| Status perlu konfirmasi reset | **`Perlu Konfirmasi Meteran`** | `Menunggu konfirmasi reset`, `RESET_PENDING` | Jelas bagi pengguna bahwa angka terakhir perlu dicek (`DEC-009`). |
| Status pemantauan aktif | **`Pemantauan Aktif`** | `Baseline aktif`, `READY` | Ramah & bebas istilah teknis (`DEC-014`). |
| Peringatan lonjakan pemakaian | Judul: **`Pemakaian Lebih Tinggi dari Biasanya`** · Status: **`Pemakaian tidak biasa (kemungkinan anomali)`** | `Pipa bocor`, `Kebocoran terdeteksi`, `Anomali terdeteksi` | Patuh frasa PRD non-diagnostik; wajib menegaskan bukan pasti pipa bocor. |
| Panel bukti perhitungan alert | **`Rincian Perbandingan`** | `Evidence Snapshot`, `Bukti Perhitungan` | Menampilkan data snapshot server apa adanya tanpa jargon audit. |
| Meteran masuk total rumah | **`Meteran Utama`** *(keterangan: `Dihitung ke total rumah`)* | `Meteran Independen`, `Peran Agregasi`, `contributes_to_household_total = true` | Mencegah salah paham agregasi (`DEC-016`). |
| Meteran terpisah / cabang | **`Meteran Tambahan`** *(keterangan: `Dipantau terpisah, tidak dihitung ganda`)* | `Sub-meter`, `Sub-meter · Di luar total rumah tangga`, `contributes_to_household_total = false` | Menjaga akurasi total rumah tanpa istilah teknis (`DEC-016`). |
| Input angka di layar meteran | **`Angka di Meteran Air`** | `Angka Meteran Kumulatif`, `Angka Mentah` | Helper: `"Tulis persis angka yang tertera di layar meteran."` |
| Nilai konversi liter server | **`Total (Liter)`** / **`Setara 142.500 L`** | `Konversi Kanonik (L)`, `canonical_liters` | Tetap menampilkan liter akurat hasil konversi server (`1 m³ = 1.000 L`, `DEC-009`). |
| Aksi catat & simpan meteran | **`Catat Meteran`** · **`Simpan Catatan`** · **`Riwayat Catatan Meteran`** | `Input Reading`, `Simpan Pembacaan`, `Riwayat Pencatatan Meteran` | Satu istilah konsisten untuk seluruh alur pencatatan. |
| Kondisi reset / ganti meteran | **`Meteran Baru / Kembali ke Nol`** | `SUSPECT_RESET`, `METER_REPLACED`, `Batas reset meteran` | Dialog menjelaskan perubahan dicatat di riwayat agar hitungan tetap rapi (`DEC-009`). |
| Layar & aksi laporan | Layar: **`Laporan Pemakaian Air`** · Tab: **`Laporan`** · Tombol: **`Cetak / Simpan PDF`** & **`Unduh Tabel (CSV)`** | `Analitik & Laporan`, `Tab Analitik`, `Cetak Laporan`, `Ekspor CSV`, `Tergate DEC-012` | Memenuhi syarat laporan UAS & keamanan CSV (`DEC-012`) tanpa jargon teknis. |
| Layar saran & fallback AI | Layar: **`Saran Hemat Air`** · Tag: **`Saran praktis (tanpa AI)`** · Banner sibuk: **`Tirta AI sedang sibuk — lihat saran praktis di bawah.`** | `Rekomendasi Penghematan Air`, `Mode panduan berbasis aturan`, `State Fallback`, `Groq`, `HTTP 429` | Tidak membocorkan vendor AI atau kode HTTP; fungsional penuh tanpa AI (`DEC-004`). |
| Penjelasan privasi AI | **`Privasi terjaga: nama, email, dan alamat tidak dikirim ke AI.`** | `PII disamarkan`, `PII stripped` | Langsung dipahami pengguna awam. |
| Panel metrik teknis (`DEC-023`) | **`Efisiensi & AI`** *(khusus di Layar 18: Bantuan & Privasi)* | Klaim `hemat kWh`, `hemat CO2`, `jejak karbon` | Hanya menampilkan metrik teknis terukur (kuota AI harian, status cache, mode aktif/cadangan) per `DEC-023` Option A & `R-12`. |
| Peran anggota rumah tangga | **`Pemilik Rumah`** · **`Anggota Keluarga`** | `OWNER`, `MEMBER`, `Pemilik Rumah Tangga` | Konsisten di seluruh daftar anggota & pesan izin akses. |
| Zona waktu | **`WIB (Waktu Indonesia Barat)`** / **`WITA`** / **`WIT`** | `Asia/Jakarta` mentah sebagai label utama | Nilai IANA tetap tersimpan di backend. |
| Sakelar hemat daya visual (`DEC-024`) | **`Hemat Baterai`** *(di Pengaturan: `Hemat Baterai (Kurangi Efek Air & Kaca)`)* | `Mode Hemat Daya`, `Efek Tenang`, `Single-pass WebGL2` | Nama resmi tunggal berdasarkan amendemen `DEC-024` (2026-12-09). |
| Undangan tanpa SMTP (`DEC-012`) | **`[DEMO MODE — Email Not Sent]`** diikuti: `"Email undangan belum dikirim otomatis. Salin tautan atau kode di bawah, lalu kirim lewat WhatsApp atau pesan."` | Menghilangkan tag `[DEMO MODE — Email Not Sent]` atau mengklaim email terkirim | Wajib persis sesuai `DEC-012`. |

---

## 3. Aturan Mikro-Copy per Jenis Elemen UI

### A. Tombol & Navigasi (Maksimal 2–3 Kata)
- **5 Tujuan Navigasi Utama (Konsisten Mobile & Web):** `Ringkasan`, `Meteran`, `Laporan`, `Tirta AI`, `Lainnya` *(Sidebar desktop Web juga menampilkan langsung: `Target Harian`, `Peringatan`, `Saran Hemat`, `Rumah & Anggota`, `Bantuan & Privasi`)*.
- **Aksi Utama:** `Catat Meteran`, `Simpan Catatan`, `Simpan Target`, `Cetak / Simpan PDF`, `Unduh Tabel (CSV)`, `Salin Tautan`, `Kirim`.
- **Aksi Destruktif:** Selalu sebut objeknya + dialog konfirmasi jelas (`Hapus Raka dari Rumah`, `Nonaktifkan Meteran Taman`, `Ya, Meteran Baru / Reset`).

### B. Form & Input Meteran
- **Label selalu terlihat di atas kolom** (bukan placeholder-only).
- **Contoh di placeholder, aturan di bawah kolom:** Placeholder `142,500`; bantuan singkat `Tulis angka hitam lalu koma untuk 3 angka merah di meteran.`
- **Format angka Indonesia konsisten:** Koma untuk desimal (`142,500 m³`), titik untuk ribuan liter (`142.500 L`).

### C. Templat Pesan Loading, Empty, Error & Izin
- **Loading:** `"Memuat ringkasan air..."`, `"Menyimpan catatan..."`, `"Tirta AI sedang mengetik..."`.
- **Empty (Pertama Kali):** `"Belum ada catatan meteran. Catat angka meteran hari ini untuk mulai melihat pemakaian air rumah Anda."` -> Tombol `Catat Meteran Pertama`.
- **Empty (Filter Kosong):** `"Tidak ada catatan di tanggal yang dipilih."` -> Tombol `Tampilkan Semua`.
- **Error Koneksi:** `"Data gagal dimuat. Periksa internet Anda, lalu ketuk Coba Lagi."` -> Tombol `Coba Lagi`.
- **Error Validasi:** `"Waktu catatan tidak boleh lewat dari hari ini. Ubah tanggal atau jamnya dulu."`
- **Batasan Akses (`Anggota Keluarga`):** `"Pengaturan ini hanya bisa diubah oleh Pemilik Rumah."` (tanpa kata `Forbidden` / `403`).

---

## 4. Peta Copy Kunci Ramah Awam — Seluruh 18 Layar

| # | Layar | Judul Layar (H1) | Tombol Utama | Pesan Kosong / Panduan Kunci |
|---|---|---|---|---|
| **1** | Public Landing | `Pantau dan hemat air rumah tangga, cukup dari angka meteran.` | `Mulai Gratis` · `Masuk` · `Hemat Baterai` | `Tanpa alat tambahan. Catat berkala, pahami kebiasaan air keluarga, dan temukan lonjakan lebih awal.` |
| **2** | Sign In | `Masuk ke ZenQua` | `Masuk` | Error: `Email atau kata sandi belum cocok. Cek kembali lalu coba lagi.` |
| **3** | Sign Up | `Buat Akun Baru` | `Daftar Sekarang` | Privasi: `Kami hanya menyimpan data seperlunya untuk catatan air rumah Anda.` |
| **4** | Password Reset | `Buat Kata Sandi Baru` | `Kirim Tautan Pemulihan` | Sukses: `Jika email Anda terdaftar, tautan pemulihan sudah dikirim ke kotak masuk.` |
| **5** | Onboarding | `Atur Rumah Anda` | `Lanjut` · `Selesai` | 3 langkah: `1. Nama Rumah` -> `2. Target Harian` -> `3. Meteran Pertama` (+ opsi `Punya kode undangan?`). |
| **6** | Main Dashboard | `Ringkasan Air Rumah` | `Catat Meteran` | Kartu: `Total 14 Hari`, `Rata-rata Harian`, `Target Harian`, `Perkiraan Bulan Ini`, `Status Pemantauan` (`Catatan Langsung` / `Perkiraan Harian`). |
| **7** | Water Meters | `Meteran Air Rumah` | `Tambah Meteran` | Pemisahan jelas: `Meteran Utama (Dihitung ke total rumah)` vs. `Meteran Tambahan (Dipantau terpisah)`. |
| **8** | Add / Edit Meter | `Tambah Meteran Air` | `Simpan Meteran` | Radio: `Apakah air di meteran ini sudah melewati meteran utama?` |
| **9** | Add Reading | `Catat Angka Meteran` | `Simpan Catatan` | Menampilkan catatan terakhir tepat di atas kolom + dialog `Angka Lebih Kecil dari Catatan Terakhir` (`Meteran Baru / Kembali ke Nol`). |
| **10** | Reading History | `Riwayat Catatan Meteran` | `Catat Meteran` | Pemisah reset: `Meteran Baru / Kembali ke Nol — hitungan dilanjutkan dari sini.` |
| **11** | Analytics & Reports | `Laporan Pemakaian Air` | `Cetak / Simpan PDF` | Sub-tombol: `Unduh Tabel (CSV)`. Catatan: `Angka bertanda Perkiraan Harian adalah rata-rata dari beberapa hari catatan.` |
| **12** | Goals / Targets | `Target Harian Rumah` | `Simpan Target` | Bantuan: `Target baru berlaku mulai tanggal dipilih; catatan lama tetap tersimpan apa adanya.` |
| **13** | Alerts / Anomalies | `Peringatan Pemakaian` | `Tandai Sudah Dicek` | Judul: `Pemakaian Lebih Tinggi dari Biasanya` · Status: `Pemakaian tidak biasa (kemungkinan anomali)` · Panel: `Rincian Perbandingan` · Bukan pasti pipa bocor. |
| **14** | Recommendations | `Saran Hemat Air` | `Tandai Selesai` | Memisahkan `Dari Catatan Rumah Anda` dan `Saran praktis (tanpa AI)` + tombol `Membantu` / `Kurang Cocok`. |
| **15** | Tirta AI Chat | `Tanya Tirta AI` | `Kirim` | Placeholder: `Tanyakan soal pemakaian air atau cara menghemat...` · Fallback: `Tirta AI sedang sibuk — lihat saran praktis di bawah.` |
| **16** | Household & Members | `Rumah & Anggota` | `Undang Anggota` | Menampilkan `[DEMO MODE — Email Not Sent]` + `Salin Tautan` saat email belum aktif; peran `Pemilik Rumah` / `Anggota Keluarga`. |
| **17** | Profile & Prefs | `Profil & Pengaturan` | `Simpan Profil` | Sakelar **`Hemat Baterai (Kurangi Efek Air & Kaca)`** dan pilihan satuan ringkasan (`Liter` / `m³`); tema terang tunggal di MVP (`DEC-022`). |
| **18** | Help / About / Privacy | `Bantuan & Privasi` | — | 5 topik ringkas: `Cara Baca Meteran`, `Cara Kerja Hitungan`, `Privasi & Tirta AI`, panel **`Efisiensi & AI`** (`DEC-023` Option A), dan `Tentang ZenQua`. |

---

## 5. Daftar Periksa Review Copy (Wajib di Phase 4 & 5)

Sebelum layar apa pun masuk tahap selesai di Phase 4 (Web) dan Phase 5 (Mobile), periksa:
- [ ] Nol istilah kode/backend/HTTP/vendor (`canonical`, `baseline`, `interval`, `USABLE`, `READY`, `INSUFFICIENT`, `RBAC`, `PII`, `HTTP 429`, `Groq`, `WebGL`, `DEC-xxx`, `Phase X`) di dalam UI pengguna.
- [ ] Nol varian usang (`Terukur`, `Estimasi`, `Prakiraan`, `Mode Hemat Daya`, `Efek Tenang`, `Simpan Pembacaan`, `Ekspor CSV`, `Sub-meter`, `Bukti Perhitungan`) di dalam UI pengguna.
- [ ] Seluruh pesan error menjelaskan masalah + cara memperbaiki dalam `<= 2` kalimat singkat.
- [ ] Seluruh label tombol memakai kata kerja spesifik (`Simpan Catatan`, bukan `Submit`).
- [ ] Seluruh aturan kejujuran PRD tetap utuh (`Catatan Langsung` vs. `Perkiraan Harian`, `Pola normal: X dari 7 catatan`, `"Pemakaian tidak biasa (kemungkinan anomali)"` tanpa `"pipa bocor"`, dan `[DEMO MODE — Email Not Sent]` saat SMTP mati).

---

## 6. Usulan Arsitektur Katalog String Bersama Web & Flutter *(Desain Saja — Implementasi di Phase 4 & 5)*

> **Status:** Usulan Desain (Phase 3 Revisi 1). **DILARANG mengimplementasikan paket/file kode katalog ini sebelum Phase 4 (Web) dan Phase 5 (Mobile).**

Untuk mencegah teks UI Web (Next.js) dan Mobile (Flutter) kembali bercabang saat 18 layar dibangun, seluruh string kunci pada Section 2–4 diusulkan dikelola dari **satu sumber kanonik** mengikuti pola yang sama dengan `packages/design-tokens/tokens.json` -> `zenqua_tokens.dart`:

1. **Satu Sumber JSON Kanonik (`packages/copy-catalog/id.json` — dibuat di Phase 4):**
   - Struktur flat dot-namespaced yang stabil dengan placeholder standar `{count}`, `{liters}`, `{days}`, `{seconds}`:
     ```json
     {
       "meta": { "locale": "id-ID", "version": "1.0.0" },
       "measurement.direct": "Catatan Langsung",
       "measurement.dailyEstimate": "Perkiraan Harian",
       "measurement.dailyEstimateDays": "Perkiraan Harian (rata-rata {days} hari)",
       "forecast.insufficient": "Perkiraan Belum Tersedia",
       "forecast.lowConfidence": "Perkiraan Awal",
       "forecast.usable": "Perkiraan Bulan Ini",
       "baseline.progress": "Pola normal: {count} dari 7 catatan",
       "baseline.resetPending": "Perlu Konfirmasi Meteran",
       "baseline.ready": "Pemantauan Aktif",
       "anomaly.heading": "Pemakaian Lebih Tinggi dari Biasanya",
       "anomaly.statusLabel": "Pemakaian tidak biasa (kemungkinan anomali)",
       "anomaly.evidenceTitle": "Rincian Perbandingan",
       "meter.primaryLabel": "Meteran Utama",
       "meter.additionalLabel": "Meteran Tambahan",
       "reading.fieldLabel": "Angka di Meteran Air",
       "reading.submitCta": "Simpan Catatan",
       "reading.resetTitle": "Meteran Baru / Kembali ke Nol",
       "report.title": "Laporan Pemakaian Air",
       "report.printCta": "Cetak / Simpan PDF",
       "report.csvCta": "Unduh Tabel (CSV)",
       "ai.fallbackTag": "Saran praktis (tanpa AI)",
       "ai.busyBanner": "Tirta AI sedang sibuk — lihat saran praktis di bawah.",
       "efficiency.panelTitle": "Efisiensi & AI",
       "powerSaver.toggleLabel": "Hemat Baterai",
       "powerSaver.settingsLabel": "Hemat Baterai (Kurangi Efek Air & Kaca)",
       "invite.demoModeTag": "[DEMO MODE — Email Not Sent]",
       "role.owner": "Pemilik Rumah",
       "role.member": "Anggota Keluarga"
     }
     ```
2. **Konsumsi di Web (`apps/web` — Phase 4):**
   - Paket workspace `@zenqua/copy-catalog` mengekspor helper bertipe ketat `t(key, params?)` dengan pengecekan key pada compile time TypeScript + unit test larangan jargon/varian usang.
3. **Konsumsi di Mobile (`apps/mobile` — Phase 5):**
   - Skrip sinkronisasi deterministik (`scripts/sync-mobile-copy.mjs`) menghasilkan `apps/mobile/lib/core/l10n/zenqua_strings.g.dart` (kelas konstanta & helper interpolasi Dart, tanpa memaksa `pnpm` menyentuh dependensi Dart per `DEC-006`).
   - CI & `flutter test` memverifikasi bahwa `zenqua_strings.g.dart` sinkron 100% dengan `packages/copy-catalog/id.json` sehingga Web dan Flutter tidak mungkin memakai istilah berbeda.
