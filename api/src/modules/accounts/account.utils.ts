import { AppError } from '../../errors/app-error.js';
import { ERROR_CODES } from '../../errors/error-codes.js';

import type { AccountRow, AccountType } from './account.types.js';

export function normalizeOptionalText(
  value: string | null | undefined,
): string | null {
  if (value == null) {
    return null;
  }

  const normalized = value.trim();

  return normalized.length > 0 ? normalized : null;
}

export function validateAccountName(name: string): string {
  const normalized = name.trim();

  if (!normalized) {
    throw new AppError(
      400,
      ERROR_CODES.INVALID_ACCOUNT_NAME,
      'El nombre de la cuenta no puede estar vacío',
    );
  }

  return normalized;
}

export function validateCreditCardConfiguration(config: {
  accountType: AccountType;
  creditLimit?: number | string | null;
  statementClosingDay?: number | null;
  paymentDueDay?: number | null;
  paymentDueMonthOffset?: number | null;
}): void {
  const isCreditCard = config.accountType === 'credit_card';

  const hasBillingConfiguration =
    config.statementClosingDay != null ||
    config.paymentDueDay != null ||
    config.paymentDueMonthOffset != null;

  if (isCreditCard) {
    if (
      config.statementClosingDay == null ||
      config.paymentDueDay == null ||
      config.paymentDueMonthOffset == null
    ) {
      throw new AppError(
        400,
        ERROR_CODES.INVALID_ACCOUNT_CREDIT_CARD_CONFIGURATION,
        'Las tarjetas requieren día de cierre, día de vencimiento y meses de desplazamiento',
      );
    }

    return;
  }

  if (hasBillingConfiguration || config.creditLimit != null) {
    throw new AppError(
      400,
      ERROR_CODES.INVALID_ACCOUNT_CREDIT_CARD_CONFIGURATION,
      'La configuración de crédito y facturación solo aplica a tarjetas de crédito',
    );
  }
}

export function getAccountAuditValues(account: AccountRow) {
  return {
    name: account.name,
    accountType: account.accountType,
    currencyCode: account.currencyCode,
    institution: account.institution,
    holderUserId: account.holderUserId,
    openingBalance: account.openingBalance,
    openingBalanceDate: account.openingBalanceDate,
    creditLimit: account.creditLimit,
    includeInNetWorth: account.includeInNetWorth,
    statementClosingDay: account.statementClosingDay,
    paymentDueDay: account.paymentDueDay,
    paymentDueMonthOffset: account.paymentDueMonthOffset,
    notes: account.notes,
  };
}
