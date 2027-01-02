export type PinnableSection =
  | 'historics'
  | 'transactions'
  | 'accounts'
  | 'available-balance'
  | 'credit-cards'
  | 'budgets'
  | 'savings-goals'
  | 'recurring'
  | 'categories'
  | 'rates'
  | 'notifications'
  | 'audit'
  | 'household'
  | 'appearance'
  | 'user';

export type AppSection = 'dashboard' | 'more' | PinnableSection;
export type MoreSection = PinnableSection;
export type NavTab = 'dashboard' | 'more' | PinnableSection;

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

export interface AuthConfig {
  publicRegistrationEnabled: boolean;
}

export interface RegisterInput {
  displayName: string;
  email: string;
  password: string;
  householdName: string;
  baseCurrencyCode: CurrencyCode;
  timeZone?: string;
}

export type InvitationRole = 'admin' | 'member';

export type InvitationStatus = 'active' | 'expired' | 'revoked' | 'used';

export interface HouseholdInvitation {
  id: string;
  role: InvitationRole;
  invitedEmail: string | null;
  maxUses: number;
  usesCount: number;
  expiresAt: string;
  revokedAt: string | null;
  createdByName: string | null;
  createdAt: string;
  status: InvitationStatus;
}

export interface CreateInvitationInput {
  role?: InvitationRole;
  invitedEmail?: string | null;
  expiresInDays?: number;
  maxUses?: number;
}

export interface CreateInvitationResult {
  invitation: HouseholdInvitation;
  inviteToken: string;
  invitePath: string;
}

export interface PublicInvitationInfo {
  householdName: string;
  role: InvitationRole;
  invitedEmail: string | null;
  expiresAt: string;
}

export interface AcceptInvitationInput {
  displayName: string;
  email: string;
  password: string;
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
  openingBalance?: number;
  openingBalanceDate?: string;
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

export type TagColor =
  | 'blue'
  | 'emerald'
  | 'rose'
  | 'amber'
  | 'violet'
  | 'cyan'
  | 'slate';

export interface TagSummary {
  id: string;
  name: string;
  color: TagColor;
}

export interface Tag extends TagSummary {
  usageCount: number;
  createdAt: string;
}

export interface CreateTagInput {
  name: string;
  color?: TagColor;
}

export interface UpdateTagInput {
  name?: string;
  color?: TagColor;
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
  tags?: TagSummary[];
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
  search?: string;
  tagId?: string;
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
  tagIds?: string[];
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
  tagIds?: string[];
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
  installmentsCount?: number;
  categoryId?: string;
  transferAccountId?: string;
  transferAmount?: number;
  transferExchangeRateToBase?: number;
  tagIds?: string[];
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

// =======================================================
// CREDIT CARDS
// =======================================================

export interface CreditCardPosition {
  signedBalance: string;
  debtBalance: string;
  creditBalance: string;
  outstandingStatementBalance: string;
  unappliedAdvances: string;
}

export interface CreditCard {
  id: string;
  name: string;
  institution: string | null;
  currencyCode: CurrencyCode;
  holderUserId: string | null;
  holderName: string | null;
  isActive: boolean;
  includeInNetWorth: boolean;
  creditLimit: string | null;
  statementClosingDay: number | null;
  paymentDueDay: number | null;
  paymentDueMonthOffset: number | null;
  balance: string;
  baseCurrencyCode: CurrencyCode;
  exchangeRateToBase: string | null;
  balanceBase: string | null;
  conversionStatus: BalanceConversionStatus;
  signedBalance: string;
  debtBalance: string;
  creditBalance: string;
  outstandingStatementBalance: string;
  unappliedAdvances: string;
}

export interface ListCreditCardStatementsParams {
  status?: StatementPaymentStatus;
  dueFrom?: string;
  dueTo?: string;
  limit?: number;
  offset?: number;
}

export interface CreditCardStatement {
  id: string;
  accountId: string;
  periodStart: string;
  periodEnd: string;
  closingDate: string;
  dueDate: string;
  totalDue: string;
  amountPaid: string;
  outstandingAmount: string;
  paymentStatus: StatementPaymentStatus;
  installmentCount: number;
  paymentCount: number;
  notes: string | null;
  createdAt: string;
}

export interface CreditCardStatementInstallment {
  id: string;
  purchaseId: string;
  installmentNumber: number;
  dueDate: string;
  amount: string;
  purchaseInstallmentsCount: number;
  purchaseFirstDueDate: string;
  transactionId: string;
  purchaseDescription: string | null;
  purchaseOccurredAt: string;
  purchaseAmount: string;
  categoryName: string | null;
}

export interface CreditCardStatementPayment {
  id: string;
  transactionId: string;
  amount: string;
  notes: string | null;
  createdAt: string;
  transactionType?: TransactionType;
  paymentDescription: string | null;
  paymentOccurredAt: string;
  transferAmount: string;
  sourceAccountId: string;
  sourceAccountName: string;
}

export interface CreditCardStatementDetail {
  statement: CreditCardStatement;
  installments: CreditCardStatementInstallment[];
  payments: CreditCardStatementPayment[];
}

export interface CreditCardPaymentAllocation {
  statementId: string;
  periodStart: string;
  periodEnd: string;
  closingDate: string;
  dueDate: string;
  amount: string;
}

export interface CreditCardPaymentResult {
  transaction: Transaction;
  allocations: CreditCardPaymentAllocation[];
  allocatedAmount: string;
  unappliedAdvance: string;
  cardPosition: CreditCardPosition;
}

export interface PayCreditCardInput {
  sourceAccountId: string;
  amount: number;
  exchangeRateToBase?: number;
  sourceAmount?: number;
  sourceExchangeRateToBase?: number;
  occurredAt?: string;
  notes?: string | null;
}

export interface InstallmentsProjectionCardItem {
  accountId: string;
  accountName: string;
  currencyCode: CurrencyCode;
  amount: string;
  amountBase: string | null;
  installmentsCount: number;
}

export interface InstallmentsProjectionMonth {
  month: string;
  totalBase: string;
  installmentsCount: number;
  hasUnconverted: boolean;
  byCard: InstallmentsProjectionCardItem[];
}

export interface InstallmentsProjection {
  baseCurrencyCode: CurrencyCode;
  monthsCount: number;
  totalCommittedBase: string;
  hasUnconverted: boolean;
  months: InstallmentsProjectionMonth[];
}

// =======================================================
// BUDGETS
// =======================================================

export type BudgetConversionStatus =
  | 'base_currency'
  | 'converted'
  | 'missing_rate';

export interface Budget {
  id: string;
  name: string | null;
  categoryId: string;
  categoryName: string;
  periodStart: string;
  periodEnd: string;
  amount: string;
  currencyCode: CurrencyCode;
  exchangeRateToBase: string | null;
  amountBase: string | null;
  baseCurrencyCode: CurrencyCode;
  spentAmountBase: string;
  remainingAmountBase: string | null;
  executionPercentage: string | null;
  conversionStatus: BudgetConversionStatus;
  notes: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ListBudgetsParams {
  categoryId?: string;
  includeInactive?: boolean;
  periodFrom?: string;
  periodTo?: string;
  limit?: number;
  offset?: number;
}

export interface CreateBudgetInput {
  name?: string | null;
  categoryId: string;
  periodStart: string;
  periodEnd: string;
  amount: number;
  currencyCode: CurrencyCode;
  exchangeRateToBase?: number;
  notes?: string | null;
}

export interface UpdateBudgetInput {
  name?: string | null;
  categoryId?: string;
  periodStart?: string;
  periodEnd?: string;
  amount?: number;
  currencyCode?: CurrencyCode;
  exchangeRateToBase?: number;
  notes?: string | null;
  isActive?: boolean;
}

// =======================================================
// SAVINGS GOALS
// =======================================================

export type SavingsGoalStatus =
  | 'active'
  | 'completed'
  | 'paused'
  | 'cancelled';

export type SavingsGoalContributionStatus = 'posted' | 'void';

export interface SavingsGoal {
  id: string;
  name: string;
  description: string | null;
  targetAmount: string;
  currencyCode: CurrencyCode;
  targetDate: string | null;
  status: SavingsGoalStatus;
  contributedAmount: string;
  remainingAmount: string;
  progressPercentage: string;
  contributionCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface ListSavingsGoalsParams {
  status?: SavingsGoalStatus;
  limit?: number;
  offset?: number;
}

export interface CreateSavingsGoalInput {
  name: string;
  description?: string | null;
  targetAmount: number;
  currencyCode: CurrencyCode;
  targetDate?: string | null;
}

export interface UpdateSavingsGoalInput {
  name?: string;
  description?: string | null;
  targetAmount?: number;
  currencyCode?: CurrencyCode;
  targetDate?: string | null;
  status?: SavingsGoalStatus;
}

export interface SavingsGoalContribution {
  id: string;
  goalId: string;
  transactionId: string | null;
  amount: string;
  currencyCode: CurrencyCode;
  contributedAt: string;
  notes: string | null;
  status: SavingsGoalContributionStatus;
  voidedAt: string | null;
  voidedBy: string | null;
  voidReason: string | null;
  sourceAccountId: string | null;
  sourceAccountName: string | null;
  sourceAmount: string | null;
  sourceCurrencyCode: CurrencyCode | null;
  destinationAccountId: string | null;
  destinationAccountName: string | null;
  transactionOccurredAt: string | null;
}

export interface ListSavingsGoalContributionsParams {
  status?: SavingsGoalContributionStatus;
  limit?: number;
  offset?: number;
}

export interface CreateSavingsGoalContributionInput {
  sourceAccountId: string;
  destinationAccountId: string;
  amount: number;
  sourceAmount?: number;
  exchangeRateToBase?: number;
  transferExchangeRateToBase?: number;
  occurredAt?: string;
  notes?: string | null;
}

export interface CreateSavingsGoalContributionResult {
  contribution: SavingsGoalContribution;
  transaction: Transaction;
}

// =======================================================
// RECURRING TRANSACTIONS
// =======================================================

export type RecurringTransactionType = 'income' | 'expense';

export type RecurringTransactionFrequency =
  | 'daily'
  | 'weekly'
  | 'monthly'
  | 'yearly';

export type RecurringTransactionExecutionStatus = 'succeeded' | 'failed';

export interface RecurringTransaction {
  id: string;
  transactionType: RecurringTransactionType;
  description: string;
  amount: string;
  currencyCode: CurrencyCode;
  accountId: string;
  accountName: string;
  accountType: AccountType;
  categoryId: string;
  categoryName: string;
  categoryType: CategoryType;
  frequency: RecurringTransactionFrequency;
  intervalValue: number;
  startDate: string;
  endDate: string | null;
  nextOccurrence: string;
  isActive: boolean;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ListRecurringTransactionsParams {
  accountId?: string;
  categoryId?: string;
  transactionType?: RecurringTransactionType;
  frequency?: RecurringTransactionFrequency;
  includeInactive?: boolean;
  nextOccurrenceFrom?: string;
  nextOccurrenceTo?: string;
  limit?: number;
  offset?: number;
}

export interface CreateRecurringTransactionInput {
  transactionType: RecurringTransactionType;
  description: string;
  amount: number;
  accountId: string;
  categoryId: string;
  frequency: RecurringTransactionFrequency;
  intervalValue?: number;
  startDate: string;
  endDate?: string | null;
}

export interface UpdateRecurringTransactionInput {
  transactionType?: RecurringTransactionType;
  description?: string;
  amount?: number;
  accountId?: string;
  categoryId?: string;
  frequency?: RecurringTransactionFrequency;
  intervalValue?: number;
  startDate?: string;
  endDate?: string | null;
  isActive?: boolean;
}

export interface RecurringTransactionExecutionResult {
  processed: number;
  succeeded: number;
  failed: number;
  skipped: number;
}

export interface RecurringTransactionExecutionHistory {
  id: string;
  recurringTransactionId: string;
  scheduledDate: string;
  status: RecurringTransactionExecutionStatus;
  transactionId: string | null;
  attemptCount: number;
  lastAttemptAt: string;
  nextRetryAt: string | null;
  executedAt: string | null;
  errorCode: string | null;
  errorMessage: string | null;
  createdAt: string;
  updatedAt: string;
  recurringTransactionDescription: string;
  transactionType: RecurringTransactionType;
  amount: string;
  currencyCode: CurrencyCode;
}

export interface ListRecurringTransactionExecutionsParams {
  recurringTransactionId?: string;
  status?: RecurringTransactionExecutionStatus;
  scheduledDateFrom?: string;
  scheduledDateTo?: string;
  limit?: number;
  offset?: number;
}

// =======================================================
// AUDIT
// =======================================================

export type AuditAction = 'create' | 'update' | 'delete' | 'void';

export interface AuditLogRow {
  id: string;
  user_id: string | null;
  action: AuditAction;
  entity_name: string;
  entity_id: string;
  old_values: Record<string, unknown> | null;
  new_values: Record<string, unknown> | null;
  created_at: string;
}

export interface AuditPagination {
  limit: number;
  offset?: number;
  total?: number;
  hasMore: boolean;
  nextCursor: string | null;
}

export interface AuditLogResponse {
  data: AuditLogRow[];
  pagination: AuditPagination;
}

export interface ListAuditParams {
  limit?: number;
  offset?: number;
  cursor?: string;
  action?: AuditAction;
  entityName?: string;
  createdFrom?: string;
  createdTo?: string;
}

// =======================================================
// HOUSEHOLD & AUTH SETTINGS
// =======================================================

export interface HouseholdMember {
  id: string;
  userId: string;
  displayName: string;
  email: string;
  role: string;
  isActive: boolean;
  joinedAt: string;
}

export interface HouseholdDetail {
  id: string;
  name: string;
  baseCurrencyCode: CurrencyCode;
  timeZone: string;
  cardDueAlertDays: number;
  budgetAlertWarningPct: number;
  budgetAlertCriticalPct: number;
  whatsappAlertsEnabled: boolean;
  createdAt: string;
  updatedAt: string;
  members: HouseholdMember[];
}

export interface UpdateHouseholdInput {
  name?: string;
  baseCurrencyCode?: CurrencyCode;
  timeZone?: string;
  cardDueAlertDays?: number;
  budgetAlertWarningPct?: number;
  budgetAlertCriticalPct?: number;
  whatsappAlertsEnabled?: boolean;
}

export interface ChangePasswordInput {
  currentPassword: string;
  newPassword: string;
}

export interface ChangePasswordResponse {
  message: string;
}

export interface UpdateProfileInput {
  displayName: string;
}

export interface UpdateProfileResponse {
  user: AuthUser;
}

// =======================================================
// DASHBOARD TRENDS & ALERTS
// =======================================================

export type DashboardTrendsWindow = 6 | 12;

export interface MonthlyCashFlowPoint {
  month: string;
  income: string;
  expenses: string;
  savings: string;
  savingsRate: number | null;
}

export interface NetWorthHistoryPoint {
  month: string;
  assets: string;
  liabilities: string;
  netWorth: string;
  conversionStatus: SummaryConversionStatus;
}

export interface CategoryComparisonItem {
  categoryId: string | null;
  categoryName: string;
  currentAmount: string;
  previousAmount: string;
  deltaAmount: string;
  deltaPercentage: number | null;
}

export interface CategoryComparison {
  currentMonth: string;
  previousMonth: string;
  categories: CategoryComparisonItem[];
}

export interface DashboardTrends {
  baseCurrencyCode: CurrencyCode;
  monthsCount: number;
  monthlyCashFlow: MonthlyCashFlowPoint[];
  netWorthHistory: NetWorthHistoryPoint[];
  categoryComparison: CategoryComparison;
}

export type CardDueAlertSeverity = 'overdue' | 'due_soon';

export type BudgetAlertSeverity = 'warning' | 'critical';

export interface DashboardAlertSettings {
  cardDueAlertDays: number;
  budgetAlertWarningPct: number;
  budgetAlertCriticalPct: number;
  whatsappAlertsEnabled: boolean;
}

export interface CardDueAlert {
  statementId: string;
  accountId: string;
  accountName: string;
  dueDate: string;
  daysUntilDue: number;
  currencyCode: CurrencyCode;
  outstandingAmount: string;
  outstandingAmountBase: string | null;
  paymentStatus: StatementPaymentStatus;
  severity: CardDueAlertSeverity;
}

export interface BudgetAlert {
  budgetId: string;
  name: string | null;
  categoryId: string;
  categoryName: string;
  periodStart: string;
  periodEnd: string;
  currencyCode: CurrencyCode;
  amountBase: string;
  spentAmountBase: string;
  executionPercentage: string | number;
  severity: BudgetAlertSeverity;
}

export interface DashboardAlerts {
  settings: DashboardAlertSettings;
  baseCurrencyCode: CurrencyCode;
  evaluatedAt: string;
  cardDueAlerts: CardDueAlert[];
  budgetAlerts: BudgetAlert[];
}

export interface AvailableBalance {
  baseCurrencyCode: CurrencyCode;
  evaluatedAt: string;
  monthEnd: string;
  liquidBalanceBase: string;
  liquidAccountCount: number;
  unconvertedLiquidCount: number;
  pendingCardStatementsThisMonthBase: string;
  pendingStatementsThisMonthCount: number;
  pendingCardStatementsAllBase: string;
  pendingStatementsAllCount: number;
  hasUnconvertedCards: boolean;
  remainingRecurringExpensesBase: string;
  remainingRecurringCount: number;
  hasUnconvertedRecurring: boolean;
  availableRealBase: string;
}
