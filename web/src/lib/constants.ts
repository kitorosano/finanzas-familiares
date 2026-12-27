import type { ComponentType } from 'react';
import {
  Banknote,
  CircleDot,
  CreditCard,
  Landmark,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import type {
  AccountType,
  CurrencyCode,
  StatementPaymentStatus,
  TransactionType,
} from '../types/models';

export const CURRENCIES: CurrencyCode[] = ['UYU', 'USD', 'ARS', 'BRL'];

export const ACCOUNT_TYPES: AccountType[] = [
  'bank',
  'cash',
  'digital_wallet',
  'credit_card',
  'investment',
  'other',
];

export const DEFAULT_PAGE_SIZE = 30;

export const ACCOUNT_TYPE_META: Record<
  AccountType,
  { label: string; icon: ComponentType<{ className?: string }> }
> = {
  cash: { label: 'Efectivo', icon: Banknote },
  bank: { label: 'Banco', icon: Landmark },
  digital_wallet: { label: 'Billetera', icon: Wallet },
  credit_card: { label: 'Tarjeta', icon: CreditCard },
  investment: { label: 'Inversión', icon: TrendingUp },
  other: { label: 'Otra', icon: CircleDot },
};

export const PAYMENT_STATUS_META: Record<
  StatementPaymentStatus,
  { label: string; className: string }
> = {
  pending: {
    label: 'Pendiente',
    className:
      'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-900/30 dark:text-rose-300 dark:border-rose-800/50',
  },
  partially_paid: {
    label: 'Parcial',
    className:
      'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-800/50',
  },
  paid: {
    label: 'Pagado',
    className:
      'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-300 dark:border-emerald-800/50',
  },
};

export type TypeFilter = 'all' | TransactionType;

export const TRANSACTION_TYPE_CHIPS: Array<{ id: TypeFilter; label: string }> = [
  { id: 'all', label: 'Todos' },
  { id: 'expense', label: 'Gasto' },
  { id: 'income', label: 'Ingreso' },
  { id: 'transfer', label: 'Transferencia' },
];
