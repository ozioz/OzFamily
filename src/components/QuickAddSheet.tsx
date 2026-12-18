'use client';

import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { tr } from '@/i18n';
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from '@/lib/categories';
import {
  addMonths,
  formatKurusForInput,
  formatKurusTRY,
  getTodayIsoDate,
  parseLocalizedAmountToKurus,
} from '@/lib/finance';
import { useBudget } from '@/lib/store';
import type {
  ExpenseNature,
  PaidBy,
  TransactionCategory,
  TransactionDoc,
} from '@/types/budget';

type EntryMode = 'expense' | 'income' | 'installment';

const QUICK_INSTALLMENT_COUNTS = [3, 6, 9, 12] as const;

export function QuickAddSheet({
  isOpen,
  onClose,
  editingTransaction = null,
}: {
  isOpen: boolean;
  onClose: () => void;
  editingTransaction?: TransactionDoc | null;
}) {
  const {
    selectedMonth,
    settings,
    addTransaction,
    updateTransaction,
    addInstallmentPlan,
  } = useBudget();
  const isEditing = Boolean(editingTransaction);

  const [mode, setMode] = useState<EntryMode>('expense');
  const [amountRaw, setAmountRaw] = useState('');
  const [nature, setNature] = useState<ExpenseNature>('variable');
  const [paidBy, setPaidBy] = useState<PaidBy>(settings.activePartner);
  const [category, setCategory] = useState<TransactionCategory>('grocery');
  const [title, setTitle] = useState('');
  const [date, setDate] = useState<string>(() => getTodayIsoDate());
  const [installmentCount, setInstallmentCount] = useState<number>(3);
  const [customCountRaw, setCustomCountRaw] = useState('');
  const [startOffset, setStartOffset] = useState<0 | 1>(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    if (editingTransaction) {
      setMode(editingTransaction.type);
      setAmountRaw(formatKurusForInput(editingTransaction.amountKurus));
      setNature(editingTransaction.nature);
      setPaidBy(editingTransaction.paidBy);
      setCategory(editingTransaction.category);
      setTitle(editingTransaction.title);
      setDate(editingTransaction.date);
    } else {
      setMode('expense');
      setAmountRaw('');
      setNature('variable');
      setPaidBy(settings.activePartner);
      setCategory('grocery');
      setTitle('');
      setDate(getTodayIsoDate());
      setCustomCountRaw('');
    }
    setErrorMessage(null);
    setIsSubmitting(false);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose, settings.activePartner, editingTransaction]);

  if (!isOpen) {
    return null;
  }

  const handleModeChange = (nextMode: EntryMode) => {
    setMode(nextMode);
    setErrorMessage(null);
    if (nextMode === 'income') {
      setCategory('salary');
      setNature('fixed');
    } else if (nextMode === 'installment') {
      setCategory('installment');
      setNature('fixed');
    } else {
      setCategory('grocery');
      setNature('variable');
    }
  };

  const handleCategorySelect = (catId: TransactionCategory, defaultNature: ExpenseNature) => {
    setCategory(catId);
    if (mode === 'expense') {
      setNature(defaultNature);
    }
  };

  const parsedAmountKurus = parseLocalizedAmountToKurus(amountRaw);
  const effectiveInstallmentCount = customCountRaw.trim()
    ? Number(customCountRaw.trim())
    : installmentCount;

  const monthlyPreviewKurus =
    mode === 'installment' &&
    parsedAmountKurus &&
    Number.isInteger(effectiveInstallmentCount) &&
    effectiveInstallmentCount >= 2 &&
    effectiveInstallmentCount <= 36
      ? Math.round(parsedAmountKurus / effectiveInstallmentCount)
      : null;

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (isSubmitting) {
      return;
    }

    if (parsedAmountKurus === null) {
      setErrorMessage(tr.quickAdd.errors.invalidAmount);
      return;
    }

    if (
      mode === 'installment' &&
      (!Number.isInteger(effectiveInstallmentCount) ||
        effectiveInstallmentCount < 2 ||
        effectiveInstallmentCount > 36)
    ) {
      setErrorMessage(tr.quickAdd.errors.invalidInstallments);
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      if (editingTransaction) {
        updateTransaction(editingTransaction.id, {
          type: mode === 'income' ? 'income' : 'expense',
          nature: mode === 'income' ? 'fixed' : nature,
          category,
          title,
          amountKurus: parsedAmountKurus,
          paidBy,
          billingMonth: editingTransaction.billingMonth,
          date,
        });
      } else if (mode === 'installment') {
        addInstallmentPlan({
          title,
          category,
          totalAmountKurus: parsedAmountKurus,
          installmentCount: effectiveInstallmentCount,
          startMonth: addMonths(selectedMonth, startOffset),
          purchaseDate: date,
          paidBy,
        });
      } else {
        addTransaction({
          type: mode === 'income' ? 'income' : 'expense',
          nature: mode === 'income' ? 'fixed' : nature,
          category,
          title,
          amountKurus: parsedAmountKurus,
          paidBy,
          billingMonth: selectedMonth,
          date,
        });
      }

      setAmountRaw('');
      setTitle('');
      setCustomCountRaw('');
      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  const visibleCategories = mode === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/45 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-add-sheet-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-white rounded-t-3xl shadow-2xl max-h-[92dvh] overflow-y-auto px-5 pt-3 pb-6 safe-bottom"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1.5 rounded-full bg-slate-300 mx-auto mb-3" />

        <div className="flex items-center justify-between mb-4">
          <h2 id="quick-add-sheet-title" className="text-base font-bold text-slate-900">
            {isEditing ? tr.quickAdd.editSheetTitle : tr.quickAdd.sheetTitle}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={tr.quickAdd.closeAria}
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-full text-slate-500 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Segmented Mode Selector */}
          <div
            className={`grid ${isEditing ? 'grid-cols-2' : 'grid-cols-3'} gap-1.5 bg-slate-100 p-1 rounded-xl`}
          >
            {(isEditing
              ? (['expense', 'income'] as const)
              : (['expense', 'income', 'installment'] as const)
            ).map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => handleModeChange(item)}
                className={`min-h-[44px] rounded-lg text-sm font-semibold transition ${
                  mode === item
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tr.quickAdd.modes[item]}
              </button>
            ))}
          </div>

          {/* Amount Input */}
          <div>
            <label
              htmlFor="quick-add-amount"
              className="block text-xs font-semibold text-slate-600 mb-1"
            >
              {tr.quickAdd.amountLabel}
            </label>
            <input
              id="quick-add-amount"
              type="text"
              inputMode="decimal"
              enterKeyHint="done"
              placeholder={tr.quickAdd.amountPlaceholder}
              value={amountRaw}
              onChange={(e) => {
                setAmountRaw(e.target.value);
                setErrorMessage(null);
              }}
              className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-2xl font-extrabold text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none"
            />
          </div>

          {/* Fixed vs Variable (Expense mode only) */}
          {mode === 'expense' && (
            <div>
              <span className="block text-xs font-semibold text-slate-600 mb-1.5">
                {tr.quickAdd.natureLabel}
              </span>
              <div className="grid grid-cols-2 gap-2">
                {(['variable', 'fixed'] as const).map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setNature(opt)}
                    className={`min-h-[44px] rounded-xl border text-xs font-semibold px-3 transition ${
                      nature === opt
                        ? 'border-teal-700 bg-teal-50 text-teal-800'
                        : 'border-slate-200 bg-white text-slate-600'
                    }`}
                  >
                    {opt === 'variable'
                      ? tr.quickAdd.natureVariable
                      : tr.quickAdd.natureFixed}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Installment Options */}
          {mode === 'installment' && (
            <div className="rounded-2xl bg-amber-50/70 border border-amber-200/80 p-3.5 space-y-3">
              <div>
                <span className="block text-xs font-semibold text-slate-700 mb-1.5">
                  {tr.quickAdd.installmentCountLabel}
                </span>
                <div className="grid grid-cols-5 gap-1.5">
                  {QUICK_INSTALLMENT_COUNTS.map((cnt) => (
                    <button
                      key={cnt}
                      type="button"
                      onClick={() => {
                        setInstallmentCount(cnt);
                        setCustomCountRaw('');
                      }}
                      className={`min-h-[44px] rounded-xl border text-sm font-bold transition ${
                        !customCountRaw && installmentCount === cnt
                          ? 'border-amber-700 bg-amber-600 text-white'
                          : 'border-slate-200 bg-white text-slate-700'
                      }`}
                    >
                      {cnt}
                    </button>
                  ))}
                  <input
                    type="text"
                    inputMode="numeric"
                    aria-label={tr.quickAdd.customCountPlaceholder}
                    placeholder={tr.quickAdd.customCountPlaceholder}
                    value={customCountRaw}
                    onChange={(e) => setCustomCountRaw(e.target.value)}
                    className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-2 text-center text-base font-bold text-slate-900 focus:border-amber-600 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <span className="block text-xs font-semibold text-slate-700 mb-1.5">
                  {tr.quickAdd.startMonthLabel}
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {([0, 1] as const).map((offset) => (
                    <button
                      key={offset}
                      type="button"
                      onClick={() => setStartOffset(offset)}
                      className={`min-h-[44px] rounded-xl border text-xs font-semibold transition ${
                        startOffset === offset
                          ? 'border-amber-700 bg-white text-amber-900 shadow-xs'
                          : 'border-amber-200/70 bg-transparent text-slate-600'
                      }`}
                    >
                      {offset === 0
                        ? tr.quickAdd.startThisMonth
                        : tr.quickAdd.startNextMonth}
                    </button>
                  ))}
                </div>
              </div>

              {monthlyPreviewKurus !== null && (
                <p className="text-xs font-semibold text-amber-900">
                  {tr.quickAdd.installmentPreview
                    .replace('{monthly}', formatKurusTRY(monthlyPreviewKurus))
                    .replace('{count}', String(effectiveInstallmentCount))}
                </p>
              )}
            </div>
          )}

          {/* Paid By Chips */}
          <div>
            <span className="block text-xs font-semibold text-slate-600 mb-1.5">
              {tr.quickAdd.paidByLabel}
            </span>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'partner_1', label: settings.partner1Name },
                  { id: 'partner_2', label: settings.partner2Name },
                  { id: 'shared', label: tr.partners.shared },
                ] as const
              ).map((chip) => (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => setPaidBy(chip.id)}
                  className={`min-h-[44px] rounded-xl border text-xs font-semibold px-2 truncate transition ${
                    paidBy === chip.id
                      ? 'border-teal-700 bg-teal-700 text-white'
                      : 'border-slate-200 bg-white text-slate-700'
                  }`}
                >
                  {chip.label}
                </button>
              ))}
            </div>
          </div>

          {/* Category Chips */}
          <div>
            <span className="block text-xs font-semibold text-slate-600 mb-1.5">
              {tr.quickAdd.categoryLabel}
            </span>
            <div className="flex flex-wrap gap-2">
              {visibleCategories.map((cat) => {
                const Icon = cat.icon;
                const active = category === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => handleCategorySelect(cat.id, cat.defaultNature)}
                    className={`min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition ${
                      active
                        ? 'border-teal-700 bg-teal-50 text-teal-800'
                        : 'border-slate-200 bg-white text-slate-700'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{tr.categories[cat.id]}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Title & Date */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="quick-add-title"
                className="block text-xs font-semibold text-slate-600 mb-1"
              >
                {tr.quickAdd.titleLabel}
              </label>
              <input
                id="quick-add-title"
                type="text"
                placeholder={tr.quickAdd.titlePlaceholder}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-base text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="quick-add-date"
                className="block text-xs font-semibold text-slate-600 mb-1"
              >
                {tr.quickAdd.dateLabel}
              </label>
              <input
                id="quick-add-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-base text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          {errorMessage && (
            <p role="alert" className="text-xs font-semibold text-rose-600">
              {errorMessage}
            </p>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full min-h-[50px] rounded-2xl bg-teal-700 text-white text-base font-bold shadow-md shadow-teal-700/20 hover:bg-teal-800 active:scale-[0.99] disabled:opacity-60 transition"
          >
            {isSubmitting
              ? tr.quickAdd.savingButton
              : isEditing
                ? tr.quickAdd.updateButton
                : tr.quickAdd.saveButton}
          </button>
        </form>
      </div>
    </div>
  );
}
