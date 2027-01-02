import type {
  AcceptInvitationInput,
  Account,
  AccountType,
  AuditLogResponse,
  AuthConfig,
  AuthMeResponse,
  AuthResponse,
  AuthUser,
  AvailableBalance,
  Budget,
  Category,
  CategoryType,
  ChangePasswordInput,
  ChangePasswordResponse,
  CreateAccountInput,
  CreateBudgetInput,
  CreateCategoryInput,
  CreateExchangeRateInput,
  CreateInvitationInput,
  CreateInvitationResult,
  CreateRecurringTransactionInput,
  CreateSavingsGoalContributionInput,
  CreateSavingsGoalContributionResult,
  CreateSavingsGoalInput,
  CreateTagInput,
  CreateTransactionInput,
  CreateTransactionResult,
  CreditCard,
  CreditCardPaymentResult,
  CreditCardStatement,
  CreditCardStatementDetail,
  CurrencyCode,
  DashboardAlerts,
  DashboardSummary,
  DashboardTrends,
  DashboardTrendsWindow,
  ExchangeRate,
  HouseholdDetail,
  HouseholdInvitation,
  InstallmentsProjection,
  ListAuditParams,
  ListBudgetsParams,
  ListCreditCardStatementsParams,
  ListExchangeRatesParams,
  ListRecurringTransactionExecutionsParams,
  ListRecurringTransactionsParams,
  ListSavingsGoalContributionsParams,
  ListSavingsGoalsParams,
  ListTransactionsParams,
  PaginatedResponse,
  PayCreditCardInput,
  PublicInvitationInfo,
  RecurringTransaction,
  RecurringTransactionExecutionHistory,
  RecurringTransactionExecutionResult,
  RegisterInput,
  SavingsGoal,
  SavingsGoalContribution,
  Tag,
  Transaction,
  UpdateAccountInput,
  UpdateBudgetInput,
  UpdateCategoryInput,
  UpdateExchangeRateInput,
  UpdateHouseholdInput,
  UpdateProfileInput,
  UpdateProfileResponse,
  UpdateRecurringTransactionInput,
  UpdateSavingsGoalInput,
  UpdateTagInput,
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
  cleanBudgetCreatePayload,
  cleanBudgetUpdatePayload,
  cleanChangePasswordPayload,
  cleanContributionCreatePayload,
  cleanHouseholdUpdatePayload,
  cleanPayCreditCardPayload,
  cleanRecurringCreatePayload,
  cleanRecurringUpdatePayload,
  cleanSavingsGoalCreatePayload,
  cleanSavingsGoalUpdatePayload,
  cleanTagCreatePayload,
  cleanTagUpdatePayload,
  cleanTransactionCreatePayload,
  cleanTransactionUpdatePayload,
  cleanUpdateProfilePayload,
} from './payloads';

export const api = {
  async authConfig(): Promise<AuthConfig> {
    return request<AuthConfig>('/auth/config', {
      skipAuth: true,
      skipRefreshRetry: true,
    });
  },

  async register(input: RegisterInput): Promise<AuthResponse> {
    const payload = cleanObject({
      displayName: input.displayName.trim(),
      email: input.email.trim(),
      password: input.password,
      householdName: input.householdName.trim(),
      baseCurrencyCode: input.baseCurrencyCode,
      timeZone: input.timeZone,
    });
    const data = await request<AuthResponse>('/auth/register', {
      method: 'POST',
      body: payload,
      skipAuth: true,
      skipRefreshRetry: true,
    });
    setAccessToken(data.accessToken);
    return data;
  },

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

  async changePassword(
    input: ChangePasswordInput,
  ): Promise<ChangePasswordResponse> {
    return request<ChangePasswordResponse>('/auth/change-password', {
      method: 'POST',
      body: cleanChangePasswordPayload(input),
    });
  },

  async updateProfile(input: UpdateProfileInput): Promise<AuthUser> {
    const res = await request<UpdateProfileResponse>('/auth/me', {
      method: 'PATCH',
      body: cleanUpdateProfilePayload(input),
    });
    return res.user;
  },

  async getHousehold(): Promise<HouseholdDetail> {
    const res = await request<{ data: HouseholdDetail }>('/household');
    return res.data;
  },

  async updateHousehold(input: UpdateHouseholdInput): Promise<HouseholdDetail> {
    const res = await request<{ data: HouseholdDetail }>('/household', {
      method: 'PATCH',
      body: cleanHouseholdUpdatePayload(input),
    });
    return res.data;
  },

  async listInvitations(): Promise<HouseholdInvitation[]> {
    const res = await request<{ data: HouseholdInvitation[] }>(
      '/household/invitations',
    );
    return res.data;
  },

  async createInvitation(
    input: CreateInvitationInput,
  ): Promise<CreateInvitationResult> {
    const payload: Record<string, unknown> = {};
    if (input.role !== undefined) payload.role = input.role;
    if (input.invitedEmail !== undefined) {
      const trimmed = input.invitedEmail?.trim();
      payload.invitedEmail = trimmed ? trimmed : null;
    }
    if (input.expiresInDays !== undefined) {
      payload.expiresInDays = input.expiresInDays;
    }
    if (input.maxUses !== undefined) payload.maxUses = input.maxUses;

    const res = await request<{ data: CreateInvitationResult }>(
      '/household/invitations',
      {
        method: 'POST',
        body: payload,
      },
    );
    return res.data;
  },

  async revokeInvitation(invitationId: string): Promise<HouseholdInvitation> {
    const res = await request<{ data: HouseholdInvitation }>(
      `/household/invitations/${invitationId}`,
      {
        method: 'DELETE',
      },
    );
    return res.data;
  },

  async getPublicInvitation(token: string): Promise<PublicInvitationInfo> {
    const res = await request<{ data: PublicInvitationInfo }>(
      `/invitations/${encodeURIComponent(token)}`,
      {
        skipAuth: true,
        skipRefreshRetry: true,
      },
    );
    return res.data;
  },

  async acceptInvitation(
    token: string,
    input: AcceptInvitationInput,
  ): Promise<AuthResponse> {
    const data = await request<AuthResponse>(
      `/invitations/${encodeURIComponent(token)}/accept`,
      {
        method: 'POST',
        body: {
          displayName: input.displayName.trim(),
          email: input.email.trim(),
          password: input.password,
        },
        skipAuth: true,
        skipRefreshRetry: true,
      },
    );
    setAccessToken(data.accessToken);
    return data;
  },

  async getDashboardSummary(from: string, to: string): Promise<DashboardSummary> {
    const res = await request<{ data: DashboardSummary }>(
      `/dashboard/summary${buildQuery({ from, to })}`,
    );
    return res.data;
  },

  async getDashboardTrends(
    months: DashboardTrendsWindow = 6,
  ): Promise<DashboardTrends> {
    const res = await request<{ data: DashboardTrends }>(
      `/dashboard/trends${buildQuery({ months })}`,
    );
    return res.data;
  },

  async getDashboardAlerts(): Promise<DashboardAlerts> {
    const res = await request<{ data: DashboardAlerts }>('/dashboard/alerts');
    return res.data;
  },

  async getAvailableBalance(): Promise<AvailableBalance> {
    const res = await request<{ data: AvailableBalance }>(
      '/dashboard/available-balance',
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

  async deleteCategory(id: string): Promise<void> {
    await request<void>(`/categories/${id}`, {
      method: 'DELETE',
    });
  },

  // =======================================================
  // TAGS
  // =======================================================

  async listTags(): Promise<Tag[]> {
    const res = await request<{ data: Tag[] }>('/tags');
    return res.data;
  },

  async createTag(input: CreateTagInput): Promise<Tag> {
    const res = await request<{ data: Tag }>('/tags', {
      method: 'POST',
      body: cleanTagCreatePayload(input),
    });
    return res.data;
  },

  async updateTag(tagId: string, input: UpdateTagInput): Promise<Tag> {
    const res = await request<{ data: Tag }>(`/tags/${tagId}`, {
      method: 'PATCH',
      body: cleanTagUpdatePayload(input),
    });
    return res.data;
  },

  async deleteTag(tagId: string): Promise<void> {
    await request<void>(`/tags/${tagId}`, {
      method: 'DELETE',
    });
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

  async deleteExchangeRate(id: string): Promise<void> {
    await request<void>(`/exchange-rates/${id}`, {
      method: 'DELETE',
    });
  },

  async getLatestExchangeRate(
    fromCurrencyCode: CurrencyCode,
    toCurrencyCode: CurrencyCode,
  ): Promise<string | null> {
    if (fromCurrencyCode === toCurrencyCode) return '1';
    try {
      const res = await request<PaginatedResponse<ExchangeRate>>(
        `/exchange-rates${buildQuery({
          fromCurrencyCode,
          toCurrencyCode,
          limit: 1,
        })}`,
      );
      return res.data[0]?.rate ?? null;
    } catch {
      return null;
    }
  },

  // =======================================================
  // CREDIT CARDS
  // =======================================================

  async listCreditCards(params?: {
    currencyCode?: CurrencyCode;
    includeInactive?: boolean;
  }): Promise<CreditCard[]> {
    const res = await request<{ data: CreditCard[] }>(
      `/credit-cards${buildQuery(params)}`,
    );
    return res.data;
  },

  async getCreditCard(cardAccountId: string): Promise<CreditCard> {
    const res = await request<{ data: CreditCard }>(
      `/credit-cards/${cardAccountId}`,
    );
    return res.data;
  },

  async listCreditCardStatements(
    cardAccountId: string,
    params?: ListCreditCardStatementsParams,
  ): Promise<PaginatedResponse<CreditCardStatement>> {
    return request<PaginatedResponse<CreditCardStatement>>(
      `/credit-cards/${cardAccountId}/statements${buildQuery(params)}`,
    );
  },

  async getCreditCardStatementDetail(
    cardAccountId: string,
    statementId: string,
  ): Promise<CreditCardStatementDetail> {
    return request<CreditCardStatementDetail>(
      `/credit-cards/${cardAccountId}/statements/${statementId}`,
    );
  },

  async payCreditCard(
    cardAccountId: string,
    input: PayCreditCardInput,
  ): Promise<CreditCardPaymentResult> {
    return request<CreditCardPaymentResult>(
      `/credit-cards/${cardAccountId}/payments`,
      {
        method: 'POST',
        body: cleanPayCreditCardPayload(input),
      },
    );
  },

  async getInstallmentsProjection(
    months: 6 | 12 = 6,
  ): Promise<InstallmentsProjection> {
    const res = await request<{ data: InstallmentsProjection }>(
      `/credit-cards/installments-projection${buildQuery({ months })}`,
    );
    return res.data;
  },

  // =======================================================
  // BUDGETS
  // =======================================================

  async listBudgets(
    params?: ListBudgetsParams,
  ): Promise<PaginatedResponse<Budget>> {
    return request<PaginatedResponse<Budget>>(
      `/budgets${buildQuery(params)}`,
    );
  },

  async getBudget(budgetId: string): Promise<Budget> {
    const res = await request<{ data: Budget }>(`/budgets/${budgetId}`);
    return res.data;
  },

  async createBudget(input: CreateBudgetInput): Promise<Budget> {
    const res = await request<{ data: Budget }>('/budgets', {
      method: 'POST',
      body: cleanBudgetCreatePayload(input),
    });
    return res.data;
  },

  async updateBudget(
    budgetId: string,
    input: UpdateBudgetInput,
  ): Promise<Budget> {
    const res = await request<{ data: Budget }>(`/budgets/${budgetId}`, {
      method: 'PATCH',
      body: cleanBudgetUpdatePayload(input),
    });
    return res.data;
  },

  // =======================================================
  // SAVINGS GOALS
  // =======================================================

  async listSavingsGoals(
    params?: ListSavingsGoalsParams,
  ): Promise<PaginatedResponse<SavingsGoal>> {
    return request<PaginatedResponse<SavingsGoal>>(
      `/savings-goals${buildQuery(params)}`,
    );
  },

  async getSavingsGoal(goalId: string): Promise<SavingsGoal> {
    const res = await request<{ data: SavingsGoal }>(`/savings-goals/${goalId}`);
    return res.data;
  },

  async createSavingsGoal(input: CreateSavingsGoalInput): Promise<SavingsGoal> {
    const res = await request<{ data: SavingsGoal }>('/savings-goals', {
      method: 'POST',
      body: cleanSavingsGoalCreatePayload(input),
    });
    return res.data;
  },

  async updateSavingsGoal(
    goalId: string,
    input: UpdateSavingsGoalInput,
  ): Promise<SavingsGoal> {
    const res = await request<{ data: SavingsGoal }>(
      `/savings-goals/${goalId}`,
      {
        method: 'PATCH',
        body: cleanSavingsGoalUpdatePayload(input),
      },
    );
    return res.data;
  },

  async listSavingsGoalContributions(
    goalId: string,
    params?: ListSavingsGoalContributionsParams,
  ): Promise<PaginatedResponse<SavingsGoalContribution>> {
    return request<PaginatedResponse<SavingsGoalContribution>>(
      `/savings-goals/${goalId}/contributions${buildQuery(params)}`,
    );
  },

  async createSavingsGoalContribution(
    goalId: string,
    input: CreateSavingsGoalContributionInput,
  ): Promise<CreateSavingsGoalContributionResult> {
    return request<CreateSavingsGoalContributionResult>(
      `/savings-goals/${goalId}/contributions`,
      {
        method: 'POST',
        body: cleanContributionCreatePayload(input),
      },
    );
  },

  async voidSavingsGoalContribution(
    goalId: string,
    contributionId: string,
    reason: string,
  ): Promise<unknown> {
    return request<unknown>(
      `/savings-goals/${goalId}/contributions/${contributionId}/void`,
      {
        method: 'POST',
        body: { reason: reason.trim() },
      },
    );
  },

  // =======================================================
  // RECURRING TRANSACTIONS
  // =======================================================

  async listRecurringTransactions(
    params?: ListRecurringTransactionsParams,
  ): Promise<PaginatedResponse<RecurringTransaction>> {
    return request<PaginatedResponse<RecurringTransaction>>(
      `/recurring-transactions${buildQuery(params)}`,
    );
  },

  async getRecurringTransaction(
    recurringTransactionId: string,
  ): Promise<RecurringTransaction> {
    const res = await request<{ data: RecurringTransaction }>(
      `/recurring-transactions/${recurringTransactionId}`,
    );
    return res.data;
  },

  async createRecurringTransaction(
    input: CreateRecurringTransactionInput,
  ): Promise<RecurringTransaction> {
    const res = await request<{ data: RecurringTransaction }>(
      '/recurring-transactions',
      {
        method: 'POST',
        body: cleanRecurringCreatePayload(input),
      },
    );
    return res.data;
  },

  async updateRecurringTransaction(
    recurringTransactionId: string,
    input: UpdateRecurringTransactionInput,
  ): Promise<RecurringTransaction> {
    const res = await request<{ data: RecurringTransaction }>(
      `/recurring-transactions/${recurringTransactionId}`,
      {
        method: 'PATCH',
        body: cleanRecurringUpdatePayload(input),
      },
    );
    return res.data;
  },

  async executeDueRecurringTransactions(): Promise<RecurringTransactionExecutionResult> {
    const res = await request<{ data: RecurringTransactionExecutionResult }>(
      '/recurring-transactions/execute',
      {
        method: 'POST',
        body: {},
      },
    );
    return res.data;
  },

  async listRecurringTransactionExecutions(
    params?: ListRecurringTransactionExecutionsParams,
  ): Promise<PaginatedResponse<RecurringTransactionExecutionHistory>> {
    return request<PaginatedResponse<RecurringTransactionExecutionHistory>>(
      `/recurring-transactions/executions${buildQuery(params)}`,
    );
  },

  async listRecurringTransactionExecutionsById(
    recurringTransactionId: string,
    params?: Omit<
      ListRecurringTransactionExecutionsParams,
      'recurringTransactionId'
    >,
  ): Promise<PaginatedResponse<RecurringTransactionExecutionHistory>> {
    return request<PaginatedResponse<RecurringTransactionExecutionHistory>>(
      `/recurring-transactions/${recurringTransactionId}/executions${buildQuery(params)}`,
    );
  },

  // =======================================================
  // AUDIT
  // =======================================================

  async listAuditLog(params?: ListAuditParams): Promise<AuditLogResponse> {
    return request<AuditLogResponse>(`/audit${buildQuery(params)}`);
  },
};
