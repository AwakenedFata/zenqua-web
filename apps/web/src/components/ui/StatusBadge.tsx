import type { ReactNode } from 'react';
import { AlertTriangleIcon, CheckCircleIcon, InfoCircleIcon } from './Icons';

export type BadgeTone = 'success' | 'warning' | 'danger' | 'info' | 'neutral';

interface StatusBadgeProps {
  tone: BadgeTone;
  children: ReactNode;
  showIcon?: boolean;
}

export function StatusBadge({ tone, children, showIcon = true }: StatusBadgeProps) {
  return (
    <span className={`badge badge-${tone}`}>
      {showIcon && tone === 'success' && <CheckCircleIcon width={13} height={13} />}
      {showIcon && (tone === 'warning' || tone === 'danger') && (
        <AlertTriangleIcon width={13} height={13} />
      )}
      {showIcon && tone === 'info' && <InfoCircleIcon width={13} height={13} />}
      <span>{children}</span>
    </span>
  );
}
