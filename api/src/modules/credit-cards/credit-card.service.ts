import type { FastifyRequest } from 'fastify';

import { withTransaction } from '../../db/transaction.js';
import { AppError } from '../../errors/app-error.js';
import { ERROR_CODES } from '../../errors/error-codes.js';
import { isPositiveFiniteNumber } from '../../utils/validation.js';

import { setAuditActor } from '../audit/audit-context.js';
import { writeAuditLog } from '../audit/audit.db.js';
import type { HouseholdScope } from '../authorization/authorization.types.js';
import { getHouseholdScope } from '../authorization/household-context.js';
import { getExchangeRateToBase } from '../exchange-rates/exchange-rate.db.js';
import type { CurrencyCode } from '../../types/money.js';

import { CREDIT_CARD_PROJECTION_MONTHS_DEFAULT } from './credit-card.constants.js';
import {
  countStatements as countCreditCardStatements,
  getAllocationSummary as getAllocationSummaryFromDb,
  getHouseholdBaseCurrency as getHouseholdBaseCurrencyFromDb,
  getPaymentTransaction as getPaymentTransactionFromDb,
  getPosition as getPositionFromDb,
  getStatement as getStatementFromDb,
  listCreditCards as listCreditCardsFromDb,
  listPaymentAllocations as listPaymentAllocationsFromDb,
  listStatementInstallments,
  listStatementPayments,
  listStatements,
  lockCardAccount,
  lockSourceAccount,
  payCreditCard as payCreditCardInDb,
  queryInstallmentsProjection,
} from './credit-card.db.js';

import type {
  CreditCardInstallmentsProjection,
  CreditCardInstallmentsProjectionQuery,
  CreditCardPaymentResult,
  CreditCardPosition,
  CreditCardRow,
  CreditCardStatementDetailResult,
  CreditCardStatementsResult,
  ListCreditCardsQuery,
  ListCreditCardStatementsQuery,
  PayCreditCardBody,
  PayCreditCardParams,
} from './credit-card.types.js';

import { resolveExchangeRate } from './credit-card.utils.js';

export async function payCreditCard(
  request: FastifyRequest<{
    Params: PayCreditCardParams;
    Body: PayCreditCardBody;
  }>,
): Promise<CreditCardPaymentResult> {
  const scope = getHouseholdScope(request);

  const { cardAccountId } = request.params;
  const body = request.body;

  return withTransaction(async (client) => {
    await setAuditActor(client, scope.userId);

    // 1. Validate amount before touching financial records.
    if (!isPositiveFiniteNumber(body.amount)) {
      throw new AppError(
        400,
        ERROR_CODES.INVALID_PAYMENT_AMOUNT,
        'El importe del pago debe ser mayor que cero',
      );
    }

    // 2. Lock and validate the credit card within the authenticated household.
    const card = await lockCardAccount(
      client,
      cardAccountId,
      scope.householdId,
    );

    if (!card) {
      throw new AppError(
        404,
        ERROR_CODES.CREDIT_CARD_NOT_FOUND,
        'No se encontró la tarjeta de crédito en el hogar',
      );
    }

    if (!card.is_active) {
      throw new AppError(
        400,
        ERROR_CODES.CREDIT_CARD_INACTIVE,
        'La tarjeta de crédito está inactiva',
      );
    }

    // 3. Lock and validate the source account.
    const source = await lockSourceAccount(
      client,
      body.sourceAccountId,
      scope.householdId,
    );

    if (!source) {
      throw new AppError(
        404,
        ERROR_CODES.SOURCE_ACCOUNT_NOT_FOUND,
        'No se encontró la cuenta de origen en el hogar',
      );
    }

    if (!source.is_active) {
      throw new AppError(
        400,
        ERROR_CODES.SOURCE_ACCOUNT_INACTIVE,
        'La cuenta de origen está inactiva',
      );
    }

    if (source.account_type !== 'bank') {
      throw new AppError(
        400,
        ERROR_CODES.INVALID_SOURCE_ACCOUNT,
        'La cuenta de origen debe ser una cuenta bancaria de débito',
      );
    }

    if (source.id === card.id) {
      throw new AppError(
        400,
        ERROR_CODES.INVALID_SOURCE_ACCOUNT,
        'La cuenta de origen y la tarjeta deben ser diferentes',
      );
    }

    const normalizeInstitution = (value: string | null) =>
      (value ?? '').trim().toLowerCase();

    const cardInstitution = normalizeInstitution(card.institution);
    const sourceInstitution = normalizeInstitution(source.institution);

    // 4. Only debit bank accounts from the same bank and holder can pay the card.
    if (!cardInstitution || !sourceInstitution || sourceInstitution !== cardInstitution) {
      throw new AppError(
        400,
        ERROR_CODES.INVALID_SOURCE_ACCOUNT,
        'La cuenta de origen debe pertenecer al mismo banco que la tarjeta de crédito',
      );
    }

    if (source.holder_user_id !== card.holder_user_id) {
      throw new AppError(
        400,
        ERROR_CODES.INVALID_SOURCE_ACCOUNT,
        'La cuenta de origen debe pertenecer al mismo titular que la tarjeta de crédito',
      );
    }

    // 5. Resolve historical exchange rates against household base currency.
    const household = await getHouseholdBaseCurrencyFromDb(
      client,
      scope.householdId,
    );

    if (!household) {
      throw new AppError(
        404,
        ERROR_CODES.HOUSEHOLD_NOT_FOUND,
        'No se encontró el hogar de la sesión',
      );
    }

    const occurredAt = body.occurredAt ?? new Date().toISOString();
    const effectiveDate = occurredAt.slice(0, 10);

    const resolveRateOrLookup = async (
      supplied: number | undefined,
      currencyCode: CurrencyCode,
    ): Promise<number> => {
      if (currencyCode === household.base_currency_code) {
        return resolveExchangeRate(
          supplied,
          currencyCode,
          household.base_currency_code,
        );
      }

      if (supplied !== undefined) {
        return resolveExchangeRate(
          supplied,
          currencyCode,
          household.base_currency_code,
        );
      }

      const lookedUp = await getExchangeRateToBase(
        client,
        currencyCode,
        household.base_currency_code,
        effectiveDate,
      );

      if (!lookedUp) {
        throw new AppError(
          400,
          ERROR_CODES.EXCHANGE_RATE_REQUIRED,
          `No existe una cotización cargada para ${currencyCode} → ${household.base_currency_code}`,
        );
      }

      return lookedUp;
    };

    const isSameCurrency = source.currency_code === card.currency_code;

    const cardExchangeRate = await resolveRateOrLookup(
      body.exchangeRateToBase,
      card.currency_code,
    );

    let sourceAmount: number;
    let sourceExchangeRate: number;

    if (isSameCurrency) {
      if (
        body.sourceAmount !== undefined &&
        Math.abs(body.sourceAmount - body.amount) > 1e-6
      ) {
        throw new AppError(
          400,
          ERROR_CODES.INVALID_PAYMENT_AMOUNT,
          'Cuando ambas cuentas usan la misma moneda, el importe de origen debe coincidir con el monto a pagar',
        );
      }

      sourceAmount = body.amount;
      sourceExchangeRate = cardExchangeRate;
    } else {
      sourceExchangeRate = await resolveRateOrLookup(
        body.sourceExchangeRateToBase,
        source.currency_code,
      );

      if (body.sourceAmount !== undefined) {
        if (!isPositiveFiniteNumber(body.sourceAmount)) {
          throw new AppError(
            400,
            ERROR_CODES.INVALID_PAYMENT_AMOUNT,
            'El importe debitado de la cuenta de origen debe ser mayor que cero',
          );
        }
        sourceAmount = body.sourceAmount;
      } else {
        sourceAmount = Number(
          ((body.amount * cardExchangeRate) / sourceExchangeRate).toFixed(6),
        );
      }
    }

    // 6. Delegate payment allocation and advance handling to PostgreSQL.
    const transactionId = await payCreditCardInDb(client, {
      cardAccountId: card.id,
      sourceAccountId: source.id,
      amount: body.amount,
      exchangeRateToBase: cardExchangeRate,
      occurredAt,
      userId: scope.userId,
      notes: body.notes ?? null,
      sourceAmount,
      sourceExchangeRateToBase: sourceExchangeRate,
    });

    if (!transactionId) {
      throw new Error(
        'Credit card payment function did not return a transaction ID',
      );
    }

    // 7. Retrieve the created transfer.
    const transaction = await getPaymentTransactionFromDb(
      client,
      transactionId,
      scope.householdId,
    );

    if (!transaction) {
      throw new Error('Credit card payment transaction could not be retrieved');
    }

    // 8. Retrieve allocations made by the database function.
    const allocations = await listPaymentAllocationsFromDb(
      client,
      transactionId,
      scope.householdId,
    );

    // 9. Calculate the portion of this payment that remains as an advance.
    // Keep the calculation in PostgreSQL to avoid floating-point arithmetic.
    const allocationSummary = await getAllocationSummaryFromDb(
      client,
      transactionId,
      scope.householdId,
      transaction.transfer_amount,
    );

    if (!allocationSummary) {
      throw new Error('Credit card payment allocation summary is missing');
    }

    // 10. Get the current card position after payment allocation.
    const position = await getPositionFromDb(
      client,
      card.id,
      scope.householdId,
    );

    if (!position) {
      throw new Error('Credit card position could not be retrieved');
    }

    const cardPosition: CreditCardPosition = {
      signedBalance: position.signed_balance,
      debtBalance: position.debt_balance,
      creditBalance: position.credit_balance,
      outstandingStatementBalance: position.outstanding_statement_balance,
      unappliedAdvances: position.unapplied_advances,
    };

    // 11. Audit the transfer and its actual allocation in the same transaction.
    await writeAuditLog(client, scope, {
      action: 'create',
      entityName: 'transactions',
      entityId: transaction.id,
      newValues: {
        transactionType: 'transfer',
        purpose: 'credit_card_payment',
        status: transaction.status,
        cardAccountId: card.id,
        sourceAccountId: source.id,
        amount: transaction.amount,
        currencyCode: transaction.currency_code,
        exchangeRateToBase: transaction.exchange_rate_to_base,
        amountBase: transaction.amount_base,
        sourceAmount: transaction.amount,
        sourceCurrencyCode: transaction.currency_code,
        sourceExchangeRateToBase: transaction.exchange_rate_to_base,
        cardAmount: transaction.transfer_amount,
        cardCurrencyCode: transaction.transfer_currency_code,
        cardExchangeRateToBase: transaction.transfer_exchange_rate_to_base,
        occurredAt: transaction.occurred_at.toISOString(),
        notes: transaction.notes,
        allocations,
        allocatedAmount: allocationSummary.allocated_amount,
        unappliedAdvance: allocationSummary.unapplied_advance,
        cardPosition,
      },
    });

    return {
      transaction,
      allocations,
      allocatedAmount: allocationSummary.allocated_amount,
      unappliedAdvance: allocationSummary.unapplied_advance,
      cardPosition,
    };
  });
}

export async function listCreditCards(
  scope: HouseholdScope,
  filters: ListCreditCardsQuery,
): Promise<CreditCardRow[]> {
  return listCreditCardsFromDb(scope.householdId, filters);
}

export async function getCreditCardById(
  scope: HouseholdScope,
  cardAccountId: string,
): Promise<CreditCardRow> {
  const result = await listCreditCards(scope, {
    includeInactive: true,
  });

  const card = result.find((item) => item.id === cardAccountId);

  if (!card) {
    throw new AppError(
      404,
      ERROR_CODES.CREDIT_CARD_NOT_FOUND,
      'No se encontró la tarjeta de crédito en el hogar',
    );
  }

  return card;
}

export async function listCreditCardStatements(
  scope: HouseholdScope,
  cardAccountId: string,
  filters: ListCreditCardStatementsQuery,
): Promise<CreditCardStatementsResult> {
  await getCreditCardById(scope, cardAccountId);

  if (filters.dueFrom && filters.dueTo && filters.dueFrom > filters.dueTo) {
    throw new AppError(
      400,
      ERROR_CODES.INVALID_DUE_DATE_RANGE,
      'La fecha inicial no puede ser posterior a la fecha final',
    );
  }

  const limit = filters.limit ?? 50;
  const offset = filters.offset ?? 0;

  const total = await countCreditCardStatements(
    scope.householdId,
    cardAccountId,
    filters,
  );

  const data = await listStatements(
    scope.householdId,
    cardAccountId,
    filters,
    limit,
    offset,
  );

  return {
    data,
    pagination: {
      limit,
      offset,
      total,
    },
  };
}

export async function getCreditCardStatementDetail(
  scope: HouseholdScope,
  cardAccountId: string,
  statementId: string,
): Promise<CreditCardStatementDetailResult> {
  await getCreditCardById(scope, cardAccountId);

  const statement = await getStatementFromDb(
    scope.householdId,
    cardAccountId,
    statementId,
  );

  if (!statement) {
    throw new AppError(
      404,
      ERROR_CODES.CREDIT_CARD_STATEMENT_NOT_FOUND,
      'No se encontró el estado de cuenta de esta tarjeta',
    );
  }

  const installments = await listStatementInstallments(
    scope.householdId,
    statementId,
  );

  const payments = await listStatementPayments(scope.householdId, statementId);

  return {
    statement,
    installments,
    payments,
  };
}

export async function getCreditCardInstallmentsProjection(
  scope: HouseholdScope,
  query: CreditCardInstallmentsProjectionQuery,
): Promise<CreditCardInstallmentsProjection> {
  const monthsCount = query.months ?? CREDIT_CARD_PROJECTION_MONTHS_DEFAULT;
  const row = await queryInstallmentsProjection(scope.householdId, monthsCount);

  if (!row) {
    throw new AppError(
      404,
      ERROR_CODES.HOUSEHOLD_NOT_FOUND,
      'No se encontró el hogar de la sesión',
    );
  }

  return {
    baseCurrencyCode: row.baseCurrencyCode,
    monthsCount,
    totalCommittedBase: row.totalCommittedBase,
    hasUnconverted: row.hasUnconverted,
    months: row.months,
  };
}
