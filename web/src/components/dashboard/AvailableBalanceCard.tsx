import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calculator,
  ChevronDown,
  ChevronUp,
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

export interface AvailableBalanceCardProps {
  data: AvailableBalance;
  onManageRates?: () => void;
}

type CardsScope = 'this_month' | 'all';

export function AvailableBalanceCard({
  data,
  onManageRates,
}: AvailableBalanceCardProps) {
  const [includeCards, setIncludeCards] = useState(true);
  const [cardsScope, setCardsScope] = useState<CardsScope>('this_month');
  const [includeRecurring, setIncludeRecurring] = useState(true);
  const [showSimulator, setShowSimulator] = useState(false);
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

  const available = useMemo(() => {
    const cardsDeduction = includeCards ? selectedCardsAmount : 0;
    const recurringDeduction = includeRecurring ? recurring : 0;
    return liquid - cardsDeduction - recurringDeduction;
  }, [
    liquid,
    includeCards,
    selectedCardsAmount,
    includeRecurring,
    recurring,
  ]);

  const parsedSim = parseDecimalNumber(simulatedAmount);
  const validSimAmount =
    parsedSim !== null && parsedSim > 0 ? parsedSim : null;
  const afterSimulation =
    validSimAmount !== null ? available - validSimAmount : null;

  const hasPartialRates =
    data.unconvertedLiquidCount > 0 ||
    data.hasUnconvertedCards ||
    data.hasUnconvertedRecurring;

  const baseCurrency = data.baseCurrencyCode;

  return (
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
              'text-2xl font-bold tracking-tight tabular-nums sm:text-3xl',
              available >= 0
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-rose-600 dark:text-rose-400',
            )}
          >
            {formatMoney(available, baseCurrency)}
          </div>
          <span className="text-[11px] text-gray-500 dark:text-gray-400">
            Al cierre del mes ({formatDate(data.monthEnd)})
          </span>
        </div>

        <div className="mt-4 space-y-2.5 border-t border-gray-100 pt-3 text-xs dark:border-gray-700/70 sm:text-sm">
          {/* Liquid balance */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-emerald-50 text-xs font-bold text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-400">
                +
              </span>
              <div className="min-w-0">
                <span className="font-medium text-gray-800 dark:text-gray-200">
                  Saldo líquido
                </span>
                <span className="ml-1.5 text-[11px] text-gray-500 dark:text-gray-400">
                  ({data.liquidAccountCount}{' '}
                  {data.liquidAccountCount === 1
                    ? 'cuenta líquida'
                    : 'cuentas líquidas'}
                  )
                </span>
              </div>
            </div>
            <span className="shrink-0 font-semibold text-gray-900 tabular-nums dark:text-white">
              {formatMoney(data.liquidBalanceBase, baseCurrency)}
            </span>
          </div>

          {/* Pending credit card statements */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <label className="inline-flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={includeCards}
                  onChange={(e) => setIncludeCards(e.target.checked)}
                  className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500 dark:border-gray-600 dark:bg-gray-700"
                />
                <span
                  className={cn(
                    'font-medium transition-colors',
                    includeCards
                      ? 'text-gray-800 dark:text-gray-200'
                      : 'text-gray-400 line-through dark:text-gray-500',
                  )}
                >
                  Tarjetas por pagar
                </span>
              </label>

              <div
                role="group"
                aria-label="Alcance de tarjetas por pagar"
                className={cn(
                  'inline-flex rounded-lg border border-gray-200 bg-gray-50 p-0.5 text-[11px] dark:border-gray-600 dark:bg-gray-700/60',
                  !includeCards && 'opacity-50',
                )}
              >
                <button
                  type="button"
                  onClick={() => setCardsScope('this_month')}
                  aria-pressed={cardsScope === 'this_month'}
                  className={cn(
                    'rounded-md px-2 py-0.5 font-medium transition-colors',
                    cardsScope === 'this_month'
                      ? 'bg-white text-gray-900 shadow-sm dark:bg-gray-800 dark:text-white'
                      : 'text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200',
                  )}
                >
                  Este mes
                </button>
                <button
                  type="button"
                  onClick={() => setCardsScope('all')}
                  aria-pressed={cardsScope === 'all'}
                  className={cn(
                    'rounded-md px-2 py-0.5 font-medium transition-colors',
                    cardsScope === 'all'
                      ? 'bg-white text-gray-900 shadow-sm dark:bg-gray-800 dark:text-white'
                      : 'text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200',
                  )}
                >
                  Todas
                </button>
              </div>

              {selectedCardsCount > 0 && (
                <span className="text-[11px] text-gray-500 dark:text-gray-400">
                  ({selectedCardsCount})
                </span>
              )}
            </div>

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

          {/* Remaining recurring expenses */}
          <div className="flex items-center justify-between gap-2">
            <label className="flex min-w-0 cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={includeRecurring}
                onChange={(e) => setIncludeRecurring(e.target.checked)}
                className="h-4 w-4 shrink-0 rounded border-gray-300 text-blue-600 focus:ring-blue-500 dark:border-gray-600 dark:bg-gray-700"
              />
              <div className="min-w-0">
                <span
                  className={cn(
                    'font-medium transition-colors',
                    includeRecurring
                      ? 'text-gray-800 dark:text-gray-200'
                      : 'text-gray-400 line-through dark:text-gray-500',
                  )}
                >
                  Recurrentes del mes
                </span>
                <span className="ml-1.5 text-[11px] text-gray-500 dark:text-gray-400">
                  ({data.remainingRecurringCount}{' '}
                  {data.remainingRecurringCount === 1
                    ? 'pendiente'
                    : 'pendientes'}
                  )
                </span>
              </div>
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

        {/* Collapsible expense simulator */}
        <div className="mt-3 border-t border-gray-100 pt-3 dark:border-gray-700/70">
          <button
            type="button"
            onClick={() => setShowSimulator((prev) => !prev)}
            aria-expanded={showSimulator}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600 transition-colors hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
          >
            <Calculator className="h-3.5 w-3.5" />
            <span>Simular un gasto</span>
            {showSimulator ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </button>

          {showSimulator && (
            <div className="mt-2.5 flex flex-col gap-2 sm:flex-row sm:items-center">
              <div className="relative flex-1 sm:max-w-xs">
                <input
                  type="text"
                  inputMode="decimal"
                  value={simulatedAmount}
                  onChange={(e) => setSimulatedAmount(e.target.value)}
                  placeholder={`Monto en ${baseCurrency} (ej: 12000)`}
                  aria-label="Monto de gasto a simular"
                  className={cn(inputClass, 'pr-9 tabular-nums')}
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

              {afterSimulation !== null && (
                <div className="flex items-center gap-2 rounded-xl border border-gray-100 bg-gray-50 px-3 py-2 text-xs dark:border-gray-700 dark:bg-gray-900/40 sm:text-sm">
                  <span className="text-gray-600 dark:text-gray-300">
                    Te quedarían:
                  </span>
                  <strong
                    className={cn(
                      'font-bold tabular-nums',
                      afterSimulation >= 0
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-rose-600 dark:text-rose-400',
                    )}
                  >
                    {formatMoney(afterSimulation, baseCurrency)}
                  </strong>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}
