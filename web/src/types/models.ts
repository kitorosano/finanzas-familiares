export type NavTab = 'dashboard' | 'transactions' | 'accounts' | 'more';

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
