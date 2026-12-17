import test from 'node:test';
import assert from 'node:assert/strict';
import {
  advanceRenewalDate,
  buildMonthlyTrend,
  calculateBudgetHealth,
  calculateCategoryBreakdown,
  calculateGoalProgress,
  calculateMonthlySummary,
  exportTransactionsCsv,
  formatCurrency,
  getCalendarStripDays,
  getQuickDepositPresets,
  normalizeMonthlySubscriptionCents,
  parseCurrencyToCents,
  shiftMonthKey,
  validateGoalInput,
  validateSubscriptionInput,
  validateTransactionInput,
} from './budgetMath';
import { CategoryBudget, Subscription, Transaction } from '../types/finance';

test('parseCurrencyToCents parses valid USD and ZMW inputs and rejects invalid ones', () => {
  assert.equal(parseCurrencyToCents('42.50'), 4250);
  assert.equal(parseCurrencyToCents('$1,250.99'), 125099);
  assert.equal(parseCurrencyToCents('K 1,450.50'), 145050);
  assert.equal(parseCurrencyToCents('ZK 850'), 85000);
  assert.equal(parseCurrencyToCents('ZMW 2,400.25'), 240025);
  assert.equal(parseCurrencyToCents('0'), null);
  assert.equal(parseCurrencyToCents('-25.00'), null);
  assert.equal(parseCurrencyToCents('abc'), null);
  assert.equal(parseCurrencyToCents('12.345'), null);
});

test('formatCurrency renders Zambian Kwacha (ZMW) cleanly', () => {
  const formatted = formatCurrency(125050, 'ZMW');
  assert.ok(formatted.includes('K'));
  assert.ok(formatted.includes('1,250.50'));
});

test('shiftMonthKey shifts across year boundaries accurately', () => {
  assert.equal(shiftMonthKey('2026-12', 1), '2027-01');
  assert.equal(shiftMonthKey('2026-01', -1), '2025-12');
  assert.equal(shiftMonthKey('2026-12', -5), '2026-07');
});

test('calculateMonthlySummary computes income, expenses, net, and savings rate', () => {
  const txs: Transaction[] = [
    { id: '1', ownerId: 'u1', type: 'income', description: 'Salary', amountCents: 500000, category: 'Salary', date: '2026-12-01' },
    { id: '2', ownerId: 'u1', type: 'expense', description: 'Rent', amountCents: 200000, category: 'Housing', date: '2026-12-02' },
    { id: '3', ownerId: 'u1', type: 'expense', description: 'Food', amountCents: 50000, category: 'Groceries', date: '2026-12-10' },
    { id: '4', ownerId: 'u1', type: 'expense', description: 'Old Month', amountCents: 99900, category: 'Dining', date: '2026-11-15' },
  ];

  const summary = calculateMonthlySummary(txs, '2026-12');
  assert.equal(summary.incomeCents, 500000);
  assert.equal(summary.expenseCents, 250000);
  assert.equal(summary.netCents, 250000);
  assert.equal(summary.savingsRatePct, 50);
  assert.equal(summary.transactionCount, 3);
});

test('calculateCategoryBreakdown computes shares, utilization, and statuses', () => {
  const txs: Transaction[] = [
    { id: '1', ownerId: 'u1', type: 'expense', description: 'Rent', amountCents: 180000, category: 'Housing', date: '2026-12-01' },
    { id: '2', ownerId: 'u1', type: 'expense', description: 'Coffee', amountCents: 12000, category: 'Dining', date: '2026-12-05' },
    { id: '3', ownerId: 'u1', type: 'expense', description: 'Dinner', amountCents: 30000, category: 'Dining', date: '2026-12-08' },
  ];
  const budgets: CategoryBudget[] = [
    { id: 'b1', ownerId: 'u1', category: 'Housing', monthlyLimitCents: 200000, monthKey: '2026-12' },
    { id: 'b2', ownerId: 'u1', category: 'Dining', monthlyLimitCents: 35000, monthKey: '2026-12' },
    { id: 'b3', ownerId: 'u1', category: 'Utilities', monthlyLimitCents: 15000, monthKey: '2026-12' },
  ];

  const breakdown = calculateCategoryBreakdown(txs, budgets, '2026-12', 'expense');
  assert.equal(breakdown.length, 3);
  assert.equal(breakdown[0].category, 'Housing');
  assert.equal(breakdown[0].status, 'near-limit');
  assert.equal(breakdown[1].category, 'Dining');
  assert.equal(breakdown[1].amountCents, 42000);
  assert.equal(breakdown[1].status, 'over-budget');
  assert.equal(breakdown[2].category, 'Utilities');
  assert.equal(breakdown[2].status, 'on-track');

  const subs: Subscription[] = [
    {
      id: 's1',
      ownerId: 'u1',
      name: 'Liquid Fiber',
      amountCents: 85000,
      billingCycle: 'monthly',
      category: 'Mobile & Data',
      nextRenewalDate: '2026-12-18',
      status: 'active',
      autoLog: true,
    },
  ];
  const health = calculateBudgetHealth(breakdown, subs, 300000, '2026-12-16');
  assert.equal(health.totalBudgetCapCents, 250000);
  assert.equal(health.totalBudgetedSpentCents, 222000);
  assert.equal(health.overBudgetCount, 1);
  assert.equal(health.nearLimitCount, 1);
  assert.equal(health.upcoming14DaySubsCents, 85000);
  assert.equal(health.projectedAfterBillsCents, 215000);
});

test('normalizeMonthlySubscriptionCents handles monthly, yearly, weekly, and paused', () => {
  assert.equal(normalizeMonthlySubscriptionCents({ amountCents: 1500, billingCycle: 'monthly', status: 'active' }), 1500);
  assert.equal(normalizeMonthlySubscriptionCents({ amountCents: 12000, billingCycle: 'yearly', status: 'active' }), 1000);
  assert.equal(normalizeMonthlySubscriptionCents({ amountCents: 1000, billingCycle: 'weekly', status: 'active' }), 4333);
  assert.equal(normalizeMonthlySubscriptionCents({ amountCents: 2000, billingCycle: 'monthly', status: 'paused' }), 0);
});

test('getCalendarStripDays places active renewals on exact dates', () => {
  const subs: Subscription[] = [
    {
      id: 's1',
      ownerId: 'u1',
      name: 'Figma',
      amountCents: 1500,
      billingCycle: 'monthly',
      category: 'Software',
      nextRenewalDate: '2026-12-18',
      status: 'active',
      autoLog: true,
    },
    {
      id: 's2',
      ownerId: 'u1',
      name: 'Paused App',
      amountCents: 999,
      billingCycle: 'monthly',
      category: 'Software',
      nextRenewalDate: '2026-12-18',
      status: 'paused',
      autoLog: false,
    },
  ];

  const days = getCalendarStripDays(subs, '2026-12-16', 5, '2026-12-16');
  assert.equal(days.length, 5);
  assert.equal(days[0].isToday, true);
  assert.equal(days[2].dateStr, '2026-12-18');
  assert.equal(days[2].renewals.length, 1);
  assert.equal(days[2].totalCents, 1500);
});

test('advanceRenewalDate handles month-end clamping and leap years', () => {
  assert.equal(advanceRenewalDate('2026-01-31', 'monthly'), '2026-02-28');
  assert.equal(advanceRenewalDate('2026-12-16', 'weekly'), '2026-12-23');
  assert.equal(advanceRenewalDate('2026-12-16', 'yearly'), '2027-12-16');
});

test('calculateGoalProgress computes percentage, remaining, ETA months, and pace status', () => {
  const p1 = calculateGoalProgress(
    {
      targetAmountCents: 100000,
      currentAmountCents: 25000,
      monthlyContributionCents: 15000,
      targetDate: '2027-06-16',
    },
    '2026-12-16'
  );
  assert.equal(p1.progressPct, 25);
  assert.equal(p1.remainingCents, 75000);
  assert.equal(p1.estimatedMonthsLeft, 5);
  assert.equal(p1.isCompleted, false);
  assert.equal(p1.monthsUntilTarget, 6);
  assert.equal(p1.paceStatus, 'ahead');

  const p2 = calculateGoalProgress({
    targetAmountCents: 50000,
    currentAmountCents: 60000,
    monthlyContributionCents: 5000,
  });
  assert.equal(p2.progressPct, 100);
  assert.equal(p2.remainingCents, 0);
  assert.equal(p2.estimatedMonthsLeft, 0);
  assert.equal(p2.isCompleted, true);
  assert.equal(p2.paceStatus, 'completed');
});

test('buildMonthlyTrend returns chronological 6-month points', () => {
  const txs: Transaction[] = [
    { id: '1', ownerId: 'u1', type: 'income', description: 'Pay', amountCents: 400000, category: 'Salary', date: '2026-10-01' },
    { id: '2', ownerId: 'u1', type: 'expense', description: 'Rent', amountCents: 150000, category: 'Housing', date: '2026-12-01' },
  ];
  const trend = buildMonthlyTrend(txs, '2026-12', 4);
  assert.equal(trend.length, 4);
  assert.equal(trend[0].monthKey, '2026-09');
  assert.equal(trend[1].incomeCents, 400000);
  assert.equal(trend[3].monthKey, '2026-12');
  assert.equal(trend[3].expenseCents, 150000);
});

test('input validators reject malformed payloads and accept valid ones', () => {
  assert.equal(
    validateTransactionInput({
      type: 'expense',
      description: '',
      amountRaw: '12.50',
      category: 'Groceries',
      date: '2026-12-16',
    }).valid,
    false
  );
  assert.equal(
    validateTransactionInput({
      type: 'expense',
      description: 'Groceries',
      amountRaw: 'K 45.25',
      category: 'Groceries',
      date: '2026-12-16',
    }).valid,
    true
  );
  assert.equal(
    validateSubscriptionInput({
      name: 'Showmax',
      amountRaw: '-10',
      category: 'Entertainment',
      nextRenewalDate: '2026-12-20',
    }).valid,
    false
  );
  assert.equal(
    validateGoalInput({
      name: 'Emergency Fund',
      targetRaw: '15000',
      currentRaw: '0',
      monthlyRaw: '500',
      targetDate: '2027-12-31',
    }).valid,
    true
  );
});

test('exportTransactionsCsv and getQuickDepositPresets handle ZMW properly', () => {
  const csv = exportTransactionsCsv(
    [
      {
        id: '1',
        ownerId: 'u1',
        type: 'expense',
        description: 'Coffee, Bagel "Morning"',
        amountCents: 1250,
        category: 'Dining',
        date: '2026-12-16',
      },
    ],
    'ZMW'
  );
  assert.ok(csv.includes('Amount (ZMW)'));
  assert.ok(csv.includes('"Coffee, Bagel ""Morning"""'));
  assert.ok(csv.includes('-12.50'));

  assert.deepEqual(getQuickDepositPresets('ZMW'), [25000, 50000, 100000, 250000]);
});
