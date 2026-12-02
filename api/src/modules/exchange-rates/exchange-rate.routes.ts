import type { FastifyPluginAsync } from 'fastify';

import { getHouseholdScope } from '../authorization/household-context.js';

import {
  EXCHANGE_RATE_CREATE_SCHEMA,
  EXCHANGE_RATE_LIST_SCHEMA,
} from './exchange-rate.schema.js';

import {
  createExchangeRate,
  listExchangeRates,
} from './exchange-rate.service.js';

import type {
  CreateExchangeRateBody,
  ListExchangeRatesQuery,
} from './exchange-rate.types.js';

export const exchangeRateRoutes: FastifyPluginAsync = async (app) => {
  // =======================================================
  // GET /exchange-rates
  // Listar cotizaciones históricas
  // =======================================================

  app.get<{ Querystring: ListExchangeRatesQuery }>(
    '/',
    {
      preHandler: [app.authenticate],
      schema: EXCHANGE_RATE_LIST_SCHEMA,
    },
    async (request) => {
      const scope = getHouseholdScope(request);

      return listExchangeRates(scope, request.query);
    },
  );

  // =======================================================
  // POST /exchange-rates
  // Registrar una cotización histórica
  // =======================================================

  app.post<{ Body: CreateExchangeRateBody }>(
    '/',
    {
      preHandler: [app.authenticate],
      schema: EXCHANGE_RATE_CREATE_SCHEMA,
    },
    async (request, reply) => {
      const scope = getHouseholdScope(request);

      const exchangeRate = await createExchangeRate(scope, request.body);

      return reply.code(201).send({
        data: exchangeRate,
      });
    },
  );
};
