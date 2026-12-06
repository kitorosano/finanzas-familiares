import type { FastifySchema } from 'fastify';

import { SCHEMA_ADDITIONAL_PROPERTIES } from '../../constants/schema.js';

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
