import 'dart:async';
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:path_provider/path_provider.dart';
import 'package:pdf/pdf.dart';
import 'package:pdf/widgets.dart' as pw;
import 'package:share_plus/share_plus.dart';
import 'package:zenqua_mobile/core/auth/auth_controller.dart';
import 'package:zenqua_mobile/core/copy/copy_catalog.dart';
import 'package:zenqua_mobile/core/format/id_format.dart';
import 'package:zenqua_mobile/core/models/domain_models.dart';
import 'package:zenqua_mobile/core/network/api_client.dart';
import 'package:zenqua_mobile/core/theme/zenqua_tokens.dart';
import 'package:zenqua_mobile/core/widgets/adaptive_controls.dart';
import 'package:zenqua_mobile/core/widgets/hydrological_chart.dart';
import 'package:zenqua_mobile/core/widgets/state_views.dart';
import 'package:zenqua_mobile/core/widgets/status_badge.dart';

const List<({String value, String label})> _kReportPeriods = <({String value, String label})>[
  (value: '7d', label: '7 Hari'),
  (value: '14d', label: '14 Hari'),
  (value: '30d', label: '30 Hari'),
  (value: 'this_month', label: 'Bulan Ini'),
  (value: 'last_month', label: 'Bulan Lalu'),
];

/// Screen 11: Analytics & Reports (`/analytics` — Tab 3 `Laporan`).
/// Supports native A4 PDF summary generation + OS Share Sheet (`Cetak / Simpan PDF`)
/// and security-gated CSV export (`Unduh Tabel (CSV)` with 429 Retry-After handling, DEC-012).
class AnalyticsReportScreen extends ConsumerStatefulWidget {
  const AnalyticsReportScreen({super.key});

  @override
  ConsumerState<AnalyticsReportScreen> createState() => _AnalyticsReportScreenState();
}

class _AnalyticsReportScreenState extends ConsumerState<AnalyticsReportScreen> {
  String _period = '30d';
  bool _customMode = false;
  DateTime _customFrom = DateTime.now().subtract(const Duration(days: 29));
  DateTime _customTo = DateTime.now();
  String _meterFilter = '';

  List<WaterMeterItem> _meters = <WaterMeterItem>[];
  AnalyticsResponse? _analyticsRes;
  ReportSummaryResponse? _reportSummary;

  bool _loading = true;
  bool _exportingPdf = false;
  bool _exportingCsv = false;
  String? _error;
  ({BadgeTone tone, String text})? _exportFeedback;
  String? _loadedHhId;
  String? _loadedMetersHhId;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => unawaited(_load()));
  }

  Future<void> _load({bool refreshMeters = false}) async {
    final UserHouseholdSummary? hh = ref.read(authControllerProvider).activeHousehold;
    if (hh == null) return;
    setState(() {
      _loading = true;
      _error = null;
      _loadedHhId = hh.householdId;
    });
    try {
      final ZenQuaApiService api = ref.read(apiServiceProvider);
      final bool needMeters = refreshMeters || _loadedMetersHhId != hh.householdId;
      final Future<AnalyticsResponse> analyticsFuture = api.getAnalytics(
        hh.householdId,
        period: _customMode ? null : _period,
        from: _customMode ? formatIsoDate(_customFrom) : null,
        to: _customMode ? formatIsoDate(_customTo) : null,
        waterMeterId: _meterFilter.isEmpty ? null : _meterFilter,
      );
      List<WaterMeterItem> meters = _meters;
      late final AnalyticsResponse aRes;
      if (needMeters) {
        final (
          ({List<WaterMeterItem> data, PaginationMeta pagination}) mRes,
          AnalyticsResponse anRes,
        ) = await (api.listMeters(hh.householdId), analyticsFuture).wait;
        meters = mRes.data;
        aRes = anRes;
      } else {
        aRes = await analyticsFuture;
      }
      final ReportSummaryResponse summary = await api.getReportSummary(
        hh.householdId,
        from: aRes.analytics.fromDate,
        to: aRes.analytics.toDate,
      );
      if (mounted) {
        setState(() {
          _meters = meters;
          _loadedMetersHhId = hh.householdId;
          _analyticsRes = aRes;
          _reportSummary = summary;
          _loading = false;
        });
      }
    } catch (e) {
      if (mounted) {
        setState(() {
          _error = mapApiErrorToIndonesian(e);
          _loading = false;
        });
      }
    }
  }

  Future<void> _sharePdfReport() async {
    final ReportSummaryResponse? summary = _reportSummary;
    if (summary == null) return;
    final String unit = ref.read(authControllerProvider).preferredUnit;

    setState(() {
      _exportingPdf = true;
      _exportFeedback = null;
    });

    try {
      final pw.Document doc = pw.Document();
      doc.addPage(
        pw.MultiPage(
          pageFormat: PdfPageFormat.a4,
          margin: const pw.EdgeInsets.all(28),
          build: (pw.Context ctx) => <pw.Widget>[
            pw.Text(
              '${summary.reportTitle} — ${CopyCatalog.t('brand.productName')}',
              style: const pw.TextStyle(fontSize: 18, fontWeight: pw.FontWeight.bold),
            ),
            pw.SizedBox(height: 6),
            pw.Text(
              'Rumah Tangga: ${summary.householdName} · Periode: ${formatShortDay(summary.fromDate)} - ${formatShortDay(summary.toDate)} (${summary.periodDays} hari)',
              style: const pw.TextStyle(fontSize: 10),
            ),
            pw.Text(
              'Dibuat: ${formatShortDateTime(summary.generatedAt, timezone: summary.householdTimezone)}',
              style: const pw.TextStyle(fontSize: 9, color: PdfColors.grey700),
            ),
            pw.Divider(height: 20),
            pw.Container(
              padding: const pw.EdgeInsets.all(8),
              decoration: pw.BoxDecoration(
                color: PdfColors.grey100,
                border: pw.Border.all(color: PdfColors.grey400),
              ),
              child: pw.Text(
                summary.transparencyNotice,
                style: const pw.TextStyle(fontSize: 9.5),
              ),
            ),
            pw.SizedBox(height: 14),
            pw.Text('Ringkasan Periode', style: const pw.TextStyle(fontSize: 13, fontWeight: pw.FontWeight.bold)),
            pw.SizedBox(height: 6),
            pw.Text('Total Pemakaian: ${formatLiters(summary.totalLiters, preferredUnit: unit)}'),
            pw.Text(
              'Rata-rata Harian: ${summary.dailyAverageLiters != null ? formatLitersPerDay(summary.dailyAverageLiters) : 'Belum cukup catatan'} (${summary.dataMeasurementLabel})',
            ),
            pw.Text(
              '${summary.forecast.label}: ${summary.forecast.projectedTotalLiters != null ? formatLiters(summary.forecast.projectedTotalLiters, preferredUnit: unit) : '—'}',
            ),
            pw.Text('Peringatan pada Periode Ini: ${summary.totalAlertsInPeriod}'),
            pw.SizedBox(height: 14),
            pw.Text('Rincian Per Meteran Air', style: const pw.TextStyle(fontSize: 13, fontWeight: pw.FontWeight.bold)),
            pw.SizedBox(height: 6),
            pw.TableHelper.fromTextArray(
              headers: const <String>['Meteran', 'Peran', 'Total Periode', 'Rata-rata/Hari', 'Jenis Data'],
              data: summary.perMeterBreakdown
                  .map(
                    (MeterBreakdownRow r) => <String>[
                      r.meterName,
                      r.meterRoleLabel,
                      formatLiters(r.totalLiters, preferredUnit: unit),
                      r.dailyAverageLiters != null ? formatLitersPerDay(r.dailyAverageLiters) : '—',
                      r.measurementLabel ?? '—',
                    ],
                  )
                  .toList(),
              headerStyle: const pw.TextStyle(fontWeight: pw.FontWeight.bold, fontSize: 9.5),
              cellStyle: const pw.TextStyle(fontSize: 9),
            ),
          ],
        ),
      );

      final Directory tempDir = await getTemporaryDirectory();
      final File pdfFile = File(
        '${tempDir.path}${Platform.pathSeparator}zenqua-laporan-${summary.fromDate}-sd-${summary.toDate}.pdf',
      );
      await pdfFile.writeAsBytes(await doc.save());

      await SharePlus.instance.share(
        ShareParams(
          files: <XFile>[XFile(pdfFile.path, mimeType: 'application/pdf')],
          subject: '${summary.reportTitle} — ${summary.householdName}',
        ),
      );

      if (mounted) {
        setState(
          () => _exportFeedback = (
            tone: BadgeTone.success,
            text: 'Dokumen PDF laporan siap disimpan atau dibagikan.',
          ),
        );
      }
    } catch (_) {
      if (mounted) {
        setState(
          () => _exportFeedback = (
            tone: BadgeTone.danger,
            text: 'Gagal menyiapkan PDF laporan pada perangkat ini.',
          ),
        );
      }
    } finally {
      if (mounted) setState(() => _exportingPdf = false);
    }
  }

  Future<void> _exportCsv() async {
    final UserHouseholdSummary? hh = ref.read(authControllerProvider).activeHousehold;
    final AnalyticsResponse? aRes = _analyticsRes;
    if (hh == null || aRes == null) return;

    setState(() {
      _exportingCsv = true;
      _exportFeedback = null;
    });

    try {
      final CsvDownloadResult csv = await ref.read(apiServiceProvider).downloadReportCsv(
            hh.householdId,
            from: aRes.analytics.fromDate,
            to: aRes.analytics.toDate,
            waterMeterId: _meterFilter.isEmpty ? null : _meterFilter,
          );
      final Directory tempDir = await getTemporaryDirectory();
      final File csvFile = File('${tempDir.path}${Platform.pathSeparator}${csv.filename}');
      await csvFile.writeAsString(csv.content);

      await SharePlus.instance.share(
        ShareParams(
          files: <XFile>[XFile(csvFile.path, mimeType: 'text/csv')],
          subject: csv.filename,
        ),
      );

      if (mounted) {
        setState(
          () => _exportFeedback = (
            tone: BadgeTone.success,
            text: 'Tabel berhasil disiapkan (${csv.filename}).',
          ),
        );
      }
    } on ZenQuaApiException catch (e) {
      if (mounted) {
        setState(
          () => _exportFeedback = (
            tone: e.statusCode == 429 ? BadgeTone.warning : BadgeTone.danger,
            text: e.statusCode == 429 && e.retryAfterSeconds != null
                ? '${CopyCatalog.t('error.rateLimitCsv')} (${e.retryAfterSeconds} detik)'
                : mapApiErrorToIndonesian(e),
          ),
        );
      }
    } catch (_) {
      if (mounted) {
        setState(
          () => _exportFeedback = (
            tone: BadgeTone.danger,
            text: 'Gagal mengunduh tabel CSV. Periksa koneksi Anda.',
          ),
        );
      }
    } finally {
      if (mounted) setState(() => _exportingCsv = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    ref.listen<String?>(
      authControllerProvider.select((AuthState s) => s.activeHousehold?.householdId),
      (String? prev, String? next) {
        if (next != null && next != prev) {
          unawaited(_load());
        }
      },
    );
    final AuthState auth = ref.watch(authControllerProvider);
    final UserHouseholdSummary? hh = auth.activeHousehold;
    final String unit = auth.preferredUnit;

    if (hh != null && _loadedHhId != hh.householdId && !_loading) {
      WidgetsBinding.instance.addPostFrameCallback((_) => unawaited(_load()));
    }

    final HouseholdAnalyticsResult? a = _analyticsRes?.analytics;
    final PriorPeriodComparison? cmp = a?.priorPeriodComparison;

    return Scaffold(
      appBar: AppBar(
        title: Text(CopyCatalog.t('report.title'), style: const TextStyle(fontWeight: FontWeight.w800)),
      ),
      body: RefreshIndicator.adaptive(
        onRefresh: () => _load(refreshMeters: true),
        child: ListView(
          padding: const EdgeInsets.fromLTRB(16, 12, 16, 36),
          children: <Widget>[
            // Export Actions (PDF + CSV)
            Wrap(
              spacing: 10,
              runSpacing: 10,
              children: <Widget>[
                FilledButton.icon(
                  onPressed: _exportingPdf || _reportSummary == null ? null : _sharePdfReport,
                  icon: const Icon(Icons.picture_as_pdf_outlined, size: 18),
                  label: Text(
                    _exportingPdf ? 'Menyiapkan PDF...' : CopyCatalog.t('report.printCta'),
                  ),
                ),
                OutlinedButton.icon(
                  onPressed: _exportingCsv ||
                          _analyticsRes == null ||
                          (_reportSummary != null && !_reportSummary!.csvExportAvailable)
                      ? null
                      : _exportCsv,
                  icon: const Icon(Icons.table_view_outlined, size: 18),
                  label: Text(
                    _exportingCsv ? 'Menyiapkan CSV...' : CopyCatalog.t('report.csvCta'),
                  ),
                ),
              ],
            ),
            if (_exportFeedback != null) ...<Widget>[
              const SizedBox(height: 10),
              InfoBanner(tone: _exportFeedback!.tone, message: _exportFeedback!.text),
            ],
            const SizedBox(height: 12),

            // Period & Scope Filters
            SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              child: Row(
                children: <Widget>[
                  for (final ({String value, String label}) p in _kReportPeriods)
                    Padding(
                      padding: const EdgeInsets.only(right: 8),
                      child: ChoiceChip(
                        label: Text(p.label),
                        selected: !_customMode && _period == p.value,
                        onSelected: (bool sel) {
                          if (!sel) return;
                          setState(() {
                            _customMode = false;
                            _period = p.value;
                          });
                          unawaited(_load());
                        },
                      ),
                    ),
                  ChoiceChip(
                    label: const Text('Pilih Tanggal'),
                    selected: _customMode,
                    onSelected: (bool sel) {
                      if (!sel) return;
                      setState(() => _customMode = true);
                    },
                  ),
                ],
              ),
            ),
            if (_customMode) ...<Widget>[
              const SizedBox(height: 10),
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: <Widget>[
                  OutlinedButton(
                    onPressed: () async {
                      final DateTime? picked = await pickAdaptiveDate(
                        context,
                        initial: _customFrom,
                        firstDate: DateTime(2024),
                        lastDate: _customTo,
                      );
                      if (picked != null && mounted) {
                        setState(() => _customFrom = picked);
                        unawaited(_load());
                      }
                    },
                    child: Text('Dari: ${formatShortDay(formatIsoDate(_customFrom))}'),
                  ),
                  OutlinedButton(
                    onPressed: () async {
                      final DateTime? picked = await pickAdaptiveDate(
                        context,
                        initial: _customTo,
                        firstDate: _customFrom,
                        lastDate: DateTime.now(),
                      );
                      if (picked != null && mounted) {
                        setState(() => _customTo = picked);
                        unawaited(_load());
                      }
                    },
                    child: Text('Sampai: ${formatShortDay(formatIsoDate(_customTo))}'),
                  ),
                ],
              ),
            ],
            const SizedBox(height: 10),
            DropdownButtonFormField<String>(
              initialValue: _meterFilter,
              isExpanded: true,
              decoration: const InputDecoration(labelText: 'Cakupan Meteran'),
              items: <DropdownMenuItem<String>>[
                DropdownMenuItem<String>(
                  value: '',
                  child: Text('Total Rumah (${CopyCatalog.t('meter.primaryLabel')})'),
                ),
                for (final WaterMeterItem m in _meters)
                  DropdownMenuItem<String>(
                    value: m.id,
                    child: Text(
                      '${m.name} (${m.contributesToHouseholdTotal ? CopyCatalog.t('meter.primaryLabel') : CopyCatalog.t('meter.additionalLabel')})',
                      overflow: TextOverflow.ellipsis,
                    ),
                  ),
              ],
              onChanged: (String? v) {
                setState(() => _meterFilter = v ?? '');
                unawaited(_load());
              },
            ),
            const SizedBox(height: 12),

            if (_error != null) ...<Widget>[
              ErrorStateBanner(message: _error!, onRetry: _load),
              const SizedBox(height: 12),
            ],

            if (_loading && a == null)
              const LoadingStateView(label: 'Menyusun laporan pemakaian air...')
            else if (a != null && _analyticsRes != null) ...<Widget>[
              InfoBanner(
                tone: BadgeTone.info,
                message: CopyCatalog.t('report.transparencyNote'),
              ),
              const SizedBox(height: 12),
              Card(
                child: Padding(
                  padding: const EdgeInsets.all(16),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: <Widget>[
                      Text(
                        'Total Periode (${formatShortDay(a.fromDate)} – ${formatShortDay(a.toDate)})',
                        style: const TextStyle(fontSize: 13, color: ZenQuaTokens.textSecondary),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        formatLiters(a.totalLiters, preferredUnit: unit),
                        style: const TextStyle(
                          fontSize: 26,
                          fontWeight: FontWeight.w800,
                          fontFeatures: <FontFeature>[FontFeature.tabularFigures()],
                        ),
                      ),
                      const SizedBox(height: 6),
                      Text(
                        'Rata-rata: ${a.dailyAverageLiters != null ? formatLitersPerDay(a.dailyAverageLiters) : '—'} · '
                        '${cmp?.status == 'AVAILABLE' && cmp?.deltaPercent != null ? 'vs periode lalu: ${cmp!.deltaPercent! > 0 ? '+' : ''}${formatIndonesianNumber(cmp.deltaPercent, maxFractionDigits: 1)}%' : 'Data periode lalu belum cukup'}',
                        style: const TextStyle(fontSize: 13, color: ZenQuaTokens.textSecondary),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        '${_analyticsRes!.forecast.label}: ${_analyticsRes!.forecast.projectedTotalLiters != null ? formatLiters(_analyticsRes!.forecast.projectedTotalLiters, preferredUnit: unit) : '—'}',
                        style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600),
                      ),
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 12),
              Card(
                child: Padding(
                  padding: const EdgeInsets.all(16),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: <Widget>[
                      const Text(
                        'Grafik Harian',
                        style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
                      ),
                      const SizedBox(height: 10),
                      HydrologicalChart(series: a.series, preferredUnit: unit),
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 14),
              const Text(
                'Rincian Per Meteran Air',
                style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
              ),
              const SizedBox(height: 8),
              for (final MeterBreakdownRow row in a.perMeterBreakdown)
                Card(
                  margin: const EdgeInsets.only(bottom: 10),
                  child: Padding(
                    padding: const EdgeInsets.all(14),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: <Widget>[
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: <Widget>[
                            Expanded(
                              child: Text(
                                row.meterName,
                                style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 15),
                              ),
                            ),
                            StatusBadge(
                              tone: row.contributesToHouseholdTotal
                                  ? BadgeTone.info
                                  : BadgeTone.neutral,
                              label: row.meterRoleLabel,
                              showIcon: false,
                            ),
                          ],
                        ),
                        const SizedBox(height: 6),
                        Text(
                          'Total: ${formatLiters(row.totalLiters, preferredUnit: unit)} · '
                          'Rata-rata: ${row.dailyAverageLiters != null ? formatLitersPerDay(row.dailyAverageLiters) : '—'}',
                          style: const TextStyle(
                            fontWeight: FontWeight.w600,
                            fontSize: 13.5,
                            fontFeatures: <FontFeature>[FontFeature.tabularFigures()],
                          ),
                        ),
                        const SizedBox(height: 2),
                        Text(
                          row.measurementKind == 'MIXED'
                              ? CopyCatalog.t('measurement.mixed')
                              : (row.measurementLabel ?? 'Belum ada catatan'),
                          style: const TextStyle(fontSize: 12.5, color: ZenQuaTokens.textSecondary),
                        ),
                      ],
                    ),
                  ),
                ),
            ],
          ],
        ),
      ),
    );
  }
}
