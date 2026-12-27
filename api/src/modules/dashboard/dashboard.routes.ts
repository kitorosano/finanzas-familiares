import type { FastifyPluginAsync } from 'fastify';

import { getHouseholdScope } from '../authorization/household-context.js';
import {
  DASHBOARD_ALERTS_SCHEMA,
  DASHBOARD_AVAILABLE_BALANCE_SCHEMA,
  DASHBOARD_SUMMARY_SCHEMA,
  DASHBOARD_TRENDS_SCHEMA,
} from './dashboard.schema.js';
import {
  getDashboardAlerts,
  getDashboardAvailableBalance,
  getDashboardSummary,
  getDashboardTrends,
} from './dashboard.service.js';
import type {
  DashboardAlertsQuery,
  DashboardSummaryQuery,
  DashboardTrendsQuery,
} from './dashboard.types.js';

export const dashboardRoutes: FastifyPluginAsync = async (app) => {
  app.get<{ Querystring: DashboardSummaryQuery }>(
    '/summary',
    {
      preHandler: [app.authenticate],
      schema: DASHBOARD_SUMMARY_SCHEMA,
    },
    async (request) => {
      const scope = getHouseholdScope(request);

      return {
        data: await getDashboardSummary(scope, request.query),
      };
    },
  );

  app.get<{ Querystring: DashboardTrendsQuery }>(
    '/trends',
    {
      preHandler: [app.authenticate],
      schema: DASHBOARD_TRENDS_SCHEMA,
    },
    async (request) => {
      const scope = getHouseholdScope(request);

      return {
        data: await getDashboardTrends(scope, request.query),
      };
    },
  );

  app.get<{ Querystring: DashboardAlertsQuery }>(
    '/alerts',
    {
      preHandler: [app.authenticate],
      schema: DASHBOARD_ALERTS_SCHEMA,
    },
    async (request) => {
      const scope = getHouseholdScope(request);

      return {
        data: await getDashboardAlerts(scope, request.query),
      };
    },
  );

  app.get(
    '/available-balance',
    {
      preHandler: [app.authenticate],
      schema: DASHBOARD_AVAILABLE_BALANCE_SCHEMA,
    },
    async (request) => {
      const scope = getHouseholdScope(request);

      return {
        data: await getDashboardAvailableBalance(scope),
      };
    },
  );
};
