import type { FastifySchema } from 'fastify';

import { UUID_PATTERN } from '../../constants/patterns.js';
import {
  SCHEMA_ADDITIONAL_PROPERTIES,
  SCHEMA_MIN_PROPERTIES,
} from '../../constants/schema.js';
import {
  TAG_COLORS,
  TAG_NAME_MAX_LENGTH,
  TAG_NAME_MIN_LENGTH,
} from './tag.constants.js';

const uuidSchema = {
  type: 'string',
  pattern: UUID_PATTERN,
} as const;

const tagParamsSchema = {
  type: 'object',
  additionalProperties: SCHEMA_ADDITIONAL_PROPERTIES,
  required: ['tagId'],
  properties: {
    tagId: uuidSchema,
  },
};

export const TAG_CREATE_SCHEMA = {
  body: {
    type: 'object',
    additionalProperties: SCHEMA_ADDITIONAL_PROPERTIES,
    required: ['name'],
    properties: {
      name: {
        type: 'string',
        minLength: TAG_NAME_MIN_LENGTH,
        maxLength: TAG_NAME_MAX_LENGTH,
      },
      color: {
        type: 'string',
        enum: [...TAG_COLORS],
      },
    },
  },
} satisfies FastifySchema;

export const TAG_UPDATE_SCHEMA = {
  params: tagParamsSchema,
  body: {
    type: 'object',
    additionalProperties: SCHEMA_ADDITIONAL_PROPERTIES,
    minProperties: SCHEMA_MIN_PROPERTIES,
    properties: {
      name: {
        type: 'string',
        minLength: TAG_NAME_MIN_LENGTH,
        maxLength: TAG_NAME_MAX_LENGTH,
      },
      color: {
        type: 'string',
        enum: [...TAG_COLORS],
      },
    },
  },
} satisfies FastifySchema;

export const TAG_DELETE_SCHEMA = {
  params: tagParamsSchema,
} satisfies FastifySchema;
