const API_BASE = '/api';

export type CurrencyCode = 'UYU' | 'USD' | 'ARS' | 'BRL';

export type AccountType =
  | 'cash'
  | 'bank'
  | 'digital_wallet'
  | 'credit_card'
  | 'investment'
  | 'other';

export type CategoryType = 'income' | 'expense';

export type TransactionType = 'income' | 'expense' | 'transfer';

export type TransactionStatus = 'pending' | 'posted';

export type TransactionQueryStatus = TransactionStatus | 'void';

export type BalanceConversionStatus =
  | 'base_currency'
  | 'zero_balance'
  | 'converted'
  | 'missing_rate';

export type SummaryConversionStatus = 'complete' | 'partial';

export type StatementPaymentStatus = 'pending' | 'partially_paid' | 'paid';

export interface AuthUser {
  id: string;
  email: string;
  displayName: string;
}

export interface AuthHousehold {
  id: string;
  name: string;
  baseCurrencyCode: CurrencyCode;
  role: string;
}

export interface AuthResponse {
  accessToken: string;
  tokenType: 'Bearer';
  expiresIn: number;
  user: AuthUser;
  household: AuthHousehold;
}

export interface AuthMeResponse {
  user: AuthUser;
  household: AuthHousehold;
  sessionId: string;
}

export interface Account {
  id: string;
  name: string;
  accountType: AccountType;
  currencyCode: CurrencyCode;
  institution: string | null;
  holderUserId: string | null;
  holderName: string | null;
  openingBalance: string;
  openingBalanceDate: string;
  creditLimit: string | null;
  includeInNetWorth: boolean;
  isActive: boolean;
  isLiability: boolean;
  balance: string;
  baseCurrencyCode: CurrencyCode;
  exchangeRateToBase: string | null;
  balanceBase: string | null;
  conversionStatus: BalanceConversionStatus;
  statementClosingDay: number | null;
  paymentDueDay: number | null;
  paymentDueMonthOffset: number | null;
  notes: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface CreateAccountInput {
  name: string;
  accountType: AccountType;
  currencyCode: CurrencyCode;
  institution?: string | null;
  holderUserId?: string | null;
  openingBalance?: number;
  openingBalanceDate?: string;
  creditLimit?: number | null;
  includeInNetWorth?: boolean;
  statementClosingDay?: number | null;
  paymentDueDay?: number | null;
  paymentDueMonthOffset?: number | null;
  notes?: string | null;
}

export interface UpdateAccountInput {
  name?: string;
  institution?: string | null;
  holderUserId?: string | null;
  creditLimit?: number | null;
  includeInNetWorth?: boolean;
  isActive?: boolean;
  statementClosingDay?: number | null;
  paymentDueDay?: number | null;
  paymentDueMonthOffset?: number | null;
  notes?: string | null;
}

export interface Category {
  id: string;
  name: string;
  categoryType: CategoryType;
  parentId: string | null;
  parentName: string | null;
  isSystem: boolean;
  isActive: boolean;
  sortOrder: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface CreateCategoryInput {
  name: string;
  categoryType: CategoryType;
  parentId?: string | null;
  sortOrder?: number;
}

export interface UpdateCategoryInput {
  name?: string;
  parentId?: string | null;
  sortOrder?: number;
  isActive?: boolean;
}

export interface Transaction {
  id: string;
  transactionType: TransactionType;
  status: TransactionQueryStatus;
  occurredAt: string;
  voidedAt: string | null;
  description: string | null;
  amount: string;
  currencyCode: CurrencyCode;
  exchangeRateToBase: string;
  amountBase: string;
  accountId: string;
  accountName: string;
  accountType: AccountType;
  categoryId: string | null;
  categoryName: string | null;
  categoryType: CategoryType | null;
  transferAccountId: string | null;
  transferAccountName: string | null;
  transferAmount: string | null;
  transferCurrencyCode: CurrencyCode | null;
  transferExchangeRateToBase: string | null;
  transferAmountBase: string | null;
  creditCardPurchaseId: string | null;
  installmentsCount: number | null;
  firstDueDate: string | null;
  notes: string | null;
  createdBy: string | null;
  updatedBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Pagination {
  limit: number;
  offset: number;
  total: number;
}

export interface PaginatedResponse<T> {
  data: T[];
  pagination: Pagination;
}

export interface ListTransactionsParams {
  accountId?: string;
  categoryId?: string;
  transactionType?: TransactionType;
  status?: TransactionQueryStatus;
  occurredFrom?: string;
  occurredTo?: string;
  limit?: number;
  offset?: number;
}

export interface CreateIncomeExpenseTransactionInput {
  transactionType: CategoryType;
  accountId: string;
  categoryId: string;
  amount: number;
  occurredAt?: string;
  description?: string | null;
  notes?: string | null;
  status?: TransactionStatus;
  exchangeRateToBase?: number;
  installmentsCount?: number;
}

export interface CreateTransferTransactionInput {
  transactionType: 'transfer';
  accountId: string;
  transferAccountId: string;
  amount: number;
  transferAmount: number;
  occurredAt?: string;
  description?: string | null;
  notes?: string | null;
  status?: TransactionStatus;
  exchangeRateToBase?: number;
  transferExchangeRateToBase?: number;
}

export type CreateTransactionInput =
  | CreateIncomeExpenseTransactionInput
  | CreateTransferTransactionInput;

export interface CreatedTransactionRow {
  id: string;
  transaction_type: TransactionType;
  status: TransactionStatus;
  occurred_at: string;
  description: string | null;
  amount: string;
  currency_code: CurrencyCode;
  exchange_rate_to_base: string;
  amount_base: string;
  account_id: string;
  category_id: string | null;
  transfer_account_id: string | null;
  transfer_amount: string | null;
  transfer_currency_code: CurrencyCode | null;
  transfer_exchange_rate_to_base: string | null;
  transfer_amount_base: string | null;
  notes: string | null;
  created_by: string | null;
  created_at: string;
}

export interface CreateTransactionResult {
  transaction: CreatedTransactionRow;
  creditCardPurchaseId: string | null;
}

export interface UpdateTransactionInput {
  accountId?: string;
  amount?: number;
  occurredAt?: string;
  description?: string | null;
  notes?: string | null;
  status?: TransactionStatus;
  exchangeRateToBase?: number;
  categoryId?: string;
  transferAccountId?: string;
  transferAmount?: number;
  transferExchangeRateToBase?: number;
}

export interface DashboardSummary {
  period: { from: string; to: string };
  baseCurrencyCode: CurrencyCode;
  cashFlow: {
    income: string;
    expenses: string;
    balance: string;
  };
  netWorth: {
    assets: string;
    liabilities: string;
    partialTotal: string;
    conversionStatus: SummaryConversionStatus;
    unconvertedAccountCount: number;
  };
  accountBalances: Array<{
    accountId: string;
    accountName: string;
    accountType: AccountType;
    currencyCode: CurrencyCode;
    balance: string;
    balanceBase: string | null;
    exchangeRateToBase: string | null;
    conversionStatus: BalanceConversionStatus;
    includeInNetWorth: boolean;
  }>;
  creditCards: {
    totalDebt: string | null;
    totalDebtCurrencyCode: CurrencyCode | null;
    totalDebtBase: string;
    conversionStatus: SummaryConversionStatus;
    unconvertedCardCount: number;
  };
  upcomingDueDates: Array<{
    accountId: string;
    accountName: string;
    statementId: string;
    dueDate: string;
    currencyCode: CurrencyCode;
    outstandingAmount: string;
    outstandingAmountBase: string | null;
    paymentStatus: StatementPaymentStatus;
    conversionStatus: BalanceConversionStatus;
  }>;
}

export interface ExchangeRate {
  id: string;
  fromCurrencyCode: CurrencyCode;
  toCurrencyCode: CurrencyCode;
  effectiveDate: string;
  rate: string;
  source: string | null;
  notes: string | null;
  createdAt: string;
}

export interface ListExchangeRatesParams {
  fromCurrencyCode?: CurrencyCode;
  toCurrencyCode?: CurrencyCode;
  effectiveFrom?: string;
  effectiveTo?: string;
  limit?: number;
  offset?: number;
}

export interface CreateExchangeRateInput {
  fromCurrencyCode: CurrencyCode;
  toCurrencyCode: CurrencyCode;
  effectiveDate: string;
  rate: number;
  source: string;
  notes?: string | null;
}

export interface UpdateExchangeRateInput {
  fromCurrencyCode?: CurrencyCode;
  toCurrencyCode?: CurrencyCode;
  effectiveDate?: string;
  rate?: number;
  source?: string;
  notes?: string | null;
}

export class ApiError extends Error {
  status: number;
  code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

let accessToken: string | null = null;
let refreshPromise: Promise<AuthResponse | null> | null = null;
let onAuthCleared: (() => void) | null = null;

export function setAccessToken(token: string | null): void {
  accessToken = token;
}

export function getAccessToken(): string | null {
  return accessToken;
}

export function setAuthClearedHandler(handler: (() => void) | null): void {
  onAuthCleared = handler;
}

function cleanObject<T extends object>(obj: T): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (value === undefined) continue;
    if (typeof value === 'string' && value.trim() === '') continue;
    out[key] = value;
  }
  return out;
}

function buildQuery(params?: object): string {
  if (!params) return '';
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null) continue;
    if (typeof value === 'string' && value.trim() === '') continue;
    search.set(key, String(value));
  }
  const qs = search.toString();
  return qs ? `?${qs}` : '';
}

function normalizeOccurredAt(value?: string): string | undefined {
  if (!value) return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return `${trimmed}T12:00:00.000Z`;
  }
  return trimmed;
}

function cleanTransactionCreatePayload(
  input: CreateTransactionInput,
): Record<string, unknown> {
  const base: Record<string, unknown> = {
    transactionType: input.transactionType,
    accountId: input.accountId,
    amount: input.amount,
  };

  const occurredAt = normalizeOccurredAt(input.occurredAt);
  if (occurredAt) base.occurredAt = occurredAt;
  if (input.description !== undefined) {
    base.description =
      input.description === null ? null : input.description.trim() || null;
    if (base.description === null) delete base.description;
  }
  if (input.notes !== undefined) {
    base.notes = input.notes === null ? null : input.notes.trim() || null;
    if (base.notes === null) delete base.notes;
  }
  if (input.status) base.status = input.status;
  if (input.exchangeRateToBase !== undefined && input.exchangeRateToBase > 0) {
    base.exchangeRateToBase = input.exchangeRateToBase;
  }

  if (input.transactionType === 'transfer') {
    base.transferAccountId = input.transferAccountId;
    base.transferAmount = input.transferAmount;
    if (
      input.transferExchangeRateToBase !== undefined &&
      input.transferExchangeRateToBase > 0
    ) {
      base.transferExchangeRateToBase = input.transferExchangeRateToBase;
    }
  } else {
    base.categoryId = input.categoryId;
    if (
      input.installmentsCount !== undefined &&
      input.installmentsCount >= 1
    ) {
      base.installmentsCount = Math.trunc(input.installmentsCount);
    }
  }

  return base;
}

function cleanTransactionUpdatePayload(
  input: UpdateTransactionInput,
): Record<string, unknown> {
  const allowedKeys: Array<keyof UpdateTransactionInput> = [
    'accountId',
    'amount',
    'occurredAt',
    'description',
    'notes',
    'status',
    'exchangeRateToBase',
    'categoryId',
    'transferAccountId',
    'transferAmount',
    'transferExchangeRateToBase',
  ];

  const out: Record<string, unknown> = {};
  for (const key of allowedKeys) {
    const value = input[key];
    if (value === undefined) continue;
    if (key === 'occurredAt') {
      const normalized = normalizeOccurredAt(value as string);
      if (normalized) out.occurredAt = normalized;
      continue;
    }
    if (key === 'description' || key === 'notes') {
      out[key] =
        value === null ? null : (value as string).trim() === '' ? null : (value as string).trim();
      continue;
    }
    if (typeof value === 'string' && value.trim() === '') continue;
    out[key] = value;
  }
  return out;
}

async function parseError(response: Response): Promise<ApiError> {
  let code = `HTTP_${response.status}`;
  let message = 'Error al comunicarse con el servidor';
  try {
    const data = (await response.json()) as {
      error?: string;
      message?: string;
    };
    if (data?.error) code = data.error;
    if (data?.message) message = data.message;
  } catch {
    // Non-JSON error body
  }
  return new ApiError(response.status, code, message);
}

async function runRefresh(): Promise<AuthResponse | null> {
  if (refreshPromise) return refreshPromise;

  refreshPromise = (async () => {
    try {
      const response = await fetch(`${API_BASE}/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
      });
      if (!response.ok) {
        accessToken = null;
        return null;
      }
      const data = (await response.json()) as AuthResponse;
      accessToken = data.accessToken;
      return data;
    } catch {
      accessToken = null;
      return null;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  skipAuth?: boolean;
  skipRefreshRetry?: boolean;
  headers?: Record<string, string>;
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const {
    method = 'GET',
    body,
    skipAuth = false,
    skipRefreshRetry = false,
    headers: extraHeaders,
  } = options;

  const doFetch = async (): Promise<Response> => {
    const headers: Record<string, string> = { ...extraHeaders };
    if (body !== undefined) {
      headers['Content-Type'] = 'application/json';
    }
    if (!skipAuth && accessToken) {
      headers['Authorization'] = `Bearer ${accessToken}`;
    }

    return fetch(`${API_BASE}${path}`, {
      method,
      credentials: 'include',
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  };

  let response = await doFetch();

  if (
    response.status === 401 &&
    !skipAuth &&
    !skipRefreshRetry &&
    !path.startsWith('/auth/login') &&
    !path.startsWith('/auth/refresh') &&
    !path.startsWith('/auth/logout')
  ) {
    const refreshed = await runRefresh();
    if (refreshed) {
      response = await doFetch();
    } else {
      onAuthCleared?.();
      throw new ApiError(401, 'UNAUTHORIZED', 'Tu sesión expiró. Iniciá sesión nuevamente.');
    }
  }

  if (!response.ok) {
    throw await parseError(response);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}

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
    accessToken = data.accessToken;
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
      accessToken = null;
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
