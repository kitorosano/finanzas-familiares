import { useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, Eye, EyeOff, Loader2, Lock, LogIn, Mail } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ApiError, api } from '../lib/api';

export interface LoginPageProps {
  onOpenRegister?: () => void;
}

export default function LoginPage({ onOpenRegister }: LoginPageProps) {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [publicRegistrationEnabled, setPublicRegistrationEnabled] =
    useState(false);

  useEffect(() => {
    let cancelled = false;
    api
      .authConfig()
      .catch(() => ({ publicRegistrationEnabled: false }))
      .then((cfg) => {
        if (!cancelled) {
          setPublicRegistrationEnabled(Boolean(cfg.publicRegistrationEnabled));
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setError('Ingresá tu email y contraseña.');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      await login(trimmedEmail, password);
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 401) {
          setError('Email o contraseña incorrectos.');
        } else {
          setError(err.message);
        }
      } else {
        setError('No se pudo iniciar sesión. Intentá nuevamente.');
      }
    } finally {
      setSubmitting(false);
    }
  };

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
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            Nuestro hogar, nuestro patrimonio.
          </p>
        </div>

        <form
          onSubmit={(e) => {
            void handleSubmit(e);
          }}
          className="space-y-4 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-700 dark:bg-gray-800 sm:p-6"
          noValidate
        >
          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-sm text-rose-700 dark:border-rose-800/60 dark:bg-rose-900/20 dark:text-rose-300"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label
              htmlFor="login-email"
              className="mb-1.5 block text-xs font-medium text-gray-700 dark:text-gray-300"
            >
              Email
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <input
                id="login-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nombre@ejemplo.com"
                disabled={submitting}
                className="block w-full rounded-xl border border-gray-300 bg-gray-50 py-2.5 pl-9 pr-3 text-base text-gray-900 placeholder-gray-400 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 disabled:opacity-60 sm:text-sm dark:border-gray-600 dark:bg-gray-700/60 dark:text-white dark:placeholder-gray-400 dark:focus:border-blue-400 dark:focus:bg-gray-700"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="login-password"
              className="mb-1.5 block text-xs font-medium text-gray-700 dark:text-gray-300"
            >
              Contraseña
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                disabled={submitting}
                className="block w-full rounded-xl border border-gray-300 bg-gray-50 py-2.5 pl-9 pr-10 text-base text-gray-900 placeholder-gray-400 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 disabled:opacity-60 sm:text-sm dark:border-gray-600 dark:bg-gray-700/60 dark:text-white dark:placeholder-gray-400 dark:focus:border-blue-400 dark:focus:bg-gray-700"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Ocultar contraseña' : 'Ver contraseña'}
                title={showPassword ? 'Ocultar contraseña' : 'Ver contraseña'}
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

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:opacity-60 dark:focus:ring-offset-gray-800"
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <LogIn className="h-4 w-4" />
            )}
            <span>{submitting ? 'Ingresando...' : 'Ingresar'}</span>
          </button>
        </form>

        {publicRegistrationEnabled && onOpenRegister && (
          <div className="mt-4 text-center">
            <button
              type="button"
              onClick={onOpenRegister}
              className="text-sm font-medium text-blue-600 hover:underline dark:text-blue-400"
            >
              ¿Sos nuevo? Crear cuenta y hogar
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
