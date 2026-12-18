'use client';

import { useEffect, useState } from 'react';
import { Check, Download, LogOut, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { tr } from '@/i18n';
import { useAuth } from '@/lib/auth-context';
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES, getPaidByLabel } from '@/lib/categories';
import {
  buildSavingsCsv,
  buildTransactionsCsv,
  downloadCsvFile,
} from '@/lib/export';
import {
  formatKurusTRY,
  getTodayIsoDate,
  parseLocalizedAmountToKurus,
  parseLocalizedQuantity,
} from '@/lib/finance';
import { useBudget } from '@/lib/store';
import type {
  AssetType,
  PaidBy,
  PartnerRole,
  TransactionCategory,
  TransactionType,
} from '@/types/budget';

const TARGET_CURRENCIES: readonly AssetType[] = ['TRY', 'XAU_GRAM', 'USD', 'EUR'];

export function SettingsView() {
  const { user, signOutUser } = useAuth();
  const {
    transactions,
    savings,
    settings,
    weddingGoal,
    rates,
    recurringTemplates,
    isRefreshingRates,
    refreshLiveRates,
    updateSettings,
    updateWeddingGoal,
    updateRates,
    addRecurringTemplate,
    deleteRecurringTemplate,
  } = useBudget();

  const [partner1Name, setPartner1Name] = useState(settings.partner1Name);
  const [partner2Name, setPartner2Name] = useState(settings.partner2Name);
  const [activePartner, setActivePartner] = useState<PartnerRole>(settings.activePartner);

  const [targetCurrency, setTargetCurrency] = useState<AssetType>(
    weddingGoal.targetCurrency
  );
  const [targetAmountRaw, setTargetAmountRaw] = useState(() =>
    weddingGoal.targetCurrency === 'TRY'
      ? String(weddingGoal.targetAmount / 100)
      : String(weddingGoal.targetAmount)
  );
  const [weddingDate, setWeddingDate] = useState(weddingGoal.weddingDate);

  const [usdRateRaw, setUsdRateRaw] = useState(String(rates.USD_TRY));
  const [eurRateRaw, setEurRateRaw] = useState(String(rates.EUR_TRY));
  const [goldRateRaw, setGoldRateRaw] = useState(String(rates.XAU_GRAM_TRY));

  const [tplType, setTplType] = useState<TransactionType>('expense');
  const [tplCategory, setTplCategory] = useState<TransactionCategory>('rent');
  const [tplTitle, setTplTitle] = useState('');
  const [tplAmountRaw, setTplAmountRaw] = useState('');
  const [tplPaidBy, setTplPaidBy] = useState<PaidBy>('shared');

  const [savedToast, setSavedToast] = useState(false);

  useEffect(() => {
    setPartner1Name(settings.partner1Name);
    setPartner2Name(settings.partner2Name);
    setActivePartner(settings.activePartner);
  }, [settings]);

  useEffect(() => {
    setTargetCurrency(weddingGoal.targetCurrency);
    setTargetAmountRaw(
      weddingGoal.targetCurrency === 'TRY'
        ? String(weddingGoal.targetAmount / 100)
        : String(weddingGoal.targetAmount)
    );
    setWeddingDate(weddingGoal.weddingDate);
  }, [weddingGoal]);

  useEffect(() => {
    setUsdRateRaw(String(rates.USD_TRY));
    setEurRateRaw(String(rates.EUR_TRY));
    setGoldRateRaw(String(rates.XAU_GRAM_TRY));
  }, [rates]);

  const showSavedFeedback = () => {
    setSavedToast(true);
    window.setTimeout(() => setSavedToast(false), 2000);
  };

  const handleSaveGeneral = (event: React.FormEvent) => {
    event.preventDefault();
    updateSettings({
      partner1Name,
      partner2Name,
      activePartner,
    });

    const parsedGoalAmount =
      targetCurrency === 'TRY'
        ? parseLocalizedAmountToKurus(targetAmountRaw)
        : parseLocalizedQuantity(targetAmountRaw);

    if (parsedGoalAmount !== null && weddingDate) {
      updateWeddingGoal({
        targetCurrency,
        targetAmount: parsedGoalAmount,
        weddingDate,
      });
    }

    const usd = parseLocalizedQuantity(usdRateRaw);
    const eur = parseLocalizedQuantity(eurRateRaw);
    const gold = parseLocalizedQuantity(goldRateRaw);
    if (usd && eur && gold) {
      updateRates({
        USD_TRY: usd,
        EUR_TRY: eur,
        XAU_GRAM_TRY: gold,
      });
    }

    showSavedFeedback();
  };

  const handleAddTemplate = (event: React.FormEvent) => {
    event.preventDefault();
    const amountKurus = parseLocalizedAmountToKurus(tplAmountRaw);
    if (amountKurus === null) {
      return;
    }

    addRecurringTemplate({
      title: tplTitle,
      type: tplType,
      category: tplCategory,
      amountKurus,
      paidBy: tplPaidBy,
    });

    setTplTitle('');
    setTplAmountRaw('');
  };

  const templateCategories =
    tplType === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-bold text-slate-900">{tr.settings.title}</h2>
        {savedToast && (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 text-emerald-800 px-3 py-1 text-xs font-bold">
            <Check className="h-3.5 w-3.5" />
            <span>{tr.settings.saveSettingsSuccess}</span>
          </span>
        )}
      </div>

      {/* General, Wedding Goal, and Manual Rates Form */}
      <form onSubmit={handleSaveGeneral} className="space-y-4">
        {/* Partners Section */}
        <section className="bg-white rounded-2xl p-4 shadow-xs border border-slate-200/80 space-y-3">
          <h3 className="text-sm font-bold text-slate-900">
            {tr.settings.partnersSection}
          </h3>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="partner-1-name"
                className="block text-xs font-semibold text-slate-600 mb-1"
              >
                {tr.settings.partner1Label}
              </label>
              <input
                id="partner-1-name"
                type="text"
                value={partner1Name}
                onChange={(e) => setPartner1Name(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-base text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="partner-2-name"
                className="block text-xs font-semibold text-slate-600 mb-1"
              >
                {tr.settings.partner2Label}
              </label>
              <input
                id="partner-2-name"
                type="text"
                value={partner2Name}
                onChange={(e) => setPartner2Name(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-base text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div>
            <span className="block text-xs font-semibold text-slate-600 mb-1.5">
              {tr.settings.activePartnerLabel}
            </span>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { id: 'partner_1', label: partner1Name || tr.partners.partner_1Default },
                  { id: 'partner_2', label: partner2Name || tr.partners.partner_2Default },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setActivePartner(opt.id)}
                  className={`min-h-[44px] rounded-xl border text-xs font-semibold px-3 truncate transition ${
                    activePartner === opt.id
                      ? 'border-teal-700 bg-teal-50 text-teal-800'
                      : 'border-slate-200 bg-white text-slate-700'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Wedding Goal Config */}
        <section className="bg-white rounded-2xl p-4 shadow-xs border border-slate-200/80 space-y-3">
          <h3 className="text-sm font-bold text-slate-900">
            {tr.settings.weddingSection}
          </h3>

          <div>
            <span className="block text-xs font-semibold text-slate-600 mb-1.5">
              {tr.settings.weddingTargetCurrencyLabel}
            </span>
            <div className="grid grid-cols-4 gap-1.5">
              {TARGET_CURRENCIES.map((cur) => (
                <button
                  key={cur}
                  type="button"
                  onClick={() => setTargetCurrency(cur)}
                  className={`min-h-[44px] rounded-xl border text-xs font-bold transition ${
                    targetCurrency === cur
                      ? 'border-amber-700 bg-amber-50 text-amber-900'
                      : 'border-slate-200 bg-white text-slate-700'
                  }`}
                >
                  {tr.assets[cur].short}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="wedding-target-amount"
                className="block text-xs font-semibold text-slate-600 mb-1"
              >
                {tr.settings.weddingTargetAmountLabel} ({tr.assets[targetCurrency].short})
              </label>
              <input
                id="wedding-target-amount"
                type="text"
                inputMode="decimal"
                value={targetAmountRaw}
                onChange={(e) => setTargetAmountRaw(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-base font-bold text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="wedding-date-input"
                className="block text-xs font-semibold text-slate-600 mb-1"
              >
                {tr.settings.weddingDateLabel}
              </label>
              <input
                id="wedding-date-input"
                type="date"
                value={weddingDate}
                onChange={(e) => setWeddingDate(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-base text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none"
              />
            </div>
          </div>
        </section>

        {/* Manual FX & Gold Rates */}
        <section className="bg-white rounded-2xl p-4 shadow-xs border border-slate-200/80 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                {tr.settings.ratesSection}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">{tr.settings.ratesNote}</p>
            </div>
            <span
              className={`shrink-0 text-[11px] font-semibold px-2.5 py-1 rounded-full ${
                rates.manualOverride
                  ? 'bg-amber-100 text-amber-800'
                  : 'bg-emerald-100 text-emerald-800'
              }`}
            >
              {rates.manualOverride
                ? tr.settings.manualOverrideActiveBadge
                : tr.settings.liveRatesActiveBadge}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label
                htmlFor="rate-gold"
                className="block text-[11px] font-semibold text-slate-600 mb-1"
              >
                {tr.settings.goldRateLabel}
              </label>
              <input
                id="rate-gold"
                type="text"
                inputMode="decimal"
                value={goldRateRaw}
                onChange={(e) => setGoldRateRaw(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-base font-bold text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="rate-usd"
                className="block text-[11px] font-semibold text-slate-600 mb-1"
              >
                {tr.settings.usdRateLabel}
              </label>
              <input
                id="rate-usd"
                type="text"
                inputMode="decimal"
                value={usdRateRaw}
                onChange={(e) => setUsdRateRaw(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-base font-bold text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="rate-eur"
                className="block text-[11px] font-semibold text-slate-600 mb-1"
              >
                {tr.settings.eurRateLabel}
              </label>
              <input
                id="rate-eur"
                type="text"
                inputMode="decimal"
                value={eurRateRaw}
                onChange={(e) => setEurRateRaw(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-base font-bold text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <button
            type="button"
            disabled={isRefreshingRates}
            onClick={() => void refreshLiveRates({ force: true })}
            className="w-full min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 text-xs font-bold text-amber-900 hover:bg-amber-100 disabled:opacity-50 transition"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${isRefreshingRates ? 'animate-spin' : ''}`}
            />
            <span>{tr.settings.fetchLiveRatesButton}</span>
          </button>
        </section>

        <button
          type="submit"
          className="w-full min-h-[48px] rounded-2xl bg-teal-700 text-white text-sm font-bold shadow-sm hover:bg-teal-800 active:scale-[0.99] transition"
        >
          {tr.settings.saveButton}
        </button>
      </form>

      {/* Recurring Fixed Templates Section */}
      <section className="bg-white rounded-2xl p-4 shadow-xs border border-slate-200/80 space-y-3">
        <div>
          <h3 className="text-sm font-bold text-slate-900">
            {tr.settings.recurringSection}
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            {tr.settings.recurringDescription}
          </p>
        </div>

        <form onSubmit={handleAddTemplate} className="space-y-2.5 pt-1">
          <div className="grid grid-cols-2 gap-1.5 bg-slate-100 p-1 rounded-xl">
            {(['expense', 'income'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => {
                  setTplType(t);
                  setTplCategory(t === 'income' ? 'salary' : 'rent');
                }}
                className={`min-h-[40px] rounded-lg text-xs font-semibold transition ${
                  tplType === t
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600'
                }`}
              >
                {tr.quickAdd.modes[t]}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              placeholder={tr.settings.recurringTitlePlaceholder}
              value={tplTitle}
              onChange={(e) => setTplTitle(e.target.value)}
              className="min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-base text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none"
            />
            <input
              type="text"
              inputMode="decimal"
              placeholder={tr.quickAdd.amountPlaceholder}
              value={tplAmountRaw}
              onChange={(e) => setTplAmountRaw(e.target.value)}
              className="min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-base font-bold text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <select
              aria-label={tr.quickAdd.categoryLabel}
              value={tplCategory}
              onChange={(e) => setTplCategory(e.target.value as TransactionCategory)}
              className="min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-base text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none"
            >
              {templateCategories.map((c) => (
                <option key={c.id} value={c.id}>
                  {tr.categories[c.id]}
                </option>
              ))}
            </select>

            <select
              aria-label={tr.quickAdd.paidByLabel}
              value={tplPaidBy}
              onChange={(e) => setTplPaidBy(e.target.value as PaidBy)}
              className="min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-base text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none"
            >
              <option value="shared">{tr.partners.shared}</option>
              <option value="partner_1">{settings.partner1Name}</option>
              <option value="partner_2">{settings.partner2Name}</option>
            </select>
          </div>

          <button
            type="submit"
            className="w-full min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 transition"
          >
            <Plus className="h-4 w-4" />
            <span>{tr.settings.recurringAddButton}</span>
          </button>
        </form>

        {recurringTemplates.length === 0 ? (
          <p className="text-xs text-slate-500 text-center py-2">
            {tr.settings.recurringEmpty}
          </p>
        ) : (
          <ul className="divide-y divide-slate-100 pt-2">
            {recurringTemplates.map((tpl) => (
              <li
                key={tpl.id}
                className="py-2.5 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 truncate">
                    {tpl.title}
                  </p>
                  <p className="text-xs text-slate-500 truncate">
                    {tr.categories[tpl.category]} • {getPaidByLabel(tpl.paidBy, settings)}
                  </p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <span
                    className={`text-sm font-bold ${
                      tpl.type === 'income' ? 'text-emerald-700' : 'text-slate-900'
                    }`}
                  >
                    {tpl.type === 'income'
                      ? formatKurusTRY(tpl.amountKurus, { showSign: true })
                      : formatKurusTRY(-tpl.amountKurus)}
                  </span>
                  <button
                    type="button"
                    onClick={() => deleteRecurringTemplate(tpl.id)}
                    aria-label={tr.settings.deleteTemplateAria}
                    className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* CSV Data Backup */}
      <section className="bg-white rounded-2xl p-4 shadow-xs border border-slate-200/80 space-y-3">
        <div>
          <h3 className="text-sm font-bold text-slate-900">
            {tr.settings.exportSection}
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            {tr.settings.exportDescription}
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => {
              const csv = buildTransactionsCsv(transactions, settings);
              downloadCsvFile(`ozfamily-islemler-${getTodayIsoDate()}.csv`, csv);
            }}
            className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-slate-800 hover:bg-slate-100 transition"
          >
            <Download className="h-4 w-4" />
            <span>{tr.settings.exportTransactionsButton}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              const csv = buildSavingsCsv(savings, settings);
              downloadCsvFile(`ozfamily-birikimler-${getTodayIsoDate()}.csv`, csv);
            }}
            className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-slate-800 hover:bg-slate-100 transition"
          >
            <Download className="h-4 w-4" />
            <span>{tr.settings.exportSavingsButton}</span>
          </button>
        </div>
      </section>

      {user && (
        <section className="bg-white rounded-2xl p-4 shadow-xs border border-slate-200/80 space-y-3">
          <h3 className="text-sm font-bold text-slate-900">
            {tr.settings.accountSection}
          </h3>
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs text-slate-500">{tr.settings.signedInAs}</p>
              <p className="text-sm font-bold text-slate-900 truncate">
                {user.displayName ??
                  (user.partnerRole === 'partner_1'
                    ? settings.partner1Name
                    : settings.partner2Name)}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void signOutUser()}
              className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 text-xs font-bold text-rose-700 hover:bg-rose-100 transition shrink-0"
            >
              <LogOut className="h-4 w-4" />
              <span>{tr.settings.signOutButton}</span>
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
