import type { FastifyPluginAsync } from 'fastify';

import { getHouseholdScope } from '../authorization/household-context.js';

import {
  EXCHANGE_RATE_CREATE_SCHEMA,
  EXCHANGE_RATE_DETAIL_SCHEMA,
  EXCHANGE_RATE_LIST_SCHEMA,
  EXCHANGE_RATE_UPDATE_SCHEMA,
} from './exchange-rate.schema.js';

import {
  createExchangeRate,
  deleteExchangeRate,
  getExchangeRateById,
  listExchangeRates,
  updateExchangeRate,
} from './exchange-rate.service.js';

import type {
  CreateExchangeRateBody,
  ExchangeRateParams,
  ListExchangeRatesQuery,
  UpdateExchangeRateBody,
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
  // GET /exchange-rates/:exchangeRateId
  // Consultar detalle de una cotización histórica
  // =======================================================

  app.get<{ Params: ExchangeRateParams }>(
    '/:exchangeRateId',
    {
      preHandler: [app.authenticate],
      schema: EXCHANGE_RATE_DETAIL_SCHEMA,
    },
    async (request) => {
      const scope = getHouseholdScope(request);

      return {
        data: await getExchangeRateById(scope, request.params.exchangeRateId),
      };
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

  // =======================================================
  // PATCH /exchange-rates/:exchangeRateId
  // Editar y actualizar una cotización histórica
  // =======================================================

  app.patch<{
    Params: ExchangeRateParams;
    Body: UpdateExchangeRateBody;
  }>(
    '/:exchangeRateId',
    {
      preHandler: [app.authenticate],
      schema: EXCHANGE_RATE_UPDATE_SCHEMA,
    },
    async (request) => {
      const scope = getHouseholdScope(request);

      return {
        data: await updateExchangeRate(
          scope,
          request.params.exchangeRateId,
          request.body,
        ),
      };
    },
  );

  // =======================================================
  // DELETE /exchange-rates/:exchangeRateId
  // Eliminar una cotización histórica
  // =======================================================

  app.delete<{ Params: ExchangeRateParams }>(
    '/:exchangeRateId',
    {
      preHandler: [app.authenticate],
      schema: EXCHANGE_RATE_DETAIL_SCHEMA,
    },
    async (request, reply) => {
      const scope = getHouseholdScope(request);

      await deleteExchangeRate(scope, request.params.exchangeRateId);

      return reply.code(204).send();
    },
  );
};
