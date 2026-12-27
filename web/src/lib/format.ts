import type { Account, RecurringTransactionFrequency } from '../types/models';
import { RECURRING_FREQUENCY_LABELS } from './constants';

export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(' ');
}

const CURRENCY_LOCALES: Record<string, string> = {
  UYU: 'es-UY',
  USD: 'en-US',
  ARS: 'es-AR',
  BRL: 'pt-BR',
};

const CURRENCY_SYMBOLS: Record<string, string> = {
  UYU: '$',
  USD: 'US$',
  ARS: 'AR$',
  BRL: 'R$',
};

let privacyMasked = false;

export function setPrivacyMasked(masked: boolean): void {
  privacyMasked = masked;
}

export function isPrivacyMasked(): boolean {
  return privacyMasked;
}

export function formatMoney(
  amount: string | number | null | undefined,
  currency: string = 'UYU',
): string {
  if (amount === null || amount === undefined || amount === '') {
    return '—';
  }
  const num = typeof amount === 'string' ? Number(amount) : amount;
  if (!Number.isFinite(num)) {
    return '—';
  }

  const code = currency.toUpperCase();
  const abs = Math.abs(num);
  const sign = num < 0 ? '-' : '';
  const locale = CURRENCY_LOCALES[code] ?? 'es-UY';
  const symbol = CURRENCY_SYMBOLS[code] ?? `${code} `;

  if (privacyMasked) {
    return `${symbol.trim()} ••••`;
  }

  try {
    const formatted = new Intl.NumberFormat(locale, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(abs);
    return `${sign}${symbol} ${formatted}`.replace(/\s+/g, ' ').trim();
  } catch {
    return `${sign}${symbol}${abs.toFixed(2)}`;
  }
}

export function formatDate(iso: string | Date | null | undefined): string {
  if (!iso) return '—';
  const str = typeof iso === 'string' ? iso : iso.toISOString();
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(str);
  if (dateOnly) {
    const d = new Date(
      Number(dateOnly[1]),
      Number(dateOnly[2]) - 1,
      Number(dateOnly[3]),
    );
    return new Intl.DateTimeFormat('es-UY', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(d);
  }
  const d = new Date(str);
  if (Number.isNaN(d.getTime())) return str;
  return new Intl.DateTimeFormat('es-UY', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(d);
}

export function formatDateInput(date?: Date | string | null): string {
  if (typeof date === 'string') {
    const dateOnly = /^(\d{4}-\d{2}-\d{2})/.exec(date);
    if (dateOnly) return dateOnly[1];
    const parsed = new Date(date);
    if (!Number.isNaN(parsed.getTime())) {
      const y = parsed.getFullYear();
      const m = String(parsed.getMonth() + 1).padStart(2, '0');
      const d = String(parsed.getDate()).padStart(2, '0');
      return `${y}-${m}-${d}`;
    }
  }
  const d = date instanceof Date ? date : new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function formatMonthLabel(year: number, monthIndex: number): string {
  const date = new Date(year, monthIndex, 1);
  const raw = new Intl.DateTimeFormat('es-UY', {
    month: 'long',
    year: 'numeric',
  }).format(date);
  return raw.charAt(0).toUpperCase() + raw.slice(1);
}

export function formatRateValue(raw: string): string {
  const num = Number(raw);
  if (!Number.isFinite(num)) return raw;
  return new Intl.NumberFormat('es-UY', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 4,
  }).format(num);
}

export function parsePositiveNumber(raw: string): number | null {
  const normalized = raw.trim().replace(',', '.');
  if (!normalized) return null;
  const num = Number(normalized);
  if (!Number.isFinite(num) || num <= 0) return null;
  return num;
}

export function parseDecimalNumber(raw: string): number | null {
  const normalized = raw.trim().replace(',', '.');
  if (!normalized) return null;
  const num = Number(normalized);
  if (!Number.isFinite(num)) return null;
  return num;
}

export function accountOptionLabel(
  acc: Pick<Account, 'name' | 'holderName' | 'currencyCode'>,
): string {
  const holder = acc.holderName ? ` (${acc.holderName})` : '';
  return `${acc.name}${holder} · ${acc.currencyCode}`;
}

export function monthRange(
  year: number,
  monthIndex: number,
): { from: string; to: string } {
  const first = new Date(year, monthIndex, 1);
  const last = new Date(year, monthIndex + 1, 0);
  return {
    from: formatDateInput(first),
    to: formatDateInput(last),
  };
}

export function currentMonthRange(): { from: string; to: string } {
  const now = new Date();
  return monthRange(now.getFullYear(), now.getMonth());
}

export function formatDateTime(iso: string | Date | null | undefined): string {
  if (!iso) return '—';
  const d = typeof iso === 'string' ? new Date(iso) : iso;
  if (Number.isNaN(d.getTime())) return String(iso);
  return new Intl.DateTimeFormat('es-UY', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

export function formatPercent(
  value: string | number | null | undefined,
  digits: number = 0,
): string {
  if (value === null || value === undefined || value === '') return '—';
  const num = typeof value === 'string' ? Number(value) : value;
  if (!Number.isFinite(num)) return '—';
  return `${num.toFixed(digits)}%`;
}

export function formatFrequency(
  frequency: RecurringTransactionFrequency,
  intervalValue: number = 1,
): string {
  const meta = RECURRING_FREQUENCY_LABELS[frequency];
  if (!meta) return frequency;
  if (intervalValue <= 1) return meta.singular;
  return `Cada ${intervalValue} ${meta.plural}`;
}
