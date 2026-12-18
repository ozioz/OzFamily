'use client';

import { useState } from 'react';
import { Calendar, Coins, Gem, Pencil, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { tr } from '@/i18n';
import { getPaidByLabel } from '@/lib/categories';
import {
  calculateMonthlyWeddingContribution,
  calculateWeddingGoalSummary,
  formatAssetAmount,
  formatKurusTRY,
  getCurrentBillingMonth,
  getTodayIsoDate,
  parseLocalizedQuantity,
} from '@/lib/finance';
import { useBudget } from '@/lib/store';
import type { AssetType, PaidBy, SavingEntryDoc } from '@/types/budget';

const ASSET_ORDER: readonly AssetType[] = ['XAU_GRAM', 'USD', 'EUR', 'TRY'];

export function WeddingView() {
  const {
    weddingGoal,
    savings,
    rates,
    settings,
    isRefreshingRates,
    refreshLiveRates,
    addSavingEntry,
    updateSavingEntry,
    deleteSavingEntry,
  } = useBudget();

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingSavingId, setEditingSavingId] = useState<string | null>(null);
  const [editingOriginalDate, setEditingOriginalDate] = useState<string | null>(null);
  const [entryType, setEntryType] = useState<'deposit' | 'withdrawal'>('deposit');
  const [assetType, setAssetType] = useState<AssetType>('XAU_GRAM');
  const [quantityRaw, setQuantityRaw] = useState('');
  const [owner, setOwner] = useState<PaidBy>('shared');
  const [location, setLocation] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [rateRefreshNotice, setRateRefreshNotice] = useState<string | null>(null);

  const summary = calculateWeddingGoalSummary(weddingGoal, savings, rates);
  const thisMonthContributionKurus = calculateMonthlyWeddingContribution(
    savings,
    getCurrentBillingMonth(),
    rates
  );

  const rateSourceLabel =
    rates.source === 'live'
      ? tr.wedding.rateSourceLive
      : rates.source === 'cache'
        ? tr.wedding.rateSourceCache
        : tr.wedding.rateSourceManual;

  const formattedRateTime =
    rates.updatedAt > 0
      ? new Intl.DateTimeFormat('tr-TR', {
          hour: '2-digit',
          minute: '2-digit',
        }).format(new Date(rates.updatedAt))
      : null;

  const handleManualRateRefresh = async () => {
    setRateRefreshNotice(null);
    const ok = await refreshLiveRates({ force: true });
    if (!ok) {
      setRateRefreshNotice(tr.wedding.rateRefreshFailed);
    }
  };

  const resetSavingForm = () => {
    setEditingSavingId(null);
    setEditingOriginalDate(null);
    setEntryType('deposit');
    setAssetType('XAU_GRAM');
    setQuantityRaw('');
    setOwner('shared');
    setLocation('');
    setErrorMessage(null);
    setIsFormOpen(false);
  };

  const handleStartEditSaving = (entry: SavingEntryDoc) => {
    setEditingSavingId(entry.id);
    setEditingOriginalDate(entry.date);
    setEntryType(entry.entryType);
    setAssetType(entry.assetType);
    setQuantityRaw(String(entry.quantity).replace('.', ','));
    setOwner(entry.owner);
    setLocation(entry.location ?? '');
    setErrorMessage(null);
    setIsFormOpen(true);
  };

  const handleAddSaving = (event: React.FormEvent) => {
    event.preventDefault();
    const quantity = parseLocalizedQuantity(quantityRaw);
    if (quantity === null) {
      setErrorMessage(tr.wedding.errors.invalidQuantity);
      return;
    }

    if (editingSavingId) {
      updateSavingEntry(editingSavingId, {
        assetType,
        quantity,
        entryType,
        owner,
        location,
        date: editingOriginalDate ?? getTodayIsoDate(),
      });
    } else {
      addSavingEntry({
        assetType,
        quantity,
        entryType,
        owner,
        location,
        date: getTodayIsoDate(),
      });
    }

    resetSavingForm();
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base font-bold text-slate-900">{tr.wedding.title}</h2>
        <div className="flex items-center gap-1.5">
          <div className="text-right">
            <span className="inline-block text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800">
              {rateSourceLabel}
            </span>
            {formattedRateTime && (
              <p className="text-[10px] text-slate-500 mt-0.5">
                {tr.wedding.lastUpdatedLabel.replace('{time}', formattedRateTime)}
              </p>
            )}
          </div>
          <button
            type="button"
            disabled={isRefreshingRates}
            onClick={() => void handleManualRateRefresh()}
            aria-label={tr.wedding.refreshRatesAria}
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 active:scale-95 disabled:opacity-50 transition"
          >
            <RefreshCw
              className={`h-4 w-4 ${isRefreshingRates ? 'animate-spin' : ''}`}
            />
          </button>
        </div>
      </div>

      {rateRefreshNotice && (
        <p className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-xs font-medium text-amber-900">
          {rateRefreshNotice}
        </p>
      )}

      {/* Wedding Goal Hero Card */}
      <section className="bg-gradient-to-br from-amber-50 via-white to-orange-50 rounded-2xl p-5 border border-amber-200/90 shadow-xs space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-amber-800">
              {tr.wedding.targetLabel}
            </p>
            <p className="text-2xl font-extrabold text-slate-900 mt-0.5">
              {summary.targetCurrency === 'TRY'
                ? formatKurusTRY(summary.targetTryKurus)
                : formatAssetAmount(summary.targetAmount, summary.targetCurrency)}
            </p>
            {summary.targetCurrency !== 'TRY' && (
              <p className="text-xs text-slate-500">
                ≈ {formatKurusTRY(summary.targetTryKurus)}
              </p>
            )}
          </div>

          <span className="inline-flex items-center gap-1 rounded-full bg-white border border-amber-200 px-3 py-1 text-xs font-bold text-amber-900">
            <Calendar className="h-3.5 w-3.5" />
            <span>
              {summary.isDatePassed
                ? tr.wedding.datePassedBadge
                : tr.wedding.monthsLeftBadge.replace(
                    '{months}',
                    String(summary.remainingMonths)
                  )}
            </span>
          </span>
        </div>

        {/* Progress Bar */}
        <div>
          <div className="flex items-center justify-between text-xs font-semibold mb-1.5">
            <span className="text-slate-700">
              {tr.wedding.savedLabel}: {formatKurusTRY(summary.totalSavedTryKurus)}
            </span>
            <span className="text-amber-800">%{summary.progressPercent}</span>
          </div>
          <div className="h-3 w-full rounded-full bg-amber-100 overflow-hidden">
            <div
              className="h-full rounded-full bg-amber-600 transition-all duration-300"
              style={{ width: `${summary.progressPercent}%` }}
            />
          </div>
          {!summary.isGoalReached && (
            <p className="text-xs text-slate-500 mt-1.5">
              {tr.wedding.remainingLabel}: {formatKurusTRY(summary.remainingTryKurus)}
            </p>
          )}
        </div>

        {/* Minimum Monthly Saving Callout */}
        <div className="rounded-xl bg-amber-600 text-white p-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Gem className="h-5 w-5 shrink-0" />
            <span className="text-xs font-medium leading-snug">
              {summary.isGoalReached
                ? tr.wedding.goalReachedTitle
                : tr.wedding.minimumMonthlyTitle}
            </span>
          </div>
          {!summary.isGoalReached && (
            <div className="text-right shrink-0">
              <p className="text-base font-extrabold">
                {formatKurusTRY(summary.monthlyMinimumRequiredKurus)}
              </p>
              {summary.targetCurrency !== 'TRY' && (
                <p className="text-[11px] text-amber-100">
                  ≈{' '}
                  {formatAssetAmount(
                    summary.monthlyMinimumInTargetCurrency,
                    summary.targetCurrency
                  )}
                </p>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between text-xs rounded-xl bg-white/80 border border-amber-200/60 px-3 py-2">
          <span className="text-slate-600 font-medium">
            {tr.wedding.thisMonthContributionLabel}
          </span>
          <span
            className={`font-bold ${
              thisMonthContributionKurus >= 0 ? 'text-emerald-700' : 'text-rose-600'
            }`}
          >
            {formatKurusTRY(thisMonthContributionKurus, { showSign: true })}
          </span>
        </div>
      </section>

      {/* Portfolio Asset Breakdown */}
      <section className="space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900">{tr.wedding.portfolioTitle}</h3>
          <button
            type="button"
            onClick={() => {
              if (isFormOpen) {
                resetSavingForm();
              } else {
                setIsFormOpen(true);
              }
            }}
            className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl bg-teal-700 text-white px-3.5 text-xs font-bold shadow-xs hover:bg-teal-800 active:scale-95 transition"
          >
            <Plus className="h-4 w-4" />
            <span>{tr.wedding.addSavingButton}</span>
          </button>
        </div>

        {isFormOpen && (
          <form
            onSubmit={handleAddSaving}
            className="bg-white rounded-2xl p-4 border border-teal-200 shadow-sm space-y-3"
          >
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-bold text-slate-900">
                {editingSavingId ? tr.wedding.editFormTitle : tr.wedding.formTitle}
              </h4>
              <div className="grid grid-cols-2 gap-1 bg-slate-100 p-1 rounded-xl">
                {(['deposit', 'withdrawal'] as const).map((kind) => (
                  <button
                    key={kind}
                    type="button"
                    onClick={() => setEntryType(kind)}
                    className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold transition ${
                      entryType === kind
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600'
                    }`}
                  >
                    {kind === 'deposit' ? tr.wedding.deposit : tr.wedding.withdrawal}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="block text-xs font-semibold text-slate-600 mb-1.5">
                {tr.wedding.assetLabel}
              </span>
              <div className="grid grid-cols-4 gap-1.5">
                {ASSET_ORDER.map((asset) => (
                  <button
                    key={asset}
                    type="button"
                    onClick={() => setAssetType(asset)}
                    className={`min-h-[44px] rounded-xl border text-xs font-bold transition ${
                      assetType === asset
                        ? 'border-amber-700 bg-amber-50 text-amber-900'
                        : 'border-slate-200 bg-white text-slate-700'
                    }`}
                  >
                    {tr.assets[asset].short}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="saving-quantity"
                  className="block text-xs font-semibold text-slate-600 mb-1"
                >
                  {tr.wedding.quantityLabel} ({tr.assets[assetType].short})
                </label>
                <input
                  id="saving-quantity"
                  type="text"
                  inputMode="decimal"
                  enterKeyHint="done"
                  placeholder={tr.wedding.quantityPlaceholder}
                  value={quantityRaw}
                  onChange={(e) => {
                    setQuantityRaw(e.target.value);
                    setErrorMessage(null);
                  }}
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-base font-bold text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="saving-location"
                  className="block text-xs font-semibold text-slate-600 mb-1"
                >
                  {tr.wedding.locationLabel}
                </label>
                <input
                  id="saving-location"
                  type="text"
                  placeholder={tr.wedding.locationPlaceholder}
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-base text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div>
              <span className="block text-xs font-semibold text-slate-600 mb-1.5">
                {tr.wedding.ownerLabel}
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
                    onClick={() => setOwner(chip.id)}
                    className={`min-h-[44px] rounded-xl border text-xs font-semibold truncate px-2 transition ${
                      owner === chip.id
                        ? 'border-teal-700 bg-teal-700 text-white'
                        : 'border-slate-200 bg-white text-slate-700'
                    }`}
                  >
                    {chip.label}
                  </button>
                ))}
              </div>
            </div>

            {errorMessage && (
              <p role="alert" className="text-xs font-semibold text-rose-600">
                {errorMessage}
              </p>
            )}

            <div className="flex gap-2">
              {editingSavingId && (
                <button
                  type="button"
                  onClick={resetSavingForm}
                  className="min-h-[48px] px-4 rounded-xl border border-slate-200 text-sm font-bold text-slate-600 hover:bg-slate-50 transition"
                >
                  {tr.wedding.cancelEditButton}
                </button>
              )}
              <button
                type="submit"
                className="flex-1 min-h-[48px] rounded-xl bg-teal-700 text-white text-sm font-bold hover:bg-teal-800 transition"
              >
                {editingSavingId
                  ? tr.wedding.updateEntryButton
                  : tr.wedding.saveEntryButton}
              </button>
            </div>
          </form>
        )}

        <div className="grid grid-cols-2 gap-2.5">
          {ASSET_ORDER.map((asset) => {
            const holding = summary.holdings[asset];
            return (
              <div
                key={asset}
                className="bg-white rounded-2xl p-3.5 shadow-xs border border-slate-200/80"
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs font-semibold text-slate-500">
                    {tr.assets[asset].label}
                  </span>
                  <Coins className="h-3.5 w-3.5 text-amber-600 shrink-0" />
                </div>
                <p className="text-base font-extrabold text-slate-900 mt-1 truncate">
                  {formatAssetAmount(holding.netQuantity, asset)}
                </p>
                <p className="text-xs font-medium text-slate-500 mt-0.5 truncate">
                  {asset === 'TRY'
                    ? formatKurusTRY(holding.tryValueKurus)
                    : `≈ ${formatKurusTRY(holding.tryValueKurus)}`}
                </p>
                {asset !== 'TRY' && (
                  <p className="text-[11px] text-slate-400 mt-0.5 truncate">
                    {tr.wedding.unitRatePrefix
                      .replace('{short}', tr.assets[asset].short)
                      .replace(
                        '{price}',
                        formatKurusTRY(Math.round(holding.unitTryPrice * 100), {
                          hideDecimalsIfWhole: false,
                        })
                      )}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Savings History */}
      <section className="bg-white rounded-2xl p-4 shadow-xs border border-slate-200/80">
        <h3 className="text-sm font-bold text-slate-900 mb-3">
          {tr.wedding.recentEntriesTitle}
        </h3>

        {savings.length === 0 ? (
          <p className="text-sm text-slate-500 py-4 text-center">
            {tr.wedding.emptyEntries}
          </p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {savings.map((entry) => (
              <li
                key={entry.id}
                className="py-2.5 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 truncate">
                    {entry.entryType === 'deposit' ? '+' : '-'}{' '}
                    {formatAssetAmount(entry.quantity, entry.assetType)}
                  </p>
                  <p className="text-xs text-slate-500 truncate">
                    {entry.date} • {getPaidByLabel(entry.owner, settings)}
                    {entry.location ? ` • ${entry.location}` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-0.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleStartEditSaving(entry)}
                    aria-label={tr.wedding.editEntryAria}
                    className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-slate-400 hover:text-teal-700 hover:bg-teal-50 transition"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteSavingEntry(entry.id)}
                    aria-label={tr.wedding.deleteEntryAria}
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
    </div>
  );
}
