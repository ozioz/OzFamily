export type PartnerRole = 'partner_1' | 'partner_2';
export type PaidBy = PartnerRole | 'shared';
export type TransactionType = 'income' | 'expense';
export type ExpenseNature = 'fixed' | 'variable';
export type AssetType = 'TRY' | 'USD' | 'EUR' | 'XAU_GRAM';

export type TransactionCategory =
  | 'salary'
  | 'bonus'
  | 'other_income'
  | 'rent'
  | 'bills'
  | 'loan'
  | 'installment'
  | 'grocery'
  | 'dining'
  | 'transport'
  | 'health'
  | 'shopping'
  | 'wedding_expense'
  | 'other_expense';

export type SyncStatus = 'local' | 'synced' | 'syncing' | 'offline';

export interface TransactionDoc {
  id: string;
  type: TransactionType;
  nature: ExpenseNature;
  category: TransactionCategory;
  title: string;
  /** Stored as positive integer kuruş (100 = 1.00 TRY) to prevent float drift. */
  amountKurus: number;
  paidBy: PaidBy;
  /** Monthly bucket key in YYYY-MM format. */
  billingMonth: string;
  /** Transaction date in YYYY-MM-DD format. */
  date: string;
  installmentPlanId: string | null;
  installmentIndex: number | null;
  totalInstallments: number | null;
  recurringTemplateId?: string | null;
  note?: string;
  createdBy: string;
  createdAt: number;
}

export interface InstallmentPlanDoc {
  id: string;
  title: string;
  category: TransactionCategory;
  /** Total purchase price in integer kuruş. */
  totalAmountKurus: number;
  installmentCount: number;
  /** Starting billing month in YYYY-MM format. */
  startMonth: string;
  paidBy: PaidBy;
  note?: string;
  createdBy: string;
  createdAt: number;
}

export interface RecurringTemplateDoc {
  id: string;
  title: string;
  type: TransactionType;
  category: TransactionCategory;
  amountKurus: number;
  paidBy: PaidBy;
  createdBy: string;
  createdAt: number;
}

export interface WeddingGoalDoc {
  /**
   * When targetCurrency === 'TRY', stored as integer kuruş.
   * For USD/EUR/XAU_GRAM, stored as units (e.g. 500 grams or 30000 USD).
   */
  targetAmount: number;
  targetCurrency: AssetType;
  /** Target wedding date in YYYY-MM-DD format. */
  weddingDate: string;
  updatedBy: string;
  updatedAt: number;
}

export interface SavingEntryDoc {
  id: string;
  assetType: AssetType;
  quantity: number;
  entryType: 'deposit' | 'withdrawal';
  owner: PaidBy;
  location?: string;
  date: string;
  note?: string;
  createdBy: string;
  createdAt: number;
}

export interface MarketRates {
  /** Price of 1 USD in TRY (e.g. 35.5). */
  USD_TRY: number;
  /** Price of 1 EUR in TRY (e.g. 38.2). */
  EUR_TRY: number;
  /** Price of 1 Gram Gold in TRY (e.g. 3100). */
  XAU_GRAM_TRY: number;
  updatedAt: number;
  source: 'live' | 'cache' | 'manual';
  manualOverride?: boolean;
}

export interface FamilySettings {
  partner1Name: string;
  partner2Name: string;
  activePartner: PartnerRole;
}

export interface MonthlyCashFlowSummary {
  billingMonth: string;
  totalIncomeKurus: number;
  totalFixedExpenseKurus: number;
  totalVariableExpenseKurus: number;
  totalExpenseKurus: number;
  remainingSpendableKurus: number;
  projectedEndOfMonthSurplusKurus: number;
  isProjectionReliable: boolean;
  spendableRatio: number;
  partnerExpenseBreakdown: Record<PaidBy, number>;
}

export interface AssetHoldingSummary {
  assetType: AssetType;
  netQuantity: number;
  tryValueKurus: number;
  unitTryPrice: number;
}

export interface WeddingGoalSummary {
  targetCurrency: AssetType;
  targetAmount: number;
  targetTryKurus: number;
  totalSavedTryKurus: number;
  totalSavedInTargetCurrency: number;
  remainingTryKurus: number;
  remainingInTargetCurrency: number;
  progressPercent: number;
  remainingMonths: number;
  isDatePassed: boolean;
  isGoalReached: boolean;
  monthlyMinimumRequiredKurus: number;
  monthlyMinimumInTargetCurrency: number;
  holdings: Record<AssetType, AssetHoldingSummary>;
}

export interface CategoryBreakdownItem {
  category: TransactionCategory;
  totalKurus: number;
  percentage: number;
  count: number;
}

export interface ActiveInstallmentItem {
  planId: string;
  title: string;
  category: TransactionCategory;
  paidBy: PaidBy;
  remainingCount: number;
  totalCount: number;
  remainingKurus: number;
  monthlyKurus: number;
  endMonth: string;
}

export interface ActiveInstallmentsSummary {
  activePlanCount: number;
  totalRemainingKurus: number;
  items: ActiveInstallmentItem[];
}
