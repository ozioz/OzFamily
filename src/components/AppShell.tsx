'use client';

import { useState } from 'react';
import Image from 'next/image';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Gem,
  LayoutDashboard,
  ListOrdered,
  Plus,
  Settings,
  X,
} from 'lucide-react';
import { tr } from '@/i18n';
import { addMonths, formatBillingMonthLabel } from '@/lib/finance';
import { useBudget } from '@/lib/store';
import { DashboardView } from '@/components/DashboardView';
import { QuickAddSheet } from '@/components/QuickAddSheet';
import { SettingsView } from '@/components/SettingsView';
import { TransactionsView } from '@/components/TransactionsView';
import { WeddingView } from '@/components/WeddingView';

export type ActiveTab = 'dashboard' | 'transactions' | 'wedding' | 'settings';

export function AppShell() {
  const { selectedMonth, setSelectedMonth, syncStatus, syncError, clearSyncError } =
    useBudget();
  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');
  const [isQuickAddOpen, setIsQuickAddOpen] = useState(false);

  const showMonthNav = activeTab === 'dashboard' || activeTab === 'transactions';

  const syncDotClass =
    syncStatus === 'synced'
      ? 'bg-emerald-500'
      : syncStatus === 'syncing'
        ? 'bg-amber-500 animate-pulse'
        : syncStatus === 'offline'
          ? 'bg-rose-500'
          : 'bg-slate-400';

  return (
    <div className="min-h-[100dvh] flex flex-col max-w-lg mx-auto bg-[#F8F7F4] relative">
      {/* Top Sticky Header */}
      <header className="sticky top-0 z-20 bg-[#F8F7F4]/95 backdrop-blur-md border-b border-slate-200/70 safe-top px-4 pb-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <Image
              src="/logo.png?v=2"
              alt={tr.app.name}
              width={36}
              height={36}
              priority
              unoptimized
              className="h-9 w-9 rounded-xl object-cover ring-2 ring-teal-700/20 shadow-xs shrink-0"
            />
            <div className="min-w-0">
              <h1 className="text-base font-bold tracking-tight text-slate-900 truncate">
                {tr.app.name}
              </h1>
              <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                <span className={`h-2 w-2 rounded-full ${syncDotClass}`} aria-hidden="true" />
                <span>{tr.sync[syncStatus]}</span>
              </div>
            </div>
          </div>

          {showMonthNav && (
            <div className="flex items-center bg-white rounded-full border border-slate-200 shadow-xs px-1 py-0.5">
              <button
                type="button"
                onClick={() => setSelectedMonth(addMonths(selectedMonth, -1))}
                aria-label={tr.nav.prevMonthAria}
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-full text-slate-600 hover:bg-slate-100 active:scale-95 transition"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="text-xs font-semibold text-slate-800 px-1.5 min-w-[96px] text-center">
                {formatBillingMonthLabel(selectedMonth)}
              </span>
              <button
                type="button"
                onClick={() => setSelectedMonth(addMonths(selectedMonth, 1))}
                aria-label={tr.nav.nextMonthAria}
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-full text-slate-600 hover:bg-slate-100 active:scale-95 transition"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 px-4 pt-4 pb-28">
        {syncError && (
          <div
            role="alert"
            className="mb-4 rounded-2xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 flex items-start justify-between gap-2 text-xs text-rose-800"
          >
            <div className="flex items-start gap-2 pt-0.5">
              <AlertCircle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
              <span className="font-medium leading-snug">{syncError}</span>
            </div>
            <button
              type="button"
              onClick={clearSyncError}
              aria-label={tr.errors.dismissAria}
              className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg text-rose-600 hover:bg-rose-100 shrink-0"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}
        {activeTab === 'dashboard' && <DashboardView onNavigate={setActiveTab} />}
        {activeTab === 'transactions' && <TransactionsView />}
        {activeTab === 'wedding' && <WeddingView />}
        {activeTab === 'settings' && <SettingsView />}
      </main>

      {/* Bottom Sticky Navigation Bar with Center FAB */}
      <nav
        aria-label={tr.app.name}
        className="fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200 safe-bottom"
      >
        <div className="max-w-lg mx-auto grid grid-cols-5 items-center px-2 pt-1.5">
          <NavTabButton
            active={activeTab === 'dashboard'}
            onClick={() => setActiveTab('dashboard')}
            icon={<LayoutDashboard className="h-5 w-5" />}
            label={tr.nav.dashboard}
          />
          <NavTabButton
            active={activeTab === 'transactions'}
            onClick={() => setActiveTab('transactions')}
            icon={<ListOrdered className="h-5 w-5" />}
            label={tr.nav.transactions}
          />

          <div className="flex justify-center -mt-6">
            <button
              type="button"
              onClick={() => setIsQuickAddOpen(true)}
              aria-label={tr.nav.quickAddAria}
              className="h-14 w-14 rounded-full bg-teal-700 text-white shadow-lg shadow-teal-700/30 flex items-center justify-center hover:bg-teal-800 active:scale-95 transition border-4 border-[#F8F7F4]"
            >
              <Plus className="h-7 w-7 stroke-[2.5]" />
            </button>
          </div>

          <NavTabButton
            active={activeTab === 'wedding'}
            onClick={() => setActiveTab('wedding')}
            icon={<Gem className="h-5 w-5" />}
            label={tr.nav.wedding}
          />
          <NavTabButton
            active={activeTab === 'settings'}
            onClick={() => setActiveTab('settings')}
            icon={<Settings className="h-5 w-5" />}
            label={tr.nav.settings}
          />
        </div>
      </nav>

      {/* Quick Add Modal Sheet */}
      <QuickAddSheet
        isOpen={isQuickAddOpen}
        onClose={() => setIsQuickAddOpen(false)}
      />
    </div>
  );
}

function NavTabButton({
  active,
  onClick,
  icon,
  label,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 rounded-xl transition ${
        active ? 'text-teal-700 font-semibold' : 'text-slate-500 hover:text-slate-700'
      }`}
    >
      {icon}
      <span className="text-[11px] leading-tight">{label}</span>
    </button>
  );
}
