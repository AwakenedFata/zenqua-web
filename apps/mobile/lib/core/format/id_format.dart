import 'package:flutter/foundation.dart';

const List<String> _idMonths = <String>[
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

final RegExp _decimalInputRegex = RegExp(r'^\d{1,11}(?:[.,]\d{1,3})?$');

@immutable
class CanonicalPreviewResult {
  const CanonicalPreviewResult({
    required this.valid,
    this.normalizedDecimal,
    this.previewLiters,
  });

  final bool valid;
  final String? normalizedDecimal;
  final double? previewLiters;
}

/// Formats a numeric value using Indonesian separators (`.` thousands, `,` decimal).
String formatIndonesianNumber(Object? value, {int maxFractionDigits = 0}) {
  if (value == null) return '—';
  final double? numVal = value is num ? value.toDouble() : double.tryParse(value.toString());
  if (numVal == null || !numVal.isFinite) return '—';

  final bool isNegative = numVal < 0;
  final double absVal = numVal.abs();
  final String fixed = absVal.toStringAsFixed(maxFractionDigits);
  final List<String> parts = fixed.split('.');
  final String intPart = parts[0];
  String fracPart = parts.length > 1 ? parts[1] : '';

  while (fracPart.endsWith('0')) {
    fracPart = fracPart.substring(0, fracPart.length - 1);
  }

  final StringBuffer grouped = StringBuffer();
  for (int i = 0; i < intPart.length; i++) {
    final int remaining = intPart.length - i;
    grouped.write(intPart[i]);
    if (remaining > 1 && remaining % 3 == 1) {
      grouped.write('.');
    }
  }

  final String sign = isNegative ? '-' : '';
  return fracPart.isEmpty ? '$sign$grouped' : '$sign$grouped,$fracPart';
}

String formatLiters(Object? liters, {String preferredUnit = 'LITER'}) {
  if (liters == null || liters.toString().isEmpty) return '—';
  final double? numVal = liters is num ? liters.toDouble() : double.tryParse(liters.toString());
  if (numVal == null || !numVal.isFinite) return '—';
  if (preferredUnit == 'CUBIC_METER') {
    return '${formatIndonesianNumber(numVal / 1000.0, maxFractionDigits: 3)} m³';
  }
  final int decimals = numVal % 1 == 0 ? 0 : 1;
  return '${formatIndonesianNumber(numVal, maxFractionDigits: decimals)} L';
}

String formatLitersPerDay(Object? litersPerDay) {
  if (litersPerDay == null || litersPerDay.toString().isEmpty) return '—';
  final double? numVal =
      litersPerDay is num ? litersPerDay.toDouble() : double.tryParse(litersPerDay.toString());
  if (numVal == null || !numVal.isFinite) return '—';
  final int decimals = numVal % 1 == 0 ? 0 : 1;
  return '${formatIndonesianNumber(numVal, maxFractionDigits: decimals)} L/hari';
}

/// Display-only client preview for m³ <-> L conversion (server remains authoritative per DEC-009).
CanonicalPreviewResult computeCanonicalPreviewLiters(String rawInput, String unit) {
  final String trimmed = rawInput.trim();
  if (trimmed.isEmpty || !_decimalInputRegex.hasMatch(trimmed)) {
    return const CanonicalPreviewResult(valid: false);
  }
  final String normalized = trimmed.replaceAll(',', '.');
  final double? numVal = double.tryParse(normalized);
  if (numVal == null || !numVal.isFinite || numVal < 0) {
    return const CanonicalPreviewResult(valid: false);
  }
  final double liters = unit == 'CUBIC_METER'
      ? (numVal * 1000000).roundToDouble() / 1000.0
      : numVal;
  return CanonicalPreviewResult(
    valid: true,
    normalizedDecimal: normalized,
    previewLiters: liters,
  );
}

String formatTimezoneLabel(String iana) {
  switch (iana) {
    case 'Asia/Jakarta':
    case 'Asia/Pontianak':
      return 'WIB (Waktu Indonesia Barat)';
    case 'Asia/Makassar':
      return 'WITA (Waktu Indonesia Tengah)';
    case 'Asia/Jayapura':
      return 'WIT (Waktu Indonesia Timur)';
    default:
      return iana;
  }
}

int _tzOffsetHours(String iana) {
  switch (iana) {
    case 'Asia/Makassar':
      return 8;
    case 'Asia/Jayapura':
      return 9;
    case 'Asia/Jakarta':
    case 'Asia/Pontianak':
    default:
      return 7;
  }
}

String _tzShortLabel(String iana) {
  switch (iana) {
    case 'Asia/Makassar':
      return 'WITA';
    case 'Asia/Jayapura':
      return 'WIT';
    case 'Asia/Jakarta':
    case 'Asia/Pontianak':
      return 'WIB';
    default:
      return '';
  }
}

String formatShortDateTime(String? iso, {String timezone = 'Asia/Jakarta'}) {
  if (iso == null || iso.isEmpty) return 'Belum ada catatan';
  final DateTime? parsed = DateTime.tryParse(iso);
  if (parsed == null) return iso;
  final DateTime shifted = parsed.toUtc().add(Duration(hours: _tzOffsetHours(timezone)));
  final String month = _idMonths[shifted.month - 1];
  final String hh = shifted.hour.toString().padLeft(2, '0');
  final String mm = shifted.minute.toString().padLeft(2, '0');
  final String zone = _tzShortLabel(timezone);
  final String base = '${shifted.day} $month ${shifted.year}, $hh.$mm';
  return zone.isEmpty ? base : '$base $zone';
}

String formatShortDay(String dateStr) {
  final List<String> parts = dateStr.split('-');
  if (parts.length != 3) return dateStr;
  final int? m = int.tryParse(parts[1]);
  final int? d = int.tryParse(parts[2]);
  if (m == null || d == null || m < 1 || m > 12) return dateStr;
  return '$d ${_idMonths[m - 1]}';
}

String formatIsoDate(DateTime dt) {
  final String y = dt.year.toString().padLeft(4, '0');
  final String m = dt.month.toString().padLeft(2, '0');
  final String d = dt.day.toString().padLeft(2, '0');
  return '$y-$m-$d';
}
