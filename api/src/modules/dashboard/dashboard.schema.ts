import type { FastifySchema } from 'fastify';

import { SCHEMA_ADDITIONAL_PROPERTIES } from '../../constants/schema.js';
import {
  BUDGET_ALERT_CRITICAL_PCT_MAX,
  BUDGET_ALERT_CRITICAL_PCT_MIN,
  BUDGET_ALERT_WARNING_PCT_MAX,
  BUDGET_ALERT_WARNING_PCT_MIN,
  CARD_DUE_ALERT_DAYS_MAX,
  CARD_DUE_ALERT_DAYS_MIN,
} from '../households/household.constants.js';

const isoDateStringSchema = {
  type: 'string',
  pattern: '^\\d{4}-\\d{2}-\\d{2}$',
} as const;

export const DASHBOARD_SUMMARY_SCHEMA: FastifySchema = {
  querystring: {
    type: 'object',
    additionalProperties: SCHEMA_ADDITIONAL_PROPERTIES,
    properties: {
      from: isoDateStringSchema,
      to: isoDateStringSchema,
    },
  },
};

export const DASHBOARD_TRENDS_SCHEMA: FastifySchema = {
  querystring: {
    type: 'object',
    additionalProperties: SCHEMA_ADDITIONAL_PROPERTIES,
    properties: {
      months: {
        type: 'integer',
        minimum: 3,
        maximum: 12,
      },
    },
  },
};

export const DASHBOARD_ALERTS_SCHEMA: FastifySchema = {
  querystring: {
    type: 'object',
    additionalProperties: SCHEMA_ADDITIONAL_PROPERTIES,
    properties: {
      cardDueDays: {
        type: 'integer',
        minimum: CARD_DUE_ALERT_DAYS_MIN,
        maximum: CARD_DUE_ALERT_DAYS_MAX,
      },
      warningPct: {
        type: 'integer',
        minimum: BUDGET_ALERT_WARNING_PCT_MIN,
        maximum: BUDGET_ALERT_WARNING_PCT_MAX,
      },
      criticalPct: {
        type: 'integer',
        minimum: BUDGET_ALERT_CRITICAL_PCT_MIN,
        maximum: BUDGET_ALERT_CRITICAL_PCT_MAX,
      },
    },
  },
};

export const DASHBOARD_AVAILABLE_BALANCE_SCHEMA: FastifySchema = {
  querystring: {
    type: 'object',
    additionalProperties: SCHEMA_ADDITIONAL_PROPERTIES,
    properties: {},
  },
};
