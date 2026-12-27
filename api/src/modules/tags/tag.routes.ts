import type { FastifyPluginAsync } from 'fastify';

import { getHouseholdScope } from '../authorization/household-context.js';
import {
  TAG_CREATE_SCHEMA,
  TAG_DELETE_SCHEMA,
  TAG_UPDATE_SCHEMA,
} from './tag.schema.js';
import { createTag, deleteTag, listTags, updateTag } from './tag.service.js';
import type { CreateTagBody, TagParams, UpdateTagBody } from './tag.types.js';

export const tagRoutes: FastifyPluginAsync = async (app) => {
  app.get(
    '/',
    { preHandler: [app.authenticate] },
    async (request) => {
      const scope = getHouseholdScope(request);
      return { data: await listTags(scope) };
    },
  );

  app.post<{ Body: CreateTagBody }>(
    '/',
    {
      preHandler: [app.authenticate],
      schema: TAG_CREATE_SCHEMA,
    },
    async (request, reply) => {
      const scope = getHouseholdScope(request);
      const tag = await createTag(scope, request.body);
      return reply.code(201).send({ data: tag });
    },
  );

  app.patch<{ Params: TagParams; Body: UpdateTagBody }>(
    '/:tagId',
    {
      preHandler: [app.authenticate],
      schema: TAG_UPDATE_SCHEMA,
    },
    async (request) => {
      const scope = getHouseholdScope(request);
      return {
        data: await updateTag(scope, request.params.tagId, request.body),
      };
    },
  );

  app.delete<{ Params: TagParams }>(
    '/:tagId',
    {
      preHandler: [app.authenticate],
      schema: TAG_DELETE_SCHEMA,
    },
    async (request, reply) => {
      const scope = getHouseholdScope(request);
      await deleteTag(scope, request.params.tagId);
      return reply.code(204).send();
    },
  );
};
