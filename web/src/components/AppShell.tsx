import { useState, type ComponentType, type ReactNode } from 'react';
import {
  ArrowLeftRight,
  Download,
  Eye,
  EyeOff,
  Home,
  LogOut,
  Monitor,
  Moon,
  MoreHorizontal,
  Plus,
  RefreshCw,
  Sun,
  Wallet,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { usePreferences } from '../context/PreferencesContext';
import { useIosPullToRefresh } from '../hooks/useIosPullToRefresh';
import { usePwaInstall } from '../hooks/usePwaInstall';
import { cn } from '../lib/format';
import type { NavTab } from '../types/models';
import { PwaInstallModal } from './PwaInstallModal';

export type { NavTab };

export interface AppShellProps {
  activeTab: NavTab;
  onTabChange: (tab: NavTab) => void;
  onRefresh: () => void;
  onAddTransaction: () => void;
  refreshing?: boolean;
  children: ReactNode;
}

const NAV_ITEMS: Array<{
  id: NavTab;
  label: string;
  icon: ComponentType<{ className?: string }>;
}> = [
  { id: 'dashboard', label: 'Inicio', icon: Home },
  { id: 'transactions', label: 'Movimientos', icon: ArrowLeftRight },
  { id: 'accounts', label: 'Cuentas', icon: Wallet },
  { id: 'more', label: 'Más', icon: MoreHorizontal },
];

export function AppShell({
  activeTab,
  onTabChange,
  onRefresh,
  onAddTransaction,
  refreshing = false,
  children,
}: AppShellProps) {
  const { household, logout } = useAuth();
  const { themeMode, cycleTheme, privacyMode, togglePrivacyMode } =
    usePreferences();
  const { isStandalone, canPromptNative, isIosSafari, promptInstall } =
    usePwaInstall();
  const pull = useIosPullToRefresh({ onRefresh, refreshing });
  const [installModalOpen, setInstallModalOpen] = useState(false);

  const showInstallButton = !isStandalone && (canPromptNative || isIosSafari);

  const ThemeIcon =
    themeMode === 'light' ? Sun : themeMode === 'dark' ? Moon : Monitor;
  const themeLabel =
    themeMode === 'light'
      ? 'Tema: Claro (cambiar)'
      : themeMode === 'dark'
        ? 'Tema: Oscuro (cambiar)'
        : 'Tema: Sistema (cambiar)';

  const handleInstallClick = () => {
    if (canPromptNative) {
      void promptInstall();
    } else if (isIosSafari) {
      setInstallModalOpen(true);
    }
  };

  return (
    <div className="min-h-[100dvh] bg-gray-50 text-gray-900 dark:bg-gray-900 dark:text-gray-100">
      <header className="sticky top-0 z-30 border-b border-gray-200 bg-white/95 backdrop-blur pt-safe dark:border-gray-700 dark:bg-gray-800/95">
        <div className="mx-auto flex h-14 max-w-lg items-center justify-between gap-2 px-3.5 md:max-w-5xl md:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <img
              src="/brand-symbol.png"
              alt="Finanzas Familiares"
              className="h-8 w-8 shrink-0 rounded-lg dark:hidden"
            />
            <img
              src="/brand-app-icon.png"
              alt="Finanzas Familiares"
              className="hidden h-8 w-8 shrink-0 rounded-lg dark:block"
            />
            <span className="truncate text-sm font-semibold text-gray-900 dark:text-white">
              {household?.name ?? 'Finanzas Familiares'}
            </span>
          </div>

          <nav
            aria-label="Navegación principal"
            className="hidden items-center gap-1 md:flex"
          >
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onTabChange(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors',
                    isActive
                      ? 'bg-blue-50 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300'
                      : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900 dark:text-gray-300 dark:hover:bg-gray-700 dark:hover:text-white',
                  )}
                >
                  <Icon className="h-4 w-4" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="flex shrink-0 items-center gap-1">
            {showInstallButton && (
              <button
                type="button"
                onClick={handleInstallClick}
                aria-label="Instalar app"
                title="Instalar app"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-blue-600 hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-900/30"
              >
                <Download className="h-4 w-4" />
              </button>
            )}
            <button
              type="button"
              onClick={togglePrivacyMode}
              aria-label={privacyMode ? 'Mostrar montos' : 'Ocultar montos'}
              title={privacyMode ? 'Mostrar montos' : 'Ocultar montos'}
              aria-pressed={privacyMode}
              className={cn(
                'inline-flex h-9 w-9 items-center justify-center rounded-lg transition-colors',
                privacyMode
                  ? 'bg-blue-50 text-blue-600 hover:bg-blue-100 dark:bg-blue-900/40 dark:text-blue-300 dark:hover:bg-blue-900/60'
                  : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900 dark:text-gray-300 dark:hover:bg-gray-700 dark:hover:text-white',
              )}
            >
              {privacyMode ? (
                <EyeOff className="h-4 w-4" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
            </button>
            <button
              type="button"
              onClick={cycleTheme}
              aria-label={themeLabel}
              title={themeLabel}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-gray-600 hover:bg-gray-100 hover:text-gray-900 dark:text-gray-300 dark:hover:bg-gray-700 dark:hover:text-white"
            >
              <ThemeIcon className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onRefresh}
              aria-label="Actualizar"
              title="Actualizar"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-gray-600 hover:bg-gray-100 hover:text-gray-900 dark:text-gray-300 dark:hover:bg-gray-700 dark:hover:text-white"
            >
              <RefreshCw
                className={cn('h-4 w-4', refreshing && 'animate-spin')}
              />
            </button>
            <button
              type="button"
              onClick={() => {
                void logout();
              }}
              aria-label="Cerrar sesión"
              title="Cerrar sesión"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-gray-600 hover:bg-rose-50 hover:text-rose-600 dark:text-gray-300 dark:hover:bg-rose-900/30 dark:hover:text-rose-400"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      {pull.active && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-x-0 z-40 flex justify-center transition-transform duration-150"
          style={{
            top: 'calc(env(safe-area-inset-top, 0px) + 3.5rem)',
            transform: `translateY(${pull.spinning ? 14 : Math.min(pull.pullDistance * 0.45, 28)}px)`,
          }}
        >
          <div
            className={cn(
              'inline-flex h-9 w-9 items-center justify-center rounded-full border bg-white shadow-md dark:bg-gray-800',
              pull.ready || pull.spinning
                ? 'border-blue-200 text-blue-600 dark:border-blue-800/60 dark:text-blue-400'
                : 'border-gray-200 text-gray-500 dark:border-gray-700 dark:text-gray-400',
            )}
          >
            <RefreshCw
              className={cn('h-4 w-4', pull.spinning && 'animate-spin')}
              style={
                pull.spinning
                  ? undefined
                  : {
                      transform: `rotate(${Math.min((pull.pullDistance / pull.threshold) * 240, 240)}deg)`,
                    }
              }
            />
          </div>
        </div>
      )}

      <main className="mx-auto max-w-lg px-3.5 pb-28 pt-4 md:max-w-5xl md:px-6 md:pb-12 md:pt-6">
        {children}
      </main>

      <button
        type="button"
        onClick={onAddTransaction}
        aria-label="Nuevo movimiento"
        title="Nuevo movimiento"
        className={cn(
          'fixed right-4 z-30 inline-flex h-14 w-14 items-center justify-center rounded-full',
          'bg-blue-600 text-white shadow-lg shadow-blue-600/30 transition-transform',
          'hover:bg-blue-700 active:scale-95',
          'bottom-safe-nav md:bottom-6 md:right-6',
        )}
      >
        <Plus className="h-6 w-6" />
      </button>

      <nav
        aria-label="Navegación inferior"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-gray-200 bg-white/95 backdrop-blur pb-safe dark:border-gray-700 dark:bg-gray-800/95 md:hidden"
      >
        <div className="mx-auto grid h-16 max-w-lg grid-cols-4">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onTabChange(item.id)}
                aria-current={isActive ? 'page' : undefined}
                aria-label={item.label}
                title={item.label}
                className={cn(
                  'flex flex-col items-center justify-center gap-0.5 px-1 text-[11px] font-medium transition-colors',
                  isActive
                    ? 'text-blue-600 dark:text-blue-400'
                    : 'text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white',
                )}
              >
                <Icon className="h-5 w-5" />
                <span className="max-w-full truncate">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
      <PwaInstallModal
        open={installModalOpen}
        onClose={() => setInstallModalOpen(false)}
      />
    </div>
  );
}
