import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  CalendarClock,
  Eye,
  EyeOff,
  Home,
  Loader2,
  Lock,
  LogOut,
  Mail,
  User,
  UserPlus,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ApiError, api } from '../lib/api';
import { HOUSEHOLD_ROLE_META } from '../lib/constants';
import { cn, formatDate } from '../lib/format';
import type { PublicInvitationInfo } from '../types/models';

export interface JoinHouseholdPageProps {
  token: string;
  onJoined: () => void;
  onGoToLogin: () => void;
  onGoHome: () => void;
}

function mapInvitationError(err: unknown): string {
  if (err instanceof ApiError) {
    switch (err.code) {
      case 'INVITATION_NOT_FOUND':
        return 'El enlace de invitación no existe o no es válido.';
      case 'INVITATION_EXPIRED':
        return 'Esta invitación venció. Pedí un enlace nuevo al administrador del hogar.';
      case 'INVITATION_REVOKED':
        return 'Esta invitación fue revocada por un administrador del hogar.';
      case 'INVITATION_ALREADY_USED':
        return 'Esta invitación ya alcanzó el límite máximo de usos.';
      default:
        return err.message;
    }
  }
  return 'No se pudo verificar la invitación. Intentá nuevamente.';
}

export default function JoinHouseholdPage({
  token,
  onJoined,
  onGoToLogin,
  onGoHome,
}: JoinHouseholdPageProps) {
  const { user, logout, establishSession } = useAuth();

  const [info, setInfo] = useState<PublicInvitationInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    if (user) {
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setLoadError(null);
    setInfo(null);

    (async () => {
      try {
        const data = await api.getPublicInvitation(token);
        if (cancelled) return;
        setInfo(data);
        if (data.invitedEmail) {
          setEmail(data.invitedEmail);
        }
      } catch (err) {
        if (!cancelled) {
          setLoadError(mapInvitationError(err));
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [token, user]);

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await logout();
    } finally {
      setLoggingOut(false);
    }
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSubmitError(null);

    const trimmedName = displayName.trim();
    const trimmedEmail = (info?.invitedEmail ?? email).trim();

    if (!trimmedName) {
      setSubmitError('Ingresá tu nombre.');
      return;
    }
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setSubmitError('Ingresá un email válido.');
      return;
    }
    if (password.length < 8) {
      setSubmitError('La contraseña debe tener al menos 8 caracteres.');
      return;
    }
    if (password.length > 128) {
      setSubmitError('La contraseña no puede superar los 128 caracteres.');
      return;
    }
    if (password !== confirmPassword) {
      setSubmitError('Las contraseñas no coinciden.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.acceptInvitation(token, {
        displayName: trimmedName,
        email: trimmedEmail,
        password,
      });
      establishSession(res);
      onJoined();
    } catch (err) {
      if (err instanceof ApiError) {
        setSubmitError(err.message);
      } else {
        setSubmitError('No se pudo aceptar la invitación. Intentá nuevamente.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const roleMeta = info
    ? HOUSEHOLD_ROLE_META[info.role] ?? {
        label: info.role,
        className:
          'bg-gray-100 text-gray-700 border-gray-200 dark:bg-gray-700 dark:text-gray-200 dark:border-gray-600',
      }
    : null;

  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-gray-50 px-4 py-8 dark:bg-gray-900">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex flex-col items-center text-center">
          <img
            src="/pwa-192x192.png"
            alt="Finanzas Familiares"
            className="mb-3 h-16 w-16 rounded-2xl shadow-md"
          />
          <h1 className="text-xl font-bold tracking-tight text-gray-900 dark:text-white">
            Finanzas Familiares
          </h1>
        </div>

        <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-700 dark:bg-gray-800 sm:p-6">
          {user ? (
            <div className="space-y-4 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-50 text-amber-600 dark:bg-amber-900/30 dark:text-amber-300">
                <AlertCircle className="h-6 w-6" />
              </div>
              <div className="space-y-1.5">
                <h2 className="text-base font-semibold text-gray-900 dark:text-white">
                  Tenés una sesión activa
                </h2>
                <p className="text-sm text-gray-600 dark:text-gray-300">
                  Iniciaste sesión como <span className="font-medium">{user.email}</span>. Para aceptar esta invitación y unirte a un hogar, primero cerrá sesión.
                </p>
              </div>
              <div className="flex flex-col gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    void handleLogout();
                  }}
                  disabled={loggingOut}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
                >
                  {loggingOut ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <LogOut className="h-4 w-4" />
                  )}
                  <span>Cerrar sesión</span>
                </button>
                <button
                  type="button"
                  onClick={onGoHome}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-gray-300 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-200 dark:hover:bg-gray-600"
                >
                  <Home className="h-4 w-4" />
                  <span>Ir al inicio</span>
                </button>
              </div>
            </div>
          ) : loading ? (
            <div className="flex flex-col items-center gap-3 py-8 text-center">
              <Loader2 className="h-7 w-7 animate-spin text-blue-600" />
              <p className="text-sm text-gray-500 dark:text-gray-400">
                Verificando invitación...
              </p>
            </div>
          ) : loadError || !info ? (
            <div className="space-y-4 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-rose-50 text-rose-600 dark:bg-rose-900/30 dark:text-rose-300">
                <AlertCircle className="h-6 w-6" />
              </div>
              <div className="space-y-1.5">
                <h2 className="text-base font-semibold text-gray-900 dark:text-white">
                  Invitación no disponible
                </h2>
                <p className="text-sm text-gray-600 dark:text-gray-300">
                  {loadError ?? 'No se pudo cargar la invitación.'}
                </p>
              </div>
              <button
                type="button"
                onClick={onGoToLogin}
                className="inline-flex w-full items-center justify-center rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
              >
                Ir al inicio de sesión
              </button>
            </div>
          ) : (
            <form
              onSubmit={(e) => {
                void handleSubmit(e);
              }}
              className="space-y-4"
              noValidate
            >
              <div className="space-y-2 border-b border-gray-100 pb-4 text-center dark:border-gray-700">
                <h2 className="text-base font-semibold text-gray-900 dark:text-white">
                  Te invitaron a unirte a {info.householdName}
                </h2>
                <div className="flex flex-wrap items-center justify-center gap-2 text-xs">
                  {roleMeta && (
                    <span
                      className={cn(
                        'rounded-full border px-2 py-0.5 font-medium',
                        roleMeta.className,
                      )}
                    >
                      Rol: {roleMeta.label}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1 text-gray-500 dark:text-gray-400">
                    <CalendarClock className="h-3.5 w-3.5" />
                    <span>Vence {formatDate(info.expiresAt)}</span>
                  </span>
                </div>
              </div>

              {submitError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-sm text-rose-700 dark:border-rose-800/60 dark:bg-rose-900/20 dark:text-rose-300"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{submitError}</span>
                </div>
              )}

              <div>
                <label
                  htmlFor="join-name"
                  className="mb-1.5 block text-xs font-medium text-gray-700 dark:text-gray-300"
                >
                  Tu nombre
                </label>
                <div className="relative">
                  <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                  <input
                    id="join-name"
                    type="text"
                    autoComplete="name"
                    required
                    maxLength={120}
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    disabled={submitting}
                    placeholder="Ej. Ana García"
                    className="block w-full rounded-xl border border-gray-300 bg-gray-50 py-2.5 pl-9 pr-3 text-base text-gray-900 placeholder-gray-400 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 disabled:opacity-60 sm:text-sm dark:border-gray-600 dark:bg-gray-700/60 dark:text-white dark:placeholder-gray-400 dark:focus:border-blue-400 dark:focus:bg-gray-700"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="join-email"
                  className="mb-1.5 block text-xs font-medium text-gray-700 dark:text-gray-300"
                >
                  Email
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                  <input
                    id="join-email"
                    type="email"
                    autoComplete="email"
                    required
                    value={info.invitedEmail ?? email}
                    onChange={(e) => setEmail(e.target.value)}
                    readOnly={Boolean(info.invitedEmail)}
                    disabled={submitting || Boolean(info.invitedEmail)}
                    placeholder="nombre@ejemplo.com"
                    className="block w-full rounded-xl border border-gray-300 bg-gray-50 py-2.5 pl-9 pr-3 text-base text-gray-900 placeholder-gray-400 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 disabled:opacity-70 sm:text-sm dark:border-gray-600 dark:bg-gray-700/60 dark:text-white dark:placeholder-gray-400 dark:focus:border-blue-400 dark:focus:bg-gray-700"
                  />
                </div>
                {info.invitedEmail && (
                  <p className="mt-1 text-[11px] text-gray-500 dark:text-gray-400">
                    Esta invitación está restringida a este email.
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="join-password"
                  className="mb-1.5 block text-xs font-medium text-gray-700 dark:text-gray-300"
                >
                  Contraseña (mínimo 8 caracteres)
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                  <input
                    id="join-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    minLength={8}
                    maxLength={128}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    disabled={submitting}
                    placeholder="••••••••"
                    className="block w-full rounded-xl border border-gray-300 bg-gray-50 py-2.5 pl-9 pr-10 text-base text-gray-900 placeholder-gray-400 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 disabled:opacity-60 sm:text-sm dark:border-gray-600 dark:bg-gray-700/60 dark:text-white dark:placeholder-gray-400 dark:focus:border-blue-400 dark:focus:bg-gray-700"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Ocultar contraseña' : 'Ver contraseña'}
                    className="absolute right-2 top-1/2 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-gray-400 hover:bg-gray-200/70 hover:text-gray-700 dark:hover:bg-gray-600 dark:hover:text-gray-200"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="join-confirm-password"
                  className="mb-1.5 block text-xs font-medium text-gray-700 dark:text-gray-300"
                >
                  Confirmar contraseña
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                  <input
                    id="join-confirm-password"
                    type={showConfirmPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    minLength={8}
                    maxLength={128}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    disabled={submitting}
                    placeholder="••••••••"
                    className="block w-full rounded-xl border border-gray-300 bg-gray-50 py-2.5 pl-9 pr-10 text-base text-gray-900 placeholder-gray-400 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 disabled:opacity-60 sm:text-sm dark:border-gray-600 dark:bg-gray-700/60 dark:text-white dark:placeholder-gray-400 dark:focus:border-blue-400 dark:focus:bg-gray-700"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((prev) => !prev)}
                    aria-label={
                      showConfirmPassword ? 'Ocultar contraseña' : 'Ver contraseña'
                    }
                    className="absolute right-2 top-1/2 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-gray-400 hover:bg-gray-200/70 hover:text-gray-700 dark:hover:bg-gray-600 dark:hover:text-gray-200"
                  >
                    {showConfirmPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-blue-700 disabled:opacity-60"
              >
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <UserPlus className="h-4 w-4" />
                )}
                <span>{submitting ? 'Uniéndome...' : 'Crear cuenta y unirme'}</span>
              </button>

              <button
                type="button"
                onClick={onGoToLogin}
                className="w-full pt-1 text-center text-xs font-medium text-blue-600 hover:underline dark:text-blue-400"
              >
                ¿Ya tenés cuenta? Ir al inicio de sesión
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
