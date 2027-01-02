import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Banknote,
  CheckCircle2,
  ChevronRight,
  Loader2,
  Receipt,
} from 'lucide-react';
import { api } from '../../lib/api';
import { PAYMENT_STATUS_META } from '../../lib/constants';
import { cn, formatDate, formatMoney } from '../../lib/format';
import type {
  CreditCard,
  CreditCardStatement,
  CreditCardStatementDetail,
  StatementPaymentStatus,
} from '../../types/models';
import { DrawerModal } from '../DrawerModal';
import { Badge } from '../ui/Badge';
import { EmptyState } from '../ui/EmptyState';
import { ErrorAlert } from '../ui/ErrorAlert';
import { FilterChips } from '../ui/FilterChips';

export interface StatementsDrawerProps {
  open: boolean;
  onClose: () => void;
  card: CreditCard | null;
  onPayStatement: (
    card: CreditCard,
    outstandingAmount: string,
    dueDate?: string,
  ) => void;
  refreshKey: number;
  paymentSuccessTick?: number;
}

const STATUS_FILTERS: Array<{
  id: 'all' | StatementPaymentStatus;
  label: string;
}> = [
  { id: 'all', label: 'Todos' },
  { id: 'pending', label: 'Pendiente' },
  { id: 'partially_paid', label: 'Parcial' },
  { id: 'paid', label: 'Pagado' },
];

export function StatementsDrawer({
  open,
  onClose,
  card,
  onPayStatement,
  refreshKey,
  paymentSuccessTick = 0,
}: StatementsDrawerProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | StatementPaymentStatus>('all');
  const [statements, setStatements] = useState<CreditCardStatement[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<CreditCardStatementDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [paymentSuccessBanner, setPaymentSuccessBanner] = useState(false);
  const lastSuccessTickRef = useRef(paymentSuccessTick);

  const loadStatements = useCallback(async () => {
    if (!card) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.listCreditCardStatements(card.id, {
        status: statusFilter === 'all' ? undefined : statusFilter,
        limit: 50,
      });
      setStatements(res.data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No se pudieron cargar los estados.',
      );
    } finally {
      setLoading(false);
    }
  }, [card, statusFilter]);

  const loadDetail = useCallback(
    async (statementId: string, silent = false) => {
      if (!card) return;
      if (!silent) setDetailLoading(true);
      setError(null);
      try {
        const res = await api.getCreditCardStatementDetail(card.id, statementId);
        setDetail(res);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : 'No se pudo cargar el detalle del estado.',
        );
      } finally {
        if (!silent) setDetailLoading(false);
      }
    },
    [card],
  );

  useEffect(() => {
    if (!open) {
      setSelectedId(null);
      setDetail(null);
      setPaymentSuccessBanner(false);
      lastSuccessTickRef.current = paymentSuccessTick;
      return;
    }
    void loadStatements();
  }, [open, loadStatements, refreshKey, paymentSuccessTick]);

  useEffect(() => {
    if (!open || !selectedId) return;
    const isSilent = detail?.statement.id === selectedId;
    void loadDetail(selectedId, isSilent);
    // Intentionally avoid listing `detail` so refreshing detail doesn't loop.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, selectedId, loadDetail, refreshKey, paymentSuccessTick]);

  useEffect(() => {
    if (!open) return;
    if (paymentSuccessTick > 0 && paymentSuccessTick !== lastSuccessTickRef.current) {
      lastSuccessTickRef.current = paymentSuccessTick;
      setPaymentSuccessBanner(true);
      const timer = window.setTimeout(() => {
        setPaymentSuccessBanner(false);
      }, 4500);
      return () => window.clearTimeout(timer);
    }
  }, [open, paymentSuccessTick]);

  const openDetail = useCallback(
    (statementId: string) => {
      setSelectedId(statementId);
      setDetail(null);
    },
    [],
  );

  if (!card) return null;

  return (
    <DrawerModal
      open={open}
      onClose={onClose}
      title={selectedId ? 'Detalle de estado' : `Estados · ${card.name}`}
      size="lg"
    >
      {paymentSuccessBanner && (
        <div
          role="status"
          className="mb-3 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-900/20 dark:text-emerald-200"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>Pago registrado correctamente. El resumen fue actualizado.</span>
        </div>
      )}

      {error && <ErrorAlert message={error} className="mb-3" />}

      {selectedId ? (
        <div className="space-y-4">
          <button
            type="button"
            onClick={() => {
              setSelectedId(null);
              setDetail(null);
            }}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600 hover:underline dark:text-blue-400"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Volver a estados</span>
          </button>

          {detailLoading || !detail ? (
            <div className="flex justify-center py-10">
              <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
            </div>
          ) : (
            <>
              <div className="rounded-xl border border-gray-200 bg-gray-50 p-3.5 dark:border-gray-700 dark:bg-gray-700/40">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs text-gray-500 dark:text-gray-400">
                      Vence {formatDate(detail.statement.dueDate)}
                    </div>
                    <div className="mt-0.5 text-lg font-bold text-gray-900 tabular-nums dark:text-white">
                      {formatMoney(detail.statement.outstandingAmount, card.currencyCode)}
                    </div>
                    <div className="text-[11px] text-gray-500 tabular-nums dark:text-gray-400">
                      Total {formatMoney(detail.statement.totalDue, card.currencyCode)} · Pagado{' '}
                      {formatMoney(detail.statement.amountPaid, card.currencyCode)}
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-2">
                    <span
                      className={cn(
                        'rounded-full border px-2 py-0.5 text-[11px] font-medium',
                        PAYMENT_STATUS_META[detail.statement.paymentStatus].className,
                      )}
                    >
                      {PAYMENT_STATUS_META[detail.statement.paymentStatus].label}
                    </span>
                    {Number(detail.statement.outstandingAmount) > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          onPayStatement(
                            card,
                            detail.statement.outstandingAmount,
                            detail.statement.dueDate,
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-blue-700"
                      >
                        <Banknote className="h-3.5 w-3.5" />
                        <span>Pagar</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div>
                <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                  Cuotas ({detail.installments.length})
                </h3>
                {detail.installments.length === 0 ? (
                  <p className="text-xs text-gray-400 dark:text-gray-500">
                    Sin cuotas en este resumen.
                  </p>
                ) : (
                  <ul className="divide-y divide-gray-100 rounded-xl border border-gray-200 dark:divide-gray-700/70 dark:border-gray-700">
                    {detail.installments.map((inst) => (
                      <li
                        key={inst.id}
                        className="flex items-center justify-between gap-2 px-3 py-2.5 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="truncate font-medium text-gray-900 dark:text-white">
                            {inst.purchaseDescription || inst.categoryName || 'Compra'}
                          </div>
                          <div className="text-[11px] text-gray-500 dark:text-gray-400">
                            Cuota {inst.installmentNumber}/{inst.purchaseInstallmentsCount}
                            {inst.purchaseOccurredAt
                              ? ` · ${formatDate(inst.purchaseOccurredAt)}`
                              : ''}
                          </div>
                        </div>
                        <span className="shrink-0 font-semibold text-gray-900 tabular-nums dark:text-white">
                          {formatMoney(inst.amount, card.currencyCode)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div>
                <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                  Pagos y créditos ({detail.payments.length})
                </h3>
                {detail.payments.length === 0 ? (
                  <p className="text-xs text-gray-400 dark:text-gray-500">
                    Sin pagos ni créditos aplicados aún.
                  </p>
                ) : (
                  <ul className="divide-y divide-gray-100 rounded-xl border border-gray-200 dark:divide-gray-700/70 dark:border-gray-700">
                    {detail.payments.map((p) => {
                      const isCredit = p.transactionType === 'income';
                      const subtitleNote =
                        isCredit && p.notes === p.paymentDescription
                          ? null
                          : p.notes;
                      return (
                        <li
                          key={p.id}
                          className="flex items-center justify-between gap-2 px-3 py-2.5 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="truncate font-medium text-gray-900 dark:text-white">
                                {isCredit
                                  ? p.paymentDescription || p.notes || 'Crédito en tarjeta'
                                  : p.sourceAccountName}
                              </span>
                              {isCredit && (
                                <Badge variant="success" className="shrink-0 text-[10px]">
                                  Crédito
                                </Badge>
                              )}
                            </div>
                            <div className="text-[11px] text-gray-500 dark:text-gray-400">
                              {formatDate(p.paymentOccurredAt)}
                              {subtitleNote ? ` · ${subtitleNote}` : ''}
                            </div>
                          </div>
                          <span className="shrink-0 font-semibold text-emerald-600 tabular-nums dark:text-emerald-400">
                            {formatMoney(p.amount, card.currencyCode)}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          <FilterChips<'all' | StatementPaymentStatus>
            ariaLabel="Filtrar estados de cuenta"
            options={STATUS_FILTERS}
            value={statusFilter}
            onChange={setStatusFilter}
          />

          {loading ? (
            <div className="flex justify-center py-10">
              <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
            </div>
          ) : statements.length === 0 ? (
            <EmptyState
              icon={Receipt}
              message="No hay estados de cuenta para mostrar"
              className="py-8"
            />
          ) : (
            <ul className="divide-y divide-gray-100 rounded-xl border border-gray-200 dark:divide-gray-700/70 dark:border-gray-700">
              {statements.map((st) => {
                const statusMeta = PAYMENT_STATUS_META[st.paymentStatus];
                const isPaid = st.paymentStatus === 'paid';
                const isPartial = st.paymentStatus === 'partially_paid';
                return (
                  <li key={st.id}>
                    <button
                      type="button"
                      onClick={() => void openDetail(st.id)}
                      className="flex w-full items-center justify-between gap-3 px-3.5 py-3 text-left transition-colors hover:bg-gray-50 dark:hover:bg-gray-700/40"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-sm font-medium text-gray-900 dark:text-white">
                            Vence {formatDate(st.dueDate)}
                          </span>
                          <span
                            className={cn(
                              'rounded-full border px-1.5 py-0.5 text-[10px] font-medium',
                              statusMeta.className,
                            )}
                          >
                            {statusMeta.label}
                          </span>
                        </div>
                        <div className="mt-0.5 text-[11px] text-gray-500 tabular-nums dark:text-gray-400">
                          {st.installmentCount}{' '}
                          {st.installmentCount === 1 ? 'cuota' : 'cuotas'}
                          {isPartial
                            ? ` · Pagado ${formatMoney(st.amountPaid, card.currencyCode)}`
                            : ''}
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        <div className="text-right">
                          <div
                            className={cn(
                              'text-sm font-semibold tabular-nums',
                              isPaid
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-gray-900 dark:text-white',
                            )}
                          >
                            {formatMoney(
                              isPaid ? st.totalDue : st.outstandingAmount,
                              card.currencyCode,
                            )}
                          </div>
                          {isPartial && (
                            <div className="text-[10px] text-gray-400 tabular-nums">
                              de {formatMoney(st.totalDue, card.currencyCode)}
                            </div>
                          )}
                        </div>
                        <ChevronRight className="h-4 w-4 text-gray-400" />
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </DrawerModal>
  );
}
