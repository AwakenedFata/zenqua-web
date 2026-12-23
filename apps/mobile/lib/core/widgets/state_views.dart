import 'package:flutter/material.dart';
import 'package:zenqua_mobile/core/copy/copy_catalog.dart';
import 'package:zenqua_mobile/core/theme/zenqua_tokens.dart';
import 'package:zenqua_mobile/core/widgets/status_badge.dart';

class LoadingStateView extends StatelessWidget {
  const LoadingStateView({super.key, this.label = 'Memuat data...'});

  final String label;

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(24),
        child: Card(
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 20),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: <Widget>[
                const CircularProgressIndicator.adaptive(),
                const SizedBox(height: 12),
                Text(
                  label,
                  style: const TextStyle(
                    color: ZenQuaTokens.textPrimary,
                    fontWeight: FontWeight.w600,
                    fontSize: 14,
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class ErrorStateBanner extends StatelessWidget {
  const ErrorStateBanner({
    super.key,
    required this.message,
    this.onRetry,
  });

  final String message;
  final VoidCallback? onRetry;

  @override
  Widget build(BuildContext context) {
    return InfoBanner(
      tone: BadgeTone.danger,
      message: message,
      action: onRetry == null
          ? null
          : OutlinedButton(
              onPressed: onRetry,
              child: Text(CopyCatalog.t('action.retry')),
            ),
    );
  }
}

class EmptyStateCard extends StatelessWidget {
  const EmptyStateCard({
    super.key,
    required this.title,
    required this.description,
    this.ctaLabel,
    this.onCtaPressed,
  });

  final String title;
  final String description;
  final String? ctaLabel;
  final VoidCallback? onCtaPressed;

  @override
  Widget build(BuildContext context) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(24),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: <Widget>[
            Container(
              width: 48,
              height: 48,
              decoration: BoxDecoration(
                color: ZenQuaTokens.brandPrimarySoft,
                borderRadius: BorderRadius.circular(12),
              ),
              child: const Icon(Icons.water_drop_outlined, color: ZenQuaTokens.brandPrimary),
            ),
            const SizedBox(height: 12),
            Text(
              title,
              textAlign: TextAlign.center,
              style: const TextStyle(
                fontSize: 16,
                fontWeight: FontWeight.w700,
                color: ZenQuaTokens.textPrimary,
              ),
            ),
            const SizedBox(height: 6),
            Text(
              description,
              textAlign: TextAlign.center,
              style: const TextStyle(
                fontSize: 14,
                color: ZenQuaTokens.textSecondary,
                height: 1.45,
              ),
            ),
            if (ctaLabel != null && onCtaPressed != null) ...<Widget>[
              const SizedBox(height: 16),
              FilledButton(
                onPressed: onCtaPressed,
                child: Text(ctaLabel!),
              ),
            ],
          ],
        ),
      ),
    );
  }
}

class OwnerOnlyNotice extends StatelessWidget {
  const OwnerOnlyNotice({super.key, this.text});

  final String? text;

  @override
  Widget build(BuildContext context) {
    return InfoBanner(
      tone: BadgeTone.info,
      message: text ?? CopyCatalog.t('permission.ownerOnly'),
    );
  }
}
