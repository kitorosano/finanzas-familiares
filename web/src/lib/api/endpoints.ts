import type {
  Account,
  AccountType,
  AuthMeResponse,
  AuthResponse,
  Category,
  CategoryType,
  CreateAccountInput,
  CreateCategoryInput,
  CreateExchangeRateInput,
  CreateTransactionInput,
  CreateTransactionResult,
  CurrencyCode,
  DashboardSummary,
  ExchangeRate,
  ListExchangeRatesParams,
  ListTransactionsParams,
  PaginatedResponse,
  Transaction,
  UpdateAccountInput,
  UpdateCategoryInput,
  UpdateExchangeRateInput,
  UpdateTransactionInput,
} from '../../types/models';
import {
  buildQuery,
  cleanObject,
  request,
  runRefresh,
  setAccessToken,
} from './client';
import {
  cleanTransactionCreatePayload,
  cleanTransactionUpdatePayload,
} from './payloads';

export const api = {
  async login(
    email: string,
    password: string,
    householdId?: string,
  ): Promise<AuthResponse> {
    const payload = cleanObject({
      email: email.trim(),
      password,
      householdId,
    });
    const data = await request<AuthResponse>('/auth/login', {
      method: 'POST',
      body: payload,
      skipAuth: true,
      skipRefreshRetry: true,
    });
    setAccessToken(data.accessToken);
    return data;
  },

  async refresh(): Promise<AuthResponse | null> {
    return runRefresh();
  },

  async me(): Promise<AuthMeResponse> {
    return request<AuthMeResponse>('/auth/me');
  },

  async logout(): Promise<void> {
    try {
      await request<{ message: string }>('/auth/logout', {
        method: 'POST',
        skipRefreshRetry: true,
      });
    } finally {
      setAccessToken(null);
    }
  },

  async getDashboardSummary(from: string, to: string): Promise<DashboardSummary> {
    const res = await request<{ data: DashboardSummary }>(
      `/dashboard/summary${buildQuery({ from, to })}`,
    );
    return res.data;
  },

  async listTransactions(
    params?: ListTransactionsParams,
  ): Promise<PaginatedResponse<Transaction>> {
    return request<PaginatedResponse<Transaction>>(
      `/transactions${buildQuery(params)}`,
    );
  },

  async createTransaction(
    input: CreateTransactionInput,
  ): Promise<CreateTransactionResult> {
    const payload = cleanTransactionCreatePayload(input);
    return request<CreateTransactionResult>('/transactions', {
      method: 'POST',
      body: payload,
    });
  },

  async updateTransaction(
    id: string,
    input: UpdateTransactionInput,
  ): Promise<Transaction> {
    const payload = cleanTransactionUpdatePayload(input);
    const res = await request<{ data: Transaction }>(`/transactions/${id}`, {
      method: 'PATCH',
      body: payload,
    });
    return res.data;
  },

  async voidTransaction(id: string, reason: string): Promise<Transaction> {
    const res = await request<{ data: Transaction }>(
      `/transactions/${id}/void`,
      {
        method: 'POST',
        body: { reason: reason.trim() },
      },
    );
    return res.data;
  },

  async listAccounts(params?: {
    accountType?: AccountType;
    currencyCode?: CurrencyCode;
    includeInactive?: boolean;
  }): Promise<Account[]> {
    const res = await request<{ data: Account[] }>(
      `/accounts${buildQuery(params)}`,
    );
    return res.data;
  },

  async createAccount(input: CreateAccountInput): Promise<Account> {
    const res = await request<{ data: Account }>('/accounts', {
      method: 'POST',
      body: cleanObject(input),
    });
    return res.data;
  },

  async updateAccount(
    id: string,
    input: UpdateAccountInput,
  ): Promise<Account> {
    const res = await request<{ data: Account }>(`/accounts/${id}`, {
      method: 'PATCH',
      body: cleanObject(input),
    });
    return res.data;
  },

  async listCategories(params?: {
    categoryType?: CategoryType;
    includeInactive?: boolean;
  }): Promise<Category[]> {
    const res = await request<{ data: Category[] }>(
      `/categories${buildQuery(params)}`,
    );
    return res.data;
  },

  async createCategory(input: CreateCategoryInput): Promise<Category> {
    const res = await request<{ data: Category }>('/categories', {
      method: 'POST',
      body: cleanObject(input),
    });
    return res.data;
  },

  async updateCategory(
    id: string,
    input: UpdateCategoryInput,
  ): Promise<Category> {
    const res = await request<{ data: Category }>(`/categories/${id}`, {
      method: 'PATCH',
      body: cleanObject(input),
    });
    return res.data;
  },

  async listExchangeRates(
    params?: ListExchangeRatesParams,
  ): Promise<PaginatedResponse<ExchangeRate>> {
    return request<PaginatedResponse<ExchangeRate>>(
      `/exchange-rates${buildQuery(params)}`,
    );
  },

  async createExchangeRate(
    input: CreateExchangeRateInput,
  ): Promise<ExchangeRate> {
    const res = await request<{ data: ExchangeRate }>('/exchange-rates', {
      method: 'POST',
      body: cleanObject(input),
    });
    return res.data;
  },

  async updateExchangeRate(
    id: string,
    input: UpdateExchangeRateInput,
  ): Promise<ExchangeRate> {
    const res = await request<{ data: ExchangeRate }>(`/exchange-rates/${id}`, {
      method: 'PATCH',
      body: cleanObject(input),
    });
    return res.data;
  },
};
