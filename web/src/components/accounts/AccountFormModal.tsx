import { useEffect, useState, type FormEvent } from 'react';
import {
  accountToForm,
  buildAccountPayload,
  emptyAccountForm,
  type AccountFormState,
} from '../../lib/accountForm';
import { api } from '../../lib/api';
import {
  ACCOUNT_TYPE_META,
  ACCOUNT_TYPES,
  CURRENCIES,
} from '../../lib/constants';
import { cn } from '../../lib/format';
import type {
  Account,
  AccountType,
  CurrencyCode,
  HouseholdMember,
} from '../../types/models';
import { DrawerModal } from '../DrawerModal';
import { ErrorAlert } from '../ui/ErrorAlert';
import {
  FormField,
  inputClass,
  inputWhiteClass,
  ToggleRow,
} from '../ui/FormFields';
import { ModalFooter } from '../ui/ModalFooter';

export interface AccountFormModalProps {
  open: boolean;
  editing: Account | null;
  members?: HouseholdMember[];
  onClose: () => void;
  onSaved: () => void;
}

export function AccountFormModal({
  open,
  editing,
  members = [],
  onClose,
  onSaved,
}: AccountFormModalProps) {
  const [form, setForm] = useState<AccountFormState>(emptyAccountForm);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setForm(editing ? accountToForm(editing) : emptyAccountForm());
    setFormError(null);
    setSubmitting(false);
  }, [open, editing]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const built = buildAccountPayload(form, Boolean(editing));
    if ('error' in built) {
      setFormError(built.error);
      return;
    }

    setSubmitting(true);
    setFormError(null);
    try {
      if (editing && 'updatePayload' in built) {
        await api.updateAccount(editing.id, built.updatePayload);
      } else if ('createPayload' in built) {
        await api.createAccount(built.createPayload);
      }
      onClose();
      onSaved();
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'No se pudo guardar la cuenta.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <DrawerModal
      open={open}
      onClose={() => {
        if (!submitting) onClose();
      }}
      title={
        editing
          ? editing.accountType === 'credit_card'
            ? 'Editar tarjeta'
            : 'Editar cuenta'
          : 'Nueva cuenta'
      }
    >
      <form
        onSubmit={(e) => {
          void handleSubmit(e);
        }}
        className="space-y-3.5"
      >
        {formError && <ErrorAlert message={formError} compact />}

        <FormField htmlFor="acc-name" label="Nombre">
          <input
            id="acc-name"
            type="text"
            required
            maxLength={100}
            value={form.name}
            onChange={(e) =>
              setForm((prev) => ({ ...prev, name: e.target.value }))
            }
            placeholder="Ej: Itaú Pesos"
            className={inputClass}
          />
        </FormField>

        {!editing && (
          <div className="grid grid-cols-2 gap-3">
            <FormField htmlFor="acc-type" label="Tipo">
              <select
                id="acc-type"
                value={form.accountType}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    accountType: e.target.value as AccountType,
                  }))
                }
                className={inputClass}
              >
                {ACCOUNT_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {ACCOUNT_TYPE_META[type].label}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField htmlFor="acc-currency" label="Moneda">
              <select
                id="acc-currency"
                value={form.currencyCode}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    currencyCode: e.target.value as CurrencyCode,
                  }))
                }
                className={inputClass}
              >
                {CURRENCIES.map((cur) => (
                  <option key={cur} value={cur}>
                    {cur}
                  </option>
                ))}
              </select>
            </FormField>
          </div>
        )}

        <FormField htmlFor="acc-institution" label="Institución">
          <input
            id="acc-institution"
            type="text"
            maxLength={120}
            value={form.institution}
            onChange={(e) =>
              setForm((prev) => ({ ...prev, institution: e.target.value }))
            }
            placeholder="Opcional"
            className={inputClass}
          />
        </FormField>

        <FormField htmlFor="acc-holder" label="Titular">
          <select
            id="acc-holder"
            value={form.holderUserId}
            onChange={(e) =>
              setForm((prev) => ({ ...prev, holderUserId: e.target.value }))
            }
            className={inputClass}
          >
            <option value="">Compartida (hogar)</option>
            {members.map((m) => (
              <option key={m.userId} value={m.userId}>
                {m.displayName}
              </option>
            ))}
            {form.holderUserId &&
              !members.some((m) => m.userId === form.holderUserId) && (
                <option value={form.holderUserId}>
                  {editing?.holderName || 'Titular actual'}
                </option>
              )}
          </select>
        </FormField>

        <div className="space-y-1.5">
          <div className="grid grid-cols-2 gap-3">
            <FormField htmlFor="acc-opening-balance" label="Saldo inicial">
              <input
                id="acc-opening-balance"
                type="text"
                inputMode="decimal"
                value={form.openingBalance}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    openingBalance: e.target.value,
                  }))
                }
                placeholder="0.00"
                className={cn(inputClass, 'tabular-nums')}
              />
            </FormField>

            <FormField htmlFor="acc-opening-date" label="Fecha saldo">
              <input
                id="acc-opening-date"
                type="date"
                value={form.openingBalanceDate}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    openingBalanceDate: e.target.value,
                  }))
                }
                className={inputClass}
              />
            </FormField>
          </div>
          {editing && (
            <p className="text-[11px] text-gray-500 dark:text-gray-400">
              Modificar el saldo inicial recalcula el saldo actual y el patrimonio histórico desde esa fecha.
            </p>
          )}
        </div>

        {form.accountType === 'credit_card' && (
          <div className="space-y-3 rounded-xl border border-rose-200/70 bg-rose-50/40 p-3 dark:border-rose-800/40 dark:bg-rose-900/10">
            <div className="grid grid-cols-2 gap-3">
              <FormField htmlFor="acc-credit-limit" label="Límite">
                <input
                  id="acc-credit-limit"
                  type="text"
                  inputMode="decimal"
                  value={form.creditLimit}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      creditLimit: e.target.value,
                    }))
                  }
                  placeholder="Opcional"
                  className={cn(inputWhiteClass, 'tabular-nums')}
                />
              </FormField>
              <FormField htmlFor="acc-offset" label="Mes vto (+0/+1/+2)">
                <select
                  id="acc-offset"
                  value={form.paymentDueMonthOffset}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      paymentDueMonthOffset: e.target.value,
                    }))
                  }
                  className={inputWhiteClass}
                >
                  <option value="">Sin definir</option>
                  <option value="0">Mismo mes (0)</option>
                  <option value="1">Mes siguiente (+1)</option>
                  <option value="2">En 2 meses (+2)</option>
                </select>
              </FormField>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <FormField htmlFor="acc-closing-day" label="Día cierre">
                <input
                  id="acc-closing-day"
                  type="number"
                  min="1"
                  max="31"
                  step="1"
                  value={form.statementClosingDay}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      statementClosingDay: e.target.value,
                    }))
                  }
                  placeholder="1-31"
                  className={cn(inputWhiteClass, 'tabular-nums')}
                />
              </FormField>
              <FormField htmlFor="acc-due-day" label="Día vencimiento">
                <input
                  id="acc-due-day"
                  type="number"
                  min="1"
                  max="31"
                  step="1"
                  value={form.paymentDueDay}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      paymentDueDay: e.target.value,
                    }))
                  }
                  placeholder="1-31"
                  className={cn(inputWhiteClass, 'tabular-nums')}
                />
              </FormField>
            </div>
            {editing && (
              <p className="text-[11px] text-gray-500 dark:text-gray-400">
                Los cambios de cierre y vencimiento aplican a compras y estados futuros.
              </p>
            )}
          </div>
        )}

        <ToggleRow
          label="Incluir en patrimonio"
          checked={form.includeInNetWorth}
          onChange={(checked) =>
            setForm((prev) => ({ ...prev, includeInNetWorth: checked }))
          }
        />

        {editing && (
          <ToggleRow
            label="Cuenta activa"
            checked={form.isActive}
            onChange={(checked) =>
              setForm((prev) => ({ ...prev, isActive: checked }))
            }
          />
        )}

        <FormField htmlFor="acc-notes" label="Notas">
          <textarea
            id="acc-notes"
            rows={2}
            maxLength={5000}
            value={form.notes}
            onChange={(e) =>
              setForm((prev) => ({ ...prev, notes: e.target.value }))
            }
            placeholder="Opcional"
            className={inputClass}
          />
        </FormField>

        <ModalFooter
          onCancel={onClose}
          submitLabel={editing ? 'Guardar' : 'Crear'}
          submittingLabel="Guardando..."
          submitting={submitting}
        />
      </form>
    </DrawerModal>
  );
}
