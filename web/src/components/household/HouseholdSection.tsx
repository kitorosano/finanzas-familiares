import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  Link2,
  Loader2,
  Save,
  SlidersHorizontal,
  UserPlus,
  Users,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../lib/api';
import {
  CURRENCIES,
  HOUSEHOLD_ROLE_META,
  HOUSEHOLD_TIMEZONES,
} from '../../lib/constants';
import { cn, formatDate } from '../../lib/format';
import type {
  CurrencyCode,
  HouseholdDetail,
  HouseholdInvitation,
  InvitationStatus,
} from '../../types/models';
import { Card, CardHeader } from '../ui/Card';
import { ErrorAlert } from '../ui/ErrorAlert';
import { FormField, inputClass } from '../ui/FormFields';
import { InviteMemberModal } from './InviteMemberModal';

const INVITATION_STATUS_META: Record<
  InvitationStatus,
  { label: string; className: string }
> = {
  active: {
    label: 'Activa',
    className:
      'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-300 dark:border-emerald-800/50',
  },
  used: {
    label: 'Usada',
    className:
      'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-900/30 dark:text-blue-300 dark:border-blue-800/50',
  },
  expired: {
    label: 'Vencida',
    className:
      'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-800/50',
  },
  revoked: {
    label: 'Revocada',
    className:
      'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-900/30 dark:text-rose-300 dark:border-rose-800/50',
  },
};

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
  const {
    user,
    household: authHousehold,
    refreshMe,
    updateHouseholdContext,
  } = useAuth();

  const canManageInvitations =
    authHousehold?.role === 'owner' || authHousehold?.role === 'admin';

  const [household, setHousehold] = useState<HouseholdDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Invitations state
  const [invitations, setInvitations] = useState<HouseholdInvitation[]>([]);
  const [invitationsLoading, setInvitationsLoading] = useState(false);
  const [invitationsError, setInvitationsError] = useState<string | null>(null);
  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const [confirmRevokeId, setConfirmRevokeId] = useState<string | null>(null);
  const [revokingId, setRevokingId] = useState<string | null>(null);

  // Settings form state
  const [name, setName] = useState('');
  const [baseCurrencyCode, setBaseCurrencyCode] = useState<CurrencyCode>('UYU');
  const [timeZone, setTimeZone] = useState('America/Montevideo');
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsError, setSettingsError] = useState<string | null>(null);
  const [settingsSuccess, setSettingsSuccess] = useState<string | null>(null);

  const hydrateForm = useCallback((data: HouseholdDetail) => {
    setHousehold(data);
    setName(data.name);
    setBaseCurrencyCode(data.baseCurrencyCode);
    setTimeZone(data.timeZone);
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

  const loadInvitations = useCallback(async () => {
    if (!canManageInvitations) return;
    setInvitationsLoading(true);
    setInvitationsError(null);
    try {
      const list = await api.listInvitations();
      setInvitations(list);
    } catch (err) {
      setInvitationsError(
        err instanceof Error
          ? err.message
          : 'No se pudieron cargar las invitaciones.',
      );
    } finally {
      setInvitationsLoading(false);
    }
  }, [canManageInvitations]);

  useEffect(() => {
    void loadHousehold();
  }, [loadHousehold, refreshKey]);

  useEffect(() => {
    void loadInvitations();
  }, [loadInvitations, refreshKey]);

  const handleRevokeInvitation = async (invitationId: string) => {
    setRevokingId(invitationId);
    setInvitationsError(null);
    try {
      const updated = await api.revokeInvitation(invitationId);
      setInvitations((prev) =>
        prev.map((inv) => (inv.id === invitationId ? updated : inv)),
      );
      setConfirmRevokeId(null);
    } catch (err) {
      setInvitationsError(
        err instanceof Error
          ? err.message
          : 'No se pudo revocar la invitación.',
      );
    } finally {
      setRevokingId(null);
    }
  };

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

    setSavingSettings(true);
    try {
      const updated = await api.updateHousehold({
        name: trimmedName,
        baseCurrencyCode,
        timeZone,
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

      {/* 2. Invitaciones al hogar */}
      {canManageInvitations && (
        <Card>
          <CardHeader
            icon={Link2}
            iconClassName="h-4 w-4 text-emerald-600 dark:text-emerald-400"
            title="Invitaciones al hogar"
            count={invitations.length}
            action={
              <button
                type="button"
                onClick={() => setInviteModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-blue-700"
              >
                <UserPlus className="h-3.5 w-3.5" />
                <span>Invitar</span>
              </button>
            }
          />

          {invitationsError && (
            <div className="border-b border-gray-100 p-3 dark:border-gray-700/70">
              <ErrorAlert
                message={invitationsError}
                compact
                onRetry={() => {
                  void loadInvitations();
                }}
              />
            </div>
          )}

          {invitationsLoading && invitations.length === 0 ? (
            <div className="divide-y divide-gray-100 dark:divide-gray-700/70">
              {Array.from({ length: 2 }).map((_, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between gap-3 px-4 py-3"
                >
                  <div className="space-y-1.5">
                    <div className="h-3.5 w-40 animate-pulse rounded bg-gray-100 dark:bg-gray-700" />
                    <div className="h-3 w-52 animate-pulse rounded bg-gray-100 dark:bg-gray-700" />
                  </div>
                  <div className="h-5 w-16 animate-pulse rounded-full bg-gray-100 dark:bg-gray-700" />
                </div>
              ))}
            </div>
          ) : invitations.length > 0 ? (
            <ul className="divide-y divide-gray-100 dark:divide-gray-700/70">
              {invitations.map((inv) => {
                const roleMeta = HOUSEHOLD_ROLE_META[inv.role] ?? {
                  label: inv.role,
                  className:
                    'bg-gray-100 text-gray-700 border-gray-200 dark:bg-gray-700 dark:text-gray-200 dark:border-gray-600',
                };
                const statusMeta = INVITATION_STATUS_META[inv.status];
                const isConfirming = confirmRevokeId === inv.id;
                const isRevoking = revokingId === inv.id;

                return (
                  <li
                    key={inv.id}
                    className="flex flex-col gap-2.5 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="truncate text-sm font-medium text-gray-900 dark:text-white">
                          {inv.invitedEmail ?? 'Enlace abierto'}
                        </span>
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
                            'rounded-full border px-2 py-0.5 text-[11px] font-medium',
                            statusMeta.className,
                          )}
                        >
                          {statusMeta.label}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-gray-500 dark:text-gray-400">
                        <span>
                          Usos: {inv.usesCount}/{inv.maxUses}
                        </span>
                        <span>Vence: {formatDate(inv.expiresAt)}</span>
                        {inv.createdByName && (
                          <span>Por: {inv.createdByName}</span>
                        )}
                      </div>
                    </div>

                    {inv.status === 'active' && (
                      <div className="flex shrink-0 items-center gap-2">
                        {isConfirming ? (
                          <>
                            <button
                              type="button"
                              onClick={() => setConfirmRevokeId(null)}
                              disabled={isRevoking}
                              className="rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-200 dark:hover:bg-gray-600"
                            >
                              Cancelar
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                void handleRevokeInvitation(inv.id);
                              }}
                              disabled={isRevoking}
                              className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
                            >
                              {isRevoking && (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              )}
                              <span>Confirmar</span>
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmRevokeId(inv.id)}
                            className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-100 dark:border-rose-800/50 dark:bg-rose-900/20 dark:text-rose-300 dark:hover:bg-rose-900/40"
                          >
                            Revocar
                          </button>
                        )}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="px-4 py-6 text-center text-sm text-gray-500 dark:text-gray-400">
              No hay invitaciones generadas todavía.
            </div>
          )}
        </Card>
      )}

      {/* 3. Configuración del hogar */}
      <Card>
        <CardHeader
          icon={SlidersHorizontal}
          iconClassName="h-4 w-4 text-blue-600 dark:text-blue-400"
          title="Configuración del hogar"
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

      {canManageInvitations && (
        <InviteMemberModal
          open={inviteModalOpen}
          onClose={() => setInviteModalOpen(false)}
          onCreated={() => {
            void loadInvitations();
          }}
        />
      )}
    </div>
  );
}
