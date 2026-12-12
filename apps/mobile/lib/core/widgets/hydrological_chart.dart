import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:zenqua_mobile/core/copy/copy_catalog.dart';
import 'package:zenqua_mobile/core/format/id_format.dart';
import 'package:zenqua_mobile/core/models/domain_models.dart';
import 'package:zenqua_mobile/core/theme/zenqua_tokens.dart';

/// Native Flutter CustomPainter Hydrological Waterline Chart (DESIGN.md parity with Web SVG):
/// - Solid #0F766E bars for `Catatan Langsung` (MEASURED)
/// - Diagonal-hatched #3B6E8C bars for `Perkiraan Harian` (ESTIMATED)
/// - Dashed #123B3A `Target harian` waterline reference
/// - Right-aligned Y-axis, anomaly highlight dot, and expandable screen-reader table.
class HydrologicalChart extends StatelessWidget {
  const HydrologicalChart({
    super.key,
    required this.series,
    this.preferredUnit = 'LITER',
    this.anomalyDates = const <String>{},
  });

  final List<DailySeriesBucket> series;
  final String preferredUnit;
  final Set<String> anomalyDates;

  @override
  Widget build(BuildContext context) {
    final bool hasUsage = series.any((DailySeriesBucket b) => (double.tryParse(b.liters) ?? 0) > 0);
    if (series.isEmpty || !hasUsage) {
      return Container(
        width: double.infinity,
        padding: const EdgeInsets.all(20),
        decoration: BoxDecoration(
          color: ZenQuaTokens.surfaceSubtle,
          borderRadius: BorderRadius.circular(ZenQuaTokens.radiusMd),
        ),
        child: const Column(
          children: <Widget>[
            Text(
              'Belum ada pemakaian pada periode ini',
              style: TextStyle(fontWeight: FontWeight.w700, color: ZenQuaTokens.textPrimary),
            ),
            SizedBox(height: 4),
            Text(
              'Tambahkan minimal dua catatan meteran pada waktu berbeda agar grafik harian mulai tergambar.',
              textAlign: TextAlign.center,
              style: TextStyle(fontSize: 13, color: ZenQuaTokens.textSecondary),
            ),
          ],
        ),
      );
    }

    final DailySeriesBucket? lastWithTarget = series.cast<DailySeriesBucket?>().lastWhere(
          (DailySeriesBucket? b) => b?.targetLiters != null,
          orElse: () => null,
        );

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: <Widget>[
        Wrap(
          spacing: 14,
          runSpacing: 6,
          children: <Widget>[
            _LegendSwatch(
              color: ZenQuaTokens.chartMeasured,
              hatched: false,
              label: CopyCatalog.t('measurement.direct'),
            ),
            _LegendSwatch(
              color: ZenQuaTokens.chartEstimated,
              hatched: true,
              label: CopyCatalog.t('measurement.dailyEstimate'),
            ),
            if (lastWithTarget != null)
              Row(
                mainAxisSize: MainAxisSize.min,
                children: <Widget>[
                  Container(
                    width: 16,
                    height: 2,
                    color: ZenQuaTokens.chartTarget,
                  ),
                  const SizedBox(width: 6),
                  Flexible(
                    child: Text(
                      'Target harian (${formatLiters(lastWithTarget.targetLiters, preferredUnit: preferredUnit)})',
                      style: const TextStyle(fontSize: 12, color: ZenQuaTokens.textSecondary),
                    ),
                  ),
                ],
              ),
            if (anomalyDates.isNotEmpty)
              Row(
                mainAxisSize: MainAxisSize.min,
                children: <Widget>[
                  Container(
                    width: 10,
                    height: 10,
                    decoration: BoxDecoration(
                      color: ZenQuaTokens.surfaceElevated,
                      shape: BoxShape.circle,
                      border: Border.all(color: ZenQuaTokens.chartAnomaly, width: 2.2),
                    ),
                  ),
                  const SizedBox(width: 6),
                  const Flexible(
                    child: Text(
                      'Pemakaian tidak biasa',
                      style: TextStyle(fontSize: 12, color: ZenQuaTokens.textSecondary),
                    ),
                  ),
                ],
              ),
          ],
        ),
        const SizedBox(height: 12),
        Semantics(
          label: 'Grafik pemakaian air harian untuk ${series.length} hari',
          child: RepaintBoundary(
            child: SizedBox(
              height: 210,
              width: double.infinity,
              child: CustomPaint(
                painter: _HydrologicalPainter(
                  series: series,
                  anomalyDates: anomalyDates,
                ),
              ),
            ),
          ),
        ),
        const SizedBox(height: 6),
        Theme(
          data: Theme.of(context).copyWith(dividerColor: Colors.transparent),
          child: ExpansionTile(
            tilePadding: EdgeInsets.zero,
            title: const Text(
              'Lihat angka harian dalam tabel',
              style: TextStyle(
                fontSize: 13.5,
                fontWeight: FontWeight.w600,
                color: ZenQuaTokens.brandPrimary,
              ),
            ),
            children: <Widget>[
              for (final DailySeriesBucket b
                  in series.where((DailySeriesBucket item) => (double.tryParse(item.liters) ?? 0) > 0))
                Padding(
                  padding: const EdgeInsets.symmetric(vertical: 6),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: <Widget>[
                      Wrap(
                        spacing: 10,
                        runSpacing: 4,
                        alignment: WrapAlignment.spaceBetween,
                        children: <Widget>[
                          Text(formatShortDay(b.date), style: const TextStyle(fontSize: 13)),
                          Text(
                            formatLiters(b.liters, preferredUnit: preferredUnit),
                            style: const TextStyle(
                              fontSize: 13,
                              fontWeight: FontWeight.w700,
                              fontFeatures: <FontFeature>[FontFeature.tabularFigures()],
                            ),
                          ),
                          Text(
                            b.measurementLabel ?? '—',
                            style: const TextStyle(fontSize: 12, color: ZenQuaTokens.textSecondary),
                          ),
                        ],
                      ),
                      if (b.targetLiters != null || anomalyDates.contains(b.date))
                        Padding(
                          padding: const EdgeInsets.only(top: 2),
                          child: Wrap(
                            spacing: 10,
                            runSpacing: 4,
                            children: <Widget>[
                              if (b.targetLiters != null)
                                Text(
                                  'Target: ${formatLiters(b.targetLiters, preferredUnit: preferredUnit)}',
                                  style: const TextStyle(
                                    fontSize: 11.5,
                                    color: ZenQuaTokens.textSecondary,
                                  ),
                                ),
                              if (anomalyDates.contains(b.date))
                                const Text(
                                  'Status: Pemakaian tidak biasa',
                                  style: TextStyle(
                                    fontSize: 11.5,
                                    fontWeight: FontWeight.w700,
                                    color: ZenQuaTokens.statusWarningFg,
                                  ),
                                ),
                            ],
                          ),
                        ),
                    ],
                  ),
                ),
            ],
          ),
        ),
      ],
    );
  }
}

class _LegendSwatch extends StatelessWidget {
  const _LegendSwatch({
    required this.color,
    required this.hatched,
    required this.label,
  });

  final Color color;
  final bool hatched;
  final String label;

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: <Widget>[
        Container(
          width: 14,
          height: 10,
          decoration: BoxDecoration(
            color: hatched ? ZenQuaTokens.statusInfoBg : color,
            borderRadius: BorderRadius.circular(3),
            border: hatched ? Border.all(color: color, width: 1.5) : null,
          ),
        ),
        const SizedBox(width: 6),
        Flexible(
          child: Text(
            label,
            style: const TextStyle(fontSize: 12, color: ZenQuaTokens.textSecondary),
          ),
        ),
      ],
    );
  }
}

class _HydrologicalPainter extends CustomPainter {
  const _HydrologicalPainter({
    required this.series,
    required this.anomalyDates,
  });

  final List<DailySeriesBucket> series;
  final Set<String> anomalyDates;

  @override
  void paint(Canvas canvas, Size size) {
    const double padTop = 16;
    const double padBottom = 28;
    const double padLeft = 4;
    const double padRight = 56;
    final double plotW = math.max(10, size.width - padLeft - padRight);
    final double plotH = math.max(10, size.height - padTop - padBottom);

    double maxVal = 100;
    for (final DailySeriesBucket b in series) {
      final double v = double.tryParse(b.liters) ?? 0;
      final double t = double.tryParse(b.targetLiters ?? '') ?? 0;
      if (v > maxVal) maxVal = v;
      if (t > maxVal) maxVal = t;
    }
    final double yMax = ((maxVal * 1.18) / 50).ceil() * 50.0;
    double yFor(double v) => padTop + plotH - (v.clamp(0, yMax) / yMax) * plotH;

    final Paint gridPaint = Paint()
      ..color = ZenQuaTokens.chartGrid
      ..strokeWidth = 1;

    for (final double frac in <double>[0, 0.33, 0.66, 1.0]) {
      final double tick = (yMax * frac).roundToDouble();
      final double y = yFor(tick);
      canvas.drawLine(Offset(padLeft, y), Offset(size.width - padRight, y), gridPaint);
      final TextPainter tp = TextPainter(
        text: TextSpan(
          text: '${formatIndonesianNumber(tick)} L',
          style: const TextStyle(fontSize: 10.5, color: ZenQuaTokens.textSecondary),
        ),
        textDirection: TextDirection.ltr,
      )..layout();
      tp.paint(canvas, Offset(size.width - padRight + 6, y - tp.height / 2));
      tp.dispose();
    }

    final double stepX = plotW / math.max(series.length, 1);
    final double barW = (stepX * 0.62).clamp(6.0, 24.0);
    final int stride = series.length > 14 ? (series.length / 6).ceil() : (series.length > 7 ? 2 : 1);

    final Paint solidPaint = Paint()..color = ZenQuaTokens.chartMeasured;
    final Paint estFillPaint = Paint()..color = ZenQuaTokens.statusInfoBg;
    final Paint estStrokePaint = Paint()
      ..color = ZenQuaTokens.chartEstimated
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.4;
    final Paint anomalyPaint = Paint()
      ..color = ZenQuaTokens.chartAnomaly
      ..style = PaintingStyle.stroke
      ..strokeWidth = 2.2;

    final List<Offset> targetPts = <Offset>[];

    for (int i = 0; i < series.length; i++) {
      final DailySeriesBucket b = series[i];
      final double val = double.tryParse(b.liters) ?? 0;
      final double cx = padLeft + i * stepX + stepX / 2;

      if (val > 0) {
        final double y = yFor(val);
        final double h = math.max(3, padTop + plotH - y);
        final RRect barRect = RRect.fromRectAndRadius(
          Rect.fromLTWH(cx - barW / 2, y, barW, h),
          const Radius.circular(4),
        );
        if (b.measurementKind == 'ESTIMATED') {
          canvas.drawRRect(barRect, estFillPaint);
          canvas.save();
          canvas.clipRRect(barRect);
          for (double d = -h; d < barW + h; d += 7) {
            canvas.drawLine(
              Offset(cx - barW / 2 + d, y + h),
              Offset(cx - barW / 2 + d + h, y),
              estStrokePaint,
            );
          }
          canvas.restore();
          canvas.drawRRect(barRect, estStrokePaint);
        } else {
          canvas.drawRRect(barRect, solidPaint);
        }

        if (anomalyDates.contains(b.date)) {
          final Offset dotCenter = Offset(cx, math.max(padTop + 5, y - 7));
          canvas.drawCircle(dotCenter, 4, Paint()..color = Colors.white);
          canvas.drawCircle(dotCenter, 4, anomalyPaint);
        }
      }

      final double? target = double.tryParse(b.targetLiters ?? '');
      if (target != null && target > 0) {
        targetPts.add(Offset(cx, yFor(target)));
      }

      if (i % stride == 0 || i == series.length - 1) {
        final TextPainter xLabel = TextPainter(
          text: TextSpan(
            text: formatShortDay(b.date),
            style: const TextStyle(fontSize: 10.5, color: ZenQuaTokens.textSecondary),
          ),
          textDirection: TextDirection.ltr,
        )..layout();
        xLabel.paint(canvas, Offset(cx - xLabel.width / 2, size.height - padBottom + 8));
        xLabel.dispose();
      }
    }

    // Dashed target waterline
    if (targetPts.length >= 2) {
      final Paint targetPaint = Paint()
        ..color = ZenQuaTokens.chartTarget
        ..strokeWidth = 2;
      for (int i = 0; i < targetPts.length - 1; i++) {
        final Offset a = targetPts[i];
        final Offset b = targetPts[i + 1];
        final double dist = (b - a).distance;
        const double dash = 6;
        const double gap = 4;
        double progress = 0;
        while (progress < dist) {
          final double next = math.min(progress + dash, dist);
          final Offset p1 = Offset.lerp(a, b, progress / dist)!;
          final Offset p2 = Offset.lerp(a, b, next / dist)!;
          canvas.drawLine(p1, p2, targetPaint);
          progress += dash + gap;
        }
      }
    }
  }

  @override
  bool shouldRepaint(covariant _HydrologicalPainter oldDelegate) =>
      oldDelegate.series != series || oldDelegate.anomalyDates != anomalyDates;
}
