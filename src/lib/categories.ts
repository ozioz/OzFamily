import {
  Briefcase,
  Car,
  CreditCard,
  Gift,
  HeartPulse,
  Home,
  Landmark,
  Receipt,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  Utensils,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import type { FamilySettings, PaidBy, TransactionCategory } from '@/types/budget';
import { tr } from '@/i18n';

export interface CategoryMeta {
  id: TransactionCategory;
  icon: LucideIcon;
  defaultNature: 'fixed' | 'variable';
}

export const INCOME_CATEGORIES: readonly CategoryMeta[] = [
  { id: 'salary', icon: Briefcase, defaultNature: 'fixed' },
  { id: 'bonus', icon: Sparkles, defaultNature: 'fixed' },
  { id: 'other_income', icon: Wallet, defaultNature: 'fixed' },
];

export const EXPENSE_CATEGORIES: readonly CategoryMeta[] = [
  { id: 'grocery', icon: ShoppingCart, defaultNature: 'variable' },
  { id: 'dining', icon: Utensils, defaultNature: 'variable' },
  { id: 'transport', icon: Car, defaultNature: 'variable' },
  { id: 'shopping', icon: ShoppingBag, defaultNature: 'variable' },
  { id: 'bills', icon: Receipt, defaultNature: 'fixed' },
  { id: 'rent', icon: Home, defaultNature: 'fixed' },
  { id: 'loan', icon: Landmark, defaultNature: 'fixed' },
  { id: 'installment', icon: CreditCard, defaultNature: 'fixed' },
  { id: 'health', icon: HeartPulse, defaultNature: 'variable' },
  { id: 'wedding_expense', icon: Gift, defaultNature: 'variable' },
  { id: 'other_expense', icon: Wallet, defaultNature: 'variable' },
];

const CATEGORY_ICON_MAP: Record<TransactionCategory, LucideIcon> = {
  salary: Briefcase,
  bonus: Sparkles,
  other_income: Wallet,
  rent: Home,
  bills: Receipt,
  loan: Landmark,
  installment: CreditCard,
  grocery: ShoppingCart,
  dining: Utensils,
  transport: Car,
  health: HeartPulse,
  shopping: ShoppingBag,
  wedding_expense: Gift,
  other_expense: Wallet,
};

export function getCategoryIcon(category: TransactionCategory): LucideIcon {
  return CATEGORY_ICON_MAP[category];
}

export function getPaidByLabel(paidBy: PaidBy, settings: FamilySettings): string {
  switch (paidBy) {
    case 'partner_1':
      return settings.partner1Name;
    case 'partner_2':
      return settings.partner2Name;
    case 'shared':
      return tr.partners.shared;
  }
}
