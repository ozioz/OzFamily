import { tr } from '@/i18n';
import type {
  ActiveInstallmentItem,
  ActiveInstallmentsSummary,
  AssetHoldingSummary,
  AssetType,
  CategoryBreakdownItem,
  InstallmentPlanDoc,
  MarketRates,
  MonthlyCashFlowSummary,
  PaidBy,
  SavingEntryDoc,
  TransactionCategory,
  TransactionDoc,
  WeddingGoalDoc,
  WeddingGoalSummary,
} from '@/types/budget';

const ALL_ASSETS: readonly AssetType[] = ['TRY', 'USD', 'EUR', 'XAU_GRAM'];

/**
 * Normalizes a localized numeric string into a standard JS number.
 * Supports Turkish ("1.250,50") and US ("1,250.50") formatting.
 */
function parseNormalizedDecimal(
  raw: string,
  options: { singleDotAsThousandsWhen3Digits: boolean }
): number | null {
  const cleaned = raw
    .trim()
    .replace(/\s+/g, '')
    .replace(/[₺$€]/g, '')
    .replace(/(TL|TRY|USD|EUR|GR|GRAM)/gi, '');

  if (!cleaned || !/^[0-9.,]+$/.test(cleaned)) {
    return null;
  }

  const hasDot = cleaned.includes('.');
  const hasComma = cleaned.includes(',');
  let normalized = cleaned;

  if (hasDot && hasComma) {
    const lastDot = cleaned.lastIndexOf('.');
    const lastComma = cleaned.lastIndexOf(',');
    if (lastComma > lastDot) {
      // Turkish format: 1.250,50 -> 1250.50
      normalized = cleaned.replace(/\./g, '').replace(',', '.');
    } else {
      // US format: 1,250.50 -> 1250.50
      normalized = cleaned.replace(/,/g, '');
    }
  } else if (hasComma) {
    const commaCount = (cleaned.match(/,/g) ?? []).length;
    if (commaCount === 1) {
      normalized = cleaned.replace(',', '.');
    } else if (/^\d{1,3}(,\d{3})+$/.test(cleaned)) {
      normalized = cleaned.replace(/,/g, '');
    } else {
      return null;
    }
  } else if (hasDot) {
    const dotCount = (cleaned.match(/\./g) ?? []).length;
    if (dotCount > 1) {
      if (/^\d{1,3}(\.\d{3})+$/.test(cleaned)) {
        normalized = cleaned.replace(/\./g, '');
      } else {
        return null;
      }
    } else if (
      options.singleDotAsThousandsWhen3Digits &&
      /^[1-9]\d{0,2}\.\d{3}$/.test(cleaned)
    ) {
      // e.g. "1.250" or "25.000" in TRY input -> 1250 or 25000
      normalized = cleaned.replace('.', '');
    }
  }

  if (!/^\d+(\.\d+)?$/.test(normalized)) {
    return null;
  }

  const parsed = Number(normalized);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return null;
  }

  return parsed;
}

/**
 * Parses a localized TRY amount string into positive integer kuruş.
 * Returns null when the input is empty, non-numeric, or <= 0.
 */
export function parseLocalizedAmountToKurus(raw: string): number | null {
  const parsed = parseNormalizedDecimal(raw, {
    singleDotAsThousandsWhen3Digits: true,
  });
  if (parsed === null) {
    return null;
  }
  const kurus = Math.round(parsed * 100);
  return kurus > 0 ? kurus : null;
}

/**
 * Parses a localized positive quantity for FX or Gold grams (up to 4 decimals).
 */
export function parseLocalizedQuantity(raw: string): number | null {
  const parsed = parseNormalizedDecimal(raw, {
    singleDotAsThousandsWhen3Digits: false,
  });
  if (parsed === null) {
    return null;
  }
  const rounded = Math.round(parsed * 10000) / 10000;
  return rounded > 0 ? rounded : null;
}

export function formatKurusTRY(
  amountKurus: number,
  options?: { showSign?: boolean; hideDecimalsIfWhole?: boolean }
): string {
  const showSign = options?.showSign ?? false;
  const hideDecimalsIfWhole = options?.hideDecimalsIfWhole ?? true;
  const isNegative = amountKurus < 0;
  const absKurus = Math.abs(Math.round(amountKurus));
  const value = absKurus / 100;
  const hasCents = absKurus % 100 !== 0;

  const formatted = new Intl.NumberFormat('tr-TR', {
    minimumFractionDigits: hideDecimalsIfWhole && !hasCents ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(value);

  const prefix = isNegative ? '-' : showSign && absKurus > 0 ? '+' : '';
  return `${prefix}${formatted} ₺`;
}

export function formatAssetAmount(quantity: number, assetType: AssetType): string {
  if (assetType === 'TRY') {
    return formatKurusTRY(Math.round(quantity * 100));
  }

  const maxDecimals = assetType === 'XAU_GRAM' ? 3 : 2;
  const formatted = new Intl.NumberFormat('tr-TR', {
    minimumFractionDigits: 0,
    maximumFractionDigits: maxDecimals,
  }).format(quantity);

  return `${formatted} ${tr.assets[assetType].short}`;
}

export function getCurrentBillingMonth(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

export function getTodayIsoDate(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Adds a signed month offset to a YYYY-MM string safely across year boundaries.
 */
export function addMonths(billingMonth: string, offset: number): string {
  const [yearStr, monthStr] = billingMonth.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) {
    throw new Error(`Invalid billingMonth format: ${billingMonth}`);
  }

  const totalMonths = year * 12 + (month - 1) + offset;
  const targetYear = Math.floor(totalMonths / 12);
  const targetMonth = ((totalMonths % 12) + 12) % 12 + 1;
  return `${targetYear}-${String(targetMonth).padStart(2, '0')}`;
}

export function formatBillingMonthLabel(billingMonth: string): string {
  const [yearStr, monthStr] = billingMonth.split('-');
  const monthIndex = Number(monthStr) - 1;
  const monthName = tr.months[monthIndex] ?? monthStr ?? '';
  return `${monthName} ${yearStr ?? ''}`.trim();
}

/**
 * Generates deterministic monthly fixed expense transactions for an installment plan.
 * Remainder kuruş from integer division are added to the first installment so total matches exactly.
 */
export function buildInstallmentTransactions(
  plan: InstallmentPlanDoc,
  purchaseDate: string
): TransactionDoc[] {
  if (plan.installmentCount < 2 || plan.installmentCount > 36) {
    throw new Error('Installment count must be between 2 and 36');
  }
  if (plan.totalAmountKurus <= 0) {
    throw new Error('Installment totalAmountKurus must be positive');
  }

  const baseAmountKurus = Math.floor(plan.totalAmountKurus / plan.installmentCount);
  const remainderKurus = plan.totalAmountKurus % plan.installmentCount;
  const result: TransactionDoc[] = [];

  for (let i = 0; i < plan.installmentCount; i += 1) {
    const index = i + 1;
    const installmentAmount = i === 0 ? baseAmountKurus + remainderKurus : baseAmountKurus;

    result.push({
      id: `${plan.id}_m${index}`,
      type: 'expense',
      nature: 'fixed',
      category: plan.category,
      title: plan.title,
      amountKurus: installmentAmount,
      paidBy: plan.paidBy,
      billingMonth: addMonths(plan.startMonth, i),
      date: purchaseDate,
      installmentPlanId: plan.id,
      installmentIndex: index,
      totalInstallments: plan.installmentCount,
      note: plan.note,
      createdBy: plan.createdBy,
      createdAt: plan.createdAt,
    });
  }

  return result;
}

export function calculateMonthlyCashFlow(
  transactions: TransactionDoc[],
  billingMonth: string,
  referenceDate: Date = new Date()
): MonthlyCashFlowSummary {
  let totalIncomeKurus = 0;
  let totalFixedExpenseKurus = 0;
  let totalVariableExpenseKurus = 0;
  const partnerExpenseBreakdown: Record<PaidBy, number> = {
    partner_1: 0,
    partner_2: 0,
    shared: 0,
  };

  for (const tx of transactions) {
    if (tx.billingMonth !== billingMonth) {
      continue;
    }

    if (tx.type === 'income') {
      totalIncomeKurus += tx.amountKurus;
    } else {
      if (tx.nature === 'fixed') {
        totalFixedExpenseKurus += tx.amountKurus;
      } else {
        totalVariableExpenseKurus += tx.amountKurus;
      }
      partnerExpenseBreakdown[tx.paidBy] += tx.amountKurus;
    }
  }

  const totalExpenseKurus = totalFixedExpenseKurus + totalVariableExpenseKurus;
  const remainingSpendableKurus = totalIncomeKurus - totalExpenseKurus;

  const currentMonth = getCurrentBillingMonth(referenceDate);
  let projectedEndOfMonthSurplusKurus = remainingSpendableKurus;
  let isProjectionReliable = true;

  if (billingMonth === currentMonth) {
    const dayOfMonth = referenceDate.getDate();
    const daysInMonth = new Date(
      referenceDate.getFullYear(),
      referenceDate.getMonth() + 1,
      0
    ).getDate();

    if (dayOfMonth >= 3 && totalVariableExpenseKurus > 0) {
      const projectedVariableKurus = Math.round(
        (totalVariableExpenseKurus / dayOfMonth) * daysInMonth
      );
      projectedEndOfMonthSurplusKurus =
        totalIncomeKurus - totalFixedExpenseKurus - projectedVariableKurus;
      isProjectionReliable = true;
    } else {
      projectedEndOfMonthSurplusKurus = remainingSpendableKurus;
      isProjectionReliable = false;
    }
  }

  const spendableRatio =
    totalIncomeKurus > 0
      ? Math.max(0, Math.min(1, totalExpenseKurus / totalIncomeKurus))
      : totalExpenseKurus > 0
        ? 1
        : 0;

  return {
    billingMonth,
    totalIncomeKurus,
    totalFixedExpenseKurus,
    totalVariableExpenseKurus,
    totalExpenseKurus,
    remainingSpendableKurus,
    projectedEndOfMonthSurplusKurus,
    isProjectionReliable,
    spendableRatio,
    partnerExpenseBreakdown,
  };
}

export function getUnitTryPrice(assetType: AssetType, rates: MarketRates): number {
  switch (assetType) {
    case 'TRY':
      return 1;
    case 'USD':
      return rates.USD_TRY;
    case 'EUR':
      return rates.EUR_TRY;
    case 'XAU_GRAM':
      return rates.XAU_GRAM_TRY;
  }
}

export function convertAssetToTryKurus(
  quantity: number,
  assetType: AssetType,
  rates: MarketRates
): number {
  const unitPrice = getUnitTryPrice(assetType, rates);
  return Math.round(quantity * unitPrice * 100);
}

export function convertTryKurusToAsset(
  tryKurus: number,
  targetCurrency: AssetType,
  rates: MarketRates
): number {
  const unitPrice = getUnitTryPrice(targetCurrency, rates);
  if (unitPrice <= 0) {
    return 0;
  }
  const tryAmount = tryKurus / 100;
  const converted = tryAmount / unitPrice;
  return targetCurrency === 'TRY'
    ? Math.round(converted * 100) / 100
    : Math.round(converted * 1000) / 1000;
}

function calculateRemainingMonths(
  weddingDateIso: string,
  referenceDate: Date
): { remainingMonths: number; isDatePassed: boolean } {
  const parts = weddingDateIso.split('-').map(Number);
  const year = parts[0];
  const month = parts[1];
  const day = parts[2];

  if (!year || !month || !day) {
    return { remainingMonths: 1, isDatePassed: false };
  }

  const targetDate = new Date(year, month - 1, day);
  const todayStart = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate()
  );

  const isDatePassed = targetDate.getTime() <= todayStart.getTime();
  const monthsDiff =
    (year - referenceDate.getFullYear()) * 12 + (month - (referenceDate.getMonth() + 1));

  return {
    remainingMonths: Math.max(1, monthsDiff),
    isDatePassed,
  };
}

export function calculateWeddingGoalSummary(
  goal: WeddingGoalDoc,
  savings: SavingEntryDoc[],
  rates: MarketRates,
  referenceDate: Date = new Date()
): WeddingGoalSummary {
  const netByAsset: Record<AssetType, number> = {
    TRY: 0,
    USD: 0,
    EUR: 0,
    XAU_GRAM: 0,
  };

  for (const entry of savings) {
    const delta = entry.entryType === 'deposit' ? entry.quantity : -entry.quantity;
    netByAsset[entry.assetType] += delta;
  }

  const holdings = {} as Record<AssetType, AssetHoldingSummary>;
  let totalSavedTryKurus = 0;

  for (const asset of ALL_ASSETS) {
    const netQuantity = Math.max(0, Math.round(netByAsset[asset] * 10000) / 10000);
    const tryValueKurus = convertAssetToTryKurus(netQuantity, asset, rates);
    totalSavedTryKurus += tryValueKurus;
    holdings[asset] = {
      assetType: asset,
      netQuantity,
      tryValueKurus,
      unitTryPrice: getUnitTryPrice(asset, rates),
    };
  }

  const targetTryKurus =
    goal.targetCurrency === 'TRY'
      ? Math.max(0, Math.round(goal.targetAmount))
      : convertAssetToTryKurus(Math.max(0, goal.targetAmount), goal.targetCurrency, rates);

  const remainingTryKurus = Math.max(0, targetTryKurus - totalSavedTryKurus);
  const isGoalReached = targetTryKurus > 0 && totalSavedTryKurus >= targetTryKurus;
  const progressPercent =
    targetTryKurus > 0
      ? Math.min(100, Math.round((totalSavedTryKurus / targetTryKurus) * 100))
      : 0;

  const { remainingMonths, isDatePassed } = calculateRemainingMonths(
    goal.weddingDate,
    referenceDate
  );

  const monthlyMinimumRequiredKurus = isGoalReached
    ? 0
    : Math.ceil(remainingTryKurus / remainingMonths);

  const totalSavedInTargetCurrency =
    goal.targetCurrency === 'TRY'
      ? totalSavedTryKurus
      : convertTryKurusToAsset(totalSavedTryKurus, goal.targetCurrency, rates);

  const remainingInTargetCurrency =
    goal.targetCurrency === 'TRY'
      ? remainingTryKurus
      : convertTryKurusToAsset(remainingTryKurus, goal.targetCurrency, rates);

  const monthlyMinimumInTargetCurrency =
    goal.targetCurrency === 'TRY'
      ? monthlyMinimumRequiredKurus
      : convertTryKurusToAsset(monthlyMinimumRequiredKurus, goal.targetCurrency, rates);

  return {
    targetCurrency: goal.targetCurrency,
    targetAmount: goal.targetAmount,
    targetTryKurus,
    totalSavedTryKurus,
    totalSavedInTargetCurrency,
    remainingTryKurus,
    remainingInTargetCurrency,
    progressPercent,
    remainingMonths,
    isDatePassed,
    isGoalReached,
    monthlyMinimumRequiredKurus,
    monthlyMinimumInTargetCurrency,
    holdings,
  };
}

/**
 * Formats integer kurus into a plain Turkish editable string without thousand dots.
 * Examples: 125050 -> "1250,50", 125000 -> "1250".
 */
export function formatKurusForInput(amountKurus: number): string {
  const absKurus = Math.abs(Math.round(amountKurus));
  const whole = Math.floor(absKurus / 100);
  const cents = absKurus % 100;
  if (cents === 0) {
    return String(whole);
  }
  return `${whole},${String(cents).padStart(2, '0')}`;
}

/**
 * Aggregates expense transactions for a billing month by category, sorted descending.
 */
export function calculateCategoryBreakdown(
  transactions: TransactionDoc[],
  billingMonth: string
): CategoryBreakdownItem[] {
  const totals = new Map<TransactionCategory, { totalKurus: number; count: number }>();
  let grandTotalKurus = 0;

  for (const tx of transactions) {
    if (tx.billingMonth !== billingMonth || tx.type !== 'expense') {
      continue;
    }
    grandTotalKurus += tx.amountKurus;
    const prev = totals.get(tx.category) ?? { totalKurus: 0, count: 0 };
    totals.set(tx.category, {
      totalKurus: prev.totalKurus + tx.amountKurus,
      count: prev.count + 1,
    });
  }

  if (grandTotalKurus <= 0) {
    return [];
  }

  const items: CategoryBreakdownItem[] = [];
  for (const [category, stats] of totals.entries()) {
    items.push({
      category,
      totalKurus: stats.totalKurus,
      count: stats.count,
      percentage: Math.round((stats.totalKurus / grandTotalKurus) * 100),
    });
  }

  items.sort((a, b) => b.totalKurus - a.totalKurus);
  return items;
}

/**
 * Computes active installment plans and remaining debt from currentMonth onward.
 */
export function calculateActiveInstallmentsSummary(
  installments: InstallmentPlanDoc[],
  transactions: TransactionDoc[],
  currentMonth: string
): ActiveInstallmentsSummary {
  const items: ActiveInstallmentItem[] = [];
  let totalRemainingKurus = 0;

  for (const plan of installments) {
    const remainingSlices = transactions
      .filter(
        (tx) =>
          tx.installmentPlanId === plan.id && tx.billingMonth >= currentMonth
      )
      .sort((a, b) => a.billingMonth.localeCompare(b.billingMonth));

    if (remainingSlices.length === 0) {
      continue;
    }

    const remainingKurus = remainingSlices.reduce(
      (sum, tx) => sum + tx.amountKurus,
      0
    );
    const firstSlice = remainingSlices[0];
    const lastSlice = remainingSlices[remainingSlices.length - 1];

    totalRemainingKurus += remainingKurus;
    items.push({
      planId: plan.id,
      title: plan.title,
      category: plan.category,
      paidBy: plan.paidBy,
      remainingCount: remainingSlices.length,
      totalCount: plan.installmentCount,
      remainingKurus,
      monthlyKurus: firstSlice?.amountKurus ?? 0,
      endMonth: lastSlice?.billingMonth ?? plan.startMonth,
    });
  }

  items.sort((a, b) => b.remainingKurus - a.remainingKurus);

  return {
    activePlanCount: items.length,
    totalRemainingKurus,
    items,
  };
}

/**
 * Calculates net TRY kurus added to the wedding pool during a YYYY-MM month.
 */
export function calculateMonthlyWeddingContribution(
  savings: SavingEntryDoc[],
  billingMonth: string,
  rates: MarketRates
): number {
  let netKurus = 0;

  for (const entry of savings) {
    if (!entry.date.startsWith(billingMonth)) {
      continue;
    }
    const entryTryKurus = convertAssetToTryKurus(
      entry.quantity,
      entry.assetType,
      rates
    );
    netKurus += entry.entryType === 'deposit' ? entryTryKurus : -entryTryKurus;
  }

  return netKurus;
}
