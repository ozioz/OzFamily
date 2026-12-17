'use client';

import { useState } from 'react';
import { Check, RefreshCw, Trash2 } from 'lucide-react';
import { tr } from '@/i18n';
import { getCategoryIcon, getPaidByLabel } from '@/lib/categories';
import { formatKurusTRY } from '@/lib/finance';
import { useBudget } from '@/lib/store';
import type { PaidBy, TransactionDoc } from '@/types/budget';

type TypeFilter = 'all' | 'fixed' | 'variable' | 'income';
type PartnerFilter = 'all' | PaidBy;

export function TransactionsView() {
  const {
    transactions,
    recurringTemplates,
    selectedMonth,
    settings,
    deleteTransaction,
    deleteInstallmentPlan,
    applyRecurringTemplatesToMonth,
  } = useBudget();

  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [partnerFilter, setPartnerFilter] = useState<PartnerFilter>('all');
  const [pendingInstallmentDelete, setPendingInstallmentDelete] =
    useState<TransactionDoc | null>(null);

  const monthTransactions = transactions
    .filter((tx) => tx.billingMonth === selectedMonth)
    .sort((a, b) => b.createdAt - a.createdAt);

  const appliedTemplateIds = new Set(
    monthTransactions
      .filter((t) => Boolean(t.recurringTemplateId))
      .map((t) => t.recurringTemplateId as string)
  );
  const unappliedTemplateCount = recurringTemplates.filter(
    (tpl) => !appliedTemplateIds.has(tpl.id)
  ).length;

  const filtered = monthTransactions.filter((tx) => {
    if (typeFilter === 'income' && tx.type !== 'income') {
      return false;
    }
    if (typeFilter === 'fixed' && (tx.type !== 'expense' || tx.nature !== 'fixed')) {
      return false;
    }
    if (typeFilter === 'variable' && (tx.type !== 'expense' || tx.nature !== 'variable')) {
      return false;
    }
    if (partnerFilter !== 'all' && tx.paidBy !== partnerFilter) {
      return false;
    }
    return true;
  });

  const handleDeleteClick = (tx: TransactionDoc) => {
    if (tx.installmentPlanId) {
      setPendingInstallmentDelete(tx);
    } else {
      deleteTransaction(tx.id);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base font-bold text-slate-900">{tr.transactions.title}</h2>
        {recurringTemplates.length > 0 && (
          <button
            type="button"
            disabled={unappliedTemplateCount === 0}
            onClick={() => applyRecurringTemplatesToMonth(selectedMonth)}
            className={`min-h-[44px] inline-flex items-center gap-1.5 rounded-xl px-3 text-xs font-semibold transition ${
              unappliedTemplateCount > 0
                ? 'bg-teal-700 text-white shadow-xs hover:bg-teal-800 active:scale-95'
                : 'bg-emerald-50 text-emerald-700 border border-emerald-200 cursor-default'
            }`}
          >
            {unappliedTemplateCount > 0 ? (
              <>
                <RefreshCw className="h-3.5 w-3.5" />
                <span>
                  {tr.transactions.applyRecurringButton.replace(
                    '{count}',
                    String(unappliedTemplateCount)
                  )}
                </span>
              </>
            ) : (
              <>
                <Check className="h-3.5 w-3.5" />
                <span>{tr.transactions.recurringAppliedBadge}</span>
              </>
            )}
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="space-y-2">
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {(['all', 'fixed', 'variable', 'income'] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setTypeFilter(f)}
              className={`min-h-[44px] px-3.5 rounded-full text-xs font-semibold whitespace-nowrap border transition ${
                typeFilter === f
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-600 border-slate-200'
              }`}
            >
              {tr.transactions.filters[f]}
            </button>
          ))}
        </div>

        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {(
            [
              { id: 'all', label: tr.transactions.partnerFilters.all },
              { id: 'partner_1', label: settings.partner1Name },
              { id: 'partner_2', label: settings.partner2Name },
              { id: 'shared', label: tr.partners.shared },
            ] as const
          ).map((chip) => (
            <button
              key={chip.id}
              type="button"
              onClick={() => setPartnerFilter(chip.id)}
              className={`min-h-[44px] px-3 rounded-full text-xs font-semibold whitespace-nowrap border transition ${
                partnerFilter === chip.id
                  ? 'bg-teal-700 text-white border-teal-700'
                  : 'bg-white text-slate-600 border-slate-200'
              }`}
            >
              {chip.label}
            </button>
          ))}
        </div>
      </div>

      {/* Transaction List */}
      <section className="bg-white rounded-2xl p-4 shadow-xs border border-slate-200/80">
        {filtered.length === 0 ? (
          <p className="text-sm text-slate-500 py-6 text-center">
            {tr.transactions.emptyFiltered}
          </p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {filtered.map((tx) => {
              const Icon = getCategoryIcon(tx.category);
              return (
                <li
                  key={tx.id}
                  className="py-3 flex items-center justify-between gap-2"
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
                        {tx.date} • {getPaidByLabel(tx.paidBy, settings)} •{' '}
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

                  <div className="flex items-center gap-1 shrink-0">
                    <span
                      className={`text-sm font-bold ${
                        tx.type === 'income' ? 'text-emerald-700' : 'text-slate-900'
                      }`}
                    >
                      {tx.type === 'income'
                        ? formatKurusTRY(tx.amountKurus, { showSign: true })
                        : formatKurusTRY(-tx.amountKurus)}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleDeleteClick(tx)}
                      aria-label={tr.transactions.deleteAria}
                      className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Installment Delete Confirmation Dialog */}
      {pendingInstallmentDelete && pendingInstallmentDelete.installmentPlanId && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 px-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setPendingInstallmentDelete(null)}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-base font-bold text-slate-900">
              {tr.transactions.deleteInstallmentTitle}
            </h3>
            <p className="text-sm text-slate-600">
              {pendingInstallmentDelete.title}
            </p>
            <div className="space-y-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  deleteTransaction(pendingInstallmentDelete.id);
                  setPendingInstallmentDelete(null);
                }}
                className="w-full min-h-[44px] rounded-xl border border-slate-200 text-sm font-semibold text-slate-800 hover:bg-slate-50"
              >
                {tr.transactions.deleteSingleMonth}
              </button>
              <button
                type="button"
                onClick={() => {
                  if (pendingInstallmentDelete.installmentPlanId) {
                    deleteInstallmentPlan(pendingInstallmentDelete.installmentPlanId);
                  }
                  setPendingInstallmentDelete(null);
                }}
                className="w-full min-h-[44px] rounded-xl bg-rose-600 text-sm font-semibold text-white hover:bg-rose-700"
              >
                {tr.transactions.deleteWholePlan.replace(
                  '{total}',
                  String(pendingInstallmentDelete.totalInstallments ?? 2)
                )}
              </button>
              <button
                type="button"
                onClick={() => setPendingInstallmentDelete(null)}
                className="w-full min-h-[44px] rounded-xl text-sm font-semibold text-slate-500 hover:bg-slate-100"
              >
                {tr.transactions.cancel}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
