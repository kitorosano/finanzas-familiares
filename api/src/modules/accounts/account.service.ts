import { withTransaction } from '../../db/transaction.js';
import { AppError } from '../../errors/app-error.js';
import { ERROR_CODES } from '../../errors/error-codes.js';

import { setAuditActor } from '../audit/audit-context.js';
import { writeAuditLog } from '../audit/audit.db.js';

import type { HouseholdScope } from '../authorization/authorization.types.js';

import {
  createAccount as createAccountInDb,
  deactivateRecurringTransactionsByAccountId,
  getAccountById as getAccountByIdFromDb,
  getAccountByIdWithClient,
  getActiveCurrency,
  getHouseholdMember,
  listAccounts as listAccountsFromDb,
  lockAccounts,
  updateAccount as updateAccountInDb,
} from './account.db.js';

import type {
  AccountRow,
  CreateAccountBody,
  ListAccountsQuery,
  UpdateAccountBody,
} from './account.types.js';

import {
  getAccountAuditValues,
  normalizeOptionalText,
  validateAccountName,
  validateCreditCardConfiguration,
} from './account.utils.js';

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

export async function updateAccount(
  scope: HouseholdScope,
  accountId: string,
  body: UpdateAccountBody,
): Promise<AccountRow> {
  return withTransaction(async (client) => {
    await setAuditActor(client, scope.userId);

    const locked = await lockAccounts(client, scope.householdId, [accountId]);

    if (locked.length === 0) {
      throw new AppError(
        404,
        ERROR_CODES.ACCOUNT_NOT_FOUND,
        'No se encontró la cuenta en el hogar',
      );
    }

    const existing = await getAccountByIdWithClient(
      client,
      scope.householdId,
      accountId,
    );

    if (!existing) {
      throw new AppError(
        404,
        ERROR_CODES.ACCOUNT_NOT_FOUND,
        'No se encontró la cuenta en el hogar',
      );
    }

    const name =
      body.name !== undefined ? validateAccountName(body.name) : existing.name;

    const institution =
      body.institution !== undefined
        ? normalizeOptionalText(body.institution)
        : existing.institution;

    const notes =
      body.notes !== undefined
        ? normalizeOptionalText(body.notes)
        : existing.notes;

    const holderUserId =
      body.holderUserId !== undefined
        ? body.holderUserId
        : existing.holderUserId;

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

    const creditLimit =
      body.creditLimit !== undefined
        ? body.creditLimit
        : existing.creditLimit !== null
          ? Number(existing.creditLimit)
          : null;

    const statementClosingDay =
      body.statementClosingDay !== undefined
        ? body.statementClosingDay
        : existing.statementClosingDay;

    const paymentDueDay =
      body.paymentDueDay !== undefined
        ? body.paymentDueDay
        : existing.paymentDueDay;

    const paymentDueMonthOffset =
      body.paymentDueMonthOffset !== undefined
        ? body.paymentDueMonthOffset
        : existing.paymentDueMonthOffset;

    validateCreditCardConfiguration({
      accountType: existing.accountType,
      creditLimit,
      statementClosingDay,
      paymentDueDay,
      paymentDueMonthOffset,
    });

    const openingBalance =
      body.openingBalance !== undefined
        ? body.openingBalance
        : Number(existing.openingBalance);

    const openingBalanceDate =
      body.openingBalanceDate !== undefined
        ? body.openingBalanceDate
        : existing.openingBalanceDate;

    const updated = await updateAccountInDb(
      client,
      scope.householdId,
      accountId,
      {
        name,
        institution,
        holderUserId,
        openingBalance,
        openingBalanceDate,
        creditLimit,
        includeInNetWorth: body.includeInNetWorth ?? existing.includeInNetWorth,
        isActive: body.isActive ?? existing.isActive,
        statementClosingDay,
        paymentDueDay,
        paymentDueMonthOffset,
        notes,
      },
    );

    if (!updated) {
      throw new Error('Account update did not return a row');
    }

    await writeAuditLog(client, scope, {
      action: 'update',
      entityName: 'accounts',
      entityId: updated.id,
      oldValues: {
        ...getAccountAuditValues(existing),
        isActive: existing.isActive,
      },
      newValues: {
        ...getAccountAuditValues(updated),
        isActive: updated.isActive,
      },
    });

    if (existing.isActive && !updated.isActive) {
      const deactivatedRecurringIds =
        await deactivateRecurringTransactionsByAccountId(
          client,
          scope.householdId,
          updated.id,
        );

      for (const recurringTransactionId of deactivatedRecurringIds) {
        await writeAuditLog(client, scope, {
          action: 'update',
          entityName: 'recurring_transactions',
          entityId: recurringTransactionId,
          oldValues: { isActive: true },
          newValues: { isActive: false },
        });
      }
    }

    return updated;
  });
}
