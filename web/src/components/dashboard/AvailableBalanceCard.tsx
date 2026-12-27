import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calculator,
  Wallet,
  X,
} from 'lucide-react';
import {
  cn,
  formatDate,
  formatMoney,
  parseDecimalNumber,
} from '../../lib/format';
import type { AvailableBalance } from '../../types/models';
import { Card } from '../ui/Card';
import { inputClass } from '../ui/FormFields';
import { SegmentedControl } from '../ui/SegmentedControl';

export interface AvailableBalanceCardProps {
  data: AvailableBalance;
  onManageRates?: () => void;
}

type CardsScope = 'this_month' | 'all';

const QUICK_SIM_CHIPS = [1000, 5000, 10000];

const CURRENCY_PREFIX: Record<string, string> = {
  UYU: '$',
  USD: 'US$',
  ARS: 'AR$',
  BRL: 'R$',
};

export function AvailableBalanceCard({
  data,
  onManageRates,
}: AvailableBalanceCardProps) {
  const [includeCards, setIncludeCards] = useState(true);
  const [cardsScope, setCardsScope] = useState<CardsScope>('this_month');
  const [includeRecurring, setIncludeRecurring] = useState(true);
  const [simulatedAmount, setSimulatedAmount] = useState('');

  const liquid = Number(data.liquidBalanceBase) || 0;
  const cardsThisMonth = Number(data.pendingCardStatementsThisMonthBase) || 0;
  const cardsAll = Number(data.pendingCardStatementsAllBase) || 0;
  const recurring = Number(data.remainingRecurringExpensesBase) || 0;

  const selectedCardsAmount =
    cardsScope === 'this_month' ? cardsThisMonth : cardsAll;
  const selectedCardsCount =
    cardsScope === 'this_month'
      ? data.pendingStatementsThisMonthCount
      : data.pendingStatementsAllCount;

  const cardsDeduction = includeCards ? selectedCardsAmount : 0;
  const recurringDeduction = includeRecurring ? recurring : 0;

  const available = useMemo(
    () => liquid - cardsDeduction - recurringDeduction,
    [liquid, cardsDeduction, recurringDeduction],
  );

  // Proportion bar segments relative to liquid balance (or total commitments when liquid <= 0)
  const barBase = Math.max(liquid, cardsDeduction + recurringDeduction, 0);
  const cardsPct =
    barBase > 0 ? Math.min(Math.max((cardsDeduction / barBase) * 100, 0), 100) : 0;
  const recurringPct =
    barBase > 0
      ? Math.min(
          Math.max((recurringDeduction / barBase) * 100, 0),
          Math.max(100 - cardsPct, 0),
        )
      : 0;
  const freePct =
    barBase > 0 && available > 0
      ? Math.min(Math.max((available / barBase) * 100, 0), Math.max(100 - cardsPct - recurringPct, 0))
      : 0;

  const parsedSim = parseDecimalNumber(simulatedAmount);
  const validSimAmount =
    parsedSim !== null && parsedSim > 0 ? parsedSim : null;
  const afterSimulation =
    validSimAmount !== null ? available - validSimAmount : null;
  const consumedPct =
    validSimAmount !== null && available > 0
      ? (validSimAmount / available) * 100
      : null;

  const hasPartialRates =
    data.unconvertedLiquidCount > 0 ||
    data.hasUnconvertedCards ||
    data.hasUnconvertedRecurring;

  const baseCurrency = data.baseCurrencyCode;
  const currencyPrefix = CURRENCY_PREFIX[baseCurrency] ?? baseCurrency;

  const handleQuickAddChip = (delta: number) => {
    const current = parseDecimalNumber(simulatedAmount);
    const next = (current && current > 0 ? current : 0) + delta;
    setSimulatedAmount(String(next));
  };

  return (
    <div className="space-y-4">
      {/* 1) Card Hero */}
      <Card>
        <div className="p-4 sm:p-5">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-gray-500 dark:text-gray-400">
              <Wallet className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>Disponible real</span>
            </div>

            {hasPartialRates &&
              (onManageRates ? (
                <button
                  type="button"
                  onClick={onManageRates}
                  title="Algunas cuentas, tarjetas o recurrentes no tienen cotización"
                  className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700 transition-colors hover:bg-amber-100 dark:border-amber-800/50 dark:bg-amber-900/30 dark:text-amber-300"
                >
                  <AlertTriangle className="h-3 w-3" />
                  <span>Parcial</span>
                </button>
              ) : (
                <span
                  title="Algunas cuentas, tarjetas o recurrentes no tienen cotización"
                  className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700 dark:border-amber-800/50 dark:bg-amber-900/30 dark:text-amber-300"
                >
                  <AlertTriangle className="h-3 w-3" />
                  <span>Parcial</span>
                </span>
              ))}
          </div>

          <div className="mt-2 flex flex-wrap items-baseline justify-between gap-2">
            <div
              className={cn(
                'text-3xl font-bold tracking-tight tabular-nums sm:text-4xl',
                available >= 0
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-rose-600 dark:text-rose-400',
              )}
            >
              {formatMoney(available, baseCurrency)}
            </div>
            <span className="text-xs text-gray-500 dark:text-gray-400">
              Al cierre del mes ({formatDate(data.monthEnd)})
            </span>
          </div>

          {barBase > 0 && (
            <div className="mt-4 space-y-2">
              <div
                aria-label="Distribución de liquidez"
                className="flex h-2.5 w-full overflow-hidden rounded-full bg-gray-100 dark:bg-gray-700"
              >
                {cardsPct > 0 && (
                  <div
                    className="h-full bg-rose-500 transition-all duration-300"
                    style={{ width: `${cardsPct}%` }}
                    title={`Tarjetas: ${Math.round(cardsPct)}%`}
                  />
                )}
                {recurringPct > 0 && (
                  <div
                    className="h-full bg-amber-500 transition-all duration-300"
                    style={{ width: `${recurringPct}%` }}
                    title={`Recurrentes: ${Math.round(recurringPct)}%`}
                  />
                )}
                {freePct > 0 && (
                  <div
                    className="h-full bg-emerald-500 transition-all duration-300"
                    style={{ width: `${freePct}%` }}
                    title={`Disponible libre: ${Math.round(freePct)}%`}
                  />
                )}
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-gray-500 dark:text-gray-400">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-rose-500" />
                  <span>Tarjetas</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-amber-500" />
                  <span>Recurrentes</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-emerald-500" />
                  <span>Disponible libre</span>
                </span>
              </div>
            </div>
          )}
        </div>
      </Card>

      {/* 2) Card Desglose */}
      <Card>
        <div className="space-y-3.5 p-4 sm:p-5">
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
              Desglose
            </h2>
            <SegmentedControl<CardsScope>
              value={cardsScope}
              onChange={setCardsScope}
              className="sm:w-56"
              options={[
                {
                  id: 'this_month',
                  label: 'Este mes',
                  activeClassName:
                    'bg-white text-gray-900 shadow-sm dark:bg-gray-800 dark:text-white',
                },
                {
                  id: 'all',
                  label: 'Todas',
                  activeClassName:
                    'bg-white text-gray-900 shadow-sm dark:bg-gray-800 dark:text-white',
                },
              ]}
            />
          </div>

          <div className="divide-y divide-gray-100 text-sm dark:divide-gray-700/70">
            {/* Saldo líquido */}
            <div className="flex items-center justify-between gap-2 py-2.5">
              <div className="flex min-w-0 items-center gap-2">
                <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-emerald-50 text-xs font-bold text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-400">
                  +
                </span>
                <span className="truncate font-medium text-gray-800 dark:text-gray-200">
                  Saldo líquido
                </span>
                <span className="shrink-0 text-[11px] text-gray-500 dark:text-gray-400">
                  ({data.liquidAccountCount})
                </span>
              </div>
              <span className="shrink-0 font-semibold text-gray-900 tabular-nums dark:text-white">
                {formatMoney(data.liquidBalanceBase, baseCurrency)}
              </span>
            </div>

            {/* Tarjetas por pagar */}
            <div className="flex items-center justify-between gap-2 py-2.5">
              <label className="flex min-w-0 cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={includeCards}
                  onChange={(e) => setIncludeCards(e.target.checked)}
                  className="h-4 w-4 shrink-0 rounded border-gray-300 text-blue-600 focus:ring-blue-500 dark:border-gray-600 dark:bg-gray-700"
                />
                <span
                  className={cn(
                    'truncate font-medium transition-colors',
                    includeCards
                      ? 'text-gray-800 dark:text-gray-200'
                      : 'text-gray-400 line-through dark:text-gray-500',
                  )}
                >
                  Tarjetas por pagar
                </span>
                {selectedCardsCount > 0 && (
                  <span className="shrink-0 text-[11px] text-gray-500 dark:text-gray-400">
                    ({selectedCardsCount})
                  </span>
                )}
              </label>

              <span
                className={cn(
                  'shrink-0 font-semibold tabular-nums',
                  !includeCards
                    ? 'text-gray-400 line-through dark:text-gray-500'
                    : selectedCardsAmount > 0
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-gray-600 dark:text-gray-400',
                )}
              >
                − {formatMoney(selectedCardsAmount, baseCurrency)}
              </span>
            </div>

            {/* Recurrentes del mes */}
            <div className="flex items-center justify-between gap-2 py-2.5">
              <label className="flex min-w-0 cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={includeRecurring}
                  onChange={(e) => setIncludeRecurring(e.target.checked)}
                  className="h-4 w-4 shrink-0 rounded border-gray-300 text-blue-600 focus:ring-blue-500 dark:border-gray-600 dark:bg-gray-700"
                />
                <span
                  className={cn(
                    'truncate font-medium transition-colors',
                    includeRecurring
                      ? 'text-gray-800 dark:text-gray-200'
                      : 'text-gray-400 line-through dark:text-gray-500',
                  )}
                >
                  Recurrentes del mes
                </span>
                <span className="shrink-0 text-[11px] text-gray-500 dark:text-gray-400">
                  ({data.remainingRecurringCount})
                </span>
              </label>

              <span
                className={cn(
                  'shrink-0 font-semibold tabular-nums',
                  !includeRecurring
                    ? 'text-gray-400 line-through dark:text-gray-500'
                    : recurring > 0
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-gray-600 dark:text-gray-400',
                )}
              >
                − {formatMoney(data.remainingRecurringExpensesBase, baseCurrency)}
              </span>
            </div>
          </div>
        </div>
      </Card>

      {/* 3) Card Simulador de gasto (siempre visible) */}
      <Card>
        <div className="space-y-3.5 p-4 sm:p-5">
          <div className="flex items-center gap-2">
            <Calculator className="h-4 w-4 text-blue-600 dark:text-blue-400" />
            <h2 className="text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
              Simulador de gasto
            </h2>
          </div>

          <div className="space-y-2.5">
            <div className="relative">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm font-medium text-gray-500 dark:text-gray-400">
                {currencyPrefix}
              </span>
              <input
                type="text"
                inputMode="decimal"
                value={simulatedAmount}
                onChange={(e) => setSimulatedAmount(e.target.value)}
                placeholder="0"
                aria-label="Monto de gasto a simular"
                className={cn(
                  inputClass,
                  currencyPrefix.length > 2 ? 'pl-11' : 'pl-8',
                  'pr-9 tabular-nums',
                )}
              />
              {simulatedAmount && (
                <button
                  type="button"
                  onClick={() => setSimulatedAmount('')}
                  aria-label="Limpiar monto simulado"
                  className="absolute right-2 top-1/2 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-gray-400 hover:bg-gray-200/70 hover:text-gray-600 dark:hover:bg-gray-600 dark:hover:text-gray-200"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {QUICK_SIM_CHIPS.map((amount) => (
                <button
                  key={amount}
                  type="button"
                  onClick={() => handleQuickAddChip(amount)}
                  className="rounded-full border border-gray-200 bg-gray-50 px-3 py-1 text-xs font-medium text-gray-700 transition-colors hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700 dark:border-gray-600 dark:bg-gray-700/60 dark:text-gray-200 dark:hover:border-blue-500/60 dark:hover:bg-blue-900/30 dark:hover:text-blue-300"
                >
                  +{amount.toLocaleString('es-UY')}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-gray-100 bg-gray-50 px-3.5 py-3 dark:border-gray-700 dark:bg-gray-900/40">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-xs font-medium text-gray-600 dark:text-gray-300 sm:text-sm">
                Te quedarían
              </span>
              <strong
                className={cn(
                  'text-lg font-bold tabular-nums sm:text-xl',
                  (afterSimulation ?? available) >= 0
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-rose-600 dark:text-rose-400',
                )}
              >
                {formatMoney(afterSimulation ?? available, baseCurrency)}
              </strong>
            </div>

            <p className="mt-1 text-[11px] text-gray-500 tabular-nums dark:text-gray-400">
              {validSimAmount === null
                ? 'Ingresá un monto o usá un chip rápido para ver el impacto.'
                : consumedPct !== null
                  ? `Consume el ${consumedPct.toFixed(consumedPct >= 10 ? 0 : 1)}% de tu disponible real.`
                  : 'Tu disponible real ya es igual o menor a cero.'}
            </p>
          </div>
        </div>
      </Card>
    </div>
  );
}
