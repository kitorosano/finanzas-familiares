import { withTransaction } from '../../db/transaction.js';
import { AppError } from '../../errors/app-error.js';
import { ERROR_CODES } from '../../errors/error-codes.js';

import { setAuditActor } from '../audit/audit-context.js';
import { writeAuditLog } from '../audit/audit.db.js';
import type { HouseholdScope } from '../authorization/authorization.types.js';

import { HOUSEHOLD_ADMIN_ROLES } from './household.constants.js';
import {
  getHouseholdById,
  getHouseholdForUpdate,
  isActiveCurrency,
  isSupportedPgTimeZone,
  listHouseholdMembers,
  listHouseholdMembersWithClient,
  updateHouseholdInDb,
} from './household.db.js';
import type {
  HouseholdDetail,
  UpdateHouseholdBody,
} from './household.types.js';
import {
  getHouseholdAuditValues,
  mapHouseholdDetail,
  normalizeAndValidateTimeZone,
  normalizeHouseholdName,
  validateBudgetAlertThresholds,
} from './household.utils.js';

export async function getHouseholdDetail(
  scope: HouseholdScope,
): Promise<HouseholdDetail> {
  const [household, members] = await Promise.all([
    getHouseholdById(scope.householdId),
    listHouseholdMembers(scope.householdId),
  ]);

  if (!household) {
    throw new AppError(
      404,
      ERROR_CODES.HOUSEHOLD_NOT_FOUND,
      'No se encontró el hogar de la sesión',
    );
  }

  return mapHouseholdDetail(household, members);
}

export async function updateHouseholdSettings(
  scope: HouseholdScope,
  memberRole: string,
  body: UpdateHouseholdBody,
): Promise<HouseholdDetail> {
  if (!HOUSEHOLD_ADMIN_ROLES.has(memberRole)) {
    throw new AppError(
      403,
      ERROR_CODES.HOUSEHOLD_ACCESS_DENIED,
      'No tenés permisos para modificar la configuración del hogar',
    );
  }

  const normalizedName =
    body.name !== undefined ? normalizeHouseholdName(body.name) : undefined;
  const normalizedTimeZone =
    body.timeZone !== undefined
      ? normalizeAndValidateTimeZone(body.timeZone)
      : undefined;

  return withTransaction(async (client) => {
    await setAuditActor(client, scope.userId);

    const current = await getHouseholdForUpdate(client, scope.householdId);

    if (!current) {
      throw new AppError(
        404,
        ERROR_CODES.HOUSEHOLD_NOT_FOUND,
        'No se encontró el hogar de la sesión',
      );
    }

    const nextName = normalizedName ?? current.name;
    const nextBaseCurrencyCode =
      body.baseCurrencyCode ?? current.base_currency_code;
    const nextTimeZone = normalizedTimeZone ?? current.time_zone;
    const nextCardDueAlertDays =
      body.cardDueAlertDays ?? current.card_due_alert_days;
    const nextBudgetAlertWarningPct =
      body.budgetAlertWarningPct ?? current.budget_alert_warning_pct;
    const nextBudgetAlertCriticalPct =
      body.budgetAlertCriticalPct ?? current.budget_alert_critical_pct;
    const nextWhatsappAlertsEnabled =
      body.whatsappAlertsEnabled ?? current.whatsapp_alerts_enabled;

    validateBudgetAlertThresholds(
      nextBudgetAlertWarningPct,
      nextBudgetAlertCriticalPct,
    );

    if (nextBaseCurrencyCode !== current.base_currency_code) {
      const currencyValid = await isActiveCurrency(
        client,
        nextBaseCurrencyCode,
      );

      if (!currencyValid) {
        throw new AppError(
          400,
          ERROR_CODES.INVALID_HOUSEHOLD_CURRENCY,
          `La moneda "${nextBaseCurrencyCode}" no está disponible`,
        );
      }
    }

    if (nextTimeZone !== current.time_zone) {
      const tzSupported = await isSupportedPgTimeZone(client, nextTimeZone);

      if (!tzSupported) {
        throw new AppError(
          400,
          ERROR_CODES.INVALID_HOUSEHOLD_TIME_ZONE,
          `La zona horaria "${nextTimeZone}" no es compatible con el servidor`,
        );
      }
    }

    const updated = await updateHouseholdInDb(client, scope.householdId, {
      name: nextName,
      baseCurrencyCode: nextBaseCurrencyCode,
      timeZone: nextTimeZone,
      cardDueAlertDays: nextCardDueAlertDays,
      budgetAlertWarningPct: nextBudgetAlertWarningPct,
      budgetAlertCriticalPct: nextBudgetAlertCriticalPct,
      whatsappAlertsEnabled: nextWhatsappAlertsEnabled,
    });

    if (!updated) {
      throw new Error('Household update did not return a row');
    }

    await writeAuditLog(client, scope, {
      action: 'update',
      entityName: 'households',
      entityId: scope.householdId,
      oldValues: getHouseholdAuditValues(current),
      newValues: getHouseholdAuditValues(updated),
    });

    const members = await listHouseholdMembersWithClient(
      client,
      scope.householdId,
    );

    return mapHouseholdDetail(updated, members);
  });
}
