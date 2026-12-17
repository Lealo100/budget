import {
  BillingCycle,
  CATEGORY_COLORS,
  CURRENCY_META,
  CategoryBudget,
  CurrencyCode,
  SavingsGoal,
  Subscription,
  Transaction,
  TransactionType,
} from '../types/finance';

export const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
export const MONTH_KEY_REGEX = /^\d{4}-\d{2}$/;

export function formatCurrency(cents: number, currency: CurrencyCode = 'ZMW'): string {
  const meta = CURRENCY_META[currency] || CURRENCY_META.ZMW;
  const amount = meta.decimals === 0 ? Math.round(cents / 100) : cents / 100;
  return new Intl.NumberFormat(meta.locale, {
    style: 'currency',
    currency,
    minimumFractionDigits: meta.decimals,
    maximumFractionDigits: meta.decimals,
  })
    .format(amount)
    .replace(/\u00A0/g, ' ');
}

export function stripCurrencyDecorators(raw: string): string {
  return raw
    .replace(/(?:ZMW|ZK|CA\$|A\$|USD|EUR|GBP|CAD|AUD|JPY)/gi, '')
    .replace(/[,$€£¥Kk\s]/g, '')
    .trim();
}

export function parseCurrencyToCents(raw: string | number): number | null {
  if (typeof raw === 'number') {
    if (!Number.isFinite(raw) || raw <= 0) return null;
    return Math.round(raw * 100);
  }
  const cleaned = stripCurrencyDecorators(raw);
  if (!cleaned || !/^\d+(\.\d{1,2})?$/.test(cleaned)) {
    return null;
  }
  const parsed = Number.parseFloat(cleaned);
  if (!Number.isFinite(parsed) || parsed <= 0 || parsed > 100000000) {
    return null;
  }
  return Math.round(parsed * 100);
}

export function getQuickDepositPresets(currency: CurrencyCode): number[] {
  if (currency === 'ZMW') {
    return [25000, 50000, 100000, 250000];
  }
  if (currency === 'JPY') {
    return [500000, 1000000, 2500000, 5000000];
  }
  return [5000, 10000, 25000, 50000];
}

export function getMonthKey(dateStr: string): string {
  return dateStr.slice(0, 7);
}

export function shiftMonthKey(monthKey: string, deltaMonths: number): string {
  const [yStr, mStr] = monthKey.split('-');
  const year = Number.parseInt(yStr, 10);
  const monthIndex = Number.parseInt(mStr, 10) - 1;
  const dt = new Date(Date.UTC(year, monthIndex + deltaMonths, 1));
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function formatMonthLabel(monthKey: string): string {
  const [yStr, mStr] = monthKey.split('-');
  const year = Number.parseInt(yStr, 10);
  const monthIndex = Number.parseInt(mStr, 10) - 1;
  const dt = new Date(Date.UTC(year, monthIndex, 1));
  return new Intl.DateTimeFormat('en-US', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(dt);
}

export function formatShortDate(dateStr: string): string {
  const [yStr, mStr, dStr] = dateStr.split('-');
  const dt = new Date(Date.UTC(Number(yStr), Number(mStr) - 1, Number(dStr)));
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(dt);
}

export function addDaysToDateString(dateStr: string, days: number): string {
  const [yStr, mStr, dStr] = dateStr.split('-');
  const dt = new Date(Date.UTC(Number(yStr), Number(mStr) - 1, Number(dStr) + days));
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export interface MonthlySummary {
  incomeCents: number;
  expenseCents: number;
  netCents: number;
  savingsRatePct: number;
  transactionCount: number;
}

export function calculateMonthlySummary(
  transactions: Transaction[],
  monthKey: string
): MonthlySummary {
  let incomeCents = 0;
  let expenseCents = 0;
  let transactionCount = 0;

  for (const tx of transactions) {
    if (getMonthKey(tx.date) !== monthKey) continue;
    transactionCount += 1;
    if (tx.type === 'income') {
      incomeCents += tx.amountCents;
    } else {
      expenseCents += tx.amountCents;
    }
  }

  const netCents = incomeCents - expenseCents;
  const savingsRatePct =
    incomeCents > 0 ? Math.round(((incomeCents - expenseCents) / incomeCents) * 1000) / 10 : 0;

  return {
    incomeCents,
    expenseCents,
    netCents,
    savingsRatePct,
    transactionCount,
  };
}

export type BudgetStatus = 'on-track' | 'near-limit' | 'over-budget' | 'unbudgeted';

export interface CategoryBreakdownItem {
  category: string;
  amountCents: number;
  sharePct: number;
  budgetLimitCents: number | null;
  utilizationPct: number | null;
  status: BudgetStatus;
  color: string;
}

export function calculateCategoryBreakdown(
  transactions: Transaction[],
  budgets: CategoryBudget[],
  monthKey: string,
  type: TransactionType = 'expense'
): CategoryBreakdownItem[] {
  const totals = new Map<string, number>();
  let grandTotal = 0;

  for (const tx of transactions) {
    if (tx.type !== type || getMonthKey(tx.date) !== monthKey) continue;
    const prev = totals.get(tx.category) ?? 0;
    totals.set(tx.category, prev + tx.amountCents);
    grandTotal += tx.amountCents;
  }

  const budgetMap = new Map<string, number>();
  if (type === 'expense') {
    for (const b of budgets) {
      if (b.monthKey === monthKey) {
        budgetMap.set(b.category, b.monthlyLimitCents);
      }
    }
    // Include budgeted categories that have 0 spend so user can see all caps
    for (const [cat] of budgetMap.entries()) {
      if (!totals.has(cat)) {
        totals.set(cat, 0);
      }
    }
  }

  const items: CategoryBreakdownItem[] = [];
  for (const [category, amountCents] of totals.entries()) {
    const sharePct = grandTotal > 0 ? Math.round((amountCents / grandTotal) * 1000) / 10 : 0;
    const budgetLimitCents = type === 'expense' ? budgetMap.get(category) ?? null : null;
    let utilizationPct: number | null = null;
    let status: BudgetStatus = 'unbudgeted';

    if (budgetLimitCents && budgetLimitCents > 0) {
      utilizationPct = Math.round((amountCents / budgetLimitCents) * 1000) / 10;
      if (amountCents > budgetLimitCents) {
        status = 'over-budget';
      } else if (utilizationPct >= 80) {
        status = 'near-limit';
      } else {
        status = 'on-track';
      }
    }

    items.push({
      category,
      amountCents,
      sharePct,
      budgetLimitCents,
      utilizationPct,
      status,
      color: CATEGORY_COLORS[category] || '#64748B',
    });
  }

  return items.sort((a, b) => b.amountCents - a.amountCents || a.category.localeCompare(b.category));
}

export interface BudgetHealthMetrics {
  totalBudgetCapCents: number;
  totalBudgetedSpentCents: number;
  remainingBudgetCents: number;
  budgetUtilizationPct: number | null;
  overBudgetCount: number;
  nearLimitCount: number;
  upcoming14DaySubsCents: number;
  dueNowSubsCount: number;
  projectedAfterBillsCents: number;
}

export function calculateBudgetHealth(
  breakdown: CategoryBreakdownItem[],
  subscriptions: Subscription[],
  monthlyNetCents: number,
  todayStr: string
): BudgetHealthMetrics {
  let totalBudgetCapCents = 0;
  let totalBudgetedSpentCents = 0;
  let overBudgetCount = 0;
  let nearLimitCount = 0;

  for (const item of breakdown) {
    if (item.budgetLimitCents !== null && item.budgetLimitCents > 0) {
      totalBudgetCapCents += item.budgetLimitCents;
      totalBudgetedSpentCents += item.amountCents;
      if (item.status === 'over-budget') overBudgetCount += 1;
      if (item.status === 'near-limit') nearLimitCount += 1;
    }
  }

  const remainingBudgetCents = totalBudgetCapCents - totalBudgetedSpentCents;
  const budgetUtilizationPct =
    totalBudgetCapCents > 0
      ? Math.round((totalBudgetedSpentCents / totalBudgetCapCents) * 1000) / 10
      : null;

  const windowEnd = addDaysToDateString(todayStr, 13);
  let upcoming14DaySubsCents = 0;
  let dueNowSubsCount = 0;

  for (const sub of subscriptions) {
    if (sub.status !== 'active') continue;
    if (sub.nextRenewalDate <= todayStr) {
      dueNowSubsCount += 1;
    }
    if (sub.nextRenewalDate >= todayStr && sub.nextRenewalDate <= windowEnd) {
      upcoming14DaySubsCents += sub.amountCents;
    }
  }

  return {
    totalBudgetCapCents,
    totalBudgetedSpentCents,
    remainingBudgetCents,
    budgetUtilizationPct,
    overBudgetCount,
    nearLimitCount,
    upcoming14DaySubsCents,
    dueNowSubsCount,
    projectedAfterBillsCents: monthlyNetCents - upcoming14DaySubsCents,
  };
}

export function normalizeMonthlySubscriptionCents(
  sub: Pick<Subscription, 'amountCents' | 'billingCycle' | 'status'>
): number {
  if (sub.status !== 'active') return 0;
  if (sub.billingCycle === 'monthly') return sub.amountCents;
  if (sub.billingCycle === 'yearly') return Math.round(sub.amountCents / 12);
  if (sub.billingCycle === 'weekly') return Math.round((sub.amountCents * 52) / 12);
  return sub.amountCents;
}

export interface CalendarStripDay {
  dateStr: string;
  dayOfMonth: number;
  weekdayShort: string;
  monthShort: string;
  isToday: boolean;
  renewals: Subscription[];
  totalCents: number;
}

export function getCalendarStripDays(
  subscriptions: Subscription[],
  startDateStr: string,
  daysCount: number = 16,
  todayStr: string = startDateStr
): CalendarStripDay[] {
  const activeSubs = subscriptions.filter((s) => s.status === 'active');
  const days: CalendarStripDay[] = [];

  for (let i = 0; i < daysCount; i += 1) {
    const dateStr = addDaysToDateString(startDateStr, i);
    const [yStr, mStr, dStr] = dateStr.split('-');
    const dt = new Date(Date.UTC(Number(yStr), Number(mStr) - 1, Number(dStr)));
    const weekdayShort = new Intl.DateTimeFormat('en-US', {
      weekday: 'short',
      timeZone: 'UTC',
    }).format(dt);
    const monthShort = new Intl.DateTimeFormat('en-US', {
      month: 'short',
      timeZone: 'UTC',
    }).format(dt);

    const renewals = activeSubs.filter((s) => s.nextRenewalDate === dateStr);
    const totalCents = renewals.reduce((sum, s) => sum + s.amountCents, 0);

    days.push({
      dateStr,
      dayOfMonth: Number(dStr),
      weekdayShort,
      monthShort,
      isToday: dateStr === todayStr,
      renewals,
      totalCents,
    });
  }

  return days;
}

export function advanceRenewalDate(dateStr: string, billingCycle: BillingCycle): string {
  const [yStr, mStr, dStr] = dateStr.split('-');
  const year = Number(yStr);
  const month = Number(mStr) - 1;
  const day = Number(dStr);

  if (billingCycle === 'weekly') {
    return addDaysToDateString(dateStr, 7);
  }

  if (billingCycle === 'yearly') {
    const targetYear = year + 1;
    const daysInTargetMonth = new Date(Date.UTC(targetYear, month + 1, 0)).getUTCDate();
    const clampedDay = Math.min(day, daysInTargetMonth);
    return `${targetYear}-${String(month + 1).padStart(2, '0')}-${String(clampedDay).padStart(2, '0')}`;
  }

  // monthly
  const dt = new Date(Date.UTC(year, month + 1, 1));
  const targetYear = dt.getUTCFullYear();
  const targetMonth = dt.getUTCMonth();
  const daysInTargetMonth = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate();
  const clampedDay = Math.min(day, daysInTargetMonth);
  return `${targetYear}-${String(targetMonth + 1).padStart(2, '0')}-${String(clampedDay).padStart(2, '0')}`;
}

export type GoalPaceStatus = 'completed' | 'ahead' | 'on-pace' | 'behind' | 'no-plan';

export interface GoalProgressMetrics {
  progressPct: number;
  remainingCents: number;
  estimatedMonthsLeft: number | null;
  isCompleted: boolean;
  monthsUntilTarget: number | null;
  requiredMonthlyCents: number | null;
  paceStatus: GoalPaceStatus;
}

function diffMonthsBetweenDates(fromDateStr: string, toDateStr: string): number {
  const [fy, fm, fd] = fromDateStr.split('-').map(Number);
  const [ty, tm, td] = toDateStr.split('-').map(Number);
  const raw = (ty - fy) * 12 + (tm - fm) + (td >= fd ? 0 : -1);
  return Math.max(0, raw);
}

export function calculateGoalProgress(
  goal: Pick<SavingsGoal, 'targetAmountCents' | 'currentAmountCents' | 'monthlyContributionCents'> & {
    targetDate?: string;
  },
  referenceDateStr?: string
): GoalProgressMetrics {
  const remainingCents = Math.max(0, goal.targetAmountCents - goal.currentAmountCents);
  const rawPct =
    goal.targetAmountCents > 0 ? (goal.currentAmountCents / goal.targetAmountCents) * 100 : 0;
  const progressPct = Math.min(100, Math.round(rawPct * 10) / 10);
  const isCompleted = goal.currentAmountCents >= goal.targetAmountCents;

  let estimatedMonthsLeft: number | null = null;
  if (isCompleted) {
    estimatedMonthsLeft = 0;
  } else if (goal.monthlyContributionCents > 0) {
    estimatedMonthsLeft = Math.ceil(remainingCents / goal.monthlyContributionCents);
  }

  let monthsUntilTarget: number | null = null;
  let requiredMonthlyCents: number | null = null;
  let paceStatus: GoalPaceStatus = isCompleted
    ? 'completed'
    : goal.monthlyContributionCents <= 0
    ? 'no-plan'
    : 'on-pace';

  if (referenceDateStr && goal.targetDate) {
    monthsUntilTarget = diffMonthsBetweenDates(referenceDateStr, goal.targetDate);
    if (!isCompleted) {
      const effectiveMonths = Math.max(1, monthsUntilTarget);
      requiredMonthlyCents = Math.ceil(remainingCents / effectiveMonths);
      if (goal.monthlyContributionCents <= 0) {
        paceStatus = 'no-plan';
      } else if (goal.targetDate <= referenceDateStr) {
        paceStatus = 'behind';
      } else if (estimatedMonthsLeft !== null && estimatedMonthsLeft < monthsUntilTarget) {
        paceStatus = 'ahead';
      } else if (estimatedMonthsLeft !== null && estimatedMonthsLeft === monthsUntilTarget) {
        paceStatus = 'on-pace';
      } else {
        paceStatus = 'behind';
      }
    }
  }

  return {
    progressPct,
    remainingCents,
    estimatedMonthsLeft,
    isCompleted,
    monthsUntilTarget,
    requiredMonthlyCents,
    paceStatus,
  };
}

export interface MonthlyTrendPoint {
  monthKey: string;
  label: string;
  incomeCents: number;
  expenseCents: number;
}

export function buildMonthlyTrend(
  transactions: Transaction[],
  endMonthKey: string,
  monthsCount: number = 6
): MonthlyTrendPoint[] {
  const points: MonthlyTrendPoint[] = [];
  for (let i = monthsCount - 1; i >= 0; i -= 1) {
    const mk = shiftMonthKey(endMonthKey, -i);
    const [yStr, mStr] = mk.split('-');
    const dt = new Date(Date.UTC(Number(yStr), Number(mStr) - 1, 1));
    const label = new Intl.DateTimeFormat('en-US', { month: 'short', timeZone: 'UTC' }).format(dt);
    const summary = calculateMonthlySummary(transactions, mk);
    points.push({
      monthKey: mk,
      label,
      incomeCents: summary.incomeCents,
      expenseCents: summary.expenseCents,
    });
  }
  return points;
}

export function validateTransactionInput(input: {
  type: TransactionType;
  description: string;
  amountRaw: string;
  category: string;
  date: string;
  notes?: string;
}): { valid: true; amountCents: number } | { valid: false; error: string } {
  const desc = input.description.trim();
  if (!desc || desc.length > 120) {
    return { valid: false, error: 'Description is required and must be 120 characters or fewer.' };
  }
  const amountCents = parseCurrencyToCents(input.amountRaw);
  if (!amountCents) {
    return { valid: false, error: 'Enter a valid positive amount (e.g. 250.00).' };
  }
  if (!input.category.trim() || input.category.trim().length > 40) {
    return { valid: false, error: 'Select a valid category.' };
  }
  if (!DATE_REGEX.test(input.date)) {
    return { valid: false, error: 'Choose a valid date (YYYY-MM-DD).' };
  }
  if (input.notes && input.notes.trim().length > 240) {
    return { valid: false, error: 'Notes must be 240 characters or fewer.' };
  }
  return { valid: true, amountCents };
}

export function validateSubscriptionInput(input: {
  name: string;
  amountRaw: string;
  category: string;
  nextRenewalDate: string;
}): { valid: true; amountCents: number } | { valid: false; error: string } {
  const name = input.name.trim();
  if (!name || name.length > 80) {
    return { valid: false, error: 'Subscription name is required (max 80 characters).' };
  }
  const amountCents = parseCurrencyToCents(input.amountRaw);
  if (!amountCents) {
    return { valid: false, error: 'Enter a valid positive billing amount.' };
  }
  if (!input.category.trim() || input.category.trim().length > 40) {
    return { valid: false, error: 'Select a valid category.' };
  }
  if (!DATE_REGEX.test(input.nextRenewalDate)) {
    return { valid: false, error: 'Choose a valid renewal date (YYYY-MM-DD).' };
  }
  return { valid: true, amountCents };
}

export function validateGoalInput(input: {
  name: string;
  targetRaw: string;
  currentRaw: string;
  monthlyRaw: string;
  targetDate: string;
}):
  | {
      valid: true;
      targetAmountCents: number;
      currentAmountCents: number;
      monthlyContributionCents: number;
    }
  | { valid: false; error: string } {
  const name = input.name.trim();
  if (!name || name.length > 80) {
    return { valid: false, error: 'Goal name is required (max 80 characters).' };
  }
  const targetAmountCents = parseCurrencyToCents(input.targetRaw);
  if (!targetAmountCents) {
    return { valid: false, error: 'Enter a valid positive target amount.' };
  }
  const currentTrimmed = stripCurrencyDecorators(input.currentRaw);
  let currentAmountCents = 0;
  if (currentTrimmed !== '' && currentTrimmed !== '0' && currentTrimmed !== '0.00') {
    const parsedCurrent = parseCurrencyToCents(currentTrimmed);
    if (parsedCurrent === null) {
      return { valid: false, error: 'Current saved amount must be 0 or a valid positive number.' };
    }
    currentAmountCents = parsedCurrent;
  }
  const monthlyTrimmed = stripCurrencyDecorators(input.monthlyRaw);
  let monthlyContributionCents = 0;
  if (monthlyTrimmed !== '' && monthlyTrimmed !== '0' && monthlyTrimmed !== '0.00') {
    const parsedMonthly = parseCurrencyToCents(monthlyTrimmed);
    if (parsedMonthly === null) {
      return { valid: false, error: 'Monthly contribution must be 0 or a valid positive number.' };
    }
    monthlyContributionCents = parsedMonthly;
  }
  if (!DATE_REGEX.test(input.targetDate)) {
    return { valid: false, error: 'Choose a valid target date (YYYY-MM-DD).' };
  }
  return { valid: true, targetAmountCents, currentAmountCents, monthlyContributionCents };
}

export function exportTransactionsCsv(
  transactions: Transaction[],
  currency: CurrencyCode = 'ZMW'
): string {
  const header = ['Date', 'Type', 'Category', 'Description', `Amount (${currency})`, 'Notes'];
  const escape = (val: string) => {
    if (val.includes(',') || val.includes('"') || val.includes('\n')) {
      return `"${val.replace(/"/g, '""')}"`;
    }
    return val;
  };
  const rows = transactions.map((tx) => {
    const decimals = CURRENCY_META[currency]?.decimals ?? 2;
    const value =
      decimals === 0 ? String(Math.round(tx.amountCents / 100)) : (tx.amountCents / 100).toFixed(2);
    return [
      tx.date,
      tx.type,
      escape(tx.category),
      escape(tx.description),
      tx.type === 'expense' ? `-${value}` : value,
      escape(tx.notes ?? ''),
    ].join(',');
  });
  return [header.join(','), ...rows].join('\n');
}
