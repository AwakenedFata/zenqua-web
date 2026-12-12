import 'package:flutter/material.dart';
import 'package:zenqua_mobile/core/theme/zenqua_tokens.dart';

enum BadgeTone { success, warning, danger, info, neutral }

class StatusBadge extends StatelessWidget {
  const StatusBadge({
    super.key,
    required this.tone,
    required this.label,
    this.showIcon = true,
  });

  final BadgeTone tone;
  final String label;
  final bool showIcon;

  @override
  Widget build(BuildContext context) {
    final (Color fg, Color bg, Color border, IconData? icon) = switch (tone) {
      BadgeTone.success => (
          ZenQuaTokens.statusSuccessFg,
          ZenQuaTokens.statusSuccessBg,
          ZenQuaTokens.statusSuccessBorder,
          Icons.check_circle_outline,
        ),
      BadgeTone.warning => (
          ZenQuaTokens.statusWarningFg,
          ZenQuaTokens.statusWarningBg,
          ZenQuaTokens.statusWarningBorder,
          Icons.warning_amber_rounded,
        ),
      BadgeTone.danger => (
          ZenQuaTokens.statusDangerFg,
          ZenQuaTokens.statusDangerBg,
          ZenQuaTokens.statusDangerBorder,
          Icons.error_outline,
        ),
      BadgeTone.info => (
          ZenQuaTokens.statusInfoFg,
          ZenQuaTokens.statusInfoBg,
          ZenQuaTokens.statusInfoBorder,
          Icons.info_outline,
        ),
      BadgeTone.neutral => (
          ZenQuaTokens.statusNeutralFg,
          ZenQuaTokens.statusNeutralBg,
          ZenQuaTokens.statusNeutralBorder,
          null,
        ),
    };

    return Semantics(
      label: label,
      excludeSemantics: true,
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
        decoration: BoxDecoration(
          color: bg,
          borderRadius: BorderRadius.circular(999),
          border: Border.all(color: border),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: <Widget>[
            if (showIcon && icon != null) ...<Widget>[
              Icon(icon, size: 14, color: fg),
              const SizedBox(width: 5),
            ],
            Flexible(
              child: Text(
                label,
                style: TextStyle(
                  color: fg,
                  fontSize: 12,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class InfoBanner extends StatelessWidget {
  const InfoBanner({
    super.key,
    required this.tone,
    required this.message,
    this.title,
    this.action,
  });

  final BadgeTone tone;
  final String? title;
  final String message;
  final Widget? action;

  @override
  Widget build(BuildContext context) {
    final (Color fg, Color bg, Color border, IconData icon) = switch (tone) {
      BadgeTone.success => (
          ZenQuaTokens.statusSuccessFg,
          ZenQuaTokens.statusSuccessBg,
          ZenQuaTokens.statusSuccessBorder,
          Icons.check_circle_outline,
        ),
      BadgeTone.warning => (
          ZenQuaTokens.statusWarningFg,
          ZenQuaTokens.statusWarningBg,
          ZenQuaTokens.statusWarningBorder,
          Icons.warning_amber_rounded,
        ),
      BadgeTone.danger => (
          ZenQuaTokens.statusDangerFg,
          ZenQuaTokens.statusDangerBg,
          ZenQuaTokens.statusDangerBorder,
          Icons.error_outline,
        ),
      BadgeTone.info => (
          ZenQuaTokens.statusInfoFg,
          ZenQuaTokens.statusInfoBg,
          ZenQuaTokens.statusInfoBorder,
          Icons.info_outline,
        ),
      BadgeTone.neutral => (
          ZenQuaTokens.statusNeutralFg,
          ZenQuaTokens.statusNeutralBg,
          ZenQuaTokens.borderSubtle,
          Icons.info_outline,
        ),
    };

    final bool isAlert = tone == BadgeTone.danger || tone == BadgeTone.warning;
    return Semantics(
      container: true,
      liveRegion: isAlert,
      child: Container(
        width: double.infinity,
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(
          color: bg,
          borderRadius: BorderRadius.circular(ZenQuaTokens.radiusMd),
          border: Border.all(color: border),
        ),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: <Widget>[
            Icon(icon, color: fg, size: 20),
            const SizedBox(width: 10),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: <Widget>[
                  if (title != null) ...<Widget>[
                    Text(
                      title!,
                      style: TextStyle(
                        color: fg,
                        fontWeight: FontWeight.w700,
                        fontSize: 14,
                      ),
                    ),
                    const SizedBox(height: 3),
                  ],
                  Text(
                    message,
                    style: TextStyle(color: fg, fontSize: 13.5, height: 1.45),
                  ),
                  if (action != null) ...<Widget>[
                    const SizedBox(height: 10),
                    action!,
                  ],
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
