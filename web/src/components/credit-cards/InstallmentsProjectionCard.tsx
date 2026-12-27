import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CalendarClock, Loader2 } from 'lucide-react';
import { usePreferences } from '../../context/PreferencesContext';
import { api } from '../../lib/api';
import { cn, formatMoney, isPrivacyMasked } from '../../lib/format';
import type { InstallmentsProjection } from '../../types/models';
import { Badge } from '../ui/Badge';
import { Card, CardHeader } from '../ui/Card';
import { EmptyState } from '../ui/EmptyState';
import { ErrorAlert } from '../ui/ErrorAlert';

export interface InstallmentsProjectionCardProps {
  refreshKey: number;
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

function formatShortMonth(ym: string): string {
  const parsed = parseYearMonth(ym);
  if (!parsed) return ym;
  return SHORT_MONTHS[parsed.month - 1] ?? ym;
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

export function InstallmentsProjectionCard({
  refreshKey,
}: InstallmentsProjectionCardProps) {
  const { privacyMode } = usePreferences();
  void privacyMode;

  const [months, setMonths] = useState<6 | 12>(6);
  const [projection, setProjection] = useState<InstallmentsProjection | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedIdx, setSelectedIdx] = useState(0);

  const loadProjection = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.getInstallmentsProjection(months);
      setProjection(data);
      const firstActiveIdx = data.months.findIndex(
        (m) => m.installmentsCount > 0,
      );
      setSelectedIdx(firstActiveIdx >= 0 ? firstActiveIdx : 0);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudo cargar la proyección de cuotas.',
      );
    } finally {
      setLoading(false);
    }
  }, [months]);

  useEffect(() => {
    void loadProjection();
  }, [loadProjection, refreshKey]);

  const parsedMonths = useMemo(
    () =>
      (projection?.months ?? []).map((m) => ({
        ...m,
        totalNum: Math.max(0, Number(m.totalBase) || 0),
      })),
    [projection],
  );

  const activeIndex = Math.min(selectedIdx, Math.max(0, parsedMonths.length - 1));
  const active = parsedMonths[activeIndex] ?? null;

  const chart = useMemo(() => {
    const width = 560;
    const height = 200;
    const padLeft = 46;
    const padRight = 14;
    const padTop = 16;
    const padBottom = 30;
    const plotW = width - padLeft - padRight;
    const plotH = height - padTop - padBottom;

    let maxVal = 0;
    for (const m of parsedMonths) {
      maxVal = Math.max(maxVal, m.totalNum);
    }
    if (maxVal <= 0) {
      maxVal = 100;
    } else {
      maxVal *= 1.1;
    }

    const toY = (v: number) => padTop + ((maxVal - v) / maxVal) * plotH;
    const baselineY = padTop + plotH;
    const n = Math.max(parsedMonths.length, 1);
    const slotW = plotW / n;
    const barW = Math.max(12, Math.min(36, slotW * 0.56));

    const items = parsedMonths.map((m, idx) => {
      const cx = padLeft + slotW * idx + slotW / 2;
      const y = toY(m.totalNum);
      return {
        idx,
        point: m,
        cx,
        slotX: padLeft + slotW * idx,
        slotW,
        barX: cx - barW / 2,
        barY: y,
        barH: Math.max(0, baselineY - y),
        label: formatShortMonth(m.month),
      };
    });

    const ticks = [maxVal, maxVal / 2, 0];

    return {
      width,
      height,
      padLeft,
      padRight,
      padTop,
      padBottom,
      baselineY,
      barW,
      items,
      ticks,
      toY,
    };
  }, [parsedMonths]);

  const isEmpty =
    projection !== null &&
    projection.totalCommittedBase === '0.00' &&
    !projection.hasUnconverted;

  return (
    <Card>
      <CardHeader
        icon={CalendarClock}
        iconClassName="h-4 w-4 text-blue-600 dark:text-blue-400"
        title="Proyección de cuotas"
        action={
          <div className="flex items-center gap-2">
            {loading && projection && (
              <Loader2
                className="h-3.5 w-3.5 animate-spin text-gray-400"
                aria-label="Actualizando proyección"
              />
            )}
            <div
              role="group"
              aria-label="Ventana de proyección"
              className="inline-flex rounded-xl border border-gray-200 bg-white p-0.5 shadow-sm dark:border-gray-700 dark:bg-gray-800"
            >
              {([6, 12] as const).map((option) => {
                const isActive = months === option;
                return (
                  <button
                    key={option}
                    type="button"
                    onClick={() => setMonths(option)}
                    aria-pressed={isActive}
                    className={cn(
                      'rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors',
                      isActive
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
        }
      />

      {error ? (
        <div className="p-4">
          <ErrorAlert
            message={error}
            onRetry={() => {
              void loadProjection();
            }}
          />
        </div>
      ) : loading && !projection ? (
        <div className="space-y-3 p-4 sm:p-5">
          <div className="h-16 animate-pulse rounded-xl bg-gray-100 dark:bg-gray-700" />
          <div className="h-44 animate-pulse rounded-xl bg-gray-100 dark:bg-gray-700" />
        </div>
      ) : isEmpty || !projection || !active ? (
        <EmptyState
          icon={CalendarClock}
          message="Sin cuotas futuras comprometidas en este período"
          className="py-10"
        />
      ) : (
        <div className="space-y-3.5 p-4 sm:p-5">
          {/* Top summary & selected month readout */}
          <div className="rounded-xl border border-gray-100 bg-gray-50/80 px-3 py-2.5 dark:border-gray-700/70 dark:bg-gray-900/40">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-200/70 pb-2 dark:border-gray-700/70">
              <div className="flex items-center gap-1.5 text-xs text-gray-600 dark:text-gray-300">
                <span>
                  Comprometido ({months === 6 ? '6 meses' : '1 año'}):
                </span>
                <strong className="font-bold text-gray-900 tabular-nums dark:text-white">
                  {formatMoney(
                    projection.totalCommittedBase,
                    projection.baseCurrencyCode,
                  )}
                </strong>
              </div>
              {projection.hasUnconverted && (
                <span
                  title="Algunas tarjetas en moneda extranjera no tienen cotización"
                  className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-medium text-amber-800 dark:bg-amber-900/40 dark:text-amber-300"
                >
                  <AlertTriangle className="h-2.5 w-2.5" />
                  <span>Parcial</span>
                </span>
              )}
            </div>

            <div className="mt-2 flex flex-wrap items-baseline justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-gray-800 dark:text-gray-200">
                  {formatFullMonth(active.month)}
                </span>
                <Badge variant="info">
                  {active.installmentsCount}{' '}
                  {active.installmentsCount === 1 ? 'cuota' : 'cuotas'}
                </Badge>
              </div>
              <span className="text-base font-bold text-blue-600 tabular-nums dark:text-blue-400">
                {formatMoney(active.totalBase, projection.baseCurrencyCode)}
              </span>
            </div>
          </div>

          {/* Pure SVG Vertical Bar Chart */}
          <div className="w-full overflow-hidden">
            <svg
              viewBox={`0 0 ${chart.width} ${chart.height}`}
              className="h-44 w-full select-none sm:h-48"
              role="img"
              aria-label="Proyección mensual de cuotas futuras de tarjetas"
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

              {/* Bars, X labels & interactive hit targets */}
              {chart.items.map((item) => {
                const isSelected = item.idx === activeIndex;
                return (
                  <g key={item.point.month}>
                    <rect
                      x={item.barX}
                      y={item.barY}
                      width={chart.barW}
                      height={Math.max(
                        item.barH,
                        item.point.totalNum > 0 ? 3 : 0,
                      )}
                      rx={4}
                      className={cn(
                        'transition-opacity duration-150',
                        isSelected
                          ? 'fill-blue-600 dark:fill-blue-400'
                          : 'fill-blue-500/55 dark:fill-blue-400/45',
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

          {/* Per-card breakdown for selected month */}
          <div className="border-t border-gray-100 pt-3 dark:border-gray-700/70">
            <div className="mb-2 text-[11px] font-medium uppercase tracking-wider text-gray-500 dark:text-gray-400">
              Detalle por tarjeta · {formatFullMonth(active.month)}
            </div>

            {active.byCard.length === 0 ? (
              <p className="text-xs text-gray-500 dark:text-gray-400">
                Sin cuotas programadas para este mes.
              </p>
            ) : (
              <ul className="divide-y divide-gray-100 dark:divide-gray-700/60">
                {active.byCard.map((cardItem) => {
                  const isForeign =
                    cardItem.currencyCode !== projection.baseCurrencyCode;
                  return (
                    <li
                      key={cardItem.accountId}
                      className="flex items-center justify-between gap-2 py-2 first:pt-0 last:pb-0"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="truncate text-xs font-medium text-gray-900 dark:text-white sm:text-sm">
                          {cardItem.accountName}
                        </span>
                        <Badge variant="neutral">
                          {cardItem.installmentsCount}{' '}
                          {cardItem.installmentsCount === 1
                            ? 'cuota'
                            : 'cuotas'}
                        </Badge>
                      </div>

                      <div className="shrink-0 text-right tabular-nums">
                        <div className="text-xs font-semibold text-gray-900 dark:text-white sm:text-sm">
                          {formatMoney(cardItem.amount, cardItem.currencyCode)}
                        </div>
                        {isForeign && (
                          <div className="text-[11px] text-gray-500 dark:text-gray-400">
                            {cardItem.amountBase !== null
                              ? `≈ ${formatMoney(cardItem.amountBase, projection.baseCurrencyCode)}`
                              : 'Sin cotización'}
                          </div>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      )}
    </Card>
  );
}
