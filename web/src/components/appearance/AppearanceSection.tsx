import {
  Home,
  Lock,
  Monitor,
  Moon,
  MoreHorizontal,
  Palette,
  RotateCcw,
  SlidersHorizontal,
  Sun,
} from 'lucide-react';
import {
  DEFAULT_BOTTOM_NAV_SLOTS,
  usePreferences,
  type ThemeMode,
} from '../../context/PreferencesContext';
import { cn } from '../../lib/format';
import { SECTION_ORDER, SECTION_REGISTRY } from '../../lib/navigation';
import type { PinnableSection } from '../../types/models';
import { Card, CardHeader } from '../ui/Card';
import { FormField, inputClass, labelClass } from '../ui/FormFields';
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

export function AppearanceSection() {
  const {
    themeMode,
    setThemeMode,
    bottomNavSlots,
    setBottomNavSlot,
    resetBottomNavSlots,
  } = usePreferences();

  const isDefaultSlots = DEFAULT_BOTTOM_NAV_SLOTS.every(
    (section, idx) => bottomNavSlots[idx] === section,
  );

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader
          icon={Palette}
          iconClassName="h-4 w-4 text-fuchsia-600 dark:text-fuchsia-400"
          title="Tema"
        />
        <div className="p-4 sm:p-5">
          <span className={labelClass}>Apariencia de la interfaz</span>
          <SegmentedControl<ThemeMode>
            options={THEME_OPTIONS}
            value={themeMode}
            onChange={setThemeMode}
          />
        </div>
      </Card>

      <Card>
        <CardHeader
          icon={SlidersHorizontal}
          iconClassName="h-4 w-4 text-blue-600 dark:text-blue-400"
          title="Barra de navegación inferior"
          action={
            !isDefaultSlots ? (
              <button
                type="button"
                onClick={resetBottomNavSlots}
                className="inline-flex items-center gap-1 rounded-lg border border-gray-200 bg-white px-2.5 py-1 text-xs font-medium text-gray-600 transition-colors hover:bg-gray-50 hover:text-gray-900 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-300 dark:hover:bg-gray-600 dark:hover:text-white"
              >
                <RotateCcw className="h-3 w-3" />
                <span>Restaurar por defecto</span>
              </button>
            ) : undefined
          }
        />

        <div className="space-y-4 p-4 sm:p-5">
          {/* Preview de los 5 botones */}
          <div>
            <div className="mb-2 text-xs font-medium text-gray-500 dark:text-gray-400">
              Vista previa
            </div>
            <div className="grid grid-cols-5 gap-1 rounded-2xl border border-gray-200 bg-gray-50 p-2 dark:border-gray-700 dark:bg-gray-900/50">
              {/* Inicio fijo */}
              <div className="relative flex flex-col items-center justify-center gap-1 rounded-xl bg-blue-50 px-1 py-2 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400">
                <Lock className="absolute right-1 top-1 h-2.5 w-2.5 opacity-70" />
                <Home className="h-4 w-4" />
                <span className="max-w-full truncate text-[10px] font-medium">
                  Inicio
                </span>
              </div>

              {/* 3 Slots personalizables */}
              {bottomNavSlots.map((sectionId, idx) => {
                const meta = SECTION_REGISTRY[sectionId];
                const Icon = meta.icon;
                return (
                  <div
                    key={`${idx}-${sectionId}`}
                    className="flex flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-gray-300 bg-white px-1 py-2 text-gray-700 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-200"
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="max-w-full truncate text-[10px] font-medium">
                      {meta.shortLabel}
                    </span>
                  </div>
                );
              })}

              {/* Más fijo */}
              <div className="relative flex flex-col items-center justify-center gap-1 rounded-xl bg-gray-100 px-1 py-2 text-gray-500 dark:bg-gray-800/80 dark:text-gray-400">
                <Lock className="absolute right-1 top-1 h-2.5 w-2.5 opacity-70" />
                <MoreHorizontal className="h-4 w-4" />
                <span className="max-w-full truncate text-[10px] font-medium">
                  Más
                </span>
              </div>
            </div>
          </div>

          <p className="text-xs leading-relaxed text-gray-500 dark:text-gray-400">
            Las secciones en la barra inferior dejan de aparecer en{' '}
            <span className="font-medium text-gray-700 dark:text-gray-300">
              Más
            </span>
            . Si elegís una sección que ya está en otro espacio, se
            intercambian automáticamente.
          </p>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {([0, 1, 2] as const).map((slotIndex) => {
              const currentSection = bottomNavSlots[slotIndex];
              return (
                <FormField
                  key={slotIndex}
                  htmlFor={`nav-slot-${slotIndex}`}
                  label={`Espacio ${slotIndex + 1}`}
                >
                  <select
                    id={`nav-slot-${slotIndex}`}
                    value={currentSection}
                    onChange={(e) =>
                      setBottomNavSlot(
                        slotIndex,
                        e.target.value as PinnableSection,
                      )
                    }
                    className={cn(inputClass)}
                  >
                    {SECTION_ORDER.map((sectionId) => {
                      const meta = SECTION_REGISTRY[sectionId];
                      const otherSlot = bottomNavSlots.indexOf(sectionId);
                      const isInOtherSlot =
                        otherSlot !== -1 && otherSlot !== slotIndex;
                      return (
                        <option key={sectionId} value={sectionId}>
                          {meta.title}
                          {isInOtherSlot ? ` (en espacio ${otherSlot + 1})` : ''}
                        </option>
                      );
                    })}
                  </select>
                </FormField>
              );
            })}
          </div>
        </div>
      </Card>
    </div>
  );
}
