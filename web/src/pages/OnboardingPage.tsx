import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Banknote,
  CheckCircle2,
  CreditCard,
  Eye,
  EyeOff,
  Home,
  Landmark,
  Loader2,
  Lock,
  Mail,
  Monitor,
  Moon,
  Plus,
  Sparkles,
  Sun,
  User,
  UserPlus,
  Wallet,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { usePreferences, type ThemeMode } from '../context/PreferencesContext';
import { ApiError, api } from '../lib/api';
import {
  ACCOUNT_TYPE_META,
  CURRENCIES,
  HOUSEHOLD_TIMEZONES,
} from '../lib/constants';
import { cn, formatMoney, parseDecimalNumber } from '../lib/format';
import type { Account, AccountType, CurrencyCode } from '../types/models';
import { FormField, inputClass } from '../components/ui/FormFields';

export interface OnboardingPageProps {
  onFinish: (targetPath: string) => void;
  onBackToLogin: () => void;
}

type Step = 1 | 2 | 3 | 4;

const STEP_LABELS: Record<Step, string> = {
  1: 'Tu cuenta',
  2: 'Tu hogar',
  3: 'Cuentas iniciales',
  4: 'Preferencias y listo',
};

const ACCOUNT_PRESETS: Array<{
  name: string;
  accountType: AccountType;
  icon: typeof Banknote;
}> = [
  { name: 'Dinero en efectivo', accountType: 'cash', icon: Banknote },
  { name: 'Cuenta bancaria', accountType: 'bank', icon: Landmark },
  { name: 'Billetera digital', accountType: 'digital_wallet', icon: Wallet },
  { name: 'Tarjeta de crédito', accountType: 'credit_card', icon: CreditCard },
];

const THEME_OPTIONS: Array<{
  value: ThemeMode;
  label: string;
  icon: typeof Sun;
}> = [
  { value: 'light', label: 'Claro', icon: Sun },
  { value: 'dark', label: 'Oscuro', icon: Moon },
  { value: 'system', label: 'Sistema', icon: Monitor },
];

export default function OnboardingPage({
  onFinish,
  onBackToLogin,
}: OnboardingPageProps) {
  const { user, household, establishSession } = useAuth();
  const { themeMode, setThemeMode } = usePreferences();

  const [checkingConfig, setCheckingConfig] = useState(!user);
  const [registrationEnabled, setRegistrationEnabled] = useState<boolean>(
    Boolean(user),
  );

  const [step, setStep] = useState<Step>(1);

  // Step 1 state
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [step1Error, setStep1Error] = useState<string | null>(null);

  // Step 2 state
  const [householdName, setHouseholdName] = useState('');
  const [baseCurrencyCode, setBaseCurrencyCode] = useState<CurrencyCode>('UYU');
  const [timeZone, setTimeZone] = useState('America/Montevideo');
  const [registering, setRegistering] = useState(false);
  const [step2Error, setStep2Error] = useState<string | null>(null);
  const [step2ErrorCode, setStep2ErrorCode] = useState<string | null>(null);

  // Step 3 state
  const [accName, setAccName] = useState('');
  const [accType, setAccType] = useState<AccountType>('bank');
  const [accCurrency, setAccCurrency] = useState<CurrencyCode>('UYU');
  const [accOpeningBalance, setAccOpeningBalance] = useState('');
  const [addingAccount, setAddingAccount] = useState(false);
  const [step3Error, setStep3Error] = useState<string | null>(null);
  const [createdAccounts, setCreatedAccounts] = useState<Account[]>([]);

  useEffect(() => {
    if (user) {
      setCheckingConfig(false);
      setRegistrationEnabled(true);
      return;
    }

    let cancelled = false;
    setCheckingConfig(true);
    api
      .authConfig()
      .then((cfg) => {
        if (!cancelled) {
          setRegistrationEnabled(cfg.publicRegistrationEnabled);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setRegistrationEnabled(false);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setCheckingConfig(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [user]);

  const handleStep1Submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setStep1Error(null);

    const trimmedName = displayName.trim();
    const trimmedEmail = email.trim();

    if (!trimmedName) {
      setStep1Error('Ingresá tu nombre.');
      return;
    }
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setStep1Error('Ingresá un email válido.');
      return;
    }
    if (password.length < 8) {
      setStep1Error('La contraseña debe tener al menos 8 caracteres.');
      return;
    }
    if (password.length > 128) {
      setStep1Error('La contraseña no puede superar los 128 caracteres.');
      return;
    }
    if (password !== confirmPassword) {
      setStep1Error('Las contraseñas no coinciden.');
      return;
    }

    setStep(2);
  };

  const handleStep2Submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setStep2Error(null);
    setStep2ErrorCode(null);

    const trimmedHousehold = householdName.trim();
    if (!trimmedHousehold) {
      setStep2Error('Ingresá un nombre para tu hogar.');
      return;
    }

    setRegistering(true);
    try {
      const res = await api.register({
        displayName: displayName.trim(),
        email: email.trim(),
        password,
        householdName: trimmedHousehold,
        baseCurrencyCode,
        timeZone,
      });
      establishSession(res);
      setAccCurrency(res.household.baseCurrencyCode);
      setStep(3);
    } catch (err) {
      if (err instanceof ApiError) {
        setStep2Error(err.message);
        setStep2ErrorCode(err.code);
      } else {
        setStep2Error('No se pudo crear tu cuenta. Intentá nuevamente.');
      }
    } finally {
      setRegistering(false);
    }
  };

  const handleAddAccount = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setStep3Error(null);

    const trimmedName = accName.trim();
    if (!trimmedName) {
      setStep3Error('Ingresá un nombre para la cuenta.');
      return;
    }

    let openingBalance = 0;
    if (accOpeningBalance.trim()) {
      const parsed = parseDecimalNumber(accOpeningBalance);
      if (parsed === null) {
        setStep3Error('El saldo inicial debe ser un número válido.');
        return;
      }
      openingBalance = parsed;
    }

    setAddingAccount(true);
    try {
      const created = await api.createAccount({
        name: trimmedName,
        accountType: accType,
        currencyCode: accCurrency,
        openingBalance,
      });
      setCreatedAccounts((prev) => [...prev, created]);
      setAccName('');
      setAccOpeningBalance('');
    } catch (err) {
      setStep3Error(
        err instanceof Error ? err.message : 'No se pudo crear la cuenta.',
      );
    } finally {
      setAddingAccount(false);
    }
  };

  const applyPreset = (name: string, accountType: AccountType) => {
    setAccName(name);
    setAccType(accountType);
    setStep3Error(null);
  };

  if (checkingConfig) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-gray-50 dark:bg-gray-900">
        <Loader2
          className="h-8 w-8 animate-spin text-blue-600"
          aria-label="Cargando"
        />
      </div>
    );
  }

  if (!registrationEnabled && !user) {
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

          <div className="space-y-4 rounded-2xl border border-gray-200 bg-white p-5 text-center shadow-sm dark:border-gray-700 dark:bg-gray-800 sm:p-6">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-50 text-amber-600 dark:bg-amber-900/30 dark:text-amber-300">
              <Lock className="h-6 w-6" />
            </div>
            <div className="space-y-1.5">
              <h2 className="text-base font-semibold text-gray-900 dark:text-white">
                Registro solo por invitación
              </h2>
              <p className="text-sm text-gray-600 dark:text-gray-300">
                El registro público está deshabilitado actualmente. Solicitá un enlace de invitación al administrador de un hogar para unirte.
              </p>
            </div>
            <button
              type="button"
              onClick={onBackToLogin}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Volver al inicio de sesión</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-gray-50 px-4 py-8 dark:bg-gray-900">
      <div className="w-full max-w-md">
        <div className="mb-5 flex flex-col items-center text-center">
          <img
            src="/pwa-192x192.png"
            alt="Finanzas Familiares"
            className="mb-2.5 h-14 w-14 rounded-2xl shadow-md"
          />
          <h1 className="text-xl font-bold tracking-tight text-gray-900 dark:text-white">
            Creá tu hogar
          </h1>
          <p className="mt-0.5 text-xs font-medium text-gray-500 dark:text-gray-400">
            Paso {step} de 4 — {STEP_LABELS[step]}
          </p>
        </div>

        {/* Step indicator */}
        <div
          className="mb-5 grid grid-cols-4 gap-2"
          aria-label={`Progreso: paso ${step} de 4`}
        >
          {([1, 2, 3, 4] as Step[]).map((s) => (
            <div
              key={s}
              className={cn(
                'h-1.5 rounded-full transition-colors',
                s <= step ? 'bg-blue-600' : 'bg-gray-200 dark:bg-gray-700',
              )}
            />
          ))}
        </div>

        <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-700 dark:bg-gray-800 sm:p-6">
          {step === 1 && (
            <form
              onSubmit={handleStep1Submit}
              className="space-y-4"
              noValidate
            >
              {step1Error && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-sm text-rose-700 dark:border-rose-800/60 dark:bg-rose-900/20 dark:text-rose-300"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{step1Error}</span>
                </div>
              )}

              <div>
                <label
                  htmlFor="reg-name"
                  className="mb-1.5 block text-xs font-medium text-gray-700 dark:text-gray-300"
                >
                  Tu nombre
                </label>
                <div className="relative">
                  <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                  <input
                    id="reg-name"
                    type="text"
                    autoComplete="name"
                    required
                    maxLength={120}
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Ej. Juan Pérez"
                    className="block w-full rounded-xl border border-gray-300 bg-gray-50 py-2.5 pl-9 pr-3 text-base text-gray-900 placeholder-gray-400 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 sm:text-sm dark:border-gray-600 dark:bg-gray-700/60 dark:text-white dark:placeholder-gray-400 dark:focus:border-blue-400 dark:focus:bg-gray-700"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="reg-email"
                  className="mb-1.5 block text-xs font-medium text-gray-700 dark:text-gray-300"
                >
                  Email
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                  <input
                    id="reg-email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nombre@ejemplo.com"
                    className="block w-full rounded-xl border border-gray-300 bg-gray-50 py-2.5 pl-9 pr-3 text-base text-gray-900 placeholder-gray-400 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 sm:text-sm dark:border-gray-600 dark:bg-gray-700/60 dark:text-white dark:placeholder-gray-400 dark:focus:border-blue-400 dark:focus:bg-gray-700"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="reg-password"
                  className="mb-1.5 block text-xs font-medium text-gray-700 dark:text-gray-300"
                >
                  Contraseña (mínimo 8 caracteres)
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                  <input
                    id="reg-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    minLength={8}
                    maxLength={128}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="block w-full rounded-xl border border-gray-300 bg-gray-50 py-2.5 pl-9 pr-10 text-base text-gray-900 placeholder-gray-400 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 sm:text-sm dark:border-gray-600 dark:bg-gray-700/60 dark:text-white dark:placeholder-gray-400 dark:focus:border-blue-400 dark:focus:bg-gray-700"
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
                  htmlFor="reg-confirm-password"
                  className="mb-1.5 block text-xs font-medium text-gray-700 dark:text-gray-300"
                >
                  Confirmar contraseña
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                  <input
                    id="reg-confirm-password"
                    type={showConfirmPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    minLength={8}
                    maxLength={128}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="••••••••"
                    className="block w-full rounded-xl border border-gray-300 bg-gray-50 py-2.5 pl-9 pr-10 text-base text-gray-900 placeholder-gray-400 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 sm:text-sm dark:border-gray-600 dark:bg-gray-700/60 dark:text-white dark:placeholder-gray-400 dark:focus:border-blue-400 dark:focus:bg-gray-700"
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
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-blue-700"
              >
                <span>Continuar</span>
                <ArrowRight className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={onBackToLogin}
                className="w-full pt-1 text-center text-xs font-medium text-blue-600 hover:underline dark:text-blue-400"
              >
                ¿Ya tenés cuenta? Iniciar sesión
              </button>
            </form>
          )}

          {step === 2 && (
            <form
              onSubmit={(e) => {
                void handleStep2Submit(e);
              }}
              className="space-y-4"
              noValidate
            >
              {step2Error && (
                <div
                  role="alert"
                  className="space-y-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-sm text-rose-700 dark:border-rose-800/60 dark:bg-rose-900/20 dark:text-rose-300"
                >
                  <div className="flex items-start gap-2">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{step2Error}</span>
                  </div>
                  {step2ErrorCode === 'EMAIL_ALREADY_EXISTS' && (
                    <button
                      type="button"
                      onClick={() => setStep(1)}
                      className="text-xs font-semibold underline"
                    >
                      Cambiar email en el paso 1
                    </button>
                  )}
                </div>
              )}

              <FormField htmlFor="reg-household-name" label="Nombre del hogar">
                <input
                  id="reg-household-name"
                  type="text"
                  required
                  maxLength={100}
                  value={householdName}
                  onChange={(e) => setHouseholdName(e.target.value)}
                  disabled={registering}
                  placeholder="Ej. Familia Pérez"
                  className={inputClass}
                />
              </FormField>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <FormField htmlFor="reg-currency" label="Moneda base">
                  <select
                    id="reg-currency"
                    value={baseCurrencyCode}
                    onChange={(e) =>
                      setBaseCurrencyCode(e.target.value as CurrencyCode)
                    }
                    disabled={registering}
                    className={inputClass}
                  >
                    {CURRENCIES.map((code) => (
                      <option key={code} value={code}>
                        {code}
                      </option>
                    ))}
                  </select>
                </FormField>

                <FormField htmlFor="reg-timezone" label="Zona horaria">
                  <select
                    id="reg-timezone"
                    value={timeZone}
                    onChange={(e) => setTimeZone(e.target.value)}
                    disabled={registering}
                    className={inputClass}
                  >
                    {HOUSEHOLD_TIMEZONES.map((tz) => (
                      <option key={tz.value} value={tz.value}>
                        {tz.label}
                      </option>
                    ))}
                  </select>
                </FormField>
              </div>

              <div className="flex items-start gap-2 rounded-xl border border-blue-100 bg-blue-50/70 px-3 py-2.5 text-xs text-blue-800 dark:border-blue-800/40 dark:bg-blue-900/20 dark:text-blue-200">
                <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" />
                <span>
                  Crearemos automáticamente 14 categorías iniciales (ingresos y gastos) para que empieces enseguida.
                </span>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  disabled={registering}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-gray-300 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-200 dark:hover:bg-gray-600"
                >
                  <ArrowLeft className="h-4 w-4" />
                  <span>Atrás</span>
                </button>
                <button
                  type="submit"
                  disabled={registering}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-blue-700 disabled:opacity-60"
                >
                  {registering ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Home className="h-4 w-4" />
                  )}
                  <span>
                    {registering ? 'Creando hogar...' : 'Crear cuenta y hogar'}
                  </span>
                </button>
              </div>
            </form>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <div className="space-y-1">
                <h2 className="text-base font-semibold text-gray-900 dark:text-white">
                  Agregá tus cuentas iniciales
                </h2>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  Opcional. Podés sumar o editar cuentas más adelante.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {ACCOUNT_PRESETS.map((preset) => {
                  const Icon = preset.icon;
                  return (
                    <button
                      key={preset.name}
                      type="button"
                      onClick={() => applyPreset(preset.name, preset.accountType)}
                      className="flex items-center gap-2 rounded-xl border border-gray-200 bg-gray-50 px-2.5 py-2 text-left text-xs font-medium text-gray-700 transition-colors hover:border-blue-300 hover:bg-blue-50/60 dark:border-gray-700 dark:bg-gray-700/50 dark:text-gray-200 dark:hover:border-blue-700 dark:hover:bg-blue-900/20"
                    >
                      <Icon className="h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" />
                      <span className="truncate">{preset.name}</span>
                    </button>
                  );
                })}
              </div>

              <form
                onSubmit={(e) => {
                  void handleAddAccount(e);
                }}
                className="space-y-3 rounded-xl border border-gray-200 bg-gray-50/60 p-3.5 dark:border-gray-700 dark:bg-gray-700/30"
                noValidate
              >
                {step3Error && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-2 text-xs text-rose-700 dark:border-rose-800/60 dark:bg-rose-900/20 dark:text-rose-300"
                  >
                    <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>{step3Error}</span>
                  </div>
                )}

                <FormField htmlFor="ob-acc-name" label="Nombre de la cuenta">
                  <input
                    id="ob-acc-name"
                    type="text"
                    value={accName}
                    onChange={(e) => setAccName(e.target.value)}
                    disabled={addingAccount}
                    placeholder="Ej. Banco Itaú UYU"
                    className={inputClass}
                  />
                </FormField>

                <div className="grid grid-cols-2 gap-2.5">
                  <FormField htmlFor="ob-acc-type" label="Tipo">
                    <select
                      id="ob-acc-type"
                      value={accType}
                      onChange={(e) => setAccType(e.target.value as AccountType)}
                      disabled={addingAccount}
                      className={inputClass}
                    >
                      {(
                        [
                          'cash',
                          'bank',
                          'digital_wallet',
                          'credit_card',
                          'investment',
                          'other',
                        ] as AccountType[]
                      ).map((type) => (
                        <option key={type} value={type}>
                          {ACCOUNT_TYPE_META[type].label}
                        </option>
                      ))}
                    </select>
                  </FormField>

                  <FormField htmlFor="ob-acc-currency" label="Moneda">
                    <select
                      id="ob-acc-currency"
                      value={accCurrency}
                      onChange={(e) =>
                        setAccCurrency(e.target.value as CurrencyCode)
                      }
                      disabled={addingAccount}
                      className={inputClass}
                    >
                      {CURRENCIES.map((code) => (
                        <option key={code} value={code}>
                          {code}
                        </option>
                      ))}
                    </select>
                  </FormField>
                </div>

                <FormField
                  htmlFor="ob-acc-balance"
                  label="Saldo inicial (opcional)"
                >
                  <input
                    id="ob-acc-balance"
                    type="text"
                    inputMode="decimal"
                    value={accOpeningBalance}
                    onChange={(e) => setAccOpeningBalance(e.target.value)}
                    disabled={addingAccount}
                    placeholder="0.00"
                    className={inputClass}
                  />
                </FormField>

                <button
                  type="submit"
                  disabled={addingAccount}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                >
                  {addingAccount ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Plus className="h-3.5 w-3.5" />
                  )}
                  <span>Agregar cuenta</span>
                </button>
              </form>

              {createdAccounts.length > 0 && (
                <ul className="space-y-1.5">
                  {createdAccounts.map((acc) => (
                    <li
                      key={acc.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs dark:border-emerald-800/40 dark:bg-emerald-900/20"
                    >
                      <span className="flex min-w-0 items-center gap-1.5 font-medium text-emerald-900 dark:text-emerald-200">
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                        <span className="truncate">{acc.name}</span>
                      </span>
                      <span className="shrink-0 font-semibold text-emerald-700 dark:text-emerald-300">
                        {formatMoney(acc.openingBalance, acc.currencyCode)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setStep(4)}
                  className="inline-flex items-center justify-center rounded-xl border border-gray-300 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-200 dark:hover:bg-gray-600"
                >
                  Omitir
                </button>
                <button
                  type="button"
                  onClick={() => setStep(4)}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
                >
                  <span>Continuar</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-5">
              <div className="space-y-1 text-center">
                <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-400">
                  <CheckCircle2 className="h-6 w-6" />
                </div>
                <h2 className="text-base font-semibold text-gray-900 dark:text-white">
                  ¡Tu hogar está listo!
                </h2>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  Elegí cómo preferís ver la app antes de entrar.
                </p>
              </div>

              <div className="space-y-2">
                <span className="block text-xs font-medium text-gray-700 dark:text-gray-300">
                  Tema de la interfaz
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {THEME_OPTIONS.map((opt) => {
                    const Icon = opt.icon;
                    const active = themeMode === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setThemeMode(opt.value)}
                        className={cn(
                          'flex flex-col items-center gap-1.5 rounded-xl border px-3 py-3 text-xs font-medium transition-colors',
                          active
                            ? 'border-blue-500 bg-blue-50 text-blue-700 dark:border-blue-400 dark:bg-blue-900/30 dark:text-blue-200'
                            : 'border-gray-200 bg-gray-50 text-gray-700 hover:bg-gray-100 dark:border-gray-700 dark:bg-gray-700/50 dark:text-gray-200 dark:hover:bg-gray-700',
                        )}
                      >
                        <Icon className="h-4 w-4" />
                        <span>{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5 rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-3 text-xs text-gray-600 dark:border-gray-700 dark:bg-gray-700/40 dark:text-gray-300">
                <div className="flex justify-between">
                  <span>Hogar</span>
                  <span className="font-semibold text-gray-900 dark:text-white">
                    {household?.name ?? householdName}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Moneda base</span>
                  <span className="font-semibold text-gray-900 dark:text-white">
                    {household?.baseCurrencyCode ?? baseCurrencyCode}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Cuentas agregadas</span>
                  <span className="font-semibold text-gray-900 dark:text-white">
                    {createdAccounts.length}
                  </span>
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => onFinish('/')}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-700"
                >
                  <span>Entrar a mi panel</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onFinish('/mas/hogar')}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-gray-300 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-200 dark:hover:bg-gray-600"
                >
                  <UserPlus className="h-4 w-4" />
                  <span>Invitar miembros</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
