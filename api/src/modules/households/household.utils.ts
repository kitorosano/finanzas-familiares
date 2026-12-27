import { AppError } from '../../errors/app-error.js';
import { ERROR_CODES } from '../../errors/error-codes.js';

import { HOUSEHOLD_NAME_MAX_LENGTH } from './household.constants.js';
import type {
  HouseholdDbRow,
  HouseholdDetail,
  HouseholdMember,
  HouseholdMemberDbRow,
} from './household.types.js';

export function normalizeHouseholdName(rawName: string): string {
  const trimmed = rawName.trim();

  if (trimmed.length === 0 || trimmed.length > HOUSEHOLD_NAME_MAX_LENGTH) {
    throw new AppError(
      400,
      ERROR_CODES.INVALID_HOUSEHOLD_NAME,
      'El nombre del hogar no puede estar vacío',
    );
  }

  return trimmed;
}

export function normalizeAndValidateTimeZone(rawTimeZone: string): string {
  const timeZone = rawTimeZone.trim();

  if (timeZone.length === 0) {
    throw new AppError(
      400,
      ERROR_CODES.INVALID_HOUSEHOLD_TIME_ZONE,
      'La zona horaria no es válida',
    );
  }

  try {
    new Intl.DateTimeFormat(undefined, { timeZone });
  } catch {
    throw new AppError(
      400,
      ERROR_CODES.INVALID_HOUSEHOLD_TIME_ZONE,
      `La zona horaria "${timeZone}" no es una zona horaria IANA válida`,
    );
  }

  return timeZone;
}

export function validateBudgetAlertThresholds(
  warningPct: number,
  criticalPct: number,
): void {
  if (criticalPct < warningPct) {
    throw new AppError(
      400,
      ERROR_CODES.INVALID_HOUSEHOLD_ALERT_SETTINGS,
      'El umbral crítico de presupuesto debe ser mayor o igual al umbral de advertencia',
    );
  }
}

export function mapHouseholdMember(row: HouseholdMemberDbRow): HouseholdMember {
  return {
    id: row.id,
    userId: row.user_id,
    displayName: row.display_name,
    email: row.email,
    role: row.role,
    isActive: row.is_active,
    joinedAt: row.joined_at.toISOString(),
  };
}

export function mapHouseholdDetail(
  household: HouseholdDbRow,
  members: HouseholdMemberDbRow[],
): HouseholdDetail {
  return {
    id: household.id,
    name: household.name,
    baseCurrencyCode: household.base_currency_code,
    timeZone: household.time_zone,
    cardDueAlertDays: household.card_due_alert_days,
    budgetAlertWarningPct: household.budget_alert_warning_pct,
    budgetAlertCriticalPct: household.budget_alert_critical_pct,
    whatsappAlertsEnabled: household.whatsapp_alerts_enabled,
    createdAt: household.created_at.toISOString(),
    updatedAt: household.updated_at.toISOString(),
    members: members.map(mapHouseholdMember),
  };
}

export function getHouseholdAuditValues(
  row: HouseholdDbRow,
): Record<string, unknown> {
  return {
    name: row.name,
    baseCurrencyCode: row.base_currency_code,
    timeZone: row.time_zone,
    cardDueAlertDays: row.card_due_alert_days,
    budgetAlertWarningPct: row.budget_alert_warning_pct,
    budgetAlertCriticalPct: row.budget_alert_critical_pct,
    whatsappAlertsEnabled: row.whatsapp_alerts_enabled,
  };
}
