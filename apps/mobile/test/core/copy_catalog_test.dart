import 'dart:convert';
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:zenqua_mobile/core/copy/copy_catalog.dart';

void main() {
  group('CopyCatalog parity with packages/copy-catalog/id.json', () {
    test('matches canonical shared copy catalog 100% key-for-key and value-for-value', () {
      File sharedFile = File('../../packages/copy-catalog/id.json');
      if (!sharedFile.existsSync()) {
        sharedFile = File('packages/copy-catalog/id.json');
      }
      expect(sharedFile.existsSync(), isTrue, reason: 'packages/copy-catalog/id.json must exist');

      final Map<String, dynamic> decoded =
          jsonDecode(sharedFile.readAsStringSync()) as Map<String, dynamic>;
      final Map<String, String> expected = decoded.map(
        (String key, dynamic value) => MapEntry<String, String>(key, value.toString()),
      );

      expect(CopyCatalog.id.keys.toSet(), equals(expected.keys.toSet()));
      for (final MapEntry<String, String> entry in expected.entries) {
        expect(
          CopyCatalog.id[entry.key],
          equals(entry.value),
          reason: 'Copy key "${entry.key}" diverged from packages/copy-catalog/id.json',
        );
      }
    });

    test('interpolates placeholders cleanly', () {
      expect(
        CopyCatalog.t('baseline.progress', <String, Object>{'count': 3}),
        'Pola normal: 3 dari 7 catatan',
      );
      expect(
        CopyCatalog.t('measurement.dailyEstimateDays', <String, Object>{'days': 4}),
        'Perkiraan Harian (rata-rata 4 hari)',
      );
    });

    test('contains zero forbidden developer jargon or retired copy variants', () {
      final List<String> forbidden = <String>[
        'BOLA',
        'RLS',
        'JWT',
        'JWKS',
        'PostgREST',
        'endpoint',
        'fallback',
        'interval',
        'pipa bocor terdeteksi',
        'Meteran Pendamping',
        'Mode Hemat',
        'Rata-rata Perkiraan',
      ];
      for (final MapEntry<String, String> entry in CopyCatalog.id.entries) {
        for (final String banned in forbidden) {
          expect(
            entry.value.toLowerCase().contains(banned.toLowerCase()),
            isFalse,
            reason: 'Copy key "${entry.key}" contains forbidden term "$banned": ${entry.value}',
          );
        }
      }
    });
  });
}
