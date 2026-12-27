import { useMemo, useState } from 'react';
import { PieChart, Plus } from 'lucide-react';
import { CHART_COLORS } from '../../lib/constants';
import { cn, formatMoney, formatPercent } from '../../lib/format';
import type { CurrencyCode, Transaction } from '../../types/models';
import { Card, CardHeader } from '../ui/Card';
import { EmptyState } from '../ui/EmptyState';
import { IconButton } from '../ui/IconButton';

export interface ExpenseByCategoryChartProps {
  transactions: Transaction[];
  baseCurrency: CurrencyCode;
  onQuickAdd: () => void;
}

interface CategorySlice {
  name: string;
  amount: number;
  percentage: number;
  color: string;
}

const RADIUS = 54;
const STROKE_WIDTH = 20;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export function ExpenseByCategoryChart({
  transactions,
  baseCurrency,
  onQuickAdd,
}: ExpenseByCategoryChartProps) {
  const [selectedName, setSelectedName] = useState<string | null>(null);

  const { slices, total } = useMemo(() => {
    const map = new Map<string, number>();
    let sum = 0;

    for (const tx of transactions) {
      if (tx.transactionType !== 'expense' || tx.status !== 'posted') continue;
      const val = Math.abs(Number(tx.amountBase));
      if (!Number.isFinite(val) || val <= 0) continue;
      const key = tx.categoryName ?? 'Sin categoría';
      map.set(key, (map.get(key) ?? 0) + val);
      sum += val;
    }

    if (sum <= 0) {
      return { slices: [] as CategorySlice[], total: 0 };
    }

    const sorted = Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
    const top = sorted.slice(0, 6);
    const rest = sorted.slice(6);

    const combined: Array<[string, number]> = [...top];
    if (rest.length > 0) {
      const othersSum = rest.reduce((acc, [, v]) => acc + v, 0);
      if (othersSum > 0) combined.push(['Otros', othersSum]);
    }

    const built: CategorySlice[] = combined.map(([name, amount], idx) => ({
      name,
      amount,
      percentage: (amount / sum) * 100,
      color: CHART_COLORS[idx % CHART_COLORS.length],
    }));

    return { slices: built, total: sum };
  }, [transactions]);

  const activeSlice = useMemo(
    () => slices.find((s) => s.name === selectedName) ?? null,
    [slices, selectedName],
  );

  const segments = useMemo(() => {
    let offset = 0;
    return slices.map((slice) => {
      const dash = (slice.percentage / 100) * CIRCUMFERENCE;
      const seg = {
        ...slice,
        dashArray: `${Math.max(dash - 1.5, 0)} ${CIRCUMFERENCE}`,
        dashOffset: -offset,
      };
      offset += dash;
      return seg;
    });
  }, [slices]);

  return (
    <Card className="lg:col-span-7">
      <CardHeader
        icon={PieChart}
        iconClassName="h-4 w-4 text-rose-600 dark:text-rose-400"
        title="Gastos por categoría"
        count={slices.length > 0 ? slices.length : undefined}
        action={
          <IconButton label="Nuevo gasto" onClick={onQuickAdd}>
            <Plus className="h-4 w-4" />
          </IconButton>
        }
      />

      {slices.length === 0 ? (
        <EmptyState
          icon={PieChart}
          message="Sin gastos registrados este mes"
          className="py-10"
        />
      ) : (
        <div className="grid grid-cols-1 items-center gap-5 p-4 sm:grid-cols-12 sm:p-5">
          <div className="relative mx-auto flex h-44 w-44 items-center justify-center sm:col-span-5">
            <svg
              viewBox="0 0 144 144"
              className="h-full w-full -rotate-90"
              role="img"
              aria-label="Gráfico de gastos por categoría"
            >
              <circle
                cx="72"
                cy="72"
                r={RADIUS}
                fill="none"
                strokeWidth={STROKE_WIDTH}
                className="stroke-gray-100 dark:stroke-gray-700"
              />
              {segments.map((seg) => {
                const isSelected = activeSlice?.name === seg.name;
                const isDimmed = activeSlice !== null && !isSelected;
                return (
                  <circle
                    key={seg.name}
                    cx="72"
                    cy="72"
                    r={RADIUS}
                    fill="none"
                    stroke={seg.color}
                    strokeWidth={isSelected ? STROKE_WIDTH + 3 : STROKE_WIDTH}
                    strokeDasharray={seg.dashArray}
                    strokeDashoffset={seg.dashOffset}
                    className={cn(
                      'cursor-pointer transition-all duration-200',
                      isDimmed ? 'opacity-35' : 'opacity-100',
                    )}
                    onClick={() =>
                      setSelectedName((prev) =>
                        prev === seg.name ? null : seg.name,
                      )
                    }
                    onMouseEnter={() => setSelectedName(seg.name)}
                    onMouseLeave={() => setSelectedName(null)}
                  />
                );
              })}
            </svg>

            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-4 text-center">
              <span className="max-w-[100px] truncate text-[10px] font-medium uppercase tracking-wide text-gray-500 dark:text-gray-400">
                {activeSlice ? activeSlice.name : 'Total'}
              </span>
              <span className="mt-0.5 text-sm font-bold text-gray-900 tabular-nums dark:text-white">
                {formatMoney(activeSlice ? activeSlice.amount : total, baseCurrency)}
              </span>
              {activeSlice && (
                <span className="text-[11px] font-semibold text-gray-600 tabular-nums dark:text-gray-300">
                  {formatPercent(activeSlice.percentage, 1)}
                </span>
              )}
            </div>
          </div>

          <ul className="space-y-2.5 sm:col-span-7">
            {slices.map((slice) => {
              const isSelected = activeSlice?.name === slice.name;
              return (
                <li key={slice.name}>
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedName((prev) =>
                        prev === slice.name ? null : slice.name,
                      )
                    }
                    className={cn(
                      'w-full rounded-lg px-2 py-1 text-left transition-colors',
                      isSelected
                        ? 'bg-gray-100 dark:bg-gray-700/70'
                        : 'hover:bg-gray-50 dark:hover:bg-gray-700/40',
                    )}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="flex min-w-0 items-center gap-2 font-medium text-gray-800 dark:text-gray-200">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: slice.color }}
                        />
                        <span className="truncate">{slice.name}</span>
                      </span>
                      <span className="flex shrink-0 items-center gap-2 tabular-nums">
                        <span className="text-[11px] text-gray-500 dark:text-gray-400">
                          {formatPercent(slice.percentage, 0)}
                        </span>
                        <span className="font-semibold text-gray-900 dark:text-white">
                          {formatMoney(slice.amount, baseCurrency)}
                        </span>
                      </span>
                    </div>
                    <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-gray-100 dark:bg-gray-700">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${Math.min(slice.percentage, 100)}%`,
                          backgroundColor: slice.color,
                        }}
                      />
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </Card>
  );
}
