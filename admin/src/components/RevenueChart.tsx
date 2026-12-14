import React, { useMemo, useState } from 'react';
import { BarChart3, Table2 } from 'lucide-react';
import { formatBhd } from '../data/seed';
import { AdminLanguage, RevenueDayPoint } from '../types';

interface RevenueChartProps {
  data: RevenueDayPoint[];
  title: string;
  subtitle: string;
  language: AdminLanguage;
}

export const RevenueChart: React.FC<RevenueChartProps> = ({
  data,
  title,
  subtitle,
  language,
}) => {
  const [range, setRange] = useState<'7d' | '14d'>('14d');
  const [viewMode, setViewMode] = useState<'chart' | 'table'>('chart');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const visibleData = useMemo(
    () => (range === '7d' ? data.slice(-7) : data),
    [data, range],
  );

  const maxRev = useMemo(
    () => Math.max(...visibleData.map((d) => d.revenueBhd), 100),
    [visibleData],
  );
  const maxY = Math.ceil((maxRev * 1.15) / 200) * 200;

  const width = 640;
  const height = 220;
  const padLeft = 56;
  const padRight = 18;
  const padTop = 18;
  const padBottom = 32;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const points = visibleData.map((point, idx) => {
    const x =
      visibleData.length <= 1
        ? padLeft + plotW / 2
        : padLeft + (idx / (visibleData.length - 1)) * plotW;
    const y = padTop + plotH - (point.revenueBhd / maxY) * plotH;
    return { x, y, point };
  });

  const polylinePoints = points.map((p) => `${p.x},${p.y}`).join(' ');
  const areaPath =
    points.length > 0
      ? `M ${points[0].x},${padTop + plotH} ` +
        points.map((p) => `L ${p.x},${p.y}`).join(' ') +
        ` L ${points[points.length - 1].x},${padTop + plotH} Z`
      : '';

  const activePoint =
    hoveredIdx !== null && points[hoveredIdx]
      ? points[hoveredIdx]
      : points[points.length - 1];

  return (
    <section className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-xs sm:p-5 dark:border-[#273552] dark:bg-[#151E32]">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold text-[#0F172A] dark:text-white">
            {title}
          </h2>
          <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
            {subtitle}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-0.5 text-xs font-semibold dark:border-[#273552] dark:bg-[#1E2A45]">
            {(['7d', '14d'] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => {
                  setRange(r);
                  setHoveredIdx(null);
                }}
                className={`cursor-pointer rounded-lg px-2.5 py-1 uppercase transition ${
                  range === r
                    ? 'bg-[#9E1B2A] text-white'
                    : 'text-[#64748B] hover:text-[#0F172A] dark:text-[#94A3B8] dark:hover:text-white'
                }`}
              >
                {r}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() =>
              setViewMode((m) => (m === 'chart' ? 'table' : 'chart'))
            }
            aria-label={
              viewMode === 'chart' ? 'Show data table' : 'Show chart view'
            }
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:text-[#0F172A] dark:border-[#273552] dark:bg-[#1E2A45] dark:text-[#CBD5E1]"
          >
            {viewMode === 'chart' ? (
              <Table2 className="h-4 w-4" />
            ) : (
              <BarChart3 className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>

      {/* Summary Highlight Strip */}
      {activePoint ? (
        <div className="mb-3 flex flex-wrap items-center gap-4 rounded-xl bg-[#FAFAFC] px-3.5 py-2 text-xs dark:bg-[#1E2A45]">
          <span className="font-semibold text-[#64748B] dark:text-[#94A3B8]">
            {activePoint.point.dateLabel}
          </span>
          <span className="tabular-nums font-bold text-[#9E1B2A] dark:text-[#FF8FA3]">
            {formatBhd(activePoint.point.revenueBhd)}
          </span>
          <span className="tabular-nums font-semibold text-[#0284C7] dark:text-[#38BDF8]">
            {activePoint.point.ordersCount}{' '}
            {language === 'ar' ? 'طلبات' : 'orders'}
          </span>
        </div>
      ) : null}

      {viewMode === 'table' ? (
        <div className="max-h-60 overflow-x-auto overflow-y-auto rounded-xl border border-[#E2E8F0] dark:border-[#273552]">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F8FAFC] text-[#64748B] dark:bg-[#1E2A45] dark:text-[#94A3B8]">
              <tr>
                <th className="px-3 py-2 font-semibold">Date</th>
                <th className="px-3 py-2 font-semibold">Revenue</th>
                <th className="px-3 py-2 font-semibold">Orders</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#273552]">
              {visibleData.map((row) => (
                <tr key={row.dateLabel}>
                  <td className="px-3 py-2 font-medium">{row.dateLabel}</td>
                  <td className="tabular-nums px-3 py-2 font-bold text-[#9E1B2A] dark:text-[#FF8FA3]">
                    {formatBhd(row.revenueBhd)}
                  </td>
                  <td className="tabular-nums px-3 py-2">{row.ordersCount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="w-full">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            role="img"
            aria-label={title}
            className="h-48 w-full sm:h-56"
          >
            <defs>
              <linearGradient id="anoshRevGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#D62839" stopOpacity="0.28" />
                <stop offset="100%" stopColor="#D62839" stopOpacity="0.02" />
              </linearGradient>
            </defs>

            {/* Horizontal Grid Lines + Y Labels */}
            {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
              const yPos = padTop + plotH - frac * plotH;
              const val = Math.round(frac * maxY);
              return (
                <g key={frac}>
                  <line
                    x1={padLeft}
                    y1={yPos}
                    x2={width - padRight}
                    y2={yPos}
                    stroke="#E2E8F0"
                    strokeDasharray="4 4"
                    className="dark:stroke-[#273552]"
                  />
                  <text
                    x={padLeft - 8}
                    y={yPos + 4}
                    textAnchor="end"
                    fontSize="10"
                    fill="#64748B"
                    className="tabular-nums"
                  >
                    {val}
                  </text>
                </g>
              );
            })}

            {/* Area Fill */}
            <path d={areaPath} fill="url(#anoshRevGrad)" />

            {/* Orders Volume Mini Bars */}
            {points.map(({ x, point }) => {
              const barH = Math.max(
                4,
                (point.ordersCount / 40) * (plotH * 0.42),
              );
              return (
                <rect
                  key={`bar-${point.dateLabel}`}
                  x={x - 5}
                  y={padTop + plotH - barH}
                  width={10}
                  height={barH}
                  rx={3}
                  fill="#0284C7"
                  fillOpacity={0.22}
                />
              );
            })}

            {/* Primary Revenue Line */}
            <polyline
              fill="none"
              stroke="#9E1B2A"
              strokeWidth="2.75"
              strokeLinecap="round"
              strokeLinejoin="round"
              points={polylinePoints}
            />

            {/* Data Points & X Labels */}
            {points.map(({ x, y, point }, idx) => {
              const isSelected = activePoint?.point.dateLabel === point.dateLabel;
              return (
                <g key={point.dateLabel}>
                  <text
                    x={x}
                    y={height - 10}
                    textAnchor="middle"
                    fontSize="10"
                    fill="#64748B"
                    className="tabular-nums"
                  >
                    {point.shortLabel}
                  </text>

                  <circle
                    cx={x}
                    cy={y}
                    r={isSelected ? 5.5 : 3.5}
                    fill={isSelected ? '#0284C7' : '#D62839'}
                    stroke="#FFFFFF"
                    strokeWidth="2"
                  />

                  <rect
                    x={x - 14}
                    y={padTop}
                    width={28}
                    height={plotH + 20}
                    fill="transparent"
                    className="cursor-pointer"
                    onMouseEnter={() => setHoveredIdx(idx)}
                    onClick={() => setHoveredIdx(idx)}
                  />
                </g>
              );
            })}
          </svg>
        </div>
      )}
    </section>
  );
};
