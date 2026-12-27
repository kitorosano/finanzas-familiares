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
  AuditAction,
  CurrencyCode,
  RecurringTransactionExecutionStatus,
  RecurringTransactionFrequency,
  SavingsGoalStatus,
  StatementPaymentStatus,
  TagColor,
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

export const SAVINGS_GOAL_STATUS_META: Record<
  SavingsGoalStatus,
  { label: string; className: string }
> = {
  active: {
    label: 'Activo',
    className:
      'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-900/30 dark:text-blue-300 dark:border-blue-800/50',
  },
  completed: {
    label: 'Completado',
    className:
      'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-300 dark:border-emerald-800/50',
  },
  paused: {
    label: 'Pausado',
    className:
      'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-800/50',
  },
  cancelled: {
    label: 'Cancelado',
    className:
      'bg-gray-100 text-gray-600 border-gray-200 dark:bg-gray-700 dark:text-gray-300 dark:border-gray-600',
  },
};

export const RECURRING_FREQUENCY_LABELS: Record<
  RecurringTransactionFrequency,
  { singular: string; plural: string }
> = {
  daily: { singular: 'Diario', plural: 'días' },
  weekly: { singular: 'Semanal', plural: 'semanas' },
  monthly: { singular: 'Mensual', plural: 'meses' },
  yearly: { singular: 'Anual', plural: 'años' },
};

export const EXECUTION_STATUS_META: Record<
  RecurringTransactionExecutionStatus,
  { label: string; className: string }
> = {
  succeeded: {
    label: 'Exitosa',
    className:
      'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-300 dark:border-emerald-800/50',
  },
  failed: {
    label: 'Fallida',
    className:
      'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-900/30 dark:text-rose-300 dark:border-rose-800/50',
  },
};

export const AUDIT_ACTION_META: Record<
  AuditAction,
  { label: string; className: string }
> = {
  create: {
    label: 'Crear',
    className:
      'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-300 dark:border-emerald-800/50',
  },
  update: {
    label: 'Editar',
    className:
      'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-900/30 dark:text-blue-300 dark:border-blue-800/50',
  },
  delete: {
    label: 'Eliminar',
    className:
      'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-900/30 dark:text-rose-300 dark:border-rose-800/50',
  },
  void: {
    label: 'Anular',
    className:
      'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-800/50',
  },
};

export const AUDIT_ENTITY_LABELS: Record<string, string> = {
  accounts: 'Cuentas',
  budgets: 'Presupuestos',
  categories: 'Categorías',
  exchange_rates: 'Cotizaciones',
  households: 'Hogar',
  recurring_transactions: 'Recurrentes',
  savings_goals: 'Objetivos',
  savings_goal_contributions: 'Aportes',
  tags: 'Etiquetas',
  transactions: 'Movimientos',
  users: 'Usuarios',
};

export const TAG_COLORS: TagColor[] = [
  'blue',
  'emerald',
  'rose',
  'amber',
  'violet',
  'cyan',
  'slate',
];

export const TAG_COLOR_BADGE_VARIANT: Record<
  TagColor,
  'info' | 'success' | 'danger' | 'warning' | 'violet' | 'neutral'
> = {
  blue: 'info',
  emerald: 'success',
  rose: 'danger',
  amber: 'warning',
  violet: 'violet',
  cyan: 'info',
  slate: 'neutral',
};

export const TAG_COLOR_SWATCH: Record<TagColor, string> = {
  blue: 'bg-blue-500',
  emerald: 'bg-emerald-500',
  rose: 'bg-rose-500',
  amber: 'bg-amber-500',
  violet: 'bg-violet-500',
  cyan: 'bg-cyan-500',
  slate: 'bg-slate-500',
};

export const HOUSEHOLD_ROLE_META: Record<
  string,
  { label: string; className: string }
> = {
  owner: {
    label: 'Propietario',
    className:
      'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-900/30 dark:text-blue-300 dark:border-blue-800/50',
  },
  admin: {
    label: 'Admin',
    className:
      'bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-900/30 dark:text-violet-300 dark:border-violet-800/50',
  },
  member: {
    label: 'Miembro',
    className:
      'bg-gray-100 text-gray-700 border-gray-200 dark:bg-gray-700 dark:text-gray-200 dark:border-gray-600',
  },
};

export const HOUSEHOLD_TIMEZONES: Array<{ value: string; label: string }> = [
  { value: 'America/Montevideo', label: 'Uruguay (America/Montevideo)' },
  {
    value: 'America/Argentina/Buenos_Aires',
    label: 'Argentina (America/Argentina/Buenos_Aires)',
  },
  { value: 'America/Sao_Paulo', label: 'Brasil (America/Sao_Paulo)' },
  { value: 'America/Santiago', label: 'Chile (America/Santiago)' },
  { value: 'America/New_York', label: 'EE. UU. Este (America/New_York)' },
  { value: 'Europe/Madrid', label: 'España (Europe/Madrid)' },
  { value: 'UTC', label: 'UTC' },
];

export const CHART_COLORS = [
  '#2563eb', // blue-600
  '#e11d48', // rose-600
  '#f59e0b', // amber-500
  '#10b981', // emerald-500
  '#8b5cf6', // violet-500
  '#06b6d4', // cyan-500
  '#f97316', // orange-500
  '#64748b', // slate-500
];
