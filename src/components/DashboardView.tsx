'use client';

import { ArrowRight, Gem, TrendingDown, TrendingUp } from 'lucide-react';
import { tr } from '@/i18n';
import { getCategoryIcon, getPaidByLabel } from '@/lib/categories';
import {
  calculateCategoryBreakdown,
  calculateMonthlyCashFlow,
  calculateMonthlyWeddingContribution,
  calculateWeddingGoalSummary,
  formatAssetAmount,
  formatKurusTRY,
} from '@/lib/finance';
import { useBudget } from '@/lib/store';
import type { ActiveTab } from '@/components/AppShell';

export function DashboardView({
  onNavigate,
}: {
  onNavigate: (tab: ActiveTab) => void;
}) {
  const { transactions, selectedMonth, weddingGoal, savings, rates, settings } =
    useBudget();

  const cashFlow = calculateMonthlyCashFlow(transactions, selectedMonth);
  const categoryBreakdown = calculateCategoryBreakdown(
    transactions,
    selectedMonth
  ).slice(0, 5);
  const weddingSummary = calculateWeddingGoalSummary(weddingGoal, savings, rates);
  const weddingMonthAddedKurus = calculateMonthlyWeddingContribution(
    savings,
    selectedMonth,
    rates
  );

  const monthTransactions = transactions
    .filter((tx) => tx.billingMonth === selectedMonth)
    .sort((a, b) => b.createdAt - a.createdAt);

  const recentTransactions = monthTransactions.slice(0, 5);
  const usedPercent = Math.round(cashFlow.spendableRatio * 100);

  const spendableColor =
    cashFlow.remainingSpendableKurus < 0
      ? 'text-rose-600'
      : usedPercent >= 85
        ? 'text-amber-600'
        : 'text-teal-700';

  const progressBarColor =
    cashFlow.remainingSpendableKurus < 0
      ? 'bg-rose-500'
      : usedPercent >= 85
        ? 'bg-amber-500'
        : 'bg-teal-600';

  const totalPartnerExpenses =
    cashFlow.partnerExpenseBreakdown.partner_1 +
    cashFlow.partnerExpenseBreakdown.partner_2 +
    cashFlow.partnerExpenseBreakdown.shared;

  return (
    <div className="space-y-4">
      {/* Hero Spendable Cash Card */}
      <section className="bg-white rounded-2xl p-5 shadow-xs border border-slate-200/80">
        <div className="flex items-center justify-between gap-2 mb-1">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            {tr.dashboard.spendableTitle}
          </span>
          {cashFlow.totalIncomeKurus > 0 ? (
            <span className="text-xs font-medium text-slate-500">
              {tr.dashboard.budgetUsedPercent.replace('{percent}', String(usedPercent))}
            </span>
          ) : (
            <span className="text-xs font-medium text-slate-400">
              {tr.dashboard.noIncomeYet}
            </span>
          )}
        </div>

        <p className={`text-3xl font-extrabold tracking-tight ${spendableColor}`}>
          {formatKurusTRY(cashFlow.remainingSpendableKurus)}
        </p>

        {/* Progress Bar */}
        <div className="mt-3 h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-300 ${progressBarColor}`}
            style={{ width: `${Math.min(100, usedPercent)}%` }}
          />
        </div>

        {/* End of Month Projection */}
        <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs text-slate-600">
            {cashFlow.projectedEndOfMonthSurplusKurus >= 0 ? (
              <TrendingUp className="h-4 w-4 text-teal-600 shrink-0" />
            ) : (
              <TrendingDown className="h-4 w-4 text-rose-600 shrink-0" />
            )}
            <span>{tr.dashboard.projectedSurplus}</span>
          </div>
          <span
            className={`text-sm font-bold ${
              cashFlow.projectedEndOfMonthSurplusKurus >= 0
                ? 'text-slate-900'
                : 'text-rose-600'
            }`}
          >
            {formatKurusTRY(cashFlow.projectedEndOfMonthSurplusKurus, { showSign: true })}
          </span>
        </div>

        {!cashFlow.isProjectionReliable && (
          <p className="mt-1.5 text-[11px] text-slate-400">
            {tr.dashboard.projectionWarmupHint}
          </p>
        )}
        {cashFlow.isProjectionReliable && cashFlow.projectedEndOfMonthSurplusKurus < 0 && (
          <p className="mt-1.5 text-[11px] text-rose-500">
            {tr.dashboard.projectedDeficitHint}
          </p>
        )}
      </section>

      {/* Income / Fixed / Variable Summary Trio */}
      <section className="grid grid-cols-3 gap-2.5">
        <SummaryStatCard
          label={tr.dashboard.incomeLabel}
          value={formatKurusTRY(cashFlow.totalIncomeKurus)}
          accent="text-emerald-700"
        />
        <SummaryStatCard
          label={tr.dashboard.fixedLabel}
          value={formatKurusTRY(cashFlow.totalFixedExpenseKurus)}
          accent="text-slate-800"
        />
        <SummaryStatCard
          label={tr.dashboard.variableLabel}
          value={formatKurusTRY(cashFlow.totalVariableExpenseKurus)}
          accent="text-rose-600"
        />
      </section>

      {/* Partner Expense Breakdown */}
      {totalPartnerExpenses > 0 && (
        <section className="bg-white rounded-2xl p-4 shadow-xs border border-slate-200/80">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3">
            {tr.dashboard.partnerSplitTitle}
          </h2>
          <div className="grid grid-cols-3 gap-2 text-center">
            {(['partner_1', 'partner_2', 'shared'] as const).map((key) => (
              <div key={key} className="rounded-xl bg-slate-50 px-2 py-2">
                <p className="text-[11px] text-slate-500 truncate">
                  {getPaidByLabel(key, settings)}
                </p>
                <p className="text-sm font-bold text-slate-800 mt-0.5">
                  {formatKurusTRY(cashFlow.partnerExpenseBreakdown[key])}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Category Expense Breakdown */}
      {categoryBreakdown.length > 0 && (
        <section className="bg-white rounded-2xl p-4 shadow-xs border border-slate-200/80 space-y-3">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            {tr.dashboard.categoryBreakdownTitle}
          </h2>
          <ul className="space-y-2.5">
            {categoryBreakdown.map((item) => {
              const Icon = getCategoryIcon(item.category);
              return (
                <li key={item.category} className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <Icon className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                      <span className="font-semibold text-slate-800 truncate">
                        {tr.categories[item.category]}
                      </span>
                      <span className="text-slate-400">%{item.percentage}</span>
                    </div>
                    <span className="font-bold text-slate-900 shrink-0">
                      {formatKurusTRY(item.totalKurus)}
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-teal-600 transition-all duration-300"
                      style={{ width: `${item.percentage}%` }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {/* Compact Wedding Goal Card */}
      <button
        type="button"
        onClick={() => onNavigate('wedding')}
        className="w-full text-left bg-gradient-to-br from-amber-50 to-orange-50 rounded-2xl p-4 border border-amber-200/80 shadow-xs hover:border-amber-300 active:scale-[0.99] transition"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="h-8 w-8 rounded-xl bg-amber-600/15 text-amber-700 flex items-center justify-center">
              <Gem className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                {tr.dashboard.weddingCardTitle}
              </h2>
              <p className="text-xs text-amber-800">
                {weddingSummary.isDatePassed
                  ? tr.dashboard.weddingDatePassed
                  : tr.dashboard.weddingMonthsLeft.replace(
                      '{months}',
                      String(weddingSummary.remainingMonths)
                    )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-sm font-extrabold text-amber-700">
              %{weddingSummary.progressPercent}
            </span>
            <ArrowRight className="h-4 w-4 text-amber-700" />
          </div>
        </div>

        <div className="mt-3 h-2 w-full rounded-full bg-amber-200/60 overflow-hidden">
          <div
            className="h-full rounded-full bg-amber-600 transition-all duration-300"
            style={{ width: `${weddingSummary.progressPercent}%` }}
          />
        </div>

        <div className="mt-2.5 flex items-center justify-between text-xs text-slate-700">
          <span>
            {formatKurusTRY(weddingSummary.totalSavedTryKurus)} /{' '}
            {weddingSummary.targetCurrency === 'TRY'
              ? formatKurusTRY(weddingSummary.targetTryKurus)
              : formatAssetAmount(weddingSummary.targetAmount, weddingSummary.targetCurrency)}
          </span>
          <span className="font-semibold text-amber-900">
            {weddingSummary.isGoalReached
              ? tr.dashboard.weddingGoalDone
              : tr.dashboard.weddingMonthlyNeed.replace(
                  '{amount}',
                  formatKurusTRY(weddingSummary.monthlyMinimumRequiredKurus)
                )}
          </span>
        </div>
        {weddingMonthAddedKurus !== 0 && (
          <p className="mt-1.5 text-[11px] font-semibold text-emerald-700">
            {tr.dashboard.weddingThisMonthAdded.replace(
              '{amount}',
              formatKurusTRY(weddingMonthAddedKurus, { showSign: true })
            )}
          </p>
        )}
      </button>

      {/* Recent Transactions */}
      <section className="bg-white rounded-2xl p-4 shadow-xs border border-slate-200/80">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-bold text-slate-900">{tr.dashboard.recentTitle}</h2>
          {monthTransactions.length > 0 && (
            <button
              type="button"
              onClick={() => onNavigate('transactions')}
              className="min-h-[44px] px-2 inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-800"
            >
              <span>{tr.dashboard.seeAll}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {recentTransactions.length === 0 ? (
          <p className="text-sm text-slate-500 py-4 text-center">
            {tr.dashboard.emptyTransactions}
          </p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {recentTransactions.map((tx) => {
              const Icon = getCategoryIcon(tx.category);
              return (
                <li
                  key={tx.id}
                  className="py-2.5 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`h-10 w-10 rounded-xl flex items-center justify-center shrink-0 ${
                        tx.type === 'income'
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate">
                        {tx.title}
                      </p>
                      <p className="text-xs text-slate-500 truncate">
                        {getPaidByLabel(tx.paidBy, settings)} •{' '}
                        {tx.installmentIndex && tx.totalInstallments
                          ? tr.transactions.installmentBadge
                              .replace('{index}', String(tx.installmentIndex))
                              .replace('{total}', String(tx.totalInstallments))
                          : tx.type === 'income'
                            ? tr.transactions.incomeBadge
                            : tx.nature === 'fixed'
                              ? tr.transactions.fixedBadge
                              : tr.transactions.variableBadge}
                      </p>
                    </div>
                  </div>

                  <span
                    className={`text-sm font-bold shrink-0 ${
                      tx.type === 'income' ? 'text-emerald-700' : 'text-slate-900'
                    }`}
                  >
                    {tx.type === 'income'
                      ? formatKurusTRY(tx.amountKurus, { showSign: true })
                      : formatKurusTRY(-tx.amountKurus)}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}

function SummaryStatCard({
  label,
  value,
  accent,
}: {
  label: string;
  value: string;
  accent: string;
}) {
  return (
    <div className="bg-white rounded-2xl p-3 shadow-xs border border-slate-200/80">
      <p className="text-[11px] font-medium text-slate-500 truncate">{label}</p>
      <p className={`text-sm font-bold mt-1 truncate ${accent}`}>{value}</p>
    </div>
  );
}
