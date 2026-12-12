import 'package:flutter_test/flutter_test.dart';
import 'package:zenqua_mobile/core/format/id_format.dart';

void main() {
  group('Indonesian number & unit formatting', () {
    test('formats integers and decimals with Indonesian dot/comma separators', () {
      expect(formatIndonesianNumber(125450), '125.450');
      expect(formatIndonesianNumber(125.45, maxFractionDigits: 3), '125,45');
      expect(formatIndonesianNumber(0), '0');
      expect(formatIndonesianNumber(null), '—');
    });

    test('formats liters in LITER and CUBIC_METER preferences', () {
      expect(formatLiters('6340', preferredUnit: 'LITER'), '6.340 L');
      expect(formatLiters('6340', preferredUnit: 'CUBIC_METER'), '6,34 m³');
      expect(formatLitersPerDay(452.8), '452,8 L/hari');
    });

    test('computes canonical preview liters cleanly and rejects negatives/garbage', () {
      final CanonicalPreviewResult m3 = computeCanonicalPreviewLiters('125,450', 'CUBIC_METER');
      expect(m3.valid, isTrue);
      expect(m3.normalizedDecimal, '125.450');
      expect(m3.previewLiters, 125450.0);

      final CanonicalPreviewResult l = computeCanonicalPreviewLiters('420', 'LITER');
      expect(l.valid, isTrue);
      expect(l.previewLiters, 420.0);

      expect(computeCanonicalPreviewLiters('-5', 'CUBIC_METER').valid, isFalse);
      expect(computeCanonicalPreviewLiters('abc', 'LITER').valid, isFalse);
      expect(computeCanonicalPreviewLiters('', 'LITER').valid, isFalse);
    });

    test('formats timezones and short dates in Indonesian', () {
      expect(formatTimezoneLabel('Asia/Jakarta'), 'WIB (Waktu Indonesia Barat)');
      expect(formatTimezoneLabel('Asia/Makassar'), 'WITA (Waktu Indonesia Tengah)');
      expect(formatTimezoneLabel('Asia/Jayapura'), 'WIT (Waktu Indonesia Timur)');
      expect(formatShortDay('2026-12-09'), '9 Des');
      expect(formatIsoDate(DateTime(2026, 3, 5)), '2026-03-05');
      expect(formatShortDateTime('2026-12-09T01:30:00Z'), '9 Des 2026, 08.30 WIB');
    });
  });
}
