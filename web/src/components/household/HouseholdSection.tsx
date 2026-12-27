import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Monitor,
  Moon,
  Palette,
  Save,
  SlidersHorizontal,
  Sun,
  Users,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  usePreferences,
  type ThemeMode,
} from '../../context/PreferencesContext';
import { api } from '../../lib/api';
import {
  CURRENCIES,
  HOUSEHOLD_ROLE_META,
  HOUSEHOLD_TIMEZONES,
} from '../../lib/constants';
import { cn, formatDate } from '../../lib/format';
import type { CurrencyCode, HouseholdDetail } from '../../types/models';
import { Card, CardHeader } from '../ui/Card';
import { ErrorAlert } from '../ui/ErrorAlert';
import { FormField, ToggleRow, inputClass, labelClass } from '../ui/FormFields';
import { SegmentedControl } from '../ui/SegmentedControl';

const THEME_OPTIONS: Array<{
  id: ThemeMode;
  label: string;
  icon: typeof Sun;
}> = [
  { id: 'light', label: 'Claro', icon: Sun },
  { id: 'dark', label: 'Oscuro', icon: Moon },
  { id: 'system', label: 'Sistema', icon: Monitor },
];

export interface HouseholdSectionProps {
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

function getInitials(displayName: string, email: string): string {
  const source = displayName.trim() || email.trim();
  if (!source) return '?';
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export function HouseholdSection({
  refreshKey,
  onChanged,
}: HouseholdSectionProps) {
  const { user, refreshMe, updateHouseholdContext } = useAuth();
  const { themeMode, setThemeMode, privacyMode, setPrivacyMode } =
    usePreferences();

  const [household, setHousehold] = useState<HouseholdDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Settings form state
  const [name, setName] = useState('');
  const [baseCurrencyCode, setBaseCurrencyCode] = useState<CurrencyCode>('UYU');
  const [timeZone, setTimeZone] = useState('America/Montevideo');
  const [cardDueAlertDays, setCardDueAlertDays] = useState('3');
  const [budgetAlertWarningPct, setBudgetAlertWarningPct] = useState('80');
  const [budgetAlertCriticalPct, setBudgetAlertCriticalPct] = useState('100');
  const [whatsappAlertsEnabled, setWhatsappAlertsEnabled] = useState(true);
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsError, setSettingsError] = useState<string | null>(null);
  const [settingsSuccess, setSettingsSuccess] = useState<string | null>(null);

  // Password form state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);

  const hydrateForm = useCallback((data: HouseholdDetail) => {
    setHousehold(data);
    setName(data.name);
    setBaseCurrencyCode(data.baseCurrencyCode);
    setTimeZone(data.timeZone);
    setCardDueAlertDays(String(data.cardDueAlertDays));
    setBudgetAlertWarningPct(String(data.budgetAlertWarningPct));
    setBudgetAlertCriticalPct(String(data.budgetAlertCriticalPct));
    setWhatsappAlertsEnabled(data.whatsappAlertsEnabled);
  }, []);

  const loadHousehold = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const data = await api.getHousehold();
      hydrateForm(data);
    } catch (err) {
      setLoadError(
        err instanceof Error
          ? err.message
          : 'No se pudo cargar la configuración del hogar.',
      );
    } finally {
      setLoading(false);
    }
  }, [hydrateForm]);

  useEffect(() => {
    void loadHousehold();
  }, [loadHousehold, refreshKey]);

  const timeZoneOptions = useMemo(() => {
    const exists = HOUSEHOLD_TIMEZONES.some((tz) => tz.value === timeZone);
    if (!timeZone || exists) return HOUSEHOLD_TIMEZONES;
    return [{ value: timeZone, label: `${timeZone} (personalizada)` }, ...HOUSEHOLD_TIMEZONES];
  }, [timeZone]);

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    setSettingsError(null);
    setSettingsSuccess(null);

    const trimmedName = name.trim();
    if (!trimmedName) {
      setSettingsError('Ingresá un nombre para el hogar.');
      return;
    }

    const dueDays = Number(cardDueAlertDays);
    if (!Number.isInteger(dueDays) || dueDays < 0 || dueDays > 30) {
      setSettingsError(
        'Los días de aviso de tarjetas deben ser un número entero entre 0 y 30.',
      );
      return;
    }

    const warningPct = Number(budgetAlertWarningPct);
    if (!Number.isInteger(warningPct) || warningPct < 1 || warningPct > 100) {
      setSettingsError(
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
      setSettingsError(
        'El umbral crítico de presupuesto debe estar entre 1% y 500%.',
      );
      return;
    }

    if (criticalPct < warningPct) {
      setSettingsError(
        'El umbral crítico debe ser mayor o igual al umbral de aviso.',
      );
      return;
    }

    setSavingSettings(true);
    try {
      const updated = await api.updateHousehold({
        name: trimmedName,
        baseCurrencyCode,
        timeZone,
        cardDueAlertDays: dueDays,
        budgetAlertWarningPct: warningPct,
        budgetAlertCriticalPct: criticalPct,
        whatsappAlertsEnabled,
      });
      hydrateForm(updated);
      updateHouseholdContext({
        name: updated.name,
        baseCurrencyCode: updated.baseCurrencyCode,
      });
      await refreshMe().catch(() => undefined);
      onChanged();
      setSettingsSuccess('Configuración del hogar actualizada correctamente.');
    } catch (err) {
      setSettingsError(
        err instanceof Error
          ? err.message
          : 'No se pudo guardar la configuración.',
      );
    } finally {
      setSavingSettings(false);
    }
  };

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    setPasswordError(null);
    setPasswordSuccess(null);

    if (!currentPassword) {
      setPasswordError('Ingresá tu contraseña actual.');
      return;
    }
    if (newPassword.length < 8) {
      setPasswordError('La nueva contraseña debe tener al menos 8 caracteres.');
      return;
    }
    if (newPassword === currentPassword) {
      setPasswordError(
        'La nueva contraseña debe ser diferente a la contraseña actual.',
      );
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('Las contraseñas nuevas no coinciden.');
      return;
    }

    setSavingPassword(true);
    try {
      const res = await api.changePassword({
        currentPassword,
        newPassword,
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setShowCurrentPassword(false);
      setShowNewPassword(false);
      setPasswordSuccess(
        res.message || 'Contraseña actualizada correctamente.',
      );
    } catch (err) {
      setPasswordError(
        err instanceof Error
          ? err.message
          : 'No se pudo cambiar la contraseña.',
      );
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <div className="space-y-4">
      {loadError && (
        <ErrorAlert
          message={loadError}
          onRetry={() => {
            void loadHousehold();
          }}
        />
      )}

      {/* 0. Apariencia y privacidad */}
      <Card>
        <CardHeader
          icon={Palette}
          iconClassName="h-4 w-4 text-violet-600 dark:text-violet-400"
          title="Apariencia y privacidad"
        />
        <div className="space-y-4 p-4 sm:p-5">
          <div>
            <span className={labelClass}>Tema</span>
            <SegmentedControl<ThemeMode>
              options={THEME_OPTIONS}
              value={themeMode}
              onChange={setThemeMode}
            />
          </div>

          <ToggleRow
            label="Ocultar montos (modo privacidad)"
            checked={privacyMode}
            onChange={setPrivacyMode}
          />
        </div>
      </Card>

      {/* 1. Miembros del hogar */}
      <Card>
        <CardHeader
          icon={Users}
          iconClassName="h-4 w-4 text-indigo-600 dark:text-indigo-400"
          title="Miembros del hogar"
          count={household?.members.length}
        />

        {loading && !household ? (
          <div className="divide-y divide-gray-100 dark:divide-gray-700/70">
            {Array.from({ length: 2 }).map((_, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between gap-3 px-4 py-3"
              >
                <div className="flex items-center gap-3">
                  <div className="h-9 w-9 animate-pulse rounded-full bg-gray-100 dark:bg-gray-700" />
                  <div className="space-y-1.5">
                    <div className="h-3.5 w-32 animate-pulse rounded bg-gray-100 dark:bg-gray-700" />
                    <div className="h-3 w-44 animate-pulse rounded bg-gray-100 dark:bg-gray-700" />
                  </div>
                </div>
                <div className="h-5 w-16 animate-pulse rounded-full bg-gray-100 dark:bg-gray-700" />
              </div>
            ))}
          </div>
        ) : household && household.members.length > 0 ? (
          <ul className="divide-y divide-gray-100 dark:divide-gray-700/70">
            {household.members.map((member) => {
              const roleMeta = HOUSEHOLD_ROLE_META[member.role] ?? {
                label: member.role,
                className:
                  'bg-gray-100 text-gray-700 border-gray-200 dark:bg-gray-700 dark:text-gray-200 dark:border-gray-600',
              };
              const isCurrentUser = user?.id === member.userId;

              return (
                <li
                  key={member.id}
                  className="flex items-center justify-between gap-3 px-4 py-3"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-xs font-semibold text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300">
                      {getInitials(member.displayName, member.email)}
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="truncate text-sm font-medium text-gray-900 dark:text-white">
                          {member.displayName}
                        </span>
                        {isCurrentUser && (
                          <span className="rounded-full bg-blue-50 px-1.5 py-0.5 text-[10px] font-semibold text-blue-700 dark:bg-blue-900/30 dark:text-blue-300">
                            Vos
                          </span>
                        )}
                      </div>
                      <div className="truncate text-xs text-gray-500 dark:text-gray-400">
                        {member.email}
                      </div>
                      {member.joinedAt && (
                        <div className="mt-0.5 text-[11px] text-gray-400 dark:text-gray-500">
                          Desde {formatDate(member.joinedAt)}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <span
                      className={cn(
                        'rounded-full border px-2 py-0.5 text-[11px] font-medium',
                        roleMeta.className,
                      )}
                    >
                      {roleMeta.label}
                    </span>
                    <span
                      className={cn(
                        'inline-flex items-center gap-1 text-[11px] font-medium',
                        member.isActive
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-gray-400 dark:text-gray-500',
                      )}
                    >
                      <span
                        className={cn(
                          'h-1.5 w-1.5 rounded-full',
                          member.isActive ? 'bg-emerald-500' : 'bg-gray-400',
                        )}
                      />
                      <span>{member.isActive ? 'Activo' : 'Inactivo'}</span>
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <div className="px-4 py-6 text-center text-sm text-gray-500 dark:text-gray-400">
            No se encontraron miembros registrados.
          </div>
        )}
      </Card>

      {/* 2. Configuración y alertas */}
      <Card>
        <CardHeader
          icon={SlidersHorizontal}
          iconClassName="h-4 w-4 text-blue-600 dark:text-blue-400"
          title="Configuración y alertas"
        />

        {loading && !household ? (
          <div className="space-y-3 p-4">
            <div className="h-10 animate-pulse rounded-xl bg-gray-100 dark:bg-gray-700" />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="h-10 animate-pulse rounded-xl bg-gray-100 dark:bg-gray-700" />
              <div className="h-10 animate-pulse rounded-xl bg-gray-100 dark:bg-gray-700" />
            </div>
            <div className="h-10 animate-pulse rounded-xl bg-gray-100 dark:bg-gray-700" />
          </div>
        ) : (
          <form onSubmit={handleSaveSettings} className="space-y-4 p-4 sm:p-5">
            {settingsError && <ErrorAlert message={settingsError} />}
            {settingsSuccess && <SuccessAlert message={settingsSuccess} />}

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <FormField
                htmlFor="household-name"
                label="Nombre del hogar"
                className="sm:col-span-2"
              >
                <input
                  id="household-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={100}
                  required
                  className={inputClass}
                  placeholder="Ej. Familia Pérez"
                />
              </FormField>

              <FormField htmlFor="household-currency" label="Moneda base">
                <select
                  id="household-currency"
                  value={baseCurrencyCode}
                  onChange={(e) =>
                    setBaseCurrencyCode(e.target.value as CurrencyCode)
                  }
                  className={inputClass}
                >
                  {CURRENCIES.map((code) => (
                    <option key={code} value={code}>
                      {code}
                    </option>
                  ))}
                </select>
              </FormField>

              <FormField htmlFor="household-timezone" label="Zona horaria">
                <select
                  id="household-timezone"
                  value={timeZone}
                  onChange={(e) => setTimeZone(e.target.value)}
                  className={inputClass}
                >
                  {timeZoneOptions.map((tz) => (
                    <option key={tz.value} value={tz.value}>
                      {tz.label}
                    </option>
                  ))}
                </select>
              </FormField>
            </div>

            <div className="border-t border-gray-100 pt-4 dark:border-gray-700/70">
              <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                Umbrales de alertas
              </h3>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
                <FormField
                  htmlFor="household-card-days"
                  label="Aviso tarjetas (días antes)"
                >
                  <input
                    id="household-card-days"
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
                  htmlFor="household-budget-warning"
                  label="Presupuesto aviso (%)"
                >
                  <input
                    id="household-budget-warning"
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
                  htmlFor="household-budget-critical"
                  label="Presupuesto crítico (%)"
                >
                  <input
                    id="household-budget-critical"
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
                className="mt-3.5"
              />
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="submit"
                disabled={savingSettings || !household}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-blue-700 disabled:opacity-50 sm:w-auto"
              >
                {savingSettings ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                <span>Guardar configuración</span>
              </button>
            </div>
          </form>
        )}
      </Card>

      {/* 3. Cambiar mi contraseña */}
      <Card>
        <CardHeader
          icon={KeyRound}
          iconClassName="h-4 w-4 text-amber-600 dark:text-amber-400"
          title="Cambiar mi contraseña"
        />

        <form onSubmit={handleChangePassword} className="space-y-4 p-4 sm:p-5">
          {passwordError && <ErrorAlert message={passwordError} />}
          {passwordSuccess && <SuccessAlert message={passwordSuccess} />}

          <FormField htmlFor="current-password" label="Contraseña actual">
            <div className="relative">
              <input
                id="current-password"
                type={showCurrentPassword ? 'text' : 'password'}
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                required
                className={cn(inputClass, 'pr-10')}
              />
              <button
                type="button"
                onClick={() => setShowCurrentPassword((v) => !v)}
                aria-label={
                  showCurrentPassword
                    ? 'Ocultar contraseña actual'
                    : 'Mostrar contraseña actual'
                }
                className="absolute inset-y-0 right-0 flex items-center px-3 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
              >
                {showCurrentPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
          </FormField>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <FormField
              htmlFor="new-password"
              label="Nueva contraseña (mínimo 8 caracteres)"
            >
              <div className="relative">
                <input
                  id="new-password"
                  type={showNewPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  minLength={8}
                  maxLength={128}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                  className={cn(inputClass, 'pr-10')}
                />
                <button
                  type="button"
                  onClick={() => setShowNewPassword((v) => !v)}
                  aria-label={
                    showNewPassword
                      ? 'Ocultar nueva contraseña'
                      : 'Mostrar nueva contraseña'
                  }
                  className="absolute inset-y-0 right-0 flex items-center px-3 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
                >
                  {showNewPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </FormField>

            <FormField
              htmlFor="confirm-password"
              label="Confirmar nueva contraseña"
            >
              <input
                id="confirm-password"
                type={showNewPassword ? 'text' : 'password'}
                autoComplete="new-password"
                minLength={8}
                maxLength={128}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
                className={inputClass}
              />
            </FormField>
          </div>

          <div className="flex justify-end pt-1">
            <button
              type="submit"
              disabled={savingPassword}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gray-900 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-gray-800 disabled:opacity-50 dark:bg-blue-600 dark:hover:bg-blue-700 sm:w-auto"
            >
              {savingPassword ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <KeyRound className="h-4 w-4" />
              )}
              <span>Actualizar contraseña</span>
            </button>
          </div>
        </form>
      </Card>
    </div>
  );
}
