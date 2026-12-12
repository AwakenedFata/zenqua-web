import { t } from '@zenqua/copy-catalog';
import { type MeterAnomalyBaseline } from '../../lib/api-client';
import { formatLitersPerDay } from '../../lib/format';
import { StatusBadge } from './StatusBadge';

interface BaselineProgressBarProps {
  baseline: MeterAnomalyBaseline;
  compact?: boolean;
}

export function BaselineProgressBar({ baseline, compact = false }: BaselineProgressBarProps) {
  const filled = Math.min(baseline.validIntervalsCount, baseline.requiredIntervals);
  const isReady = baseline.anomalyBaselineStatus === 'READY';
  const isReset = baseline.anomalyBaselineStatus === 'RESET_PENDING';

  return (
    <div>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          flexWrap: 'wrap',
        }}
      >
        <strong style={{ fontSize: compact ? '0.875rem' : '0.9375rem' }}>
          {baseline.meterName}
        </strong>
        {isReady ? (
          <StatusBadge tone="success">{t('baseline.ready')}</StatusBadge>
        ) : isReset ? (
          <StatusBadge tone="warning">{t('baseline.resetPending')}</StatusBadge>
        ) : (
          <StatusBadge tone="info">{t('baseline.progress', { count: filled })}</StatusBadge>
        )}
      </div>

      <div
        className="baseline-segments"
        role="progressbar"
        aria-label={`Kesiapan pemantauan ${baseline.meterName}`}
        aria-valuenow={filled}
        aria-valuemin={0}
        aria-valuemax={baseline.requiredIntervals}
      >
        {Array.from({ length: baseline.requiredIntervals }).map((_, idx) => (
          <span
            key={idx}
            className={
              idx < filled
                ? isReady
                  ? 'baseline-seg baseline-seg-ready'
                  : 'baseline-seg baseline-seg-filled'
                : 'baseline-seg'
            }
          />
        ))}
      </div>

      {!compact && (
        <p className="kpi-meta" style={{ marginTop: 4 }}>
          {isReady && baseline.baselineMedianLitersPerDay !== null
            ? `Pola normal: sekitar ${formatLitersPerDay(baseline.baselineMedianLitersPerDay)} (${baseline.meterRoleLabel}).`
            : isReset
              ? 'Meteran baru saja diganti atau kembali ke nol. Lanjutkan pencatatan berkala untuk membentuk pola baru.'
              : t('baseline.progressHint')}
        </p>
      )}
    </div>
  );
}
