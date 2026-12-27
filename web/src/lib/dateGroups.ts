export interface DateGroup<T> {
  dateKey: string;
  label: string;
  items: T[];
}

function toLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function extractLocalDateKey(value: string): string {
  const trimmed = value.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return trimmed;
  }
  if (trimmed.includes('T')) {
    const parsed = new Date(trimmed);
    if (!Number.isNaN(parsed.getTime())) {
      return toLocalDateKey(parsed);
    }
  }
  return trimmed.slice(0, 10);
}

function parseDateKey(dateKey: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day);
  if (Number.isNaN(date.getTime())) return null;
  return date;
}

function capitalize(str: string): string {
  if (!str) return str;
  return str.charAt(0).toUpperCase() + str.slice(1);
}

function formatShortDate(date: Date): string {
  const parts = new Intl.DateTimeFormat('es-UY', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).formatToParts(date);

  const day = parts.find((p) => p.type === 'day')?.value ?? String(date.getDate());
  const rawMonth = parts.find((p) => p.type === 'month')?.value ?? '';
  const month = rawMonth.replace(/\.$/, '').toLowerCase();
  const year = parts.find((p) => p.type === 'year')?.value ?? String(date.getFullYear());

  return `${day} ${month} ${year}`;
}

export function formatDateGroupLabel(dateKey: string): string {
  const date = parseDateKey(dateKey);
  if (!date) return dateKey;

  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);

  const formattedDate = formatShortDate(date);

  if (date.getTime() === today.getTime()) {
    return `Hoy · ${formattedDate}`;
  }
  if (date.getTime() === yesterday.getTime()) {
    return `Ayer · ${formattedDate}`;
  }

  const weekdayRaw = new Intl.DateTimeFormat('es-UY', {
    weekday: 'short',
  }).format(date);
  const weekday = capitalize(weekdayRaw.replace(/\.$/, ''));

  return `${weekday} · ${formattedDate}`;
}

export function groupItemsByDate<T>(
  items: T[],
  getDate: (item: T) => string,
): DateGroup<T>[] {
  const groups: DateGroup<T>[] = [];
  const indexByKey = new Map<string, number>();

  for (const item of items) {
    const dateKey = extractLocalDateKey(getDate(item));
    const existingIndex = indexByKey.get(dateKey);
    if (existingIndex !== undefined) {
      groups[existingIndex].items.push(item);
    } else {
      indexByKey.set(dateKey, groups.length);
      groups.push({
        dateKey,
        label: formatDateGroupLabel(dateKey),
        items: [item],
      });
    }
  }

  return groups;
}
