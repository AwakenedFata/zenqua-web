'use client';

import { t } from '@zenqua/copy-catalog';
import Link from 'next/link';
import { AlertTriangleIcon, InfoCircleIcon } from './Icons';

export function LoadingCardSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="card stack" role="status" aria-busy="true" aria-label="Memuat data">
      <div className="skeleton" style={{ width: '38%', height: 22 }} />
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="skeleton" style={{ width: `${92 - i * 10}%`, height: 16 }} />
      ))}
    </div>
  );
}

export function ErrorBannerView({ message, onRetry }: { message?: string; onRetry?: () => void }) {
  return (
    <div className="banner banner-danger" role="alert">
      <AlertTriangleIcon style={{ flexShrink: 0, marginTop: 2 }} />
      <div style={{ flex: 1 }}>
        <p style={{ margin: 0, fontWeight: 600 }}>{message || t('error.networkLoad')}</p>
        {onRetry && (
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            style={{ marginTop: 10 }}
            onClick={onRetry}
          >
            {t('action.retry')}
          </button>
        )}
      </div>
    </div>
  );
}

export function EmptyStateCard({
  title,
  description,
  ctaLabel,
  ctaHref,
}: {
  title: string;
  description: string;
  ctaLabel?: string;
  ctaHref?: string;
}) {
  return (
    <div className="card" style={{ textAlign: 'center', padding: '32px 20px' }}>
      <div
        style={{
          width: 44,
          height: 44,
          borderRadius: 12,
          background: 'var(--brand-primary-soft)',
          color: 'var(--brand-primary)',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          marginBottom: 12,
        }}
      >
        <InfoCircleIcon width={22} height={22} />
      </div>
      <h2 className="card-title">{title}</h2>
      <p className="card-desc" style={{ maxWidth: '48ch', margin: '8px auto 0' }}>
        {description}
      </p>
      {ctaLabel && ctaHref && (
        <div style={{ marginTop: 18 }}>
          <Link href={ctaHref} className="btn btn-primary">
            {ctaLabel}
          </Link>
        </div>
      )}
    </div>
  );
}

export function OwnerOnlyNotice({ text }: { text?: string }) {
  return (
    <div className="banner banner-info" role="status">
      <InfoCircleIcon style={{ flexShrink: 0, marginTop: 2 }} />
      <span>{text || t('permission.ownerOnly')}</span>
    </div>
  );
}
