import { useEffect, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  LogOut,
  Save,
  User,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../lib/api';
import { cn } from '../../lib/format';
import { Card, CardHeader } from '../ui/Card';
import { ErrorAlert } from '../ui/ErrorAlert';
import { FormField, inputClass } from '../ui/FormFields';

export interface UserSectionProps {
  onChanged?: () => void;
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

export function UserSection({ onChanged }: UserSectionProps) {
  const { user, logout, refreshMe, updateUserContext } = useAuth();

  // Profile form state
  const [displayName, setDisplayName] = useState(user?.displayName ?? '');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileSuccess, setProfileSuccess] = useState<string | null>(null);

  // Password form state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);

  useEffect(() => {
    setDisplayName(user?.displayName ?? '');
  }, [user?.displayName]);

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setProfileError(null);
    setProfileSuccess(null);

    const trimmed = displayName.trim();
    if (!trimmed) {
      setProfileError('Ingresá tu nombre a mostrar.');
      return;
    }
    if (trimmed.length > 100) {
      setProfileError('El nombre a mostrar no puede superar los 100 caracteres.');
      return;
    }

    setSavingProfile(true);
    try {
      const updatedUser = await api.updateProfile({ displayName: trimmed });
      setDisplayName(updatedUser.displayName);
      updateUserContext(updatedUser);
      await refreshMe().catch(() => undefined);
      onChanged?.();
      setProfileSuccess('Nombre actualizado correctamente.');
    } catch (err) {
      setProfileError(
        err instanceof Error
          ? err.message
          : 'No se pudo actualizar tu nombre.',
      );
    } finally {
      setSavingProfile(false);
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
      {/* 1. Mi perfil */}
      <Card>
        <CardHeader
          icon={User}
          iconClassName="h-4 w-4 text-slate-600 dark:text-slate-300"
          title="Mi perfil"
        />

        <form onSubmit={handleSaveProfile} className="space-y-4 p-4 sm:p-5">
          {profileError && <ErrorAlert message={profileError} />}
          {profileSuccess && <SuccessAlert message={profileSuccess} />}

          <div className="flex items-center gap-3">
            <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-slate-100 text-sm font-semibold text-slate-700 dark:bg-slate-700 dark:text-slate-200">
              {getInitials(displayName, user?.email ?? '')}
            </span>
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold text-gray-900 dark:text-white">
                {displayName.trim() || user?.displayName || 'Usuario'}
              </div>
              <div className="truncate text-xs text-gray-500 dark:text-gray-400">
                {user?.email ?? ''}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <FormField htmlFor="user-display-name" label="Nombre a mostrar">
              <input
                id="user-display-name"
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                minLength={1}
                maxLength={100}
                required
                className={inputClass}
                placeholder="Tu nombre"
              />
            </FormField>

            <FormField htmlFor="user-email" label="Correo electrónico">
              <input
                id="user-email"
                type="email"
                value={user?.email ?? ''}
                readOnly
                disabled
                className={cn(
                  inputClass,
                  'cursor-not-allowed bg-gray-50 text-gray-500 dark:bg-gray-900/50 dark:text-gray-400',
                )}
              />
            </FormField>
          </div>

          <div className="flex justify-end pt-1">
            <button
              type="submit"
              disabled={savingProfile}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-blue-700 disabled:opacity-50 sm:w-auto"
            >
              {savingProfile ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              <span>Guardar nombre</span>
            </button>
          </div>
        </form>
      </Card>

      {/* 2. Cambiar mi contraseña */}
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

      {/* 3. Sesión */}
      <Card>
        <CardHeader
          icon={LogOut}
          iconClassName="h-4 w-4 text-rose-600 dark:text-rose-400"
          title="Sesión"
        />

        <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <div className="min-w-0">
            <div className="text-sm font-medium text-gray-900 dark:text-white">
              Sesión iniciada
            </div>
            <div className="truncate text-xs text-gray-500 dark:text-gray-400">
              {user?.email ?? ''}
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              void logout();
            }}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm font-semibold text-rose-700 transition-colors hover:bg-rose-100 dark:border-rose-800/60 dark:bg-rose-900/20 dark:text-rose-300 dark:hover:bg-rose-900/40 sm:w-auto"
          >
            <LogOut className="h-4 w-4" />
            <span>Cerrar sesión</span>
          </button>
        </div>
      </Card>
    </div>
  );
}
