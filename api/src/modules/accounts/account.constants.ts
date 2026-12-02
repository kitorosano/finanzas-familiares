export const ACCOUNT_TYPES = [
  'cash',
  'bank',
  'digital_wallet',
  'credit_card',
  'investment',
  'other',
] as const;

export const ACCOUNT_INCLUDE_INACTIVE_DEFAULT = false;

export const ACCOUNT_NAME_MIN_LENGTH = 1;
export const ACCOUNT_NAME_MAX_LENGTH = 100;

export const ACCOUNT_INSTITUTION_MAX_LENGTH = 120;

export const ACCOUNT_NOTES_MAX_LENGTH = 5000;

export const ACCOUNT_CREDIT_LIMIT_MINIMUM = 0;

export const ACCOUNT_STATEMENT_CLOSING_DAY_MIN = 1;
export const ACCOUNT_STATEMENT_CLOSING_DAY_MAX = 31;

export const ACCOUNT_PAYMENT_DUE_DAY_MIN = 1;
export const ACCOUNT_PAYMENT_DUE_DAY_MAX = 31;

export const ACCOUNT_PAYMENT_DUE_MONTH_OFFSET_MIN = 0;
export const ACCOUNT_PAYMENT_DUE_MONTH_OFFSET_MAX = 2;
