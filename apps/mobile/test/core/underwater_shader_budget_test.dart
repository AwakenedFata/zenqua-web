import 'dart:convert';
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';

void main() {
  test('Mobile underwater shader & root VSync backdrop satisfy DEC-024 budget and optimization rules', () {
    final File fragFile = File('shaders/underwater.frag');
    expect(fragFile.existsSync(), isTrue);
    final String fragSource = fragFile.readAsStringSync();
    final List<int> gz = gzip.encode(utf8.encode(fragSource));

    expect(gz.length, lessThanOrEqualTo(8192));
    expect(fragSource, contains('noised('));
    expect(fragSource, contains('waveSurface('));
    expect(fragSource, contains('evaluateCaustics('));
    expect(fragSource, isNot(contains('surfaceHeight(')));
    expect(fragSource, isNot(contains('voronoiCaustic(')));

    final File backdropFile = File('lib/core/widgets/underwater_backdrop.dart');
    final String backdropSource = backdropFile.readAsStringSync();
    expect(backdropSource, isNot(contains('dtMs < 33')));
    expect(backdropSource, contains('ValueNotifier<int>'));
    expect(backdropSource, contains('WidgetsBindingObserver'));
  });
}
