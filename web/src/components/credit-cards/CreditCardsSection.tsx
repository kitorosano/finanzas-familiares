import { useCallback, useEffect, useState } from 'react';
import {
  Banknote,
  CreditCard as CreditCardIcon,
  Eye,
  EyeOff,
  Pencil,
  Receipt,
} from 'lucide-react';
import { api } from '../../lib/api';
import { cn, formatMoney, formatPercent } from '../../lib/format';
import type {
  Account,
  CreditCard,
  CurrencyCode,
  HouseholdMember,
} from '../../types/models';
import { AccountFormModal } from '../accounts/AccountFormModal';
import { Badge } from '../ui/Badge';
import { Card } from '../ui/Card';
import { EmptyState } from '../ui/EmptyState';
import { ErrorAlert } from '../ui/ErrorAlert';
import { IconButton } from '../ui/IconButton';
import { SwipeableRow } from '../ui/SwipeableRow';
import { InstallmentsProjectionCard } from './InstallmentsProjectionCard';
import { PayCreditCardModal } from './PayCreditCardModal';
import { StatementsDrawer } from './StatementsDrawer';

export interface CreditCardsSectionProps {
  accounts: Account[];
  members?: HouseholdMember[];
  baseCurrencyCode: CurrencyCode;
  refreshKey: number;
  onChanged: () => void;
}

export function CreditCardsSection({
  accounts,
  members = [],
  baseCurrencyCode,
  refreshKey,
  onChanged,
}: CreditCardsSectionProps) {
  const [cards, setCards] = useState<CreditCard[]>([]);
  const [includeInactive, setIncludeInactive] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [statementsCard, setStatementsCard] = useState<CreditCard | null>(null);
  const [payCard, setPayCard] = useState<CreditCard | null>(null);
  const [payDefaultAmount, setPayDefaultAmount] = useState<string | undefined>(undefined);
  const [editingAccount, setEditingAccount] = useState<Account | null>(null);

  const loadCards = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.listCreditCards({ includeInactive });
      setCards(data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No se pudieron cargar las tarjetas.',
      );
    } finally {
      setLoading(false);
    }
  }, [includeInactive]);

  useEffect(() => {
    void loadCards();
  }, [loadCards, refreshKey]);

  const handleOpenPay = (card: CreditCard, amount?: string) => {
    setPayDefaultAmount(amount);
    setPayCard(card);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-gray-500 dark:text-gray-400">
          {cards.length} {cards.length === 1 ? 'tarjeta' : 'tarjetas'}
        </span>
        <IconButton
          label={includeInactive ? 'Ocultar inactivas' : 'Mostrar inactivas'}
          variant="outline"
          size="md"
          active={includeInactive}
          onClick={() => setIncludeInactive((v) => !v)}
        >
          {includeInactive ? (
            <Eye className="h-4 w-4" />
          ) : (
            <EyeOff className="h-4 w-4" />
          )}
        </IconButton>
      </div>

      {error && (
        <ErrorAlert
          message={error}
          onRetry={() => {
            void loadCards();
          }}
        />
      )}

      <Card>
        {loading && cards.length === 0 ? (
          <div className="space-y-3 p-4">
            <div className="h-24 animate-pulse rounded-xl bg-gray-100 dark:bg-gray-700" />
            <div className="h-24 animate-pulse rounded-xl bg-gray-100 dark:bg-gray-700" />
          </div>
        ) : cards.length === 0 ? (
          <EmptyState
            icon={CreditCardIcon}
            message="No hay tarjetas de crédito registradas"
          />
        ) : (
          <ul className="divide-y divide-gray-100 dark:divide-gray-700/70">
            {cards.map((card) => {
              const limit = card.creditLimit ? Number(card.creditLimit) : null;
              const debt = Math.max(0, Number(card.debtBalance) || 0);
              const usedPct = limit && limit > 0 ? (debt / limit) * 100 : null;
              const hasAdvance = Number(card.unappliedAdvances) > 0;

              const openEditCard = () => {
                const found = accounts.find((a) => a.id === card.id);
                if (found) setEditingAccount(found);
              };

              return (
                <li key={card.id}>
                  <SwipeableRow
                    leftActions={
                      card.isActive
                        ? [
                            {
                              id: 'pay',
                              label: 'Pagar',
                              icon: Banknote,
                              tone: 'success',
                              onClick: () => handleOpenPay(card),
                            },
                          ]
                        : undefined
                    }
                    rightActions={[
                      {
                        id: 'statements',
                        label: 'Resúmenes',
                        icon: Receipt,
                        tone: 'primary',
                        onClick: () => setStatementsCard(card),
                      },
                    ]}
                    className={cn(
                      'hover:bg-gray-50/80 dark:hover:bg-gray-700/40',
                      !card.isActive && 'opacity-60',
                    )}
                  >
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={openEditCard}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          openEditCard();
                        }
                      }}
                      className="cursor-pointer p-4 focus:outline-none focus-visible:bg-blue-50/50 dark:focus-visible:bg-blue-900/20"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="truncate text-sm font-semibold text-gray-900 dark:text-white">
                              {card.name}
                            </span>
                            <Badge variant="neutral">{card.currencyCode}</Badge>
                            {!card.isActive && <Badge variant="neutral">Inactiva</Badge>}
                          </div>
                          <div className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
                            {[
                              card.institution,
                              card.holderName,
                              card.statementClosingDay
                                ? `Cierre día ${card.statementClosingDay}`
                                : null,
                              card.paymentDueDay
                                ? `Vto. día ${card.paymentDueDay}`
                                : null,
                            ]
                              .filter(Boolean)
                              .join(' · ') || 'Sin detalles'}
                          </div>
                        </div>

                        <div className="hidden shrink-0 items-center gap-0.5 md:flex">
                          <IconButton
                            label="Editar tarjeta"
                            onClick={(e) => {
                              e.stopPropagation();
                              openEditCard();
                            }}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </IconButton>
                          <IconButton
                            label="Ver estados de cuenta"
                            onClick={(e) => {
                              e.stopPropagation();
                              setStatementsCard(card);
                            }}
                          >
                            <Receipt className="h-3.5 w-3.5" />
                          </IconButton>
                          {card.isActive && (
                            <IconButton
                              label="Registrar pago"
                              variant="success"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleOpenPay(card);
                              }}
                            >
                              <Banknote className="h-3.5 w-3.5" />
                            </IconButton>
                          )}
                        </div>
                      </div>

                      <div className="mt-3 grid grid-cols-2 gap-2 text-xs sm:grid-cols-3">
                        <div>
                          <div className="text-[11px] text-gray-500 dark:text-gray-400">
                            Deuda total
                          </div>
                          <div className="font-semibold text-gray-900 tabular-nums dark:text-white">
                            {formatMoney(card.debtBalance, card.currencyCode)}
                          </div>
                        </div>
                        <div>
                          <div className="text-[11px] text-gray-500 dark:text-gray-400">
                            Estados pendientes
                          </div>
                          <div className="font-semibold text-rose-600 tabular-nums dark:text-rose-400">
                            {formatMoney(
                              card.outstandingStatementBalance,
                              card.currencyCode,
                            )}
                          </div>
                        </div>
                        {hasAdvance ? (
                          <div>
                            <div className="text-[11px] text-gray-500 dark:text-gray-400">
                              Anticipos
                            </div>
                            <div className="font-semibold text-emerald-600 tabular-nums dark:text-emerald-400">
                              {formatMoney(card.unappliedAdvances, card.currencyCode)}
                            </div>
                          </div>
                        ) : limit !== null ? (
                          <div>
                            <div className="text-[11px] text-gray-500 dark:text-gray-400">
                              Límite
                            </div>
                            <div className="font-semibold text-gray-700 tabular-nums dark:text-gray-300">
                              {formatMoney(limit, card.currencyCode)}
                            </div>
                          </div>
                        ) : null}
                      </div>

                      {usedPct !== null && (
                        <div className="mt-2.5">
                          <div className="mb-1 flex items-center justify-between text-[11px] text-gray-500 dark:text-gray-400">
                            <span>Uso del límite</span>
                            <span className="tabular-nums font-medium">
                              {formatPercent(usedPct, 0)}
                            </span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-gray-100 dark:bg-gray-700">
                            <div
                              className={cn(
                                'h-full rounded-full transition-all',
                                usedPct >= 85
                                  ? 'bg-rose-500'
                                  : usedPct >= 60
                                    ? 'bg-amber-500'
                                    : 'bg-blue-600',
                              )}
                              style={{ width: `${Math.min(usedPct, 100)}%` }}
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  </SwipeableRow>
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      {cards.length > 0 && (
        <InstallmentsProjectionCard refreshKey={refreshKey} />
      )}

      <StatementsDrawer
        open={statementsCard !== null}
        onClose={() => setStatementsCard(null)}
        card={statementsCard}
        refreshKey={refreshKey}
        onPayStatement={(card, outstanding) => {
          handleOpenPay(card, String(Number(outstanding)));
        }}
      />

      <PayCreditCardModal
        open={payCard !== null}
        onClose={() => {
          setPayCard(null);
          setPayDefaultAmount(undefined);
        }}
        card={payCard}
        accounts={accounts}
        baseCurrencyCode={baseCurrencyCode}
        defaultAmount={payDefaultAmount}
        onPaid={() => {
          void loadCards();
          onChanged();
        }}
      />

      <AccountFormModal
        open={editingAccount !== null}
        editing={editingAccount}
        members={members}
        onClose={() => setEditingAccount(null)}
        onSaved={() => {
          void loadCards();
          onChanged();
        }}
      />
    </div>
  );
}
