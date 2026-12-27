import { useState } from 'react';
import { Coins, Tag } from 'lucide-react';
import { CategoriesSection } from '../components/categories/CategoriesSection';
import { ExchangeRatesSection } from '../components/rates/ExchangeRatesSection';
import { cn } from '../lib/format';

export interface MorePageProps {
  refreshKey: number;
  onChanged: () => void;
}

type MoreTab = 'categories' | 'rates';

export default function MorePage({ refreshKey, onChanged }: MorePageProps) {
  const [activeTab, setActiveTab] = useState<MoreTab>('categories');

  return (
    <div className="space-y-4">
      <div
        role="tablist"
        aria-label="Configuración"
        className="grid grid-cols-2 gap-1 rounded-xl border border-gray-200 bg-white p-1 shadow-sm dark:border-gray-700 dark:bg-gray-800"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'categories'}
          onClick={() => setActiveTab('categories')}
          className={cn(
            'inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
            activeTab === 'categories'
              ? 'bg-blue-600 text-white shadow-sm'
              : 'text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-700',
          )}
        >
          <Tag className="h-4 w-4" />
          <span>Categorías</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'rates'}
          onClick={() => setActiveTab('rates')}
          className={cn(
            'inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
            activeTab === 'rates'
              ? 'bg-blue-600 text-white shadow-sm'
              : 'text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-700',
          )}
        >
          <Coins className="h-4 w-4" />
          <span>Cotizaciones</span>
        </button>
      </div>

      {activeTab === 'categories' ? (
        <CategoriesSection refreshKey={refreshKey} onChanged={onChanged} />
      ) : (
        <ExchangeRatesSection refreshKey={refreshKey} onChanged={onChanged} />
      )}
    </div>
  );
}
