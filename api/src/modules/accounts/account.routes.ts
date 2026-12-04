import type { FastifyPluginAsync } from 'fastify';

import { getHouseholdScope } from '../authorization/household-context.js';
import {
  ACCOUNT_CREATE_SCHEMA,
  ACCOUNT_DETAIL_SCHEMA,
  ACCOUNT_LIST_SCHEMA,
  ACCOUNT_UPDATE_SCHEMA,
} from './account.schema.js';

import {
  createAccount,
  getAccountById,
  listAccounts,
  updateAccount,
} from './account.service.js';

import type {
  CreateAccountBody,
  ListAccountsQuery,
  UpdateAccountBody,
} from './account.types.js';

interface AccountParams {
  accountId: string;
}

export const accountRoutes: FastifyPluginAsync = async (app) => {
  app.get<{ Querystring: ListAccountsQuery }>(
    '/',
    {
      preHandler: [app.authenticate],
      schema: ACCOUNT_LIST_SCHEMA,
    },
    async (request) => {
      const scope = getHouseholdScope(request);

      return {
        data: await listAccounts(scope, request.query),
      };
    },
  );

  app.get<{ Params: AccountParams }>(
    '/:accountId',
    {
      preHandler: [app.authenticate],
      schema: ACCOUNT_DETAIL_SCHEMA,
    },
    async (request) => {
      const scope = getHouseholdScope(request);

      return {
        data: await getAccountById(scope, request.params.accountId),
      };
    },
  );

  app.post<{ Body: CreateAccountBody }>(
    '/',
    {
      preHandler: [app.authenticate],
      schema: ACCOUNT_CREATE_SCHEMA,
    },
    async (request, reply) => {
      const scope = getHouseholdScope(request);

      const account = await createAccount(scope, request.body);

      return reply.code(201).send({
        data: account,
      });
    },
  );

  app.patch<{ Params: AccountParams; Body: UpdateAccountBody }>(
    '/:accountId',
    {
      preHandler: [app.authenticate],
      schema: ACCOUNT_UPDATE_SCHEMA,
    },
    async (request) => {
      const scope = getHouseholdScope(request);

      return {
        data: await updateAccount(
          scope,
          request.params.accountId,
          request.body,
        ),
      };
    },
  );
};
