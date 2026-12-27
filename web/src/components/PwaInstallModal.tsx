import { Share, SquarePlus } from 'lucide-react';
import { DrawerModal } from './DrawerModal';

export interface PwaInstallModalProps {
  open: boolean;
  onClose: () => void;
}

export function PwaInstallModal({ open, onClose }: PwaInstallModalProps) {
  return (
    <DrawerModal open={open} onClose={onClose} title="Instalar app" size="sm">
      <div className="space-y-4">
        <p className="text-sm text-gray-600 dark:text-gray-300">
          Agregá Finanzas a tu pantalla de inicio en iOS para abrirla como app:
        </p>

        <ol className="space-y-3">
          <li className="flex items-center gap-3 rounded-xl border border-gray-200 bg-gray-50 p-3 dark:border-gray-700 dark:bg-gray-700/50">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600 dark:bg-blue-900/40 dark:text-blue-400">
              <Share className="h-4 w-4" />
            </span>
            <span className="text-sm font-medium text-gray-900 dark:text-white">
              1. Tocá <strong>Compartir</strong> en la barra de Safari
            </span>
          </li>

          <li className="flex items-center gap-3 rounded-xl border border-gray-200 bg-gray-50 p-3 dark:border-gray-700 dark:bg-gray-700/50">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 dark:bg-emerald-900/40 dark:text-emerald-400">
              <SquarePlus className="h-4 w-4" />
            </span>
            <span className="text-sm font-medium text-gray-900 dark:text-white">
              2. Elegí <strong>Agregar a pantalla de inicio</strong>
            </span>
          </li>
        </ol>

        <button
          type="button"
          onClick={onClose}
          className="inline-flex w-full items-center justify-center rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
        >
          Entendido
        </button>
      </div>
    </DrawerModal>
  );
}
