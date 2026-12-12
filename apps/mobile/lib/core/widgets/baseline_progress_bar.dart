import 'package:flutter/material.dart';
import 'package:zenqua_mobile/core/copy/copy_catalog.dart';
import 'package:zenqua_mobile/core/format/id_format.dart';
import 'package:zenqua_mobile/core/models/domain_models.dart';
import 'package:zenqua_mobile/core/theme/zenqua_tokens.dart';
import 'package:zenqua_mobile/core/widgets/status_badge.dart';

class BaselineProgressBar extends StatelessWidget {
  const BaselineProgressBar({
    super.key,
    required this.baseline,
    this.compact = false,
  });

  final MeterAnomalyBaseline baseline;
  final bool compact;

  @override
  Widget build(BuildContext context) {
    final int req = baseline.requiredIntervals > 0 ? baseline.requiredIntervals : 7;
    final int filled = baseline.validIntervalsCount.clamp(0, req);
    final bool isReady = baseline.anomalyBaselineStatus == 'READY';
    final bool isReset = baseline.anomalyBaselineStatus == 'RESET_PENDING';

    final StatusBadge badge = isReady
        ? StatusBadge(tone: BadgeTone.success, label: CopyCatalog.t('baseline.ready'))
        : isReset
            ? StatusBadge(tone: BadgeTone.warning, label: CopyCatalog.t('baseline.resetPending'))
            : StatusBadge(
                tone: BadgeTone.info,
                label: CopyCatalog.t('baseline.progress', <String, Object>{'count': filled}),
              );

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: <Widget>[
        Wrap(
          alignment: WrapAlignment.spaceBetween,
          crossAxisAlignment: WrapCrossAlignment.center,
          spacing: 8,
          runSpacing: 6,
          children: <Widget>[
            Text(
              baseline.meterName,
              style: TextStyle(
                fontWeight: FontWeight.w700,
                fontSize: compact ? 14 : 15,
                color: ZenQuaTokens.textPrimary,
              ),
            ),
            badge,
          ],
        ),
        const SizedBox(height: 8),
        Semantics(
          label: 'Progres pemantauan ${baseline.meterName}: $filled dari $req catatan',
          excludeSemantics: true,
          child: Row(
            children: List<Widget>.generate(req, (int idx) {
              final bool active = idx < filled;
              return Expanded(
                child: Container(
                  height: 8,
                  margin: EdgeInsets.only(right: idx == req - 1 ? 0 : 4),
                  decoration: BoxDecoration(
                    color: active
                        ? (isReady ? ZenQuaTokens.statusSuccessFg : ZenQuaTokens.brandPrimary)
                        : ZenQuaTokens.surfaceSubtle,
                    borderRadius: BorderRadius.circular(999),
                    border: Border.all(
                      color: active
                          ? (isReady ? ZenQuaTokens.statusSuccessFg : ZenQuaTokens.brandPrimary)
                          : ZenQuaTokens.borderStrong,
                    ),
                  ),
                ),
              );
            }),
          ),
        ),
        if (!compact) ...<Widget>[
          const SizedBox(height: 6),
          Text(
            isReady && baseline.baselineMedianLitersPerDay != null
                ? 'Pola normal: sekitar ${formatLitersPerDay(baseline.baselineMedianLitersPerDay)} (${baseline.meterRoleLabel}).'
                : isReset
                    ? 'Meteran baru diganti atau kembali ke nol. Lanjutkan pencatatan berkala untuk pola baru.'
                    : CopyCatalog.t('baseline.progressHint'),
            style: const TextStyle(
              fontSize: 12.5,
              color: ZenQuaTokens.textSecondary,
            ),
          ),
        ],
      ],
    );
  }
}
