import { useMemo, useState, type ComponentType, type ReactNode } from 'react';
import {
  Download,
  Eye,
  EyeOff,
  Home,
  LogOut,
  MoreHorizontal,
  Plus,
  RefreshCw,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { usePreferences } from '../context/PreferencesContext';
import { useIosPullToRefresh } from '../hooks/useIosPullToRefresh';
import { usePwaInstall } from '../hooks/usePwaInstall';
import { cn } from '../lib/format';
import { SECTION_REGISTRY } from '../lib/navigation';
import type { AppSection, NavTab } from '../types/models';
import { PwaInstallModal } from './PwaInstallModal';

export type { NavTab };

export interface FabActionConfig {
  contextKey: string;
  label: string;
  colorClass: string;
  icon: ComponentType<{ className?: string }>;
  isDefault?: boolean;
}

export interface AppShellProps {
  activeSection: AppSection;
  onSelectNav: (tabId: NavTab) => void;
  onRefresh: () => void;
  fabAction: FabActionConfig;
  onFabClick: () => void;
  refreshing?: boolean;
  children: ReactNode;
}

interface DynamicNavItem {
  id: NavTab;
  label: string;
  shortLabel: string;
  icon: ComponentType<{ className?: string }>;
}

export function AppShell({
  activeSection,
  onSelectNav,
  onRefresh,
  fabAction,
  onFabClick,
  refreshing = false,
  children,
}: AppShellProps) {
  const { household, logout } = useAuth();
  const { privacyMode, togglePrivacyMode, bottomNavSlots } = usePreferences();
  const { isStandalone, canPromptNative, isIosSafari, promptInstall } =
    usePwaInstall();
  const pull = useIosPullToRefresh({ onRefresh, refreshing });
  const [installModalOpen, setInstallModalOpen] = useState(false);

  const navItems = useMemo<DynamicNavItem[]>(
    () => [
      { id: 'dashboard', label: 'Inicio', shortLabel: 'Inicio', icon: Home },
      ...bottomNavSlots.map((sectionId) => {
        const meta = SECTION_REGISTRY[sectionId];
        return {
          id: sectionId as NavTab,
          label: meta.title,
          shortLabel: meta.shortLabel,
          icon: meta.icon,
        };
      }),
      { id: 'more', label: 'Más', shortLabel: 'Más', icon: MoreHorizontal },
    ],
    [bottomNavSlots],
  );

  const activeNavId: NavTab =
    activeSection === 'dashboard'
      ? 'dashboard'
      : activeSection !== 'more' && bottomNavSlots.includes(activeSection)
        ? activeSection
        : 'more';

  const FabIcon = fabAction.icon;
  const showInstallButton = !isStandalone && (canPromptNative || isIosSafari);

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
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeNavId === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectNav(item.id)}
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
        onClick={onFabClick}
        aria-label={fabAction.label}
        title={fabAction.label}
        className={cn(
          'fixed right-4 z-30 inline-flex h-14 w-14 items-center justify-center rounded-full',
          'text-white shadow-lg transition-[background-color,box-shadow,transform] duration-300',
          'active:scale-95 focus:outline-none focus-visible:ring-4 focus-visible:ring-blue-500/30',
          'bottom-safe-nav md:bottom-6 md:right-6',
          fabAction.colorClass,
        )}
      >
        <span
          key={fabAction.contextKey}
          className="animate-fab-pop inline-flex items-center justify-center"
        >
          <FabIcon className="h-6 w-6" />
        </span>
        {!fabAction.isDefault && (
          <span
            aria-hidden="true"
            className="animate-fab-pop absolute -right-0.5 -top-0.5 inline-flex h-5 w-5 items-center justify-center rounded-full bg-white text-gray-900 shadow-sm ring-2 ring-white/80 dark:bg-gray-900 dark:text-white dark:ring-gray-800"
          >
            <Plus className="h-3 w-3 stroke-[3]" />
          </span>
        )}
      </button>

      <nav
        aria-label="Navegación inferior"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-gray-200 bg-white/95 backdrop-blur pb-safe dark:border-gray-700 dark:bg-gray-800/95 md:hidden"
      >
        <div className="mx-auto grid h-16 max-w-lg grid-cols-5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeNavId === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectNav(item.id)}
                aria-current={isActive ? 'page' : undefined}
                aria-label={item.label}
                title={item.label}
                className={cn(
                  'flex flex-col items-center justify-center gap-0.5 px-1 text-[10.5px] font-medium transition-colors sm:text-[11px]',
                  isActive
                    ? 'text-blue-600 dark:text-blue-400'
                    : 'text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white',
                )}
              >
                <Icon className="h-5 w-5 shrink-0" />
                <span className="max-w-full truncate">{item.shortLabel}</span>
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
