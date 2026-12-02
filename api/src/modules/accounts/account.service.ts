import { withTransaction } from '../../db/transaction.js';
import { AppError } from '../../errors/app-error.js';
import { ERROR_CODES } from '../../errors/error-codes.js';

import { setAuditActor } from '../audit/audit-context.js';
import { writeAuditLog } from '../audit/audit.db.js';

import type { HouseholdScope } from '../authorization/authorization.types.js';

import {
  createAccount as createAccountInDb,
  getAccountById as getAccountByIdFromDb,
  getActiveCurrency,
  getHouseholdMember,
  listAccounts as listAccountsFromDb,
} from './account.db.js';

import type {
  AccountRow,
  CreateAccountBody,
  ListAccountsQuery,
} from './account.types.js';

function normalizeOptionalText(
  value: string | null | undefined,
): string | null {
  if (value == null) {
    return null;
  }

  const normalized = value.trim();

  return normalized.length > 0 ? normalized : null;
}

function validateAccountName(name: string): string {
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

function validateCreditCardConfiguration(body: CreateAccountBody): void {
  const isCreditCard = body.accountType === 'credit_card';

  const hasBillingConfiguration =
    body.statementClosingDay != null ||
    body.paymentDueDay != null ||
    body.paymentDueMonthOffset != null;

  if (isCreditCard) {
    if (
      body.statementClosingDay == null ||
      body.paymentDueDay == null ||
      body.paymentDueMonthOffset == null
    ) {
      throw new AppError(
        400,
        ERROR_CODES.INVALID_ACCOUNT_CREDIT_CARD_CONFIGURATION,
        'Las tarjetas requieren día de cierre, día de vencimiento y meses de desplazamiento',
      );
    }

    return;
  }

  if (hasBillingConfiguration || body.creditLimit != null) {
    throw new AppError(
      400,
      ERROR_CODES.INVALID_ACCOUNT_CREDIT_CARD_CONFIGURATION,
      'La configuración de crédito y facturación solo aplica a tarjetas de crédito',
    );
  }
}

function getAccountAuditValues(account: AccountRow) {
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

export async function listAccounts(
  scope: HouseholdScope,
  filters: ListAccountsQuery,
): Promise<AccountRow[]> {
  return listAccountsFromDb(scope.householdId, filters);
}

export async function getAccountById(
  scope: HouseholdScope,
  accountId: string,
): Promise<AccountRow> {
  const account = await getAccountByIdFromDb(scope.householdId, accountId);

  if (!account) {
    throw new AppError(
      404,
      ERROR_CODES.ACCOUNT_NOT_FOUND,
      'No se encontró la cuenta en el hogar',
    );
  }

  return account;
}

export async function createAccount(
  scope: HouseholdScope,
  body: CreateAccountBody,
): Promise<AccountRow> {
  const name = validateAccountName(body.name);

  validateCreditCardConfiguration(body);

  const institution = normalizeOptionalText(body.institution);
  const notes = normalizeOptionalText(body.notes);

  return withTransaction(async (client) => {
    await setAuditActor(client, scope.userId);

    const currency = await getActiveCurrency(client, body.currencyCode);

    if (!currency) {
      throw new AppError(
        400,
        ERROR_CODES.INVALID_ACCOUNT_CURRENCY,
        'La moneda seleccionada no existe o está inactiva',
      );
    }

    if (body.holderUserId != null) {
      const holder = await getHouseholdMember(
        client,
        scope.householdId,
        body.holderUserId,
      );

      if (!holder) {
        throw new AppError(
          400,
          ERROR_CODES.ACCOUNT_HOLDER_NOT_FOUND,
          'El titular seleccionado no pertenece al hogar',
        );
      }
    }

    const account = await createAccountInDb(client, scope.householdId, {
      ...body,
      name,
      institution,
      notes,
    });

    if (!account) {
      throw new Error('Account insert did not return a row');
    }

    await writeAuditLog(client, scope, {
      action: 'create',
      entityName: 'accounts',
      entityId: account.id,
      newValues: getAccountAuditValues(account),
    });

    return account;
  });
}
