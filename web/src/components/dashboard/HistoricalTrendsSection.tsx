import { useEffect, useId, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowDownRight,
  ArrowLeftRight,
  ArrowUpRight,
  BarChart3,
  Loader2,
  TrendingUp,
} from 'lucide-react';
import { usePreferences } from '../../context/PreferencesContext';
import {
  cn,
  formatMoney,
  formatPercent,
  isPrivacyMasked,
} from '../../lib/format';
import type {
  CategoryComparison,
  CurrencyCode,
  DashboardTrends,
  DashboardTrendsWindow,
  MonthlyCashFlowPoint,
  NetWorthHistoryPoint,
} from '../../types/models';
import { Card, CardHeader } from '../ui/Card';
import { EmptyState } from '../ui/EmptyState';

export interface HistoricalTrendsSectionProps {
  trends: DashboardTrends | null;
  months: DashboardTrendsWindow;
  loading: boolean;
  onChangeMonths: (months: DashboardTrendsWindow) => void;
  onManageRates: () => void;
}

const SHORT_MONTHS = [
  'Ene',
  'Feb',
  'Mar',
  'Abr',
  'May',
  'Jun',
  'Jul',
  'Ago',
  'Sep',
  'Oct',
  'Nov',
  'Dic',
];

function parseYearMonth(ym: string): { year: number; month: number } | null {
  const m = /^(\d{4})-(\d{2})$/.exec(ym.trim());
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  if (!Number.isFinite(year) || month < 1 || month > 12) return null;
  return { year, month };
}

function formatShortMonth(ym: string, showYear = false): string {
  const parsed = parseYearMonth(ym);
  if (!parsed) return ym;
  const label = SHORT_MONTHS[parsed.month - 1] ?? ym;
  if (showYear) {
    return `${label} ${parsed.year}`;
  }
  return label;
}

function formatMonthYear(ym: string): string {
  const parsed = parseYearMonth(ym);
  if (!parsed) return ym;
  const label = SHORT_MONTHS[parsed.month - 1] ?? ym;
  return `${label} ${parsed.year}`;
}

function formatFullMonth(ym: string): string {
  const parsed = parseYearMonth(ym);
  if (!parsed) return ym;
  const d = new Date(parsed.year, parsed.month - 1, 1);
  const raw = new Intl.DateTimeFormat('es-UY', {
    month: 'long',
    year: 'numeric',
  }).format(d);
  return raw.charAt(0).toUpperCase() + raw.slice(1);
}

function formatCompactAxisValue(value: number): string {
  if (isPrivacyMasked()) return '•••';
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  if (abs >= 1_000_000) {
    return `${sign}${(abs / 1_000_000).toFixed(abs >= 10_000_000 ? 0 : 1)}M`;
  }
  if (abs >= 1_000) {
    return `${sign}${(abs / 1_000).toFixed(abs >= 100_000 ? 0 : 1)}k`;
  }
  return `${sign}${Math.round(abs)}`;
}

// =======================================================
// 1. CASH FLOW EVOLUTION (GROUPED BARS + SAVINGS LINE)
// =======================================================

function CashFlowEvolutionCard({
  points,
  baseCurrency,
}: {
  points: MonthlyCashFlowPoint[];
  baseCurrency: CurrencyCode;
}) {
  const [selectedIdx, setSelectedIdx] = useState<number>(
    Math.max(0, points.length - 1),
  );

  useEffect(() => {
    setSelectedIdx(Math.max(0, points.length - 1));
  }, [points.length]);

  const parsed = useMemo(
    () =>
      points.map((p) => ({
        ...p,
        incomeNum: Number(p.income) || 0,
        expensesNum: Number(p.expenses) || 0,
        savingsNum: Number(p.savings) || 0,
      })),
    [points],
  );

  const hasData = parsed.some(
    (p) => p.incomeNum !== 0 || p.expensesNum !== 0 || p.savingsNum !== 0,
  );

  const activeIndex = Math.min(selectedIdx, Math.max(0, parsed.length - 1));
  const active = parsed[activeIndex] ?? null;

  const chart = useMemo(() => {
    const width = 560;
    const height = 210;
    const padLeft = 44;
    const padRight = 14;
    const padTop = 16;
    const padBottom = 30;
    const plotW = width - padLeft - padRight;
    const plotH = height - padTop - padBottom;

    let minVal = 0;
    let maxVal = 0;
    for (const p of parsed) {
      maxVal = Math.max(maxVal, p.incomeNum, p.expensesNum, p.savingsNum);
      minVal = Math.min(minVal, p.savingsNum, 0);
    }
    if (maxVal === minVal) {
      maxVal = 100;
    } else {
      const span = maxVal - minVal;
      maxVal += span * 0.08;
      if (minVal < 0) minVal -= span * 0.08;
    }

    const toY = (v: number) =>
      padTop + ((maxVal - v) / (maxVal - minVal)) * plotH;
    const zeroY = toY(0);
    const n = Math.max(parsed.length, 1);
    const slotW = plotW / n;
    const barW = Math.max(6, Math.min(18, slotW * 0.28));
    const barGap = Math.max(2, Math.min(5, slotW * 0.06));

    const items = parsed.map((p, idx) => {
      const cx = padLeft + slotW * idx + slotW / 2;
      const incomeY = toY(Math.max(0, p.incomeNum));
      const expenseY = toY(Math.max(0, p.expensesNum));
      const savingsY = toY(p.savingsNum);

      return {
        idx,
        point: p,
        cx,
        slotX: padLeft + slotW * idx,
        slotW,
        incomeX: cx - barW - barGap / 2,
        incomeY,
        incomeH: Math.max(0, zeroY - incomeY),
        expenseX: cx + barGap / 2,
        expenseY,
        expenseH: Math.max(0, zeroY - expenseY),
        savingsY,
        label: formatShortMonth(p.month, false),
      };
    });

    const savingsPolyline = items
      .map((i) => `${i.cx.toFixed(1)},${i.savingsY.toFixed(1)}`)
      .join(' ');

    const ticks = [maxVal, minVal < 0 ? 0 : maxVal / 2, minVal];

    return {
      width,
      height,
      padLeft,
      padRight,
      padTop,
      padBottom,
      zeroY,
      barW,
      items,
      savingsPolyline,
      ticks,
      toY,
    };
  }, [parsed]);

  return (
    <Card className="lg:col-span-7">
      <CardHeader
        icon={BarChart3}
        iconClassName="h-4 w-4 text-blue-600 dark:text-blue-400"
        title="Ingresos vs Gastos vs Ahorro"
      />

      {!hasData || !active ? (
        <EmptyState
          icon={BarChart3}
          message="Sin movimientos registrados en el período"
          className="py-10"
        />
      ) : (
        <div className="space-y-3 p-4 sm:p-5">
          {/* Interactive top readout */}
          <div className="rounded-xl border border-gray-100 bg-gray-50/80 px-3 py-2.5 dark:border-gray-700/70 dark:bg-gray-900/40">
            <div className="flex h-6 items-center justify-between gap-2">
              <span className="truncate text-xs font-semibold text-gray-800 dark:text-gray-200">
                {formatFullMonth(active.month)}
              </span>
              {active.savingsRate !== null ? (
                <span
                  className={cn(
                    'shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums',
                    active.savingsRate >= 0
                      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300'
                      : 'bg-rose-50 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300',
                  )}
                >
                  {active.savingsRate >= 0 ? 'Ahorro ' : 'Déficit '}
                  {formatPercent(Math.abs(active.savingsRate), 1)}
                </span>
              ) : (
                <span className="shrink-0 whitespace-nowrap rounded-full bg-gray-100 px-2 py-0.5 text-[11px] font-medium text-gray-500 dark:bg-gray-700/70 dark:text-gray-400">
                  Sin ingresos
                </span>
              )}
            </div>

            <div className="mt-2 grid grid-cols-3 gap-2 text-xs">
              <div className="min-w-0">
                <div className="flex items-center gap-1 text-[11px] text-gray-500 dark:text-gray-400">
                  <span className="h-2 w-2 shrink-0 rounded-sm bg-emerald-500" />
                  <span className="truncate">Ingresos</span>
                </div>
                <div className="mt-0.5 truncate font-semibold text-emerald-600 tabular-nums dark:text-emerald-400">
                  {formatMoney(active.income, baseCurrency)}
                </div>
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1 text-[11px] text-gray-500 dark:text-gray-400">
                  <span className="h-2 w-2 shrink-0 rounded-sm bg-rose-500" />
                  <span className="truncate">Gastos</span>
                </div>
                <div className="mt-0.5 truncate font-semibold text-rose-600 tabular-nums dark:text-rose-400">
                  {formatMoney(active.expenses, baseCurrency)}
                </div>
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1 text-[11px] text-gray-500 dark:text-gray-400">
                  <span className="h-2 w-2 shrink-0 rounded-full bg-blue-600 dark:bg-blue-400" />
                  <span className="truncate">Ahorro</span>
                </div>
                <div
                  className={cn(
                    'mt-0.5 truncate font-semibold tabular-nums',
                    active.savingsNum >= 0
                      ? 'text-blue-600 dark:text-blue-400'
                      : 'text-rose-600 dark:text-rose-400',
                  )}
                >
                  {formatMoney(active.savings, baseCurrency)}
                </div>
              </div>
            </div>
          </div>

          {/* Pure SVG chart */}
          <div className="w-full overflow-hidden">
            <svg
              viewBox={`0 0 ${chart.width} ${chart.height}`}
              className="h-48 w-full select-none sm:h-52"
              role="img"
              aria-label="Evolución mensual de ingresos, gastos y ahorro"
            >
              {/* Horizontal grid lines */}
              {chart.ticks.map((tickVal, idx) => {
                const y = chart.toY(tickVal);
                const isZero = Math.abs(tickVal) < 0.001;
                return (
                  <g key={idx}>
                    <line
                      x1={chart.padLeft}
                      y1={y}
                      x2={chart.width - chart.padRight}
                      y2={y}
                      strokeWidth={isZero ? 1.25 : 1}
                      strokeDasharray={isZero ? undefined : '3 3'}
                      className={
                        isZero
                          ? 'stroke-gray-300 dark:stroke-gray-600'
                          : 'stroke-gray-200 dark:stroke-gray-700/80'
                      }
                    />
                    <text
                      x={chart.padLeft - 6}
                      y={y + 3.5}
                      textAnchor="end"
                      className="fill-gray-400 text-[10px] tabular-nums dark:fill-gray-500"
                    >
                      {formatCompactAxisValue(tickVal)}
                    </text>
                  </g>
                );
              })}

              {/* Highlight band for active month */}
              {chart.items[activeIndex] && (
                <rect
                  x={chart.items[activeIndex].slotX + 2}
                  y={chart.padTop}
                  width={Math.max(chart.items[activeIndex].slotW - 4, 8)}
                  height={chart.height - chart.padTop - chart.padBottom}
                  rx={6}
                  className="fill-blue-500/10 dark:fill-blue-400/15"
                />
              )}

              {/* Grouped bars */}
              {chart.items.map((item) => {
                const isSelected = item.idx === activeIndex;
                return (
                  <g key={item.point.month}>
                    <rect
                      x={item.incomeX}
                      y={item.incomeY}
                      width={chart.barW}
                      height={Math.max(item.incomeH, item.point.incomeNum > 0 ? 2 : 0)}
                      rx={3}
                      className={cn(
                        'transition-opacity duration-150',
                        isSelected
                          ? 'fill-emerald-500'
                          : 'fill-emerald-500/75 dark:fill-emerald-400/70',
                      )}
                    />
                    <rect
                      x={item.expenseX}
                      y={item.expenseY}
                      width={chart.barW}
                      height={Math.max(item.expenseH, item.point.expensesNum > 0 ? 2 : 0)}
                      rx={3}
                      className={cn(
                        'transition-opacity duration-150',
                        isSelected
                          ? 'fill-rose-500'
                          : 'fill-rose-500/75 dark:fill-rose-400/70',
                      )}
                    />
                  </g>
                );
              })}

              {/* Savings trend polyline */}
              {chart.items.length > 1 && (
                <polyline
                  fill="none"
                  points={chart.savingsPolyline}
                  strokeWidth={2.25}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="stroke-blue-600 dark:stroke-blue-400"
                />
              )}

              {/* Savings dots & X labels */}
              {chart.items.map((item) => {
                const isSelected = item.idx === activeIndex;
                return (
                  <g key={`dot-${item.point.month}`}>
                    <circle
                      cx={item.cx}
                      cy={item.savingsY}
                      r={isSelected ? 4.5 : 3}
                      className={cn(
                        'stroke-white stroke-[1.75] dark:stroke-gray-800',
                        item.point.savingsNum >= 0
                          ? 'fill-blue-600 dark:fill-blue-400'
                          : 'fill-rose-600 dark:fill-rose-400',
                      )}
                    />
                    <text
                      x={item.cx}
                      y={chart.height - 8}
                      textAnchor="middle"
                      className={cn(
                        'text-[10px]',
                        isSelected
                          ? 'fill-gray-900 font-semibold dark:fill-white'
                          : 'fill-gray-500 dark:fill-gray-400',
                      )}
                    >
                      {item.label}
                    </text>

                    {/* Full-column interactive hit target */}
                    <rect
                      x={item.slotX}
                      y={chart.padTop}
                      width={item.slotW}
                      height={chart.height - chart.padTop}
                      fill="transparent"
                      className="cursor-pointer"
                      onMouseEnter={() => setSelectedIdx(item.idx)}
                      onClick={() => setSelectedIdx(item.idx)}
                    />
                  </g>
                );
              })}
            </svg>
          </div>
        </div>
      )}
    </Card>
  );
}

// =======================================================
// 2. NET WORTH HISTORY (AREA + LINE CHART)
// =======================================================

function NetWorthHistoryCard({
  points,
  baseCurrency,
  onManageRates,
}: {
  points: NetWorthHistoryPoint[];
  baseCurrency: CurrencyCode;
  onManageRates: () => void;
}) {
  const gradientId = useId();
  const [selectedIdx, setSelectedIdx] = useState<number>(
    Math.max(0, points.length - 1),
  );

  useEffect(() => {
    setSelectedIdx(Math.max(0, points.length - 1));
  }, [points.length]);

  const parsed = useMemo(
    () =>
      points.map((p) => ({
        ...p,
        assetsNum: Number(p.assets) || 0,
        liabilitiesNum: Number(p.liabilities) || 0,
        netWorthNum: Number(p.netWorth) || 0,
      })),
    [points],
  );

  const activeIndex = Math.min(selectedIdx, Math.max(0, parsed.length - 1));
  const active = parsed[activeIndex] ?? null;

  const chart = useMemo(() => {
    const width = 460;
    const height = 210;
    const padLeft = 46;
    const padRight = 14;
    const padTop = 18;
    const padBottom = 30;
    const plotW = width - padLeft - padRight;
    const plotH = height - padTop - padBottom;

    if (parsed.length === 0) {
      return null;
    }

    let rawMin = parsed[0].netWorthNum;
    let rawMax = parsed[0].netWorthNum;
    for (const p of parsed) {
      rawMin = Math.min(rawMin, p.netWorthNum);
      rawMax = Math.max(rawMax, p.netWorthNum);
    }

    let minVal = rawMin;
    let maxVal = rawMax;
    if (minVal === maxVal) {
      const pad = Math.max(Math.abs(minVal) * 0.15, 100);
      minVal -= pad;
      maxVal += pad;
    } else {
      const span = maxVal - minVal;
      minVal -= span * 0.12;
      maxVal += span * 0.12;
    }

    const toY = (v: number) =>
      padTop + ((maxVal - v) / (maxVal - minVal)) * plotH;

    const count = parsed.length;
    const stepX = count > 1 ? plotW / (count - 1) : 0;

    const coords = parsed.map((p, idx) => {
      const x = count > 1 ? padLeft + stepX * idx : padLeft + plotW / 2;
      const y = toY(p.netWorthNum);
      return {
        idx,
        point: p,
        x,
        y,
        hitX: count > 1 ? x - stepX / 2 : padLeft,
        hitW: count > 1 ? stepX : plotW,
        label: formatShortMonth(p.month),
      };
    });

    const linePath = coords
      .map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
      .join(' ');
    const baselineY = padTop + plotH;
    const areaPath =
      coords.length > 1
        ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${baselineY.toFixed(1)} L ${coords[0].x.toFixed(1)} ${baselineY.toFixed(1)} Z`
        : '';

    const hasZeroCrossing = minVal < 0 && maxVal > 0;

    return {
      width,
      height,
      padLeft,
      padRight,
      padTop,
      padBottom,
      baselineY,
      rawMin,
      rawMax,
      minVal,
      maxVal,
      hasZeroCrossing,
      zeroY: toY(0),
      coords,
      linePath,
      areaPath,
      toY,
    };
  }, [parsed]);

  const anyPartial = parsed.some((p) => p.conversionStatus === 'partial');

  return (
    <Card className="lg:col-span-5">
      <CardHeader
        icon={Activity}
        iconClassName="h-4 w-4 text-emerald-600 dark:text-emerald-400"
        title="Patrimonio neto"
        action={
          anyPartial ? (
            <button
              type="button"
              onClick={onManageRates}
              title="Alguno de los meses tiene cuentas sin cotización"
              className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-medium text-amber-700 hover:bg-amber-100 dark:border-amber-800/50 dark:bg-amber-900/30 dark:text-amber-300"
            >
              <AlertTriangle className="h-3 w-3" />
              <span>Parcial</span>
            </button>
          ) : undefined
        }
      />

      {!chart || !active ? (
        <EmptyState
          icon={Activity}
          message="Sin datos históricos de patrimonio"
          className="py-10"
        />
      ) : (
        <div className="space-y-3 p-4 sm:p-5">
          {/* Interactive readout */}
          <div className="rounded-xl border border-gray-100 bg-gray-50/80 px-3 py-2.5 dark:border-gray-700/70 dark:bg-gray-900/40">
            <div className="flex h-5 items-center justify-between gap-2">
              <span className="truncate text-xs font-semibold text-gray-800 dark:text-gray-200">
                {formatFullMonth(active.month)}
              </span>
              {active.conversionStatus === 'partial' && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-medium text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
                  <AlertTriangle className="h-2.5 w-2.5" />
                  Parcial
                </span>
              )}
            </div>
            <div className="mt-1 text-base font-bold text-gray-900 tabular-nums dark:text-white">
              {formatMoney(active.netWorth, baseCurrency)}
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] tabular-nums">
              <span className="text-emerald-600 dark:text-emerald-400">
                Activos: <strong>{formatMoney(active.assets, baseCurrency)}</strong>
              </span>
              <span className="text-rose-600 dark:text-rose-400">
                Pasivos:{' '}
                <strong>{formatMoney(active.liabilities, baseCurrency)}</strong>
              </span>
            </div>
          </div>

          {/* Pure SVG Area + Line chart */}
          <div className="w-full overflow-hidden">
            <svg
              viewBox={`0 0 ${chart.width} ${chart.height}`}
              className="h-48 w-full select-none sm:h-52"
              role="img"
              aria-label="Evolución del patrimonio neto"
            >
              <defs>
                <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#10b981" stopOpacity="0.28" />
                  <stop offset="100%" stopColor="#10b981" stopOpacity="0.02" />
                </linearGradient>
              </defs>

              {/* Max & Min reference lines */}
              {[
                { label: formatCompactAxisValue(chart.rawMax), y: chart.toY(chart.rawMax) },
                { label: formatCompactAxisValue(chart.rawMin), y: chart.toY(chart.rawMin) },
              ].map((ref, idx) => (
                <g key={idx}>
                  <line
                    x1={chart.padLeft}
                    y1={ref.y}
                    x2={chart.width - chart.padRight}
                    y2={ref.y}
                    strokeDasharray="3 3"
                    strokeWidth={1}
                    className="stroke-gray-200 dark:stroke-gray-700/80"
                  />
                  <text
                    x={chart.padLeft - 6}
                    y={ref.y + 3.5}
                    textAnchor="end"
                    className="fill-gray-400 text-[10px] tabular-nums dark:fill-gray-500"
                  >
                    {ref.label}
                  </text>
                </g>
              ))}

              {/* Zero reference line if crossing */}
              {chart.hasZeroCrossing && (
                <line
                  x1={chart.padLeft}
                  y1={chart.zeroY}
                  x2={chart.width - chart.padRight}
                  y2={chart.zeroY}
                  strokeWidth={1.2}
                  className="stroke-gray-300 dark:stroke-gray-600"
                />
              )}

              {/* Area fill */}
              {chart.areaPath && (
                <path d={chart.areaPath} fill={`url(#${gradientId})`} />
              )}

              {/* Active vertical guide */}
              {chart.coords[activeIndex] && (
                <line
                  x1={chart.coords[activeIndex].x}
                  y1={chart.padTop}
                  x2={chart.coords[activeIndex].x}
                  y2={chart.baselineY}
                  strokeDasharray="3 3"
                  strokeWidth={1.25}
                  className="stroke-emerald-500/60 dark:stroke-emerald-400/60"
                />
              )}

              {/* Trend line */}
              {chart.coords.length > 1 && (
                <path
                  d={chart.linePath}
                  fill="none"
                  strokeWidth={2.5}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="stroke-emerald-600 dark:stroke-emerald-400"
                />
              )}

              {/* Points, labels & interactive hit targets */}
              {chart.coords.map((c) => {
                const isSelected = c.idx === activeIndex;
                const hideLabel =
                  chart.coords.length > 8 &&
                  c.idx % 2 === 1 &&
                  c.idx !== chart.coords.length - 1 &&
                  !isSelected;
                return (
                  <g key={c.point.month}>
                    <circle
                      cx={c.x}
                      cy={c.y}
                      r={isSelected ? 5 : 3.2}
                      className={cn(
                        'stroke-white stroke-[2] dark:stroke-gray-800',
                        c.point.conversionStatus === 'partial'
                          ? 'fill-amber-500'
                          : 'fill-emerald-600 dark:fill-emerald-400',
                      )}
                    />
                    {!hideLabel && (
                      <text
                        x={c.x}
                        y={chart.height - 8}
                        textAnchor="middle"
                        className={cn(
                          'text-[10px]',
                          isSelected
                            ? 'fill-gray-900 font-semibold dark:fill-white'
                            : 'fill-gray-500 dark:fill-gray-400',
                        )}
                      >
                        {c.label}
                      </text>
                    )}
                    <rect
                      x={Math.max(chart.padLeft, c.hitX)}
                      y={chart.padTop}
                      width={Math.max(c.hitW, 12)}
                      height={chart.height - chart.padTop}
                      fill="transparent"
                      className="cursor-pointer"
                      onMouseEnter={() => setSelectedIdx(c.idx)}
                      onClick={() => setSelectedIdx(c.idx)}
                    />
                  </g>
                );
              })}
            </svg>
          </div>
        </div>
      )}
    </Card>
  );
}

// =======================================================
// 3. CATEGORY COMPARISON (CURRENT VS PREVIOUS MONTH)
// =======================================================

function CategoryComparisonCard({
  comparison,
  baseCurrency,
}: {
  comparison: CategoryComparison;
  baseCurrency: CurrencyCode;
}) {
  const [showAll, setShowAll] = useState(false);

  const items = useMemo(() => {
    const mapped = comparison.categories
      .map((c) => ({
        ...c,
        currentNum: Math.max(0, Number(c.currentAmount) || 0),
        previousNum: Math.max(0, Number(c.previousAmount) || 0),
        deltaNum: Number(c.deltaAmount) || 0,
      }))
      .filter((c) => c.currentNum > 0 || c.previousNum > 0);
    return mapped;
  }, [comparison.categories]);

  const maxAmount = useMemo(
    () =>
      items.reduce(
        (acc, item) => Math.max(acc, item.currentNum, item.previousNum),
        1,
      ),
    [items],
  );

  const visible = showAll ? items : items.slice(0, 7);
  const currentLabel = formatMonthYear(comparison.currentMonth);
  const previousLabel = formatMonthYear(comparison.previousMonth);

  return (
    <Card>
      <CardHeader
        icon={ArrowLeftRight}
        iconClassName="h-4 w-4 text-violet-600 dark:text-violet-400"
        title="Comparativa por categoría"
        action={
          <div className="flex shrink-0 items-center gap-2.5 whitespace-nowrap text-[11px] text-gray-500 dark:text-gray-400">
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-gray-300 dark:bg-gray-500" />
              <span>{previousLabel}</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-blue-600 dark:bg-blue-400" />
              <span>{currentLabel}</span>
            </span>
          </div>
        }
      />

      {items.length === 0 ? (
        <EmptyState
          icon={ArrowLeftRight}
          message="Sin gastos para comparar entre los últimos dos meses"
          className="py-10"
        />
      ) : (
        <div className="divide-y divide-gray-100 dark:divide-gray-700/70">
          {visible.map((item) => {
            const currentPct =
              item.currentNum > 0
                ? Math.max((item.currentNum / maxAmount) * 100, 2)
                : 0;
            const previousPct =
              item.previousNum > 0
                ? Math.max((item.previousNum / maxAmount) * 100, 2)
                : 0;

            const isIncrease = item.deltaNum > 0.005;
            const isDecrease = item.deltaNum < -0.005;

            let badgeText = '0%';
            if (item.deltaPercentage !== null && Number.isFinite(item.deltaPercentage)) {
              const rounded = Math.round(item.deltaPercentage);
              badgeText = `${rounded > 0 ? '+' : ''}${rounded}%`;
            } else if (isIncrease && item.previousNum === 0) {
              badgeText = 'Nuevo';
            }

            return (
              <div
                key={item.categoryId ?? `uncat-${item.categoryName}`}
                className="space-y-2 px-4 py-3 sm:px-5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-xs font-semibold text-gray-900 dark:text-white sm:text-sm">
                    {item.categoryName}
                  </span>

                  <span
                    className={cn(
                      'inline-flex shrink-0 items-center gap-0.5 rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums',
                      isIncrease
                        ? 'bg-rose-50 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300'
                        : isDecrease
                          ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300'
                          : 'bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300',
                    )}
                  >
                    {isIncrease && <ArrowUpRight className="h-3 w-3" />}
                    {isDecrease && <ArrowDownRight className="h-3 w-3" />}
                    <span>{badgeText}</span>
                  </span>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center gap-2.5">
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-700/80">
                      <div
                        className="h-full rounded-full bg-gray-300 transition-all duration-300 dark:bg-gray-500"
                        style={{ width: `${Math.min(previousPct, 100)}%` }}
                      />
                    </div>
                    <span className="w-24 shrink-0 text-right text-[11px] text-gray-500 tabular-nums dark:text-gray-400">
                      {formatMoney(item.previousAmount, baseCurrency)}
                    </span>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-700/80">
                      <div
                        className="h-full rounded-full bg-blue-600 transition-all duration-300 dark:bg-blue-400"
                        style={{ width: `${Math.min(currentPct, 100)}%` }}
                      />
                    </div>
                    <span className="w-24 shrink-0 text-right text-xs font-semibold text-gray-900 tabular-nums dark:text-white">
                      {formatMoney(item.currentAmount, baseCurrency)}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}

          {items.length > 7 && (
            <div className="px-4 py-2.5 text-center">
              <button
                type="button"
                onClick={() => setShowAll((s) => !s)}
                className="text-xs font-medium text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
              >
                {showAll
                  ? 'Mostrar menos categorías'
                  : `Ver todas las categorías (${items.length})`}
              </button>
            </div>
          )}
        </div>
      )}
    </Card>
  );
}

// =======================================================
// MAIN HISTORICAL TRENDS SECTION
// =======================================================

export function HistoricalTrendsSection({
  trends,
  months,
  loading,
  onChangeMonths,
  onManageRates,
}: HistoricalTrendsSectionProps) {
  const { privacyMode } = usePreferences();
  void privacyMode;

  return (
    <section className="space-y-4" aria-label="Evolución histórica">
      <div className="flex items-center justify-between gap-2 pt-1">
        <div className="flex items-center gap-2">
          <TrendingUp className="h-4 w-4 text-blue-600 dark:text-blue-400" />
          <h2 className="text-sm font-semibold text-gray-900 dark:text-white">
            Evolución histórica
          </h2>
          {loading && trends && (
            <Loader2
              className="h-3.5 w-3.5 animate-spin text-gray-400"
              aria-label="Actualizando evolución"
            />
          )}
        </div>

        <div
          role="group"
          aria-label="Ventana de meses"
          className="inline-flex rounded-xl border border-gray-200 bg-white p-0.5 shadow-sm dark:border-gray-700 dark:bg-gray-800"
        >
          {([6, 12] as const).map((option) => {
            const active = months === option;
            return (
              <button
                key={option}
                type="button"
                onClick={() => onChangeMonths(option)}
                aria-pressed={active}
                className={cn(
                  'rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors',
                  active
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-gray-600 hover:text-gray-900 dark:text-gray-300 dark:hover:text-white',
                )}
              >
                {option === 6 ? '6 meses' : '1 año'}
              </button>
            );
          })}
        </div>
      </div>

      {loading && !trends ? (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="h-72 animate-pulse rounded-xl border border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-800 lg:col-span-7" />
            <div className="h-72 animate-pulse rounded-xl border border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-800 lg:col-span-5" />
          </div>
          <div className="h-48 animate-pulse rounded-xl border border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-800" />
        </div>
      ) : trends ? (
        <>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <CashFlowEvolutionCard
              points={trends.monthlyCashFlow}
              baseCurrency={trends.baseCurrencyCode}
            />
            <NetWorthHistoryCard
              points={trends.netWorthHistory}
              baseCurrency={trends.baseCurrencyCode}
              onManageRates={onManageRates}
            />
          </div>

          <CategoryComparisonCard
            comparison={trends.categoryComparison}
            baseCurrency={trends.baseCurrencyCode}
          />
        </>
      ) : null}
    </section>
  );
}
