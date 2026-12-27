import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Bell, CheckCircle2, Loader2, Save } from 'lucide-react';
import { api } from '../../lib/api';
import type { HouseholdDetail } from '../../types/models';
import { Card, CardHeader } from '../ui/Card';
import { ErrorAlert } from '../ui/ErrorAlert';
import { FormField, ToggleRow, inputClass } from '../ui/FormFields';

export interface NotificationsSectionProps {
  refreshKey: number;
  onChanged: () => void;
}

function SuccessAlert({ message }: { message: string }) {
  return (
    <div
      role="status"
      className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-700 dark:border-emerald-800/60 dark:bg-emerald-900/20 dark:text-emerald-300"
    >
      <CheckCircle2 className="h-4 w-4 shrink-0" />
      <span>{message}</span>
    </div>
  );
}

export function NotificationsSection({
  refreshKey,
  onChanged,
}: NotificationsSectionProps) {
  const [household, setHousehold] = useState<HouseholdDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [cardDueAlertDays, setCardDueAlertDays] = useState('3');
  const [budgetAlertWarningPct, setBudgetAlertWarningPct] = useState('80');
  const [budgetAlertCriticalPct, setBudgetAlertCriticalPct] = useState('100');
  const [whatsappAlertsEnabled, setWhatsappAlertsEnabled] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);

  const hydrateForm = useCallback((data: HouseholdDetail) => {
    setHousehold(data);
    setCardDueAlertDays(String(data.cardDueAlertDays));
    setBudgetAlertWarningPct(String(data.budgetAlertWarningPct));
    setBudgetAlertCriticalPct(String(data.budgetAlertCriticalPct));
    setWhatsappAlertsEnabled(data.whatsappAlertsEnabled);
  }, []);

  const loadSettings = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const data = await api.getHousehold();
      hydrateForm(data);
    } catch (err) {
      setLoadError(
        err instanceof Error
          ? err.message
          : 'No se pudo cargar la configuración de notificaciones.',
      );
    } finally {
      setLoading(false);
    }
  }, [hydrateForm]);

  useEffect(() => {
    void loadSettings();
  }, [loadSettings, refreshKey]);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaveError(null);
    setSaveSuccess(null);

    const dueDays = Number(cardDueAlertDays);
    if (!Number.isInteger(dueDays) || dueDays < 0 || dueDays > 30) {
      setSaveError(
        'Los días de aviso de tarjetas deben ser un número entero entre 0 y 30.',
      );
      return;
    }

    const warningPct = Number(budgetAlertWarningPct);
    if (!Number.isInteger(warningPct) || warningPct < 1 || warningPct > 100) {
      setSaveError(
        'El umbral de aviso de presupuesto debe estar entre 1% y 100%.',
      );
      return;
    }

    const criticalPct = Number(budgetAlertCriticalPct);
    if (
      !Number.isInteger(criticalPct) ||
      criticalPct < 1 ||
      criticalPct > 500
    ) {
      setSaveError(
        'El umbral crítico de presupuesto debe estar entre 1% y 500%.',
      );
      return;
    }

    if (criticalPct < warningPct) {
      setSaveError(
        'El umbral crítico debe ser mayor o igual al umbral de aviso.',
      );
      return;
    }

    setSaving(true);
    try {
      const updated = await api.updateHousehold({
        cardDueAlertDays: dueDays,
        budgetAlertWarningPct: warningPct,
        budgetAlertCriticalPct: criticalPct,
        whatsappAlertsEnabled,
      });
      hydrateForm(updated);
      onChanged();
      setSaveSuccess('Preferencias de notificaciones guardadas correctamente.');
    } catch (err) {
      setSaveError(
        err instanceof Error
          ? err.message
          : 'No se pudo guardar la configuración de notificaciones.',
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      {loadError && (
        <ErrorAlert
          message={loadError}
          onRetry={() => {
            void loadSettings();
          }}
        />
      )}

      <Card>
        <CardHeader
          icon={Bell}
          iconClassName="h-4 w-4 text-amber-600 dark:text-amber-400"
          title="Umbrales de alertas"
        />

        {loading && !household ? (
          <div className="space-y-3 p-4 sm:p-5">
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
              <div className="h-10 animate-pulse rounded-xl bg-gray-100 dark:bg-gray-700" />
              <div className="h-10 animate-pulse rounded-xl bg-gray-100 dark:bg-gray-700" />
              <div className="h-10 animate-pulse rounded-xl bg-gray-100 dark:bg-gray-700" />
            </div>
            <div className="h-10 animate-pulse rounded-xl bg-gray-100 dark:bg-gray-700" />
          </div>
        ) : (
          <form onSubmit={handleSave} className="space-y-4 p-4 sm:p-5">
            {saveError && <ErrorAlert message={saveError} />}
            {saveSuccess && <SuccessAlert message={saveSuccess} />}

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
              <FormField
                htmlFor="notifications-card-days"
                label="Aviso tarjetas (días antes)"
              >
                <input
                  id="notifications-card-days"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={30}
                  step={1}
                  value={cardDueAlertDays}
                  onChange={(e) => setCardDueAlertDays(e.target.value)}
                  required
                  className={inputClass}
                />
              </FormField>

              <FormField
                htmlFor="notifications-budget-warning"
                label="Presupuesto aviso (%)"
              >
                <input
                  id="notifications-budget-warning"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={100}
                  step={1}
                  value={budgetAlertWarningPct}
                  onChange={(e) => setBudgetAlertWarningPct(e.target.value)}
                  required
                  className={inputClass}
                />
              </FormField>

              <FormField
                htmlFor="notifications-budget-critical"
                label="Presupuesto crítico (%)"
              >
                <input
                  id="notifications-budget-critical"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={500}
                  step={1}
                  value={budgetAlertCriticalPct}
                  onChange={(e) => setBudgetAlertCriticalPct(e.target.value)}
                  required
                  className={inputClass}
                />
              </FormField>
            </div>

            <ToggleRow
              label="Alertas proactivas por WhatsApp"
              checked={whatsappAlertsEnabled}
              onChange={setWhatsappAlertsEnabled}
            />

            <div className="flex justify-end pt-1">
              <button
                type="submit"
                disabled={saving || !household}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-blue-700 disabled:opacity-50 sm:w-auto"
              >
                {saving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                <span>Guardar preferencias</span>
              </button>
            </div>
          </form>
        )}
      </Card>
    </div>
  );
}
