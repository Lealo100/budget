export type CurrencyCode = 'ZMW' | 'USD' | 'EUR' | 'GBP' | 'CAD' | 'AUD' | 'JPY';

export type TransactionType = 'income' | 'expense';

export type BillingCycle = 'monthly' | 'yearly' | 'weekly';

export type SubscriptionStatus = 'active' | 'paused';

export type AppView = 'overview' | 'transactions' | 'subscriptions' | 'goals';

export interface Transaction {
  id: string;
  ownerId: string;
  type: TransactionType;
  description: string;
  amountCents: number;
  category: string;
  date: string; // YYYY-MM-DD
  notes?: string;
  subscriptionId?: string;
}

export interface Subscription {
  id: string;
  ownerId: string;
  name: string;
  amountCents: number;
  billingCycle: BillingCycle;
  category: string;
  nextRenewalDate: string; // YYYY-MM-DD
  status: SubscriptionStatus;
  autoLog: boolean;
}

export interface CategoryBudget {
  id: string;
  ownerId: string;
  category: string;
  monthlyLimitCents: number;
  monthKey: string; // YYYY-MM
}

export interface SavingsGoal {
  id: string;
  ownerId: string;
  name: string;
  targetAmountCents: number;
  currentAmountCents: number;
  monthlyContributionCents: number;
  targetDate: string; // YYYY-MM-DD
  category: string;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  currency: CurrencyCode;
}

export const EXPENSE_CATEGORIES = [
  'Housing',
  'Groceries',
  'Dining',
  'Utilities',
  'Mobile & Data',
  'Software',
  'Entertainment',
  'Transit',
  'Health',
  'Shopping',
  'Other',
] as const;

export const INCOME_CATEGORIES = [
  'Salary',
  'Freelance',
  'Mobile Money',
  'Dividends',
  'Refund',
  'Gift',
  'Other',
] as const;

export const GOAL_CATEGORIES = [
  'Emergency',
  'Travel',
  'Home',
  'Tech',
  'Investing',
  'Education',
] as const;

export const CATEGORY_COLORS: Record<string, string> = {
  Housing: '#0F172A',
  Groceries: '#047857',
  Dining: '#D97706',
  Utilities: '#475569',
  'Mobile & Data': '#0369A1',
  Software: '#0284C7',
  Entertainment: '#4F46E5',
  Transit: '#0D9488',
  Health: '#16A34A',
  Shopping: '#B45309',
  Salary: '#047857',
  Freelance: '#0284C7',
  'Mobile Money': '#059669',
  Dividends: '#0D9488',
  Refund: '#475569',
  Gift: '#4F46E5',
  Other: '#64748B',
};

export const CURRENCY_META: Record<
  CurrencyCode,
  { name: string; symbol: string; locale: string; decimals: number }
> = {
  ZMW: { name: 'Zambian Kwacha', symbol: 'K', locale: 'en-ZM', decimals: 2 },
  USD: { name: 'US Dollar', symbol: '$', locale: 'en-US', decimals: 2 },
  EUR: { name: 'Euro', symbol: '€', locale: 'en-US', decimals: 2 },
  GBP: { name: 'British Pound', symbol: '£', locale: 'en-US', decimals: 2 },
  CAD: { name: 'Canadian Dollar', symbol: 'CA$', locale: 'en-US', decimals: 2 },
  AUD: { name: 'Australian Dollar', symbol: 'A$', locale: 'en-US', decimals: 2 },
  JPY: { name: 'Japanese Yen', symbol: '¥', locale: 'ja-JP', decimals: 0 },
};
