import type { FastifySchema } from 'fastify';

import { CURRENCY_CODES } from '../../constants/money.js';
import { SCHEMA_ADDITIONAL_PROPERTIES } from '../../constants/schema.js';

import {
  BUDGET_ALERT_CRITICAL_PCT_MAX,
  BUDGET_ALERT_CRITICAL_PCT_MIN,
  BUDGET_ALERT_WARNING_PCT_MAX,
  BUDGET_ALERT_WARNING_PCT_MIN,
  CARD_DUE_ALERT_DAYS_MAX,
  CARD_DUE_ALERT_DAYS_MIN,
  HOUSEHOLD_NAME_MAX_LENGTH,
  HOUSEHOLD_NAME_MIN_LENGTH,
  HOUSEHOLD_TIME_ZONE_MAX_LENGTH,
  HOUSEHOLD_TIME_ZONE_MIN_LENGTH,
} from './household.constants.js';

export const UPDATE_HOUSEHOLD_SCHEMA = {
  body: {
    type: 'object',
    additionalProperties: SCHEMA_ADDITIONAL_PROPERTIES,
    minProperties: 1,
    properties: {
      name: {
        type: 'string',
        minLength: HOUSEHOLD_NAME_MIN_LENGTH,
        maxLength: HOUSEHOLD_NAME_MAX_LENGTH,
      },
      baseCurrencyCode: {
        type: 'string',
        enum: [...CURRENCY_CODES],
      },
      timeZone: {
        type: 'string',
        minLength: HOUSEHOLD_TIME_ZONE_MIN_LENGTH,
        maxLength: HOUSEHOLD_TIME_ZONE_MAX_LENGTH,
      },
      cardDueAlertDays: {
        type: 'integer',
        minimum: CARD_DUE_ALERT_DAYS_MIN,
        maximum: CARD_DUE_ALERT_DAYS_MAX,
      },
      budgetAlertWarningPct: {
        type: 'integer',
        minimum: BUDGET_ALERT_WARNING_PCT_MIN,
        maximum: BUDGET_ALERT_WARNING_PCT_MAX,
      },
      budgetAlertCriticalPct: {
        type: 'integer',
        minimum: BUDGET_ALERT_CRITICAL_PCT_MIN,
        maximum: BUDGET_ALERT_CRITICAL_PCT_MAX,
      },
      whatsappAlertsEnabled: {
        type: 'boolean',
      },
    },
  },
} satisfies FastifySchema;
