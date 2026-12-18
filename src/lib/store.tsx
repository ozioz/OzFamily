'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import { tr } from '@/i18n';
import { useAuth } from '@/lib/auth-context';
import {
  addMonths,
  buildInstallmentTransactions,
  getCurrentBillingMonth,
  getTodayIsoDate,
} from '@/lib/finance';
import { getFirebaseDb, stripUndefined } from '@/lib/firebase';
import { isRatesFresh, isValidRates } from '@/lib/rates';
import type {
  AssetType,
  ExpenseNature,
  FamilySettings,
  InstallmentPlanDoc,
  MarketRates,
  PaidBy,
  PartnerRole,
  RecurringTemplateDoc,
  SavingEntryDoc,
  SyncStatus,
  TransactionCategory,
  TransactionDoc,
  TransactionType,
  WeddingGoalDoc,
} from '@/types/budget';

const LOCAL_STORAGE_KEY = 'ozfamily_budget_v1';
const DEVICE_PARTNER_KEY = 'ozfamily_active_partner_v1';

interface PersistedBudgetState {
  transactions: TransactionDoc[];
  installments: InstallmentPlanDoc[];
  recurringTemplates: RecurringTemplateDoc[];
  weddingGoal: WeddingGoalDoc;
  savings: SavingEntryDoc[];
  rates: MarketRates;
  settings: FamilySettings;
}

export interface AddTransactionInput {
  type: TransactionType;
  nature: ExpenseNature;
  category: TransactionCategory;
  title: string;
  amountKurus: number;
  paidBy: PaidBy;
  billingMonth: string;
  date: string;
  note?: string;
}

export interface AddInstallmentInput {
  title: string;
  category: TransactionCategory;
  totalAmountKurus: number;
  installmentCount: number;
  startMonth: string;
  purchaseDate: string;
  paidBy: PaidBy;
  note?: string;
}

export interface AddRecurringTemplateInput {
  title: string;
  type: TransactionType;
  category: TransactionCategory;
  amountKurus: number;
  paidBy: PaidBy;
}

export interface AddSavingEntryInput {
  assetType: AssetType;
  quantity: number;
  entryType: 'deposit' | 'withdrawal';
  owner: PaidBy;
  location?: string;
  date: string;
  note?: string;
}

export interface BudgetContextValue {
  transactions: TransactionDoc[];
  installments: InstallmentPlanDoc[];
  recurringTemplates: RecurringTemplateDoc[];
  weddingGoal: WeddingGoalDoc;
  savings: SavingEntryDoc[];
  rates: MarketRates;
  settings: FamilySettings;
  selectedMonth: string;
  syncStatus: SyncStatus;
  syncError: string | null;
  isHydrated: boolean;
  isRefreshingRates: boolean;
  clearSyncError: () => void;
  refreshLiveRates: (options?: { force?: boolean }) => Promise<boolean>;
  setSelectedMonth: (month: string) => void;
  addTransaction: (input: AddTransactionInput) => void;
  updateTransaction: (txId: string, input: AddTransactionInput) => void;
  deleteTransaction: (txId: string) => void;
  addInstallmentPlan: (input: AddInstallmentInput) => void;
  deleteInstallmentPlan: (planId: string) => void;
  addRecurringTemplate: (input: AddRecurringTemplateInput) => void;
  deleteRecurringTemplate: (templateId: string) => void;
  applyRecurringTemplatesToMonth: (billingMonth: string) => number;
  addSavingEntry: (input: AddSavingEntryInput) => void;
  updateSavingEntry: (savingId: string, input: AddSavingEntryInput) => void;
  deleteSavingEntry: (savingId: string) => void;
  updateWeddingGoal: (
    patch: Pick<WeddingGoalDoc, 'targetAmount' | 'targetCurrency' | 'weddingDate'>
  ) => void;
  updateRates: (rates: Pick<MarketRates, 'USD_TRY' | 'EUR_TRY' | 'XAU_GRAM_TRY'>) => void;
  updateSettings: (settings: FamilySettings) => void;
}

function generateId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 12)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function createInitialState(defaultPartner: PartnerRole = 'partner_1'): PersistedBudgetState {
  const currentMonth = getCurrentBillingMonth();
  const oneYearLaterMonth = addMonths(currentMonth, 12);

  return {
    transactions: [],
    installments: [],
    recurringTemplates: [],
    weddingGoal: {
      targetAmount: 100000000,
      targetCurrency: 'TRY',
      weddingDate: `${oneYearLaterMonth}-15`,
      updatedBy: 'system',
      updatedAt: Date.now(),
    },
    savings: [],
    rates: {
      USD_TRY: 35.5,
      EUR_TRY: 38.2,
      XAU_GRAM_TRY: 3100,
      updatedAt: 0,
      source: 'cache',
      manualOverride: false,
    },
    settings: {
      partner1Name: tr.partners.partner_1Default,
      partner2Name: tr.partners.partner_2Default,
      activePartner: defaultPartner,
    },
  };
}

function readDevicePartner(fallback: PartnerRole): PartnerRole {
  if (typeof window === 'undefined') {
    return fallback;
  }
  try {
    const val = window.localStorage.getItem(DEVICE_PARTNER_KEY);
    if (val === 'partner_1' || val === 'partner_2') {
      return val;
    }
  } catch {
    // Ignore storage access errors
  }
  return fallback;
}

function writeDevicePartner(partner: PartnerRole): void {
  if (typeof window === 'undefined') {
    return;
  }
  try {
    window.localStorage.setItem(DEVICE_PARTNER_KEY, partner);
  } catch {
    // Ignore storage access errors
  }
}

function loadFromLocalStorage(): PersistedBudgetState | null {
  if (typeof window === 'undefined') {
    return null;
  }
  try {
    const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as Partial<PersistedBudgetState>;
    const fallback = createInitialState();

    return {
      transactions: Array.isArray(parsed.transactions) ? parsed.transactions : fallback.transactions,
      installments: Array.isArray(parsed.installments) ? parsed.installments : fallback.installments,
      recurringTemplates: Array.isArray(parsed.recurringTemplates)
        ? parsed.recurringTemplates
        : fallback.recurringTemplates,
      weddingGoal: parsed.weddingGoal ?? fallback.weddingGoal,
      savings: Array.isArray(parsed.savings) ? parsed.savings : fallback.savings,
      rates: parsed.rates ?? fallback.rates,
      settings: parsed.settings ?? fallback.settings,
    };
  } catch {
    return null;
  }
}

function mapFirestoreError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code: unknown }).code)
      : '';

  if (code === 'permission-denied') {
    return tr.errors.syncReadPermissionDenied;
  }
  return tr.errors.syncWriteFailed;
}

const BudgetContext = createContext<BudgetContextValue | null>(null);

export function BudgetProvider({ children }: { children: ReactNode }) {
  const { status: authStatus, user } = useAuth();
  const isRemoteMode = authStatus === 'authenticated' && user !== null;
  const userUid = user?.uid ?? 'local';
  const defaultPartner: PartnerRole = user?.partnerRole ?? 'partner_1';

  const [state, setState] = useState<PersistedBudgetState>(() =>
    createInitialState(defaultPartner)
  );
  const stateRef = useRef(state);
  stateRef.current = state;

  const [selectedMonth, setSelectedMonth] = useState<string>(() => getCurrentBillingMonth());
  const [isHydrated, setIsHydrated] = useState(false);
  const [isOnline, setIsOnline] = useState(true);
  const [hasPendingWrites, setHasPendingWrites] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [isRefreshingRates, setIsRefreshingRates] = useState(false);

  const clearSyncError = useCallback(() => setSyncError(null), []);

  // Track browser network connectivity
  useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }
    setIsOnline(window.navigator.onLine);
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Local fallback mode when Firebase is not authenticated/configured
  useEffect(() => {
    if (isRemoteMode) {
      return;
    }
    const stored = loadFromLocalStorage();
    if (stored) {
      setState(stored);
    }
    setIsHydrated(true);
  }, [isRemoteMode]);

  useEffect(() => {
    if (isRemoteMode || !isHydrated || typeof window === 'undefined') {
      return;
    }
    try {
      window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors in private browsing mode
    }
  }, [state, isHydrated, isRemoteMode]);

  // Real-time Firestore listeners in authenticated mode
  useEffect(() => {
    if (!isRemoteMode) {
      return;
    }
    const db = getFirebaseDb();
    if (!db) {
      return;
    }

    setSyncError(null);
    const devicePartner = readDevicePartner(defaultPartner);
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        activePartner: devicePartner,
      },
    }));

    const pendingFlags = new Map<string, boolean>();
    const updatePending = (key: string, pending: boolean) => {
      pendingFlags.set(key, pending);
      setHasPendingWrites(Array.from(pendingFlags.values()).some(Boolean));
    };

    const handleSnapshotError = (err: unknown) => {
      setSyncError(mapFirestoreError(err));
    };

    const unsubTransactions = onSnapshot(
      collection(db, 'transactions'),
      { includeMetadataChanges: true },
      (snapshot) => {
        updatePending('transactions', snapshot.metadata.hasPendingWrites);
        const docs = snapshot.docs.map((d) => ({
          ...(d.data() as Omit<TransactionDoc, 'id'>),
          id: d.id,
        }));
        setState((prev) => ({ ...prev, transactions: docs }));
        setIsHydrated(true);
      },
      handleSnapshotError
    );

    const unsubInstallments = onSnapshot(
      collection(db, 'installments'),
      { includeMetadataChanges: true },
      (snapshot) => {
        updatePending('installments', snapshot.metadata.hasPendingWrites);
        const docs = snapshot.docs.map((d) => ({
          ...(d.data() as Omit<InstallmentPlanDoc, 'id'>),
          id: d.id,
        }));
        setState((prev) => ({ ...prev, installments: docs }));
      },
      handleSnapshotError
    );

    const unsubRecurring = onSnapshot(
      collection(db, 'recurring_templates'),
      { includeMetadataChanges: true },
      (snapshot) => {
        updatePending('recurring', snapshot.metadata.hasPendingWrites);
        const docs = snapshot.docs.map((d) => ({
          ...(d.data() as Omit<RecurringTemplateDoc, 'id'>),
          id: d.id,
        }));
        setState((prev) => ({ ...prev, recurringTemplates: docs }));
      },
      handleSnapshotError
    );

    const unsubSavings = onSnapshot(
      collection(db, 'savings'),
      { includeMetadataChanges: true },
      (snapshot) => {
        updatePending('savings', snapshot.metadata.hasPendingWrites);
        const docs = snapshot.docs.map((d) => ({
          ...(d.data() as Omit<SavingEntryDoc, 'id'>),
          id: d.id,
        }));
        setState((prev) => ({ ...prev, savings: docs }));
      },
      handleSnapshotError
    );

    const unsubWeddingGoal = onSnapshot(
      doc(db, 'wedding_goal', 'current'),
      { includeMetadataChanges: true },
      (snapshot) => {
        updatePending('wedding_goal', snapshot.metadata.hasPendingWrites);
        if (snapshot.exists()) {
          const data = snapshot.data() as WeddingGoalDoc;
          setState((prev) => ({ ...prev, weddingGoal: data }));
        }
      },
      handleSnapshotError
    );

    const unsubFamilySettings = onSnapshot(
      doc(db, 'family_settings', 'current'),
      { includeMetadataChanges: true },
      (snapshot) => {
        updatePending('family_settings', snapshot.metadata.hasPendingWrites);
        if (snapshot.exists()) {
          const data = snapshot.data() as Partial<FamilySettings>;
          setState((prev) => ({
            ...prev,
            settings: {
              partner1Name: data.partner1Name ?? prev.settings.partner1Name,
              partner2Name: data.partner2Name ?? prev.settings.partner2Name,
              activePartner: readDevicePartner(defaultPartner),
            },
          }));
        }
      },
      handleSnapshotError
    );

    const unsubMarketRates = onSnapshot(
      doc(db, 'market_rates', 'latest'),
      { includeMetadataChanges: true },
      (snapshot) => {
        updatePending('market_rates', snapshot.metadata.hasPendingWrites);
        if (snapshot.exists()) {
          const data = snapshot.data() as MarketRates;
          setState((prev) => ({ ...prev, rates: data }));
        }
      },
      handleSnapshotError
    );

    return () => {
      unsubTransactions();
      unsubInstallments();
      unsubRecurring();
      unsubSavings();
      unsubWeddingGoal();
      unsubFamilySettings();
      unsubMarketRates();
    };
  }, [isRemoteMode, defaultPartner]);

  const addTransaction = useCallback(
    (input: AddTransactionInput) => {
      const nextTx: TransactionDoc = {
        id: generateId('tx'),
        type: input.type,
        nature: input.type === 'income' ? 'fixed' : input.nature,
        category: input.category,
        title: input.title.trim() || tr.categories[input.category],
        amountKurus: input.amountKurus,
        paidBy: input.paidBy,
        billingMonth: input.billingMonth,
        date: input.date,
        installmentPlanId: null,
        installmentIndex: null,
        totalInstallments: null,
        note: input.note?.trim() || undefined,
        createdBy: isRemoteMode ? userUid : stateRef.current.settings.activePartner,
        createdAt: Date.now(),
      };

      if (isRemoteMode) {
        const db = getFirebaseDb();
        if (!db) {
          return;
        }
        void setDoc(doc(db, 'transactions', nextTx.id), stripUndefined(nextTx)).catch(
          (err: unknown) => setSyncError(mapFirestoreError(err))
        );
        return;
      }

      setState((prev) => ({
        ...prev,
        transactions: [nextTx, ...prev.transactions],
      }));
    },
    [isRemoteMode, userUid]
  );

  const deleteTransaction = useCallback(
    (txId: string) => {
      if (isRemoteMode) {
        const db = getFirebaseDb();
        if (!db) {
          return;
        }
        void deleteDoc(doc(db, 'transactions', txId)).catch((err: unknown) =>
          setSyncError(mapFirestoreError(err))
        );
        return;
      }

      setState((prev) => ({
        ...prev,
        transactions: prev.transactions.filter((tx) => tx.id !== txId),
      }));
    },
    [isRemoteMode]
  );

  const updateTransaction = useCallback(
    (txId: string, input: AddTransactionInput) => {
      const patch = {
        type: input.type,
        nature: input.type === 'income' ? ('fixed' as const) : input.nature,
        category: input.category,
        title: input.title.trim() || tr.categories[input.category],
        amountKurus: input.amountKurus,
        paidBy: input.paidBy,
        billingMonth: input.billingMonth,
        date: input.date,
        note: input.note?.trim() ?? '',
      };

      if (isRemoteMode) {
        const db = getFirebaseDb();
        if (!db) {
          return;
        }
        void setDoc(doc(db, 'transactions', txId), patch, { merge: true }).catch(
          (err: unknown) => setSyncError(mapFirestoreError(err))
        );
        return;
      }

      setState((prev) => ({
        ...prev,
        transactions: prev.transactions.map((tx) =>
          tx.id === txId
            ? {
                ...tx,
                ...patch,
                note: patch.note || undefined,
              }
            : tx
        ),
      }));
    },
    [isRemoteMode]
  );

  const addInstallmentPlan = useCallback(
    (input: AddInstallmentInput) => {
      const planId = generateId('inst');
      const now = Date.now();
      const plan: InstallmentPlanDoc = {
        id: planId,
        title: input.title.trim() || tr.categories[input.category],
        category: input.category,
        totalAmountKurus: input.totalAmountKurus,
        installmentCount: input.installmentCount,
        startMonth: input.startMonth,
        paidBy: input.paidBy,
        note: input.note?.trim() || undefined,
        createdBy: isRemoteMode ? userUid : stateRef.current.settings.activePartner,
        createdAt: now,
      };

      const generatedTxs = buildInstallmentTransactions(plan, input.purchaseDate);

      if (isRemoteMode) {
        const db = getFirebaseDb();
        if (!db) {
          return;
        }
        const batch = writeBatch(db);
        batch.set(doc(db, 'installments', plan.id), stripUndefined(plan));
        for (const tx of generatedTxs) {
          batch.set(doc(db, 'transactions', tx.id), stripUndefined(tx));
        }
        void batch.commit().catch((err: unknown) => setSyncError(mapFirestoreError(err)));
        return;
      }

      setState((prev) => {
        const existingIds = new Set(prev.transactions.map((t) => t.id));
        const newTxs = generatedTxs.filter((t) => !existingIds.has(t.id));
        return {
          ...prev,
          installments: [plan, ...prev.installments],
          transactions: [...newTxs, ...prev.transactions],
        };
      });
    },
    [isRemoteMode, userUid]
  );

  const deleteInstallmentPlan = useCallback(
    (planId: string) => {
      if (isRemoteMode) {
        const db = getFirebaseDb();
        if (!db) {
          return;
        }
        const batch = writeBatch(db);
        batch.delete(doc(db, 'installments', planId));
        for (const tx of stateRef.current.transactions) {
          if (tx.installmentPlanId === planId) {
            batch.delete(doc(db, 'transactions', tx.id));
          }
        }
        void batch.commit().catch((err: unknown) => setSyncError(mapFirestoreError(err)));
        return;
      }

      setState((prev) => ({
        ...prev,
        installments: prev.installments.filter((p) => p.id !== planId),
        transactions: prev.transactions.filter((t) => t.installmentPlanId !== planId),
      }));
    },
    [isRemoteMode]
  );

  const addRecurringTemplate = useCallback(
    (input: AddRecurringTemplateInput) => {
      const template: RecurringTemplateDoc = {
        id: generateId('rec'),
        title: input.title.trim() || tr.categories[input.category],
        type: input.type,
        category: input.category,
        amountKurus: input.amountKurus,
        paidBy: input.paidBy,
        createdBy: isRemoteMode ? userUid : stateRef.current.settings.activePartner,
        createdAt: Date.now(),
      };

      if (isRemoteMode) {
        const db = getFirebaseDb();
        if (!db) {
          return;
        }
        void setDoc(
          doc(db, 'recurring_templates', template.id),
          stripUndefined(template)
        ).catch((err: unknown) => setSyncError(mapFirestoreError(err)));
        return;
      }

      setState((prev) => ({
        ...prev,
        recurringTemplates: [...prev.recurringTemplates, template],
      }));
    },
    [isRemoteMode, userUid]
  );

  const deleteRecurringTemplate = useCallback(
    (templateId: string) => {
      if (isRemoteMode) {
        const db = getFirebaseDb();
        if (!db) {
          return;
        }
        void deleteDoc(doc(db, 'recurring_templates', templateId)).catch((err: unknown) =>
          setSyncError(mapFirestoreError(err))
        );
        return;
      }

      setState((prev) => ({
        ...prev,
        recurringTemplates: prev.recurringTemplates.filter((t) => t.id !== templateId),
      }));
    },
    [isRemoteMode]
  );

  const applyRecurringTemplatesToMonth = useCallback(
    (billingMonth: string): number => {
      const snapshot = stateRef.current;
      const existingKeys = new Set(
        snapshot.transactions
          .filter((t) => t.billingMonth === billingMonth && t.recurringTemplateId)
          .map((t) => t.recurringTemplateId as string)
      );

      const toAdd: TransactionDoc[] = [];
      const today = getTodayIsoDate();
      const now = Date.now();

      for (const tpl of snapshot.recurringTemplates) {
        if (existingKeys.has(tpl.id)) {
          continue;
        }
        toAdd.push({
          id: `rec_${tpl.id}_${billingMonth}`,
          type: tpl.type,
          nature: 'fixed',
          category: tpl.category,
          title: tpl.title,
          amountKurus: tpl.amountKurus,
          paidBy: tpl.paidBy,
          billingMonth,
          date: billingMonth === getCurrentBillingMonth() ? today : `${billingMonth}-01`,
          installmentPlanId: null,
          installmentIndex: null,
          totalInstallments: null,
          recurringTemplateId: tpl.id,
          createdBy: isRemoteMode ? userUid : snapshot.settings.activePartner,
          createdAt: now,
        });
      }

      if (toAdd.length === 0) {
        return 0;
      }

      if (isRemoteMode) {
        const db = getFirebaseDb();
        if (!db) {
          return 0;
        }
        const batch = writeBatch(db);
        for (const tx of toAdd) {
          batch.set(doc(db, 'transactions', tx.id), stripUndefined(tx));
        }
        void batch.commit().catch((err: unknown) => setSyncError(mapFirestoreError(err)));
        return toAdd.length;
      }

      setState((prev) => ({
        ...prev,
        transactions: [...toAdd, ...prev.transactions],
      }));
      return toAdd.length;
    },
    [isRemoteMode, userUid]
  );

  const addSavingEntry = useCallback(
    (input: AddSavingEntryInput) => {
      const entry: SavingEntryDoc = {
        id: generateId('sav'),
        assetType: input.assetType,
        quantity: input.quantity,
        entryType: input.entryType,
        owner: input.owner,
        location: input.location?.trim() || undefined,
        date: input.date,
        note: input.note?.trim() || undefined,
        createdBy: isRemoteMode ? userUid : stateRef.current.settings.activePartner,
        createdAt: Date.now(),
      };

      if (isRemoteMode) {
        const db = getFirebaseDb();
        if (!db) {
          return;
        }
        void setDoc(doc(db, 'savings', entry.id), stripUndefined(entry)).catch(
          (err: unknown) => setSyncError(mapFirestoreError(err))
        );
        return;
      }

      setState((prev) => ({
        ...prev,
        savings: [entry, ...prev.savings],
      }));
    },
    [isRemoteMode, userUid]
  );

  const deleteSavingEntry = useCallback(
    (savingId: string) => {
      if (isRemoteMode) {
        const db = getFirebaseDb();
        if (!db) {
          return;
        }
        void deleteDoc(doc(db, 'savings', savingId)).catch((err: unknown) =>
          setSyncError(mapFirestoreError(err))
        );
        return;
      }

      setState((prev) => ({
        ...prev,
        savings: prev.savings.filter((s) => s.id !== savingId),
      }));
    },
    [isRemoteMode]
  );

  const updateSavingEntry = useCallback(
    (savingId: string, input: AddSavingEntryInput) => {
      const patch = {
        assetType: input.assetType,
        quantity: input.quantity,
        entryType: input.entryType,
        owner: input.owner,
        location: input.location?.trim() ?? '',
        date: input.date,
        note: input.note?.trim() ?? '',
      };

      if (isRemoteMode) {
        const db = getFirebaseDb();
        if (!db) {
          return;
        }
        void setDoc(doc(db, 'savings', savingId), patch, { merge: true }).catch(
          (err: unknown) => setSyncError(mapFirestoreError(err))
        );
        return;
      }

      setState((prev) => ({
        ...prev,
        savings: prev.savings.map((entry) =>
          entry.id === savingId
            ? {
                ...entry,
                ...patch,
                location: patch.location || undefined,
                note: patch.note || undefined,
              }
            : entry
        ),
      }));
    },
    [isRemoteMode]
  );

  const updateWeddingGoal = useCallback(
    (patch: Pick<WeddingGoalDoc, 'targetAmount' | 'targetCurrency' | 'weddingDate'>) => {
      const nextGoal: WeddingGoalDoc = {
        ...patch,
        updatedBy: isRemoteMode ? userUid : stateRef.current.settings.activePartner,
        updatedAt: Date.now(),
      };

      if (isRemoteMode) {
        const db = getFirebaseDb();
        if (!db) {
          return;
        }
        void setDoc(doc(db, 'wedding_goal', 'current'), stripUndefined(nextGoal)).catch(
          (err: unknown) => setSyncError(mapFirestoreError(err))
        );
        return;
      }

      setState((prev) => ({
        ...prev,
        weddingGoal: nextGoal,
      }));
    },
    [isRemoteMode, userUid]
  );

  const updateRates = useCallback(
    (nextRates: Pick<MarketRates, 'USD_TRY' | 'EUR_TRY' | 'XAU_GRAM_TRY'>) => {
      const payload: MarketRates = {
        ...nextRates,
        updatedAt: Date.now(),
        source: 'manual',
        manualOverride: true,
      };

      if (isRemoteMode) {
        const db = getFirebaseDb();
        if (!db) {
          return;
        }
        void setDoc(doc(db, 'market_rates', 'latest'), stripUndefined(payload)).catch(
          (err: unknown) => setSyncError(mapFirestoreError(err))
        );
        return;
      }

      setState((prev) => ({
        ...prev,
        rates: payload,
      }));
    },
    [isRemoteMode]
  );

  const refreshLiveRates = useCallback(
    async (options?: { force?: boolean }): Promise<boolean> => {
      if (!options?.force && stateRef.current.rates.manualOverride) {
        return false;
      }

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 8000);
      setIsRefreshingRates(true);

      try {
        const response = await fetch('/api/rates', {
          signal: controller.signal,
        });
        if (!response.ok) {
          return false;
        }

        const data = (await response.json()) as Partial<MarketRates>;
        if (
          typeof data.USD_TRY !== 'number' ||
          typeof data.EUR_TRY !== 'number' ||
          typeof data.XAU_GRAM_TRY !== 'number' ||
          !isValidRates({
            USD_TRY: data.USD_TRY,
            EUR_TRY: data.EUR_TRY,
            XAU_GRAM_TRY: data.XAU_GRAM_TRY,
          })
        ) {
          return false;
        }

        const nextRates: MarketRates = {
          USD_TRY: data.USD_TRY,
          EUR_TRY: data.EUR_TRY,
          XAU_GRAM_TRY: data.XAU_GRAM_TRY,
          updatedAt: typeof data.updatedAt === 'number' ? data.updatedAt : Date.now(),
          source: 'live',
          manualOverride: false,
        };

        setState((prev) => ({
          ...prev,
          rates: nextRates,
        }));

        if (isRemoteMode) {
          const db = getFirebaseDb();
          if (db) {
            void setDoc(
              doc(db, 'market_rates', 'latest'),
              stripUndefined(nextRates)
            ).catch((err: unknown) => setSyncError(mapFirestoreError(err)));
          }
        }

        return true;
      } catch {
        return false;
      } finally {
        clearTimeout(timeoutId);
        setIsRefreshingRates(false);
      }
    },
    [isRemoteMode]
  );

  useEffect(() => {
    if (!isHydrated) {
      return;
    }
    const currentRates = stateRef.current.rates;
    if (currentRates.manualOverride || isRatesFresh(currentRates.updatedAt)) {
      return;
    }
    void refreshLiveRates();
  }, [isHydrated, refreshLiveRates]);

  const updateSettings = useCallback(
    (nextSettings: FamilySettings) => {
      const normalized: FamilySettings = {
        partner1Name: nextSettings.partner1Name.trim() || tr.partners.partner_1Default,
        partner2Name: nextSettings.partner2Name.trim() || tr.partners.partner_2Default,
        activePartner: nextSettings.activePartner,
      };

      writeDevicePartner(normalized.activePartner);

      if (isRemoteMode) {
        const db = getFirebaseDb();
        if (!db) {
          return;
        }
        setState((prev) => ({ ...prev, settings: normalized }));
        void setDoc(
          doc(db, 'family_settings', 'current'),
          {
            partner1Name: normalized.partner1Name,
            partner2Name: normalized.partner2Name,
            updatedAt: Date.now(),
          },
          { merge: true }
        ).catch((err: unknown) => setSyncError(mapFirestoreError(err)));
        return;
      }

      setState((prev) => ({
        ...prev,
        settings: normalized,
      }));
    },
    [isRemoteMode]
  );

  const syncStatus: SyncStatus = !isRemoteMode
    ? 'local'
    : !isOnline
      ? 'offline'
      : hasPendingWrites
        ? 'syncing'
        : 'synced';

  const value = useMemo<BudgetContextValue>(
    () => ({
      transactions: state.transactions,
      installments: state.installments,
      recurringTemplates: state.recurringTemplates,
      weddingGoal: state.weddingGoal,
      savings: state.savings,
      rates: state.rates,
      settings: state.settings,
      selectedMonth,
      syncStatus,
      syncError,
      isHydrated,
      isRefreshingRates,
      clearSyncError,
      refreshLiveRates,
      setSelectedMonth,
      addTransaction,
      updateTransaction,
      deleteTransaction,
      addInstallmentPlan,
      deleteInstallmentPlan,
      addRecurringTemplate,
      deleteRecurringTemplate,
      applyRecurringTemplatesToMonth,
      addSavingEntry,
      updateSavingEntry,
      deleteSavingEntry,
      updateWeddingGoal,
      updateRates,
      updateSettings,
    }),
    [
      state,
      selectedMonth,
      syncStatus,
      syncError,
      isHydrated,
      isRefreshingRates,
      clearSyncError,
      refreshLiveRates,
      addTransaction,
      updateTransaction,
      deleteTransaction,
      addInstallmentPlan,
      deleteInstallmentPlan,
      addRecurringTemplate,
      deleteRecurringTemplate,
      applyRecurringTemplatesToMonth,
      addSavingEntry,
      updateSavingEntry,
      deleteSavingEntry,
      updateWeddingGoal,
      updateRates,
      updateSettings,
    ]
  );

  return <BudgetContext.Provider value={value}>{children}</BudgetContext.Provider>;
}

export function useBudget(): BudgetContextValue {
  const ctx = useContext(BudgetContext);
  if (!ctx) {
    throw new Error('useBudget must be used inside BudgetProvider');
  }
  return ctx;
}
