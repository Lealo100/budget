import React, { useEffect, useState } from 'react';
import { faCheck, faCopy, faTrashCan, faXmark } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  BillingCycle,
  CURRENCY_META,
  CategoryBudget,
  CurrencyCode,
  EXPENSE_CATEGORIES,
  GOAL_CATEGORIES,
  INCOME_CATEGORIES,
  SavingsGoal,
  Subscription,
  SubscriptionStatus,
  Transaction,
  TransactionType,
} from '../types/finance';
import {
  formatCurrency,
  formatMonthLabel,
  getQuickDepositPresets,
  parseCurrencyToCents,
  validateGoalInput,
  validateSubscriptionInput,
  validateTransactionInput,
} from '../utils/budgetMath';

function ModalShell({
  title,
  onClose,
  maxWidthClass = 'max-w-md',
  children,
}: {
  title: string;
  onClose: () => void;
  maxWidthClass?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-[1px] p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className={`bg-white border border-slate-200 rounded-xl w-full ${maxWidthClass} shadow-lg overflow-hidden`}>
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <h3 className="text-base font-semibold text-slate-900">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors"
          >
            <FontAwesomeIcon icon={faXmark} className="text-sm" />
          </button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
}

export function TransactionModal({
  open,
  initialTx,
  duplicateFrom,
  defaultDate,
  currency,
  onClose,
  onSave,
}: {
  open: boolean;
  initialTx: Transaction | null;
  duplicateFrom?: Transaction | null;
  defaultDate: string;
  currency: CurrencyCode;
  onClose: () => void;
  onSave: (draft: Omit<Transaction, 'id' | 'ownerId'> & { id?: string }) => Promise<void>;
}) {
  const [type, setType] = useState<TransactionType>('expense');
  const [description, setDescription] = useState('');
  const [amountRaw, setAmountRaw] = useState('');
  const [category, setCategory] = useState<string>('Groceries');
  const [date, setDate] = useState(defaultDate);
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const currencyMeta = CURRENCY_META[currency] || CURRENCY_META.ZMW;

  useEffect(() => {
    if (!open) return;
    const source = initialTx || duplicateFrom;
    if (source) {
      setType(source.type);
      setDescription(source.description);
      setAmountRaw(
        currencyMeta.decimals === 0
          ? String(Math.round(source.amountCents / 100))
          : (source.amountCents / 100).toFixed(2)
      );
      setCategory(source.category);
      setDate(initialTx ? source.date : defaultDate);
      setNotes(source.notes || '');
    } else {
      setType('expense');
      setDescription('');
      setAmountRaw('');
      setCategory('Groceries');
      setDate(defaultDate);
      setNotes('');
    }
    setError(null);
  }, [open, initialTx, duplicateFrom, defaultDate, currencyMeta.decimals]);

  if (!open) return null;

  const categories = type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  const handleTypeChange = (nextType: TransactionType) => {
    setType(nextType);
    const nextList = nextType === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
    if (!(nextList as readonly string[]).includes(category)) {
      setCategory(nextList[0]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const check = validateTransactionInput({
      type,
      description,
      amountRaw,
      category,
      date,
      notes,
    });
    if (!check.valid) {
      setError(check.error);
      return;
    }
    setSubmitting(true);
    try {
      await onSave({
        id: initialTx?.id,
        type,
        description: description.trim(),
        amountCents: check.amountCents,
        category,
        date,
        notes: notes.trim() || undefined,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save entry.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalShell
      title={
        initialTx
          ? 'Edit Transaction'
          : duplicateFrom
          ? 'Duplicate Transaction'
          : 'Log Income or Expense'
      }
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
          <button
            type="button"
            onClick={() => handleTypeChange('expense')}
            className={`py-2 text-xs font-medium rounded-md transition-colors ${
              type === 'expense'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Expense
          </button>
          <button
            type="button"
            onClick={() => handleTypeChange('income')}
            className={`py-2 text-xs font-medium rounded-md transition-colors ${
              type === 'income'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Income
          </button>
        </div>

        <div>
          <label htmlFor="tx-desc" className="block text-xs font-medium text-slate-700 mb-1">
            Description
          </label>
          <input
            id="tx-desc"
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={type === 'income' ? 'e.g. Monthly Payroll' : 'e.g. Shoprite Groceries'}
            maxLength={120}
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-700"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="tx-amount" className="block text-xs font-medium text-slate-700 mb-1">
              Amount ({currency})
            </label>
            <input
              id="tx-amount"
              type="text"
              inputMode="decimal"
              value={amountRaw}
              onChange={(e) => setAmountRaw(e.target.value)}
              placeholder={`${currencyMeta.symbol} 0.00`}
              className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-700"
            />
          </div>

          <div>
            <label htmlFor="tx-date" className="block text-xs font-medium text-slate-700 mb-1">
              Date
            </label>
            <input
              id="tx-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-700"
            />
          </div>
        </div>

        <div>
          <label htmlFor="tx-category" className="block text-xs font-medium text-slate-700 mb-1">
            Category
          </label>
          <select
            id="tx-category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-emerald-700"
          >
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="tx-notes" className="block text-xs font-medium text-slate-700 mb-1">
            Notes (optional)
          </label>
          <input
            id="tx-notes"
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Optional memo..."
            maxLength={240}
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-700"
          />
        </div>

        {error && (
          <p role="alert" className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
            {error}
          </p>
        )}

        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-lg transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="px-4 py-2 text-xs font-medium bg-emerald-700 text-white rounded-lg hover:bg-emerald-800 disabled:opacity-50 transition-colors"
          >
            {submitting ? 'Saving...' : initialTx ? 'Save Changes' : 'Save Entry'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

export function SubscriptionModal({
  open,
  initialSub,
  defaultDate,
  currency,
  onClose,
  onSave,
}: {
  open: boolean;
  initialSub: Subscription | null;
  defaultDate: string;
  currency: CurrencyCode;
  onClose: () => void;
  onSave: (draft: Omit<Subscription, 'id' | 'ownerId'> & { id?: string }) => Promise<void>;
}) {
  const [name, setName] = useState('');
  const [amountRaw, setAmountRaw] = useState('');
  const [billingCycle, setBillingCycle] = useState<BillingCycle>('monthly');
  const [category, setCategory] = useState<string>('Software');
  const [nextRenewalDate, setNextRenewalDate] = useState(defaultDate);
  const [status, setStatus] = useState<SubscriptionStatus>('active');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (initialSub) {
      setName(initialSub.name);
      setAmountRaw((initialSub.amountCents / 100).toFixed(2));
      setBillingCycle(initialSub.billingCycle);
      setCategory(initialSub.category);
      setNextRenewalDate(initialSub.nextRenewalDate);
      setStatus(initialSub.status);
    } else {
      setName('');
      setAmountRaw('');
      setBillingCycle('monthly');
      setCategory('Software');
      setNextRenewalDate(defaultDate);
      setStatus('active');
    }
    setError(null);
  }, [open, initialSub, defaultDate]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const check = validateSubscriptionInput({
      name,
      amountRaw,
      category,
      nextRenewalDate,
    });
    if (!check.valid) {
      setError(check.error);
      return;
    }
    setSubmitting(true);
    try {
      await onSave({
        id: initialSub?.id,
        name: name.trim(),
        amountCents: check.amountCents,
        billingCycle,
        category,
        nextRenewalDate,
        status,
        autoLog: true,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save subscription.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalShell
      title={initialSub ? 'Edit Subscription' : 'Add Recurring Subscription'}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="sub-name" className="block text-xs font-medium text-slate-700 mb-1">
            Service Name
          </label>
          <input
            id="sub-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Liquid Home Fiber"
            maxLength={80}
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-700"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="sub-amount" className="block text-xs font-medium text-slate-700 mb-1">
              Amount ({currency})
            </label>
            <input
              id="sub-amount"
              type="text"
              inputMode="decimal"
              value={amountRaw}
              onChange={(e) => setAmountRaw(e.target.value)}
              placeholder="350.00"
              className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-700"
            />
          </div>

          <div>
            <label htmlFor="sub-cycle" className="block text-xs font-medium text-slate-700 mb-1">
              Billing Cycle
            </label>
            <select
              id="sub-cycle"
              value={billingCycle}
              onChange={(e) => setBillingCycle(e.target.value as BillingCycle)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-emerald-700"
            >
              <option value="monthly">Monthly</option>
              <option value="yearly">Yearly</option>
              <option value="weekly">Weekly</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="sub-category" className="block text-xs font-medium text-slate-700 mb-1">
              Category
            </label>
            <select
              id="sub-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-emerald-700"
            >
              {EXPENSE_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="sub-date" className="block text-xs font-medium text-slate-700 mb-1">
              Next Renewal Date
            </label>
            <input
              id="sub-date"
              type="date"
              value={nextRenewalDate}
              onChange={(e) => setNextRenewalDate(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-700"
            />
          </div>
        </div>

        {error && (
          <p role="alert" className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
            {error}
          </p>
        )}

        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-lg transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="px-4 py-2 text-xs font-medium bg-emerald-700 text-white rounded-lg hover:bg-emerald-800 disabled:opacity-50 transition-colors"
          >
            {submitting ? 'Saving...' : initialSub ? 'Save Subscription' : 'Add Subscription'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

export function GoalModal({
  open,
  initialGoal,
  currency,
  onClose,
  onSave,
}: {
  open: boolean;
  initialGoal: SavingsGoal | null;
  currency: CurrencyCode;
  onClose: () => void;
  onSave: (draft: Omit<SavingsGoal, 'id' | 'ownerId'> & { id?: string }) => Promise<void>;
}) {
  const [name, setName] = useState('');
  const [targetRaw, setTargetRaw] = useState('');
  const [currentRaw, setCurrentRaw] = useState('0');
  const [monthlyRaw, setMonthlyRaw] = useState('');
  const [targetDate, setTargetDate] = useState('2027-12-31');
  const [category, setCategory] = useState<string>('Emergency');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (initialGoal) {
      setName(initialGoal.name);
      setTargetRaw((initialGoal.targetAmountCents / 100).toFixed(2));
      setCurrentRaw((initialGoal.currentAmountCents / 100).toFixed(2));
      setMonthlyRaw((initialGoal.monthlyContributionCents / 100).toFixed(2));
      setTargetDate(initialGoal.targetDate);
      setCategory(initialGoal.category);
    } else {
      setName('');
      setTargetRaw('');
      setCurrentRaw('0');
      setMonthlyRaw(currency === 'ZMW' ? '1500' : '250');
      setTargetDate('2027-12-31');
      setCategory('Emergency');
    }
    setError(null);
  }, [open, initialGoal, currency]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const check = validateGoalInput({
      name,
      targetRaw,
      currentRaw,
      monthlyRaw,
      targetDate,
    });
    if (!check.valid) {
      setError(check.error);
      return;
    }
    setSubmitting(true);
    try {
      await onSave({
        id: initialGoal?.id,
        name: name.trim(),
        targetAmountCents: check.targetAmountCents,
        currentAmountCents: check.currentAmountCents,
        monthlyContributionCents: check.monthlyContributionCents,
        targetDate,
        category,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save goal.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalShell title={initialGoal ? 'Edit Savings Goal' : 'New Savings Goal'} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="goal-name" className="block text-xs font-medium text-slate-700 mb-1">
            Goal Name
          </label>
          <input
            id="goal-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Land Plot Deposit"
            maxLength={80}
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-700"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="goal-target" className="block text-xs font-medium text-slate-700 mb-1">
              Target ({currency})
            </label>
            <input
              id="goal-target"
              type="text"
              inputMode="decimal"
              value={targetRaw}
              onChange={(e) => setTargetRaw(e.target.value)}
              placeholder="25000.00"
              className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-700"
            />
          </div>

          <div>
            <label htmlFor="goal-current" className="block text-xs font-medium text-slate-700 mb-1">
              Saved So Far ({currency})
            </label>
            <input
              id="goal-current"
              type="text"
              inputMode="decimal"
              value={currentRaw}
              onChange={(e) => setCurrentRaw(e.target.value)}
              placeholder="0.00"
              className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-700"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="goal-monthly" className="block text-xs font-medium text-slate-700 mb-1">
              Monthly Plan ({currency})
            </label>
            <input
              id="goal-monthly"
              type="text"
              inputMode="decimal"
              value={monthlyRaw}
              onChange={(e) => setMonthlyRaw(e.target.value)}
              placeholder="1500.00"
              className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-700"
            />
          </div>

          <div>
            <label htmlFor="goal-category" className="block text-xs font-medium text-slate-700 mb-1">
              Category
            </label>
            <select
              id="goal-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-emerald-700"
            >
              {GOAL_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="goal-date" className="block text-xs font-medium text-slate-700 mb-1">
            Target Date
          </label>
          <input
            id="goal-date"
            type="date"
            value={targetDate}
            onChange={(e) => setTargetDate(e.target.value)}
            className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-700"
          />
        </div>

        {error && (
          <p role="alert" className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
            {error}
          </p>
        )}

        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-lg transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="px-4 py-2 text-xs font-medium bg-emerald-700 text-white rounded-lg hover:bg-emerald-800 disabled:opacity-50 transition-colors"
          >
            {submitting ? 'Saving...' : initialGoal ? 'Save Goal' : 'Create Goal'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

export function ContributeGoalModal({
  goal,
  currency,
  onClose,
  onContribute,
}: {
  goal: SavingsGoal | null;
  currency: CurrencyCode;
  onClose: () => void;
  onContribute: (goal: SavingsGoal, addCents: number) => Promise<void>;
}) {
  const [amountRaw, setAmountRaw] = useState('100');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const presets = getQuickDepositPresets(currency);

  useEffect(() => {
    if (goal) {
      setAmountRaw(
        goal.monthlyContributionCents > 0
          ? (goal.monthlyContributionCents / 100).toFixed(2)
          : (presets[1] / 100).toFixed(2)
      );
      setError(null);
    }
  }, [goal]);

  if (!goal) return null;

  const remainingCents = Math.max(0, goal.targetAmountCents - goal.currentAmountCents);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cents = parseCurrencyToCents(amountRaw);
    if (!cents) {
      setError('Enter a valid positive contribution amount.');
      return;
    }
    setSubmitting(true);
    try {
      await onContribute(goal, cents);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to add contribution.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalShell title={`Contribute to ${goal.name}`} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="flex items-center justify-between text-xs text-slate-600 bg-slate-50 rounded-lg px-3 py-2.5">
          <span>Remaining to target</span>
          <span className="font-mono tabular-nums font-semibold text-slate-900">
            {formatCurrency(remainingCents, currency)}
          </span>
        </div>

        <div>
          <span className="block text-xs font-medium text-slate-700 mb-1.5">
            Quick Deposit Presets
          </span>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {presets.map((presetCents) => (
              <button
                key={presetCents}
                type="button"
                onClick={() => {
                  setAmountRaw((presetCents / 100).toFixed(2));
                  setError(null);
                }}
                className="px-2.5 py-2 text-xs font-mono tabular-nums font-medium border border-slate-200 rounded-lg hover:border-emerald-700 hover:bg-emerald-50/50 text-slate-800 transition-colors"
              >
                +{formatCurrency(presetCents, currency)}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label htmlFor="contribute-amount" className="block text-xs font-medium text-slate-700 mb-1">
            Contribution Amount ({currency})
          </label>
          <input
            id="contribute-amount"
            type="text"
            inputMode="decimal"
            value={amountRaw}
            onChange={(e) => setAmountRaw(e.target.value)}
            className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-700"
          />
        </div>

        {error && (
          <p role="alert" className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
            {error}
          </p>
        )}

        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-lg transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="px-4 py-2 text-xs font-medium bg-emerald-700 text-white rounded-lg hover:bg-emerald-800 disabled:opacity-50 transition-colors"
          >
            {submitting ? 'Saving...' : 'Add Contribution'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

export function BudgetLimitModal({
  target,
  currency,
  onClose,
  onSave,
  onRemove,
}: {
  target: { category: string; currentLimitCents: number | null } | null;
  currency: CurrencyCode;
  onClose: () => void;
  onSave: (category: string, limitCents: number) => Promise<void>;
  onRemove?: (category: string) => Promise<void>;
}) {
  const [limitRaw, setLimitRaw] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (target) {
      setLimitRaw(
        target.currentLimitCents
          ? (target.currentLimitCents / 100).toFixed(2)
          : currency === 'ZMW'
          ? '1500.00'
          : '300.00'
      );
      setError(null);
    }
  }, [target, currency]);

  if (!target) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cents = parseCurrencyToCents(limitRaw);
    if (!cents) {
      setError('Enter a valid positive monthly budget cap.');
      return;
    }
    setSubmitting(true);
    try {
      await onSave(target.category, cents);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save budget cap.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRemove = async () => {
    if (!onRemove) return;
    setSubmitting(true);
    try {
      await onRemove(target.category);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to remove budget cap.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalShell title={`Monthly Cap: ${target.category}`} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="budget-limit-input" className="block text-xs font-medium text-slate-700 mb-1">
            Monthly Spending Limit ({currency})
          </label>
          <input
            id="budget-limit-input"
            type="text"
            inputMode="decimal"
            value={limitRaw}
            onChange={(e) => setLimitRaw(e.target.value)}
            className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-700"
          />
        </div>

        {error && (
          <p role="alert" className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
            {error}
          </p>
        )}

        <div className="flex items-center justify-between gap-2 pt-2">
          <div>
            {target.currentLimitCents !== null && onRemove && (
              <button
                type="button"
                onClick={handleRemove}
                disabled={submitting}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-red-700 hover:bg-red-50 rounded-lg transition-colors"
              >
                <FontAwesomeIcon icon={faTrashCan} className="text-xs" />
                Remove Cap
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-lg transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 text-xs font-medium bg-emerald-700 text-white rounded-lg hover:bg-emerald-800 disabled:opacity-50 transition-colors"
            >
              {submitting ? 'Saving...' : 'Save Limit'}
            </button>
          </div>
        </div>
      </form>
    </ModalShell>
  );
}

export function BudgetManagerModal({
  open,
  monthKey,
  budgets,
  currency,
  onClose,
  onSaveCap,
  onRemoveCap,
  onCopyPrevious,
}: {
  open: boolean;
  monthKey: string;
  budgets: CategoryBudget[];
  currency: CurrencyCode;
  onClose: () => void;
  onSaveCap: (category: string, limitCents: number) => Promise<void>;
  onRemoveCap: (category: string) => Promise<void>;
  onCopyPrevious: () => Promise<number>;
}) {
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [savingCat, setSavingCat] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const map: Record<string, string> = {};
    for (const cat of EXPENSE_CATEGORIES) {
      const existing = budgets.find((b) => b.monthKey === monthKey && b.category === cat);
      map[cat] = existing ? (existing.monthlyLimitCents / 100).toFixed(2) : '';
    }
    setDrafts(map);
    setFeedback(null);
    setError(null);
  }, [open, monthKey, budgets]);

  if (!open) return null;

  const handleSaveRow = async (category: string) => {
    const raw = (drafts[category] || '').trim();
    if (!raw) {
      setSavingCat(category);
      try {
        await onRemoveCap(category);
        setFeedback(`Cleared cap for ${category}`);
        setError(null);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to clear cap.');
      } finally {
        setSavingCat(null);
      }
      return;
    }

    const cents = parseCurrencyToCents(raw);
    if (!cents) {
      setError(`Enter a valid positive limit for ${category}.`);
      return;
    }

    setSavingCat(category);
    try {
      await onSaveCap(category, cents);
      setFeedback(`Updated ${category} cap to ${formatCurrency(cents, currency)}`);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save cap.');
    } finally {
      setSavingCat(null);
    }
  };

  const handleCopy = async () => {
    setSavingCat('__copy__');
    try {
      const count = await onCopyPrevious();
      setFeedback(
        count > 0
          ? `Applied ${count} category caps for ${formatMonthLabel(monthKey)}`
          : 'All category caps from previous template are already configured.'
      );
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to copy caps.');
    } finally {
      setSavingCat(null);
    }
  };

  return (
    <ModalShell
      title={`Monthly Budget Caps · ${formatMonthLabel(monthKey)}`}
      onClose={onClose}
      maxWidthClass="max-w-lg"
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
          <span>Set monthly limits ({currency}) or leave blank to uncap.</span>
          <button
            type="button"
            onClick={handleCopy}
            disabled={savingCat !== null}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-slate-200 text-slate-700 rounded-lg hover:bg-slate-50 transition-colors"
          >
            <FontAwesomeIcon icon={faCopy} className="text-xs" />
            Copy Previous Month
          </button>
        </div>

        {error && (
          <p role="alert" className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
            {error}
          </p>
        )}
        {feedback && (
          <p className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
            {feedback}
          </p>
        )}

        <div className="max-h-[55vh] overflow-y-auto divide-y divide-slate-100 pr-1">
          {EXPENSE_CATEGORIES.map((category) => {
            const existing = budgets.find((b) => b.monthKey === monthKey && b.category === category);
            const isSaving = savingCat === category;
            return (
              <div key={category} className="py-2.5 flex items-center justify-between gap-3">
                <label
                  htmlFor={`cap-${category}`}
                  className="text-sm font-medium text-slate-900 min-w-[130px]"
                >
                  {category}
                </label>
                <div className="flex items-center gap-2 flex-1 justify-end">
                  <input
                    id={`cap-${category}`}
                    type="text"
                    inputMode="decimal"
                    value={drafts[category] ?? ''}
                    onChange={(e) =>
                      setDrafts((prev) => ({ ...prev, [category]: e.target.value }))
                    }
                    placeholder="No cap"
                    className="w-32 px-2.5 py-1.5 text-sm font-mono tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-700"
                  />
                  <button
                    type="button"
                    onClick={() => void handleSaveRow(category)}
                    disabled={isSaving}
                    aria-label={`Apply cap for ${category}`}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium bg-slate-900 text-white rounded-lg hover:bg-slate-800 disabled:opacity-50 transition-colors"
                  >
                    <FontAwesomeIcon icon={faCheck} className="text-[11px]" />
                    <span>{isSaving ? '...' : 'Save'}</span>
                  </button>
                  {existing && (
                    <button
                      type="button"
                      onClick={() => {
                        setDrafts((prev) => ({ ...prev, [category]: '' }));
                        void onRemoveCap(category);
                      }}
                      aria-label={`Clear cap for ${category}`}
                      className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors"
                    >
                      <FontAwesomeIcon icon={faTrashCan} className="text-xs" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex justify-end pt-2 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium bg-emerald-700 text-white rounded-lg hover:bg-emerald-800 transition-colors"
          >
            Done
          </button>
        </div>
      </div>
    </ModalShell>
  );
}
