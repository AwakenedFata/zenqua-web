# Panduan Pengguna ZenQua (Web & Mobile)

> **Catatan Nama Kerja:** `ZenQua` (aplikasi) dan `Tirta AI` (asisten percakapan, `DEC-017`) merupakan nama kerja proyek UAS *Smart Water Conservation* (*Green Computing and Sustainable AI*).  
> **Lingkungan Evaluasi / Staging Publik Aktif:** Web https://zenqua-app.vercel.app · API https://zenqua-web-production.up.railway.app (`DEC-021` Option A — data demo UAS berjalan di Staging, terpisah sepenuhnya dari Production).

Panduan ini menjelaskan cara menggunakan ZenQua untuk mencatat meteran air rumah tangga, memantau target harian, membaca perkiraan pemakaian bulanan, memahami peringatan pemakaian tidak biasa, mengunduh laporan, serta berkonsultasi dengan **Tirta AI** melalui aplikasi Web (browser desktop/HP) maupun aplikasi Mobile (Flutter Android/iOS).

---

## 1. Gambaran Singkat & Perbedaan Web vs. Mobile

Web dan Mobile menggunakan **satu server dan satu akun yang sama**. Seluruh perhitungan liter, target harian, perkiraan bulanan, deteksi anomali, dan saran dilakukan di server sehingga angka yang Anda lihat di Web dan HP selalu konsisten.

| Aspek | Web (`https://zenqua-app.vercel.app`) | Mobile Android (Flutter Material 3) | Mobile iOS (Flutter Apple HIG) |
|---|---|---|---|
| **Navigasi Utama** | Sidebar kiri (`>= 1024px`) + bilah atas *Liquid Glass* (drawer menu di layar HP) | 5 tab bawah (`NavigationBar`; otomatis menjadi `NavigationRail` di tablet `>= 600dp`) | 5 tab bawah (`CupertinoTabBar`) |
| **Tombol Cepat `Catat Meteran`** | Bilah atas & sidebar | Tombol mengambang (`Catat Meteran`) pada tab `Ringkasan` & `Meteran` | Tombol `+` di kanan atas pada tab `Ringkasan` & `Meteran` |
| **Ekspor Laporan** | `Cetak / Simpan PDF` lewat dialog cetak A4 browser + `Unduh Tabel (CSV)` | File PDF A4 + `Unduh Tabel (CSV)` melalui Android Share Sheet | File PDF A4 + `Unduh Tabel (CSV)` melalui iOS Share Sheet |
| **Mode `Hemat Baterai`** | Mematikan animasi shader air WebGL2 & efek kaca transparan di halaman pembuka/masuk | Mematikan shader `FragmentProgram` & efek kaca di halaman pembuka/masuk | Mematikan shader `FragmentProgram` & efek kaca di halaman pembuka/masuk |

---

## 2. Mulai Menggunakan ZenQua

### 2.1 Daftar & Masuk Akun
1. Buka https://zenqua-app.vercel.app (atau buka aplikasi mobile **ZenQua**).
2. Pilih **Buat Akun** untuk pengguna baru, atau **Masuk** bila sudah memiliki akun.
3. Masukkan email dan kata sandi (minimal 8 karakter).
4. Jika lupa kata sandi, pilih **Lupa Kata Sandi** di halaman Masuk untuk meminta tautan pemulihan.
   - *Catatan Staging/Demo:* Pada lingkungan Staging saat SMTP kustom belum diaktifkan (`DEC-020`), gunakan akun demo Staging yang telah diverifikasi atau minta tautan pemulihan setelah SMTP kustom aktif di Production.

### 2.2 Menyiapkan Rumah Tangga (`Siapkan Rumah Tangga`)
Saat pertama kali masuk dan belum tergabung ke rumah tangga mana pun, Anda akan diarahkan ke alur penyiapan:
- **Opsi A — Buat Rumah Baru (Anda menjadi `Pemilik Rumah` / `OWNER`):**
  1. Isi nama rumah tangga (misalnya `Rumah Keluarga Budi`) dan pilih zona waktu (`Asia/Jakarta`, `Asia/Makassar`, atau `Asia/Jayapura`).
  2. Tentukan **Target Harian** rumah tangga dalam Liter/hari (misalnya `450` L/hari).
  3. Tambahkan meteran air pertama Anda (nama meteran, jenis seperti PDAM/Sumur, satuan `m³` atau `Liter`, dan pilih **`Meteran Utama`**).
- **Opsi B — Gabung dengan Kode Undangan (Anda menjadi `Anggota Keluarga` / `MEMBER`):**
  1. Buka tab **Gabung dengan Undangan** (atau buka tautan undangan `?invite=...` yang dibagikan oleh Pemilik Rumah).
  2. Masukkan kode/token undangan dan konfirmasi. Jika undangan terikat ke alamat email tertentu, pastikan Anda masuk menggunakan alamat email yang sama.

---

## 3. Mengelola Meteran Air (`Meteran Utama` vs. `Meteran Tambahan`)

ZenQua mendukung lebih dari satu meteran dalam satu rumah tanpa risiko hitung ganda (`DEC-016`):

- **`Meteran Utama`** (*Dihitung ke total rumah*): Pilih ini untuk meteran sumber independen (misalnya meteran PDAM utama dan meteran sumur bor terpisah). Pemakaian dari seluruh Meteran Utama dijumlahkan ke total rumah, target harian, dan perkiraan bulanan.
- **`Meteran Tambahan`** (*Dipantau terpisah, tidak dihitung ganda*): Jika air di meteran tersebut **sudah melewati Meteran Utama** (misalnya sub-meteran kamar kos, taman, atau mesin cuci), pilih **`Meteran Tambahan`**. Riwayat dan deteksi anomali meteran ini tetap dipantau mandiri, tetapi angkanya tidak ditambahkan lagi ke total rumah.

**Aturan Penting Meteran:**
- Hanya **`Pemilik Rumah`** yang dapat menambah, mengubah, atau mengarsipkan meteran.
- Satuan meteran (`m³` atau `Liter`) **terkunci** setelah catatan pertama tersimpan agar riwayat angka kumulatif tetap konsisten.

---

## 4. Mencatat Angka Meteran (`Catat Meteran`)

ZenQua menggunakan pencatatan manual berkala (bukan sensor IoT otomatis).

### 4.1 Cara Membaca & Mengisi Angka Meteran PDAM
1. Tekan tombol **`Catat Meteran`**.
2. Pilih meteran yang ingin dicatat dan tanggal/jam pencatatan (tidak boleh di masa depan).
3. Lihat angka pada meteran air fisik Anda:
   - Pada meteran PDAM bersatuan `m³`, **tulis angka hitam lalu koma untuk 3 angka merah di meteran** (contoh: angka hitam `0124` dan merah `520` -> ketik `124,52` atau `124.52`).
   - ZenQua otomatis menampilkan pratinjau **`Total (Liter)`** (`1 m³ = 1.000 Liter`). Nilai akhir tetap dihitung dan disimpan di server secara presisi desimal (`DECIMAL`), sembari tetap menyimpan angka asli yang Anda ketik.
4. Tekan **`Simpan Catatan`**.

### 4.2 Jika Angka Baru Lebih Kecil (`Meteran Baru / Kembali ke Nol`)
Angka meteran air bersifat kumulatif (selalu naik). Jika angka yang Anda masukkan **lebih kecil** dari catatan sebelumnya, ZenQua **tidak** langsung mengubahnya menjadi angka negatif atau nol:
1. Sistem akan meminta konfirmasi dengan dialog **`Meteran Baru / Kembali ke Nol`**.
2. Jika Anda salah ketik, tekan **`Batal`** lalu perbaiki angkanya.
3. Jika meteran fisik memang baru diganti oleh PDAM atau berputar kembali ke nol, pilih alasan (`Meteran diganti` atau `Kembali ke nol`), tambahkan catatan singkat bila perlu, lalu konfirmasi.
4. Riwayat akan menampilkan garis pemisah **`Meteran Baru / Kembali ke Nol — hitungan dilanjutkan dari sini`**, dan perhitungan selisih/baseline tidak tercampur dengan angka meteran lama.

### 4.3 Mengoreksi atau Menghapus Catatan (`Riwayat Catatan Meteran`)
- Buka menu **Riwayat Catatan** untuk melihat daftar catatan per 20 baris per halaman.
- Anda dapat mengoreksi angka/catatan dengan alasan audit yang tersimpan otomatis.
- Penghapusan catatan hanya diizinkan untuk **`Pemilik Rumah`**.

---

## 5. Membaca Ringkasan (`Ringkasan Air`), Target & Perkiraan

### 5.1 Label `Catatan Langsung` vs. `Perkiraan Harian`
Karena pencatatan dilakukan secara manual (tidak selalu tepat tiap 24 jam):
- **`Catatan Langsung`**: Angka pemakaian berasal dari selisih catatan di hari tersebut.
- **`Perkiraan Harian`** *(atau `Perkiraan Harian (rata-rata X hari)`)*: Jika Anda mencatat dengan jeda beberapa hari (misalnya 3 hari sekali), server membagi total pemakaian secara merata ke hari-hari di rentang tersebut dan **selalu menandainya secara eksplisit sebagai `Perkiraan Harian`** (grafik batang berpola arsir). ZenQua tidak pernah menyamarkan perkiraan sebagai pengukuran harian otomatis.

### 5.2 Status Perkiraan Bulanan (`Perkiraan Bulan Ini`)
Perkiraan total pemakaian bulan berjalan dihitung terpisah dari status anomali (`DEC-014`):
- **`Perkiraan Belum Tersedia`**: Catat minimal 2 kali dalam rentang 3 hari agar perkiraan muncul.
- **`Perkiraan Awal`**: Data sudah cukup untuk gambaran awal, namun rentang pengamatan masih pendek.
- **`Perkiraan Bulan Ini`**: Data sudah memadai untuk memproyeksikan total bulan berjalan dibandingkan target harian rumah Anda.

### 5.3 Progres Pola Normal Per Meteran (`Pola normal: X dari 7 catatan`)
Setiap meteran memiliki indikator progres 7 segmen mandiri:
- **`Pola normal: X dari 7 catatan`**: Butuh minimal 7 selisih catatan valid berturut-turut (terpisah dari batas reset meteran) agar sistem mengenali median kebiasaan air meteran tersebut.
- **`Perlu Konfirmasi Meteran`**: Menunggu konfirmasi reset/penggantian meteran.
- **`Pemantauan Aktif`**: Baseline median meteran sudah siap untuk mendeteksi pemakaian tidak biasa.

---

## 6. Memahami Peringatan (`Peringatan Pemakaian`)

Jika laju pemakaian suatu meteran melebihi pola normalnya secara signifikan (melampaui batas relatif sekaligus selisih minimum terkalibrasi server), ZenQua menampilkan kartu **`Pemakaian Lebih Tinggi dari Biasanya`** berlabel **`Pemakaian tidak biasa (kemungkinan anomali)`**.

- **Penting — Bukan Diagnosis Pasti Kebocoran:** Seperti tertulis pada kartu peringatan: *"Bukan pasti pipa bocor. Periksa keran, tangki toilet, atau aktivitas rumah pada tanggal tersebut."* Lonjakan bisa disebabkan oleh mencuci besar, mengisi tandon, tamu menginap, atau keran/pelampung toilet yang menetes.
- **Buka `Rincian Perbandingan`:** Setiap peringatan menyimpan bukti perbandingan yang tidak berubah (nama meteran, laju kebiasaan normal L/hari, laju aktual L/hari, rasio lipatan, serta rentang tanggal).
- **Tindak Lanjut:** Anda dapat menandai peringatan sebagai **Sudah Dicek (`ACKNOWLEDGED`)** atau **Selesai (`RESOLVED`)** setelah memeriksa kondisi rumah.

---

## 7. Laporan Pemakaian Air & Ekspor (`Laporan`)

Menu **Laporan** menyediakan ringkasan periode (7 hari, 14 hari, 30 hari, atau rentang kustom), grafik harian, perbandingan target, serta dua opsi keluaran resmi untuk dokumentasi/laporan rumah tangga:

1. **`Cetak / Simpan PDF`**:
   - Di **Web**: membuka tata letak cetak A4 bersih (tanpa navigasi/shader) untuk dicetak atau disimpan sebagai PDF.
   - Di **Mobile**: membuat file PDF A4 secara lokal dan membukanya lewat lembar berbagi OS (*Share Sheet*).
2. **`Unduh Tabel (CSV)`**:
   - Mengunduh tabel harian dalam format CSV untuk dibuka di Excel/Google Sheets.
   - Dilindungi batas akses rumah tangga, pembatasan frekuensi unduh, serta sanitasi anti-injeksi formula CSV (`DEC-012`).

---

## 8. Saran Hemat Air & Asisten `Tirta AI`

### 8.1 Saran Hemat Air (`Saran Hemat Air`)
- Saat halaman dibuka, ZenQua menampilkan saran berbasis aturan deterministik yang dihitung dari catatan rumah Anda (**`Dari Catatan Rumah Anda`** atau **`Langkah Mudah Dicoba`**) tanpa memicu panggilan AI otomatis.
- Anda dapat menandai saran sebagai **Berguna** atau **Selesai**, serta menekan **Perbarui Saran** secara eksplisit bila ingin menyegarkan ringkasan dengan bantuan bahasa dari Tirta AI.

### 8.2 Percakapan `Tanya Tirta AI`
- Buka menu **`Tirta AI`** untuk bertanya dalam Bahasa Indonesia seputar pola pemakaian air rumah Anda (contoh: *"Kenapa pemakaian air saya naik minggu ini?"* atau *"Bagaimana cara mencapai target 450 liter per hari?"*).
- **Privasi Data:** Nama lengkap, email, alamat, dan kredensial **tidak pernah dikirim** ke penyedia AI (Groq). Hanya ringkasan agregat anonim yang dikirim dari server backend.
- **Mode Cadangan Otomatis (`Saran praktis (tanpa AI)`):** Jika kuota harian rumah tangga tercapai, penyedia AI sedang sibuk (`HTTP 429`), atau AI dimatikan sementara oleh operator, ZenQua menampilkan spanduk **`Tirta AI sedang sibuk — lihat saran praktis di bawah`** dan tetap memberikan saran praktis deterministik. Seluruh fitur pemantauan, catatan, laporan, dan peringatan tetap berfungsi 100%.

---

## 9. Anggota Keluarga, Pengaturan & Panel `Efisiensi & AI`

### 9.1 Mengundang Anggota Keluarga (`Rumah & Anggota`)
- **`Pemilik Rumah`** dapat membuat undangan baru untuk anggota keluarga.
- Bila server belum memakai SMTP kustom (misalnya pada lingkungan Staging UAS), sistem menampilkan label **`[DEMO MODE — Email Not Sent]`** disertai tombol **`Salin Tautan`** agar Anda bisa mengirim tautan/kode undangan secara manual lewat WhatsApp atau pesan.
- **`Pemilik Rumah`** juga dapat melihat **Log Audit** untuk memantau riwayat perubahan penting (penambahan/pengeditan meteran, koreksi/reset catatan, perubahan target, dan manajemen anggota).
- Sistem menjaga agar setiap rumah selalu memiliki minimal 1 `Pemilik Rumah` aktif.

### 9.2 Mode `Hemat Baterai` (`Profil & Preferensi` atau Halaman Awal)
- Aktifkan **`Hemat Baterai`** bila Anda ingin menonaktifkan animasi air WebGL2/shader dan efek kaca transparan di halaman pembuka/masuk untuk menghemat baterai perangkat atau mengurangi gerakan visual.
- Pengaturan **`Hemat Baterai`** disimpan lokal di perangkat Anda dan juga otomatis mengikuti preferensi sistem `Reduce Motion`.

### 9.3 Panel `Efisiensi & AI` (Halaman `Bantuan & Efisiensi`)
Halaman **Bantuan & Efisiensi** (Layar 18) menampilkan:
- Penjelasan bahasa awam mengenai metode hitung, privasi, dan keterbatasan pencatatan manual.
- Panel read-only **`Efisiensi & AI`** (`DEC-023`) yang menampilkan metrik teknis terukur secara langsung: status AI aktif/cadangan, nama model aktif, kuota harian rumah tangga terpakai/tersisa, batas token keluaran, dan rata-rata waktu respons AI 24 jam — **tanpa** klaim penghematan listrik (`kWh`), karbon (`CO2`), atau rupiah yang tidak diukur.

---

## 10. Pemecahan Masalah Singkat

| Kendala | Penyebab Umum | Langkah Perbaikan |
|---|---|---|
| Muncul pesan *"Data gagal dimuat"* | Koneksi internet terputus sementara | Periksa koneksi internet lalu tekan **`Coba Lagi`**. |
| `Perkiraan Belum Tersedia` tidak berubah | Baru ada 1 catatan atau seluruh catatan berada di hari yang sama | Tambahkan minimal 2 catatan pada rentang minimal 3 hari berbeda. |
| Peringatan anomali belum aktif | Meteran masih memiliki `< 7` selisih catatan valid atau baru di-reset | Lanjutkan pencatatan berkala hingga bilah progres mencapai `7 dari 7 catatan`. |
| Tombol tambah meteran/target tidak aktif | Peran akun Anda adalah `Anggota Keluarga` (`MEMBER`) | Minta **`Pemilik Rumah`** (`OWNER`) untuk mengubah pengaturan tersebut. |
| Muncul `Tirta AI sedang sibuk` | Kuota harian rumah tangga atau batas kecepatan penyedia AI tercapai | Gunakan saran praktis deterministik yang muncul otomatis, atau coba lagi setelah jendela kuota pulih. |
| Muncul *"Terlalu sering mengunduh"* pada CSV | Batas keamanan ekspor tercapai | Tunggu 1 menit lalu tekan **`Unduh Tabel (CSV)`** kembali. |
