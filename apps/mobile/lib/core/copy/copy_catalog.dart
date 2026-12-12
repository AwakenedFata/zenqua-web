/// Single authoritative Bahasa Indonesia plain-language UI copy catalog for ZenQua Mobile.
/// Asserted 100% identical to `packages/copy-catalog/id.json` in `test/core/copy_catalog_test.dart`
/// so Web (Next.js) and Mobile (Flutter) always display identical domain semantics.
abstract final class CopyCatalog {
  static const Map<String, String> id = <String, String>{
    'brand.productName': 'ZenQua',
    'brand.assistantName': 'Tirta AI',
    'measurement.direct': 'Catatan Langsung',
    'measurement.dailyEstimate': 'Perkiraan Harian',
    'measurement.dailyEstimateDays': 'Perkiraan Harian (rata-rata {days} hari)',
    'measurement.mixed': 'Catatan Langsung & Perkiraan Harian',
    'forecast.insufficient': 'Perkiraan Belum Tersedia',
    'forecast.insufficientHint':
        'Catat minimal 2 kali dalam 3 hari agar perkiraan bulan ini muncul.',
    'forecast.lowConfidence': 'Perkiraan Awal',
    'forecast.usable': 'Perkiraan Bulan Ini',
    'baseline.progress': 'Pola normal: {count} dari 7 catatan',
    'baseline.progressHint':
        'Butuh 7 catatan berkala agar sistem mengenali kebiasaan air rumah Anda.',
    'baseline.resetPending': 'Perlu Konfirmasi Meteran',
    'baseline.ready': 'Pemantauan Aktif',
    'anomaly.heading': 'Pemakaian Lebih Tinggi dari Biasanya',
    'anomaly.statusLabel': 'Pemakaian tidak biasa (kemungkinan anomali)',
    'anomaly.nonDiagnosticNotice':
        'Bukan pasti pipa bocor. Periksa keran, tangki toilet, atau aktivitas rumah pada tanggal tersebut.',
    'anomaly.evidenceTitle': 'Rincian Perbandingan',
    'meter.primaryLabel': 'Meteran Utama',
    'meter.primaryHint': 'Dihitung ke total rumah',
    'meter.additionalLabel': 'Meteran Tambahan',
    'meter.additionalHint': 'Dipantau terpisah, tidak dihitung ganda',
    'meter.aggregationQuestion': 'Apakah air di meteran ini sudah melewati meteran utama?',
    'reading.fieldLabel': 'Angka di Meteran Air',
    'reading.fieldHint': 'Tulis angka hitam lalu koma untuk 3 angka merah di meteran.',
    'reading.totalLitersLabel': 'Total (Liter)',
    'reading.addCta': 'Catat Meteran',
    'reading.submitCta': 'Simpan Catatan',
    'reading.historyTitle': 'Riwayat Catatan Meteran',
    'reading.resetTitle': 'Meteran Baru / Kembali ke Nol',
    'reading.resetDivider': 'Meteran Baru / Kembali ke Nol — hitungan dilanjutkan dari sini',
    'report.title': 'Laporan Pemakaian Air',
    'report.navLabel': 'Laporan',
    'report.printCta': 'Cetak / Simpan PDF',
    'report.csvCta': 'Unduh Tabel (CSV)',
    'report.transparencyNote':
        'Angka bertanda Perkiraan Harian adalah rata-rata dari beberapa hari catatan, bukan hasil alat pengukur otomatis harian.',
    'recommendations.title': 'Saran Hemat Air',
    'recommendations.basisHousehold': 'Dari Catatan Rumah Anda',
    'recommendations.basisGeneral': 'Langkah Mudah Dicoba',
    'ai.chatTitle': 'Tanya Tirta AI',
    'ai.fallbackTag': 'Saran praktis (tanpa AI)',
    'ai.busyBanner': 'Tirta AI sedang sibuk — lihat saran praktis di bawah.',
    'ai.privacyNotice': 'Privasi terjaga: nama, email, dan alamat tidak dikirim ke AI.',
    'ai.phase6aNotice':
        'Percakapan Tirta AI sedang disiapkan untuk tahap berikutnya. Seluruh fitur pemantauan, laporan, peringatan, dan saran praktis sudah dapat Anda gunakan penuh.',
    'efficiency.panelTitle': 'Efisiensi & AI',
    'powerSaver.toggleLabel': 'Hemat Baterai',
    'powerSaver.activeLabel': 'Hemat Baterai: Aktif',
    'powerSaver.settingsLabel': 'Hemat Baterai (Kurangi Efek Air & Kaca)',
    'invite.demoModeTag': '[DEMO MODE — Email Not Sent]',
    'invite.demoModeHint':
        'Email undangan belum dikirim otomatis. Salin tautan atau kode di bawah, lalu kirim lewat WhatsApp atau pesan.',
    'role.owner': 'Pemilik Rumah',
    'role.member': 'Anggota Keluarga',
    'permission.ownerOnly': 'Pengaturan ini hanya bisa diubah oleh Pemilik Rumah.',
    'error.networkLoad': 'Data gagal dimuat. Periksa internet Anda, lalu ketuk Coba Lagi.',
    'error.rateLimitCsv': 'Terlalu sering mengunduh. Tunggu sebentar lalu coba lagi.',
    'action.retry': 'Coba Lagi',
    'action.save': 'Simpan Perubahan',
    'action.cancel': 'Batal',
    'action.copyLink': 'Salin Tautan',
  };

  static String t(String key, [Map<String, Object>? params]) {
    String template = id[key] ?? key;
    if (params == null || params.isEmpty) return template;
    for (final MapEntry<String, Object> entry in params.entries) {
      template = template.replaceAll('{${entry.key}}', entry.value.toString());
    }
    return template;
  }
}
