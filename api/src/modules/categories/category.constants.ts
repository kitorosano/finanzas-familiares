export const CATEGORY_TYPES = ['income', 'expense'] as const;

export const CATEGORY_INCLUDE_INACTIVE_DEFAULT = false;
export const CATEGORY_NAME_MIN_LENGTH = 1;
export const CATEGORY_NAME_MAX_LENGTH = 100;

export const DEFAULT_HOUSEHOLD_CATEGORIES = [
  { name: 'Alimentación', categoryType: 'expense', sortOrder: 10 },
  { name: 'Vivienda', categoryType: 'expense', sortOrder: 20 },
  { name: 'Transporte', categoryType: 'expense', sortOrder: 30 },
  { name: 'Salud', categoryType: 'expense', sortOrder: 40 },
  { name: 'Educación', categoryType: 'expense', sortOrder: 50 },
  { name: 'Servicios', categoryType: 'expense', sortOrder: 60 },
  { name: 'Entretenimiento', categoryType: 'expense', sortOrder: 70 },
  { name: 'Compras personales', categoryType: 'expense', sortOrder: 80 },
  { name: 'Restaurantes', categoryType: 'expense', sortOrder: 90 },
  { name: 'Viajes', categoryType: 'expense', sortOrder: 100 },
  { name: 'Otros gastos', categoryType: 'expense', sortOrder: 110 },
  { name: 'Salario', categoryType: 'income', sortOrder: 10 },
  { name: 'Trabajo independiente', categoryType: 'income', sortOrder: 20 },
  { name: 'Otros ingresos', categoryType: 'income', sortOrder: 30 },
] as const;
