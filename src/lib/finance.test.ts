import { describe, expect, it } from 'vitest';
import {
  addMonths,
  buildInstallmentTransactions,
  calculateActiveInstallmentsSummary,
  calculateCategoryBreakdown,
  calculateMonthlyCashFlow,
  calculateMonthlyWeddingContribution,
  calculateWeddingGoalSummary,
  convertAssetToTryKurus,
  formatKurusForInput,
  formatKurusTRY,
  parseLocalizedAmountToKurus,
  parseLocalizedQuantity,
} from '@/lib/finance';
import type {
  InstallmentPlanDoc,
  MarketRates,
  SavingEntryDoc,
  TransactionDoc,
  WeddingGoalDoc,
} from '@/types/budget';

const SAMPLE_RATES: MarketRates = {
  USD_TRY: 35,
  EUR_TRY: 38,
  XAU_GRAM_TRY: 3000,
  updatedAt: 1700000000000,
  source: 'manual',
};

describe('parseLocalizedAmountToKurus', () => {
  it('parses Turkish comma decimals and dot thousands separators', () => {
    expect(parseLocalizedAmountToKurus('1.250,50')).toBe(125050);
    expect(parseLocalizedAmountToKurus('125,5')).toBe(12550);
    expect(parseLocalizedAmountToKurus('25.000')).toBe(2500000);
    expect(parseLocalizedAmountToKurus('2000')).toBe(200000);
    expect(parseLocalizedAmountToKurus(' 1.450,75 ₺ ')).toBe(145075);
  });

  it('parses US dot decimals and comma thousands separators', () => {
    expect(parseLocalizedAmountToKurus('125.50')).toBe(12550);
    expect(parseLocalizedAmountToKurus('1,250.50')).toBe(125050);
  });

  it('returns null for zero, negative, or malformed inputs', () => {
    expect(parseLocalizedAmountToKurus('')).toBeNull();
    expect(parseLocalizedAmountToKurus('0')).toBeNull();
    expect(parseLocalizedAmountToKurus('0,00')).toBeNull();
    expect(parseLocalizedAmountToKurus('-100')).toBeNull();
    expect(parseLocalizedAmountToKurus('abc')).toBeNull();
    expect(parseLocalizedAmountToKurus('12,34,56')).toBeNull();
  });
});

describe('parseLocalizedQuantity', () => {
  it('parses fractional grams and FX quantities cleanly', () => {
    expect(parseLocalizedQuantity('5,25')).toBe(5.25);
    expect(parseLocalizedQuantity('1.255')).toBe(1.255);
    expect(parseLocalizedQuantity('300')).toBe(300);
    expect(parseLocalizedQuantity('0,125')).toBe(0.125);
  });

  it('rejects non-positive or malformed quantities', () => {
    expect(parseLocalizedQuantity('0')).toBeNull();
    expect(parseLocalizedQuantity('abc')).toBeNull();
  });
});

describe('formatKurusTRY', () => {
  it('formats TRY kurus accurately without floating point drift', () => {
    expect(formatKurusTRY(125000)).toBe('1.250 ₺');
    expect(formatKurusTRY(125050)).toBe('1.250,50 ₺');
    expect(formatKurusTRY(-45000)).toBe('-450 ₺');
    expect(formatKurusTRY(45000, { showSign: true })).toBe('+450 ₺');
  });
});

describe('addMonths', () => {
  it('rolls over year boundaries forward and backward', () => {
    expect(addMonths('2026-12', 1)).toBe('2027-01');
    expect(addMonths('2026-12', 3)).toBe('2027-03');
    expect(addMonths('2026-01', -1)).toBe('2025-12');
  });
});

describe('buildInstallmentTransactions', () => {
  it('splits indivisible kurus amounts exactly across billing months with deterministic IDs', () => {
    const plan: InstallmentPlanDoc = {
      id: 'plan_1',
      title: 'Koltuk Takımı',
      category: 'installment',
      totalAmountKurus: 10000, // 100.00 TRY across 3 months -> 33.34, 33.33, 33.33
      installmentCount: 3,
      startMonth: '2026-11',
      paidBy: 'shared',
      createdBy: 'u1',
      createdAt: 1000,
    };

    const txs = buildInstallmentTransactions(plan, '2026-11-15');
    expect(txs).toHaveLength(3);
    expect(txs.map((t) => t.id)).toEqual(['plan_1_m1', 'plan_1_m2', 'plan_1_m3']);
    expect(txs.map((t) => t.billingMonth)).toEqual(['2026-11', '2026-12', '2027-01']);
    expect(txs.map((t) => t.amountKurus)).toEqual([3334, 3333, 3333]);
    expect(txs.reduce((sum, t) => sum + t.amountKurus, 0)).toBe(10000);
    expect(txs.every((t) => t.nature === 'fixed' && t.type === 'expense')).toBe(true);
  });
});

describe('calculateMonthlyCashFlow', () => {
  const sampleTransactions: TransactionDoc[] = [
    {
      id: 't1',
      type: 'income',
      nature: 'fixed',
      category: 'salary',
      title: 'Maaş 1',
      amountKurus: 8000000, // 80.000 TRY
      paidBy: 'partner_1',
      billingMonth: '2026-12',
      date: '2026-12-01',
      installmentPlanId: null,
      installmentIndex: null,
      totalInstallments: null,
      createdBy: 'u1',
      createdAt: 1,
    },
    {
      id: 't2',
      type: 'expense',
      nature: 'fixed',
      category: 'rent',
      title: 'Kira',
      amountKurus: 2500000, // 25.000 TRY
      paidBy: 'shared',
      billingMonth: '2026-12',
      date: '2026-12-02',
      installmentPlanId: null,
      installmentIndex: null,
      totalInstallments: null,
      createdBy: 'u1',
      createdAt: 2,
    },
    {
      id: 't3',
      type: 'expense',
      nature: 'variable',
      category: 'grocery',
      title: 'Market',
      amountKurus: 1550000, // 15.500 TRY across 15 days -> ~32.033 TRY projected in 31-day Dec
      paidBy: 'partner_2',
      billingMonth: '2026-12',
      date: '2026-12-15',
      installmentPlanId: null,
      installmentIndex: null,
      totalInstallments: null,
      createdBy: 'u2',
      createdAt: 3,
    },
    {
      id: 't4',
      type: 'expense',
      nature: 'variable',
      category: 'dining',
      title: 'Geçen Ay Yemek',
      amountKurus: 500000,
      paidBy: 'partner_1',
      billingMonth: '2026-11',
      date: '2026-11-20',
      installmentPlanId: null,
      installmentIndex: null,
      totalInstallments: null,
      createdBy: 'u1',
      createdAt: 4,
    },
  ];

  it('computes remaining spendable, partner breakdown, and mid-month projection', () => {
    const midMonth = new Date(2026, 11, 15); // Dec 15, 2026 (31 days in Dec)
    const summary = calculateMonthlyCashFlow(sampleTransactions, '2026-12', midMonth);

    expect(summary.totalIncomeKurus).toBe(8000000);
    expect(summary.totalFixedExpenseKurus).toBe(2500000);
    expect(summary.totalVariableExpenseKurus).toBe(1550000);
    expect(summary.remainingSpendableKurus).toBe(3950000);
    expect(summary.isProjectionReliable).toBe(true);
    // Projected variable = Math.round((1550000 / 15) * 31) = 3203333
    // 8000000 - 2500000 - 3203333 = 2296667
    expect(summary.projectedEndOfMonthSurplusKurus).toBe(2296667);
    expect(summary.partnerExpenseBreakdown).toEqual({
      partner_1: 0,
      partner_2: 1550000,
      shared: 2500000,
    });
  });

  it('uses remaining spendable as fallback when day of month < 3', () => {
    const dayOne = new Date(2026, 11, 1);
    const summary = calculateMonthlyCashFlow(sampleTransactions, '2026-12', dayOne);

    expect(summary.isProjectionReliable).toBe(false);
    expect(summary.projectedEndOfMonthSurplusKurus).toBe(summary.remainingSpendableKurus);
  });
});

describe('calculateWeddingGoalSummary', () => {
  const baseGoal: WeddingGoalDoc = {
    targetAmount: 100000000, // 1.000.000 TRY in kurus
    targetCurrency: 'TRY',
    weddingDate: '2027-10-17', // 10 months from 2026-12-17
    updatedBy: 'u1',
    updatedAt: 1,
  };

  const sampleSavings: SavingEntryDoc[] = [
    {
      id: 's1',
      assetType: 'XAU_GRAM',
      quantity: 100, // 100 * 3000 = 300.000 TRY
      entryType: 'deposit',
      owner: 'shared',
      date: '2026-12-01',
      createdBy: 'u1',
      createdAt: 1,
    },
    {
      id: 's2',
      assetType: 'USD',
      quantity: 2000, // 2000 * 35 = 70.000 TRY
      entryType: 'deposit',
      owner: 'partner_1',
      date: '2026-12-05',
      createdBy: 'u1',
      createdAt: 2,
    },
    {
      id: 's3',
      assetType: 'EUR',
      quantity: 1000, // 1000 * 38 = 38.000 TRY
      entryType: 'deposit',
      owner: 'partner_2',
      date: '2026-12-06',
      createdBy: 'u2',
      createdAt: 3,
    },
    {
      id: 's4',
      assetType: 'TRY',
      quantity: 102000, // 102.000 TRY
      entryType: 'deposit',
      owner: 'shared',
      date: '2026-12-10',
      createdBy: 'u1',
      createdAt: 4,
    },
    {
      id: 's5',
      assetType: 'TRY',
      quantity: 10000, // -10.000 TRY -> net TRY = 92.000 TRY
      entryType: 'withdrawal',
      owner: 'shared',
      date: '2026-12-12',
      createdBy: 'u1',
      createdAt: 5,
    },
  ];

  it('aggregates multi-currency savings and calculates monthly minimum required', () => {
    const refDate = new Date(2026, 11, 17); // Dec 17, 2026
    const summary = calculateWeddingGoalSummary(baseGoal, sampleSavings, SAMPLE_RATES, refDate);

    // Total saved: 300k + 70k + 38k + 92k = 500.000 TRY = 50.000.000 kurus
    expect(convertAssetToTryKurus(100, 'XAU_GRAM', SAMPLE_RATES)).toBe(30000000);
    expect(summary.totalSavedTryKurus).toBe(50000000);
    expect(summary.remainingTryKurus).toBe(50000000);
    expect(summary.progressPercent).toBe(50);
    expect(summary.remainingMonths).toBe(10);
    expect(summary.monthlyMinimumRequiredKurus).toBe(5000000); // 50.000 TRY / month
    expect(summary.isGoalReached).toBe(false);
    expect(summary.isDatePassed).toBe(false);
  });

  it('guards against division by zero when wedding date has passed and clamps when goal is reached', () => {
    const pastGoal: WeddingGoalDoc = {
      targetAmount: 40000000, // 400.000 TRY (already exceeded by 500.000 TRY)
      targetCurrency: 'TRY',
      weddingDate: '2026-11-01',
      updatedBy: 'u1',
      updatedAt: 1,
    };

    const refDate = new Date(2026, 11, 17);
    const summary = calculateWeddingGoalSummary(pastGoal, sampleSavings, SAMPLE_RATES, refDate);

    expect(summary.isDatePassed).toBe(true);
    expect(summary.remainingMonths).toBe(1);
    expect(summary.isGoalReached).toBe(true);
    expect(summary.remainingTryKurus).toBe(0);
    expect(summary.monthlyMinimumRequiredKurus).toBe(0);
    expect(summary.progressPercent).toBe(100);
  });

  it('supports non-TRY wedding goal currency such as XAU_GRAM', () => {
    const goldGoal: WeddingGoalDoc = {
      targetAmount: 200, // 200 grams of gold = 600.000 TRY
      targetCurrency: 'XAU_GRAM',
      weddingDate: '2027-05-17', // 5 months away
      updatedBy: 'u1',
      updatedAt: 1,
    };

    const refDate = new Date(2026, 11, 17);
    const summary = calculateWeddingGoalSummary(goldGoal, sampleSavings, SAMPLE_RATES, refDate);

    expect(summary.targetTryKurus).toBe(60000000);
    expect(summary.remainingTryKurus).toBe(10000000); // 100.000 TRY remaining
    expect(summary.remainingMonths).toBe(5);
    expect(summary.monthlyMinimumRequiredKurus).toBe(2000000); // 20.000 TRY / month
    expect(summary.monthlyMinimumInTargetCurrency).toBeCloseTo(6.667, 2);
  });
});

describe('formatKurusForInput', () => {
  it('formats integer kurus into Turkish editable decimal string and round-trips', () => {
    expect(formatKurusForInput(125050)).toBe('1250,50');
    expect(formatKurusForInput(125000)).toBe('1250');
    expect(formatKurusForInput(105)).toBe('1,05');
    expect(parseLocalizedAmountToKurus(formatKurusForInput(98765))).toBe(98765);
  });
});

describe('calculateCategoryBreakdown', () => {
  it('aggregates expenses by category sorted descending and excludes income', () => {
    const txs: TransactionDoc[] = [
      {
        id: '1',
        type: 'income',
        nature: 'fixed',
        category: 'salary',
        title: 'Maaş',
        amountKurus: 5000000,
        paidBy: 'partner_1',
        billingMonth: '2026-12',
        date: '2026-12-01',
        installmentPlanId: null,
        installmentIndex: null,
        totalInstallments: null,
        createdBy: 'u1',
        createdAt: 1,
      },
      {
        id: '2',
        type: 'expense',
        nature: 'variable',
        category: 'grocery',
        title: 'Migros',
        amountKurus: 300000,
        paidBy: 'shared',
        billingMonth: '2026-12',
        date: '2026-12-05',
        installmentPlanId: null,
        installmentIndex: null,
        totalInstallments: null,
        createdBy: 'u1',
        createdAt: 2,
      },
      {
        id: '3',
        type: 'expense',
        nature: 'fixed',
        category: 'rent',
        title: 'Kira',
        amountKurus: 700000,
        paidBy: 'shared',
        billingMonth: '2026-12',
        date: '2026-12-02',
        installmentPlanId: null,
        installmentIndex: null,
        totalInstallments: null,
        createdBy: 'u1',
        createdAt: 3,
      },
    ];

    const breakdown = calculateCategoryBreakdown(txs, '2026-12');
    expect(breakdown).toEqual([
      { category: 'rent', totalKurus: 700000, count: 1, percentage: 70 },
      { category: 'grocery', totalKurus: 300000, count: 1, percentage: 30 },
    ]);
    expect(calculateCategoryBreakdown(txs, '2026-11')).toEqual([]);
  });
});

describe('calculateActiveInstallmentsSummary', () => {
  it('computes remaining debt and excludes already-completed plans', () => {
    const activePlan: InstallmentPlanDoc = {
      id: 'p_active',
      title: 'Buzdolabı',
      category: 'installment',
      totalAmountKurus: 90000,
      installmentCount: 3,
      startMonth: '2026-11',
      paidBy: 'shared',
      createdBy: 'u1',
      createdAt: 1,
    };
    const completedPlan: InstallmentPlanDoc = {
      id: 'p_done',
      title: 'Eski Taksit',
      category: 'installment',
      totalAmountKurus: 40000,
      installmentCount: 2,
      startMonth: '2026-09',
      paidBy: 'partner_1',
      createdBy: 'u1',
      createdAt: 1,
    };

    const txs = [
      ...buildInstallmentTransactions(activePlan, '2026-11-10'),
      ...buildInstallmentTransactions(completedPlan, '2026-09-10'),
    ];

    const summary = calculateActiveInstallmentsSummary(
      [activePlan, completedPlan],
      txs,
      '2026-12'
    );
    expect(summary.activePlanCount).toBe(1);
    expect(summary.totalRemainingKurus).toBe(60000);
    expect(summary.items[0]).toMatchObject({
      planId: 'p_active',
      remainingCount: 2,
      totalCount: 3,
      remainingKurus: 60000,
      endMonth: '2027-01',
    });
  });
});

describe('calculateMonthlyWeddingContribution', () => {
  it('sums deposits minus withdrawals for the given month in TRY kurus', () => {
    const entries: SavingEntryDoc[] = [
      {
        id: 's1',
        assetType: 'XAU_GRAM',
        quantity: 2, // +6.000 TRY
        entryType: 'deposit',
        owner: 'shared',
        date: '2026-12-10',
        createdBy: 'u1',
        createdAt: 1,
      },
      {
        id: 's2',
        assetType: 'TRY',
        quantity: 1000, // -1.000 TRY
        entryType: 'withdrawal',
        owner: 'shared',
        date: '2026-12-15',
        createdBy: 'u1',
        createdAt: 2,
      },
      {
        id: 's3',
        assetType: 'USD',
        quantity: 100, // previous month, ignored
        entryType: 'deposit',
        owner: 'partner_1',
        date: '2026-11-20',
        createdBy: 'u1',
        createdAt: 3,
      },
    ];

    expect(
      calculateMonthlyWeddingContribution(entries, '2026-12', SAMPLE_RATES)
    ).toBe(500000); // 5.000 TRY
  });
});
