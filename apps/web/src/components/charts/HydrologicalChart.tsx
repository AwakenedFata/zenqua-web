'use client';

import { t } from '@zenqua/copy-catalog';
import { useId } from 'react';
import { type DailySeriesBucket, type VolumeUnit } from '../../lib/api-client';
import { formatIndonesianNumber, formatLiters, formatShortDay } from '../../lib/format';

interface HydrologicalChartProps {
  series: DailySeriesBucket[];
  preferredUnit?: VolumeUnit;
  title?: string;
  anomalyDates?: ReadonlySet<string>;
}

/**
 * Lightweight inline SVG Hydrological Waterline Chart (DESIGN.md):
 * - Solid #0F766E bars for `Catatan Langsung` (MEASURED)
 * - Diagonal-hatched #3B6E8C bars for `Perkiraan Harian` (ESTIMATED)
 * - Dashed #123B3A `Target harian` waterline reference
 * - Right-aligned Y-axis, anomaly ring highlight, and accessible collapsible data table.
 */
export function HydrologicalChart({
  series,
  preferredUnit = 'LITER',
  title = 'Pemakaian Air Harian',
  anomalyDates,
}: HydrologicalChartProps) {
  const patternId = useId();
  const hasAnyUsage = series.some((b) => Number(b.liters) > 0);

  if (series.length === 0 || !hasAnyUsage) {
    return (
      <div className="card-subtle" style={{ textAlign: 'center', padding: '28px 16px' }}>
        <p style={{ margin: 0, fontWeight: 600 }}>Belum ada pemakaian pada periode ini</p>
        <p className="card-desc" style={{ marginTop: 6 }}>
          Tambahkan minimal dua catatan meteran pada waktu berbeda agar grafik harian mulai
          tergambar.
        </p>
      </div>
    );
  }

  const values = series.map((b) => Number(b.liters) || 0);
  const targets = series
    .map((b) => (b.targetLiters !== null ? Number(b.targetLiters) : null))
    .filter((v): v is number => v !== null && Number.isFinite(v));

  const maxData = Math.max(...values, ...targets, 100);
  const yMax = Math.ceil((maxData * 1.18) / 50) * 50;

  const width = 680;
  const height = 248;
  const padTop = 24;
  const padBottom = 34;
  const padLeft = 10;
  const padRight = 62;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const stepX = plotW / Math.max(series.length, 1);
  const barW = Math.max(8, Math.min(28, stepX * 0.64));
  const yFor = (val: number) => padTop + plotH - (Math.min(val, yMax) / yMax) * plotH;

  const gridTicks = [0, 0.33, 0.66, 1].map((frac) => Math.round(yMax * frac));
  const labelStride = series.length > 16 ? Math.ceil(series.length / 8) : series.length > 9 ? 2 : 1;

  // Build target waterline path if any day has an effective-dated target
  const targetPoints = series
    .map((b, idx) => {
      if (b.targetLiters === null) return null;
      const val = Number(b.targetLiters);
      if (!Number.isFinite(val)) return null;
      const cx = padLeft + idx * stepX + stepX / 2;
      return { x: cx, y: yFor(val), val };
    })
    .filter((p): p is { x: number; y: number; val: number } => p !== null);

  const targetPath =
    targetPoints.length > 0
      ? targetPoints
          .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
          .join(' ')
      : null;

  const lastTargetPoint = targetPoints[targetPoints.length - 1] ?? null;

  const hasAnomalies = (anomalyDates?.size ?? 0) > 0;

  return (
    <div>
      <div className="chart-legend" role="group" aria-label="Keterangan grafik">
        <span className="legend-item">
          <span className="legend-swatch legend-swatch-measured" aria-hidden="true" />
          <span>{t('measurement.direct')}</span>
        </span>
        <span className="legend-item">
          <span className="legend-swatch legend-swatch-estimated" aria-hidden="true" />
          <span>{t('measurement.dailyEstimate')}</span>
        </span>
        {lastTargetPoint && (
          <span className="legend-item">
            <span className="legend-swatch-target" aria-hidden="true" />
            <span>Target harian ({formatLiters(lastTargetPoint.val, preferredUnit)})</span>
          </span>
        )}
        {hasAnomalies && (
          <span className="legend-item">
            <span className="legend-swatch-anomaly" aria-hidden="true" />
            <span>Pemakaian tidak biasa</span>
          </span>
        )}
      </div>

      <div className="chart-box">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label={`${title} untuk ${series.length} hari`}
          style={{
            width: '100%',
            height: 'auto',
            minWidth: series.length > 14 ? 460 : series.length > 7 ? 320 : 256,
            display: 'block',
          }}
        >
          <defs>
            <pattern
              id={patternId}
              width="7"
              height="7"
              patternUnits="userSpaceOnUse"
              patternTransform="rotate(45)"
            >
              <rect width="7" height="7" fill="#d7e7f0" />
              <line x1="0" y1="0" x2="0" y2="7" stroke="#3b6e8c" strokeWidth="3.2" />
            </pattern>
          </defs>

          {/* Horizontal hairline gridlines + right-aligned Y-axis labels */}
          {gridTicks.map((tick) => {
            const y = yFor(tick);
            return (
              <g key={tick}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke="var(--chart-grid)"
                  strokeWidth="1"
                />
                <text
                  x={width - padRight + 8}
                  y={y + 4}
                  fontSize="11"
                  fill="var(--text-secondary)"
                  className="tabular"
                >
                  {formatIndonesianNumber(tick)} L
                </text>
              </g>
            );
          })}

          {/* Daily bars: solid for Catatan Langsung, hatched for Perkiraan Harian */}
          {series.map((bucket, idx) => {
            const val = Number(bucket.liters) || 0;
            const cx = padLeft + idx * stepX + stepX / 2;
            const x = cx - barW / 2;
            const y = yFor(val);
            const h = Math.max(val > 0 ? 3 : 0, padTop + plotH - y);
            const isEstimated = bucket.measurementKind === 'ESTIMATED';
            const isAnomaly = anomalyDates?.has(bucket.date) ?? false;
            const label = bucket.measurementLabel ?? 'Belum ada data';

            return (
              <g key={bucket.date}>
                {val > 0 && (
                  <rect
                    x={x}
                    y={y}
                    width={barW}
                    height={h}
                    rx={Math.min(4, barW / 3)}
                    fill={isEstimated ? `url(#${patternId})` : 'var(--chart-measured)'}
                    stroke={isEstimated ? 'var(--chart-estimated)' : 'none'}
                    strokeWidth={isEstimated ? 1 : 0}
                  >
                    <title>
                      {`${formatShortDay(bucket.date)}: ${formatLiters(val, preferredUnit)} (${label}${isAnomaly ? ', pemakaian tidak biasa' : ''})`}
                    </title>
                  </rect>
                )}

                {isAnomaly && val > 0 && (
                  <circle
                    cx={cx}
                    cy={Math.max(padTop + 6, y - 8)}
                    r={4.5}
                    fill="var(--surface-elevated)"
                    stroke="var(--chart-anomaly)"
                    strokeWidth={2.5}
                  />
                )}

                {(idx % labelStride === 0 || idx === series.length - 1) && (
                  <text
                    x={cx}
                    y={height - 10}
                    textAnchor="middle"
                    fontSize="11"
                    fill="var(--text-secondary)"
                  >
                    {formatShortDay(bucket.date)}
                  </text>
                )}
              </g>
            );
          })}

          {/* Dashed Target Harian Waterline */}
          {targetPath && (
            <path
              d={targetPath}
              fill="none"
              stroke="var(--chart-target)"
              strokeWidth="2"
              strokeDasharray="6 4"
            />
          )}
        </svg>
      </div>

      {/* Screen-reader & keyboard accessible tabular view */}
      <details style={{ marginTop: 10 }}>
        <summary
          style={{
            cursor: 'pointer',
            fontSize: '0.875rem',
            fontWeight: 600,
            color: 'var(--brand-primary)',
          }}
        >
          Lihat angka harian dalam tabel
        </summary>
        <div className="table-wrap" style={{ marginTop: 10 }}>
          <table className="data-table">
            <thead>
              <tr>
                <th scope="col">Tanggal</th>
                <th scope="col" className="num-col">
                  Pemakaian
                </th>
                <th scope="col" className="num-col">
                  Target Harian
                </th>
                <th scope="col">Jenis Data</th>
                {hasAnomalies && <th scope="col">Status Pola</th>}
              </tr>
            </thead>
            <tbody>
              {series
                .filter((b) => Number(b.liters) > 0)
                .map((b) => {
                  const rowAnomaly = anomalyDates?.has(b.date) ?? false;
                  return (
                    <tr key={b.date}>
                      <td>{formatShortDay(b.date)}</td>
                      <td className="num-col">{formatLiters(b.liters, preferredUnit)}</td>
                      <td className="num-col">
                        {b.targetLiters ? formatLiters(b.targetLiters, preferredUnit) : '—'}
                      </td>
                      <td>{b.measurementLabel ?? '—'}</td>
                      {hasAnomalies && <td>{rowAnomaly ? 'Pemakaian tidak biasa' : 'Normal'}</td>}
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
