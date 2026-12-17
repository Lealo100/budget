import { useMemo, useState } from 'react';
import type { IconDefinition } from '@fortawesome/fontawesome-svg-core';
import { faGoogle } from '@fortawesome/free-brands-svg-icons';
import {
  faBars,
  faBullseye,
  faCalendarDays,
  faChevronLeft,
  faChevronRight,
  faDatabase,
  faPlus,
  faReceipt,
  faRightFromBracket,
  faTableCellsLarge,
  faWallet,
  faXmark,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { GoalsSection } from './components/GoalsSection';
import {
  BudgetLimitModal,
  BudgetManagerModal,
  ContributeGoalModal,
  GoalModal,
  SubscriptionModal,
  TransactionModal,
} from './components/Modals';
import { RenewalCalendarStrip } from './components/RenewalCalendarStrip';
import { SpendingCharts } from './components/SpendingCharts';
import { TransactionsView } from './components/TransactionsView';
import {
  OfflineIndicator,
  PWAInstallButton,
} from './components/PWAInstallControls';
import { DEMO_MONTH_KEY, DEMO_TODAY } from './data/seedData';
import { useFinanceStore } from './hooks/useFinanceStore';
import {
  AppView,
  CurrencyCode,
  SavingsGoal,
  Subscription,
  Transaction,
} from './types/finance';
import {
  buildMonthlyTrend,
  calculateBudgetHealth,
  calculateCategoryBreakdown,
  calculateMonthlySummary,
  formatCurrency,
  formatMonthLabel,
  normalizeMonthlySubscriptionCents,
  shiftMonthKey,
} from './utils/budgetMath';

const NAV_ITEMS: { id: AppView; label: string; icon: IconDefinition }[] = [
  { id: 'overview', label: 'Overview', icon: faTableCellsLarge },
  { id: 'transactions', label: 'Transactions', icon: faReceipt },
  { id: 'subscriptions', label: 'Subscriptions', icon: faCalendarDays },
  { id: 'goals', label: 'Savings Goals', icon: faBullseye },
];

export default function App() {
  const store = useFinanceStore();
  const [activeView, setActiveView] = useState<AppView>('overview');
  const [monthKey, setMonthKey] = useState(DEMO_MONTH_KEY);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  // Modal states
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [duplicateTx, setDuplicateTx] = useState<Transaction | null>(null);

  const [subModalOpen, setSubModalOpen] = useState(false);
  const [editingSub, setEditingSub] = useState<Subscription | null>(null);

  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<SavingsGoal | null>(null);
  const [contributingGoal, setContributingGoal] = useState<SavingsGoal | null>(null);

  const [budgetModalTarget, setBudgetModalTarget] = useState<{
    category: string;
    currentLimitCents: number | null;
  } | null>(null);
  const [budgetManagerOpen, setBudgetManagerOpen] = useState(false);

  const summary = useMemo(
    () => calculateMonthlySummary(store.transactions, monthKey),
    [store.transactions, monthKey]
  );

  const expenseBreakdown = useMemo(
    () => calculateCategoryBreakdown(store.transactions, store.budgets, monthKey, 'expense'),
    [store.transactions, store.budgets, monthKey]
  );

  const incomeBreakdown = useMemo(
    () => calculateCategoryBreakdown(store.transactions, store.budgets, monthKey, 'income'),
    [store.transactions, store.budgets, monthKey]
  );

  const monthlyTrend = useMemo(
    () => buildMonthlyTrend(store.transactions, monthKey, 6),
    [store.transactions, monthKey]
  );

  const activeSubs = useMemo(
    () => store.subscriptions.filter((s) => s.status === 'active'),
    [store.subscriptions]
  );

  const recurringMonthlyCents = useMemo(
    () =>
      store.subscriptions.reduce(
        (sum, sub) => sum + normalizeMonthlySubscriptionCents(sub),
        0
      ),
    [store.subscriptions]
  );

  const budgetHealth = useMemo(
    () =>
      calculateBudgetHealth(
        expenseBreakdown,
        store.subscriptions,
        summary.netCents,
        DEMO_TODAY
      ),
    [expenseBreakdown, store.subscriptions, summary.netCents]
  );

  const defaultEntryDate = monthKey === DEMO_MONTH_KEY ? DEMO_TODAY : `${monthKey}-15`;

  const currentViewLabel =
    NAV_ITEMS.find((n) => n.id === activeView)?.label || 'Overview';

  const isCloudWorkspaceEmpty =
    store.isCloudMode &&
    !store.cloudLoading &&
    store.transactions.length === 0 &&
    store.subscriptions.length === 0 &&
    store.goals.length === 0;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      {/* Mobile Sidebar Backdrop */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/40 lg:hidden"
          onClick={() => setMobileNavOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Left Sidebar Navigation */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-white border-r border-slate-200 flex flex-col justify-between transition-transform duration-150 lg:sticky lg:top-0 lg:h-screen lg:shrink-0 lg:translate-x-0 ${
          mobileNavOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="p-5 space-y-6">
          <div className="flex items-center justify-between">
            <a
              href="#overview"
              onClick={(e) => {
                e.preventDefault();
                setActiveView('overview');
                setMobileNavOpen(false);
              }}
              className="inline-flex items-center gap-2.5 font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
            >
              <span
                className="w-7 h-7 rounded-lg bg-emerald-700 text-white inline-flex items-center justify-center text-xs shrink-0"
                aria-hidden="true"
              >
                <FontAwesomeIcon icon={faWallet} />
              </span>
              <span>Clearflow</span>
            </a>
            <button
              type="button"
              onClick={() => setMobileNavOpen(false)}
              aria-label="Close navigation"
              className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg lg:hidden"
            >
              <FontAwesomeIcon icon={faXmark} className="w-4 h-4" />
            </button>
          </div>

          <nav aria-label="Primary workspace navigation" className="space-y-1">
            {NAV_ITEMS.map((item) => {
              const isActive = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveView(item.id);
                    setMobileNavOpen(false);
                  }}
                  aria-current={isActive ? 'page' : undefined}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                    isActive
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                  }`}
                >
                  <FontAwesomeIcon icon={item.icon} fixedWidth className="text-sm shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="pt-4 border-t border-slate-200 space-y-2">
            <label
              htmlFor="currency-select"
              className="block text-xs font-medium text-slate-500"
            >
              Display Currency
            </label>
            <select
              id="currency-select"
              value={store.currency}
              onChange={(e) => void store.setCurrency(e.target.value as CurrencyCode)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-slate-50 text-slate-900 focus:outline-none focus:border-emerald-700"
            >
              <option value="ZMW">ZMW (K — Kwacha)</option>
              <option value="USD">USD ($)</option>
              <option value="EUR">EUR (€)</option>
              <option value="GBP">GBP (£)</option>
              <option value="CAD">CAD (CA$)</option>
              <option value="AUD">AUD (A$)</option>
              <option value="JPY">JPY (¥)</option>
            </select>
          </div>
        </div>

        {/* Account & Sync Footer */}
        <div className="p-5 border-t border-slate-200 space-y-3">
          <PWAInstallButton variant="sidebar" />
          {store.user ? (
            <div className="space-y-2.5">
              <div className="min-w-0">
                <p className="text-xs font-medium text-slate-900 truncate">
                  {store.user.displayName || 'Google Account'}
                </p>
                <p className="text-xs text-slate-500 truncate">
                  {store.user.email || 'Cloud sync enabled'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void store.handleSignOut()}
                className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium border border-slate-200 text-slate-700 rounded-lg hover:bg-slate-50 transition-colors"
              >
                <FontAwesomeIcon icon={faRightFromBracket} className="text-xs" />
                Sign out
              </button>
            </div>
          ) : (
            <div className="space-y-2.5">
              <div className="text-xs text-slate-500 leading-relaxed">
                Saved locally in this browser. Sign in to sync across devices.
              </div>
              <button
                type="button"
                onClick={() => void store.handleSignIn()}
                className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium bg-emerald-700 text-white rounded-lg hover:bg-emerald-800 transition-colors"
              >
                <FontAwesomeIcon icon={faGoogle} className="text-xs" />
                Sync with Google
              </button>
              {store.authError && (
                <p className="text-[11px] text-red-700 break-words">{store.authError}</p>
              )}
            </div>
          )}
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar */}
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-8 flex items-center justify-between gap-3 sticky top-0 z-30">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation"
              className="p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-lg lg:hidden shrink-0"
            >
              <FontAwesomeIcon icon={faBars} className="text-base" />
            </button>
            <div className="flex items-center gap-1.5 sm:gap-2 text-sm min-w-0">
              <span className="font-semibold text-slate-900 whitespace-nowrap hidden sm:inline">
                {currentViewLabel}
              </span>
              <span className="text-slate-300 hidden sm:inline" aria-hidden="true">
                /
              </span>
              <div className="inline-flex items-center gap-0.5 sm:gap-1">
                <button
                  type="button"
                  onClick={() => setMonthKey((prev) => shiftMonthKey(prev, -1))}
                  aria-label="Previous month"
                  className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors shrink-0"
                >
                  <FontAwesomeIcon icon={faChevronLeft} className="text-xs" />
                </button>
                <span className="text-xs sm:text-sm font-medium text-slate-800 min-w-[98px] sm:min-w-[118px] text-center whitespace-nowrap">
                  {formatMonthLabel(monthKey)}
                </span>
                <button
                  type="button"
                  onClick={() => setMonthKey((prev) => shiftMonthKey(prev, 1))}
                  aria-label="Next month"
                  className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors shrink-0"
                >
                  <FontAwesomeIcon icon={faChevronRight} className="text-xs" />
                </button>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton variant="header" />
            <button
              type="button"
              onClick={() => {
                setEditingTx(null);
                setDuplicateTx(null);
                setTxModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-medium bg-emerald-700 text-white rounded-lg hover:bg-emerald-800 transition-colors whitespace-nowrap shrink-0"
            >
              <FontAwesomeIcon icon={faPlus} className="text-xs" />
              <span>Log Entry</span>
            </button>
          </div>
        </header>

        {/* Main Workspace Viewport */}
        <main className="flex-1 p-4 sm:p-8 max-w-[1280px] w-full mx-auto space-y-6">
          {store.cloudError && (
            <div
              role="alert"
              className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-xs text-red-800"
            >
              Cloud sync error: {store.cloudError}
            </div>
          )}

          {isCloudWorkspaceEmpty && (
            <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Your cloud budget is empty
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Start logging entries from scratch or load sample December budget data to explore.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void store.loadSampleData()}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium border border-slate-200 text-slate-700 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
              >
                <FontAwesomeIcon icon={faDatabase} className="text-xs" />
                Load Sample Data
              </button>
            </div>
          )}

          {store.cloudLoading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4" aria-label="Loading budget summary">
              {[0, 1, 2, 3].map((idx) => (
                <div
                  key={idx}
                  className="bg-white border border-slate-200 rounded-xl p-5 h-28 animate-pulse"
                >
                  <div className="h-3 w-24 bg-slate-200 rounded" />
                  <div className="h-7 w-32 bg-slate-200 rounded mt-3" />
                  <div className="h-3 w-20 bg-slate-100 rounded mt-3" />
                </div>
              ))}
            </div>
          ) : (
            <>
              {activeView === 'overview' && (
                <>
                  {/* 4-Column KPI Summary Strip */}
                  <section
                    aria-label="Monthly budget summary"
                    className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
                  >
                    <div className="bg-white border border-slate-200 rounded-xl p-5">
                      <p className="text-xs font-medium text-slate-500">Net Cashflow</p>
                      <p
                        className={`text-2xl font-semibold font-mono tabular-nums mt-1.5 ${
                          summary.netCents >= 0 ? 'text-emerald-700' : 'text-red-700'
                        }`}
                      >
                        {summary.netCents >= 0 ? '+' : '−'}
                        {formatCurrency(Math.abs(summary.netCents), store.currency)}
                      </p>
                      <p className="text-xs text-slate-500 mt-2">
                        Savings rate{' '}
                        <span className="font-mono tabular-nums font-medium text-slate-700">
                          {summary.savingsRatePct}%
                        </span>
                        {budgetHealth.upcoming14DaySubsCents > 0 && (
                          <>
                            <span aria-hidden="true"> · </span>
                            <span>
                              After bills{' '}
                              <span className="font-mono tabular-nums font-medium text-slate-700">
                                {formatCurrency(budgetHealth.projectedAfterBillsCents, store.currency)}
                              </span>
                            </span>
                          </>
                        )}
                      </p>
                    </div>

                    <div className="bg-white border border-slate-200 rounded-xl p-5">
                      <p className="text-xs font-medium text-slate-500">Monthly Income</p>
                      <p className="text-2xl font-semibold font-mono tabular-nums text-slate-900 mt-1.5">
                        {formatCurrency(summary.incomeCents, store.currency)}
                      </p>
                      <p className="text-xs text-slate-500 mt-2">
                        {incomeBreakdown.length}{' '}
                        {incomeBreakdown.length === 1 ? 'income source' : 'income sources'}
                      </p>
                    </div>

                    <div className="bg-white border border-slate-200 rounded-xl p-5">
                      <p className="text-xs font-medium text-slate-500">Monthly Expenses</p>
                      <p className="text-2xl font-semibold font-mono tabular-nums text-slate-900 mt-1.5">
                        {formatCurrency(summary.expenseCents, store.currency)}
                      </p>
                      <p className="text-xs text-slate-500 mt-2">
                        <span className="font-mono tabular-nums font-medium text-slate-700">
                          {summary.transactionCount}
                        </span>{' '}
                        entries
                        {budgetHealth.overBudgetCount > 0 ? (
                          <>
                            <span aria-hidden="true"> · </span>
                            <span className="text-red-700 font-medium">
                              {budgetHealth.overBudgetCount} over cap
                            </span>
                          </>
                        ) : budgetHealth.budgetUtilizationPct !== null ? (
                          <>
                            <span aria-hidden="true"> · </span>
                            <span className="font-mono tabular-nums font-medium text-slate-700">
                              {budgetHealth.budgetUtilizationPct}% of caps
                            </span>
                          </>
                        ) : null}
                      </p>
                    </div>

                    <div className="bg-white border border-slate-200 rounded-xl p-5">
                      <p className="text-xs font-medium text-slate-500">Recurring Monthly</p>
                      <p className="text-2xl font-semibold font-mono tabular-nums text-slate-900 mt-1.5">
                        {formatCurrency(recurringMonthlyCents, store.currency)}
                      </p>
                      <p className="text-xs text-slate-500 mt-2">
                        <span className="font-mono tabular-nums font-medium text-slate-700">
                          {activeSubs.length}
                        </span>{' '}
                        active
                        <span aria-hidden="true"> · </span>
                        <span className="font-mono tabular-nums font-medium text-amber-700">
                          {formatCurrency(budgetHealth.upcoming14DaySubsCents, store.currency)}
                        </span>{' '}
                        due 14d
                      </p>
                    </div>
                  </section>

                  {/* Category Breakdown & 6-Month Cashflow */}
                  <SpendingCharts
                    expenseBreakdown={expenseBreakdown}
                    incomeBreakdown={incomeBreakdown}
                    monthlyTrend={monthlyTrend}
                    budgetHealth={budgetHealth}
                    currency={store.currency}
                    selectedCategory={selectedCategory}
                    onSelectCategory={setSelectedCategory}
                    onEditBudget={(category, currentLimitCents) =>
                      setBudgetModalTarget({ category, currentLimitCents })
                    }
                    onOpenBudgetManager={() => setBudgetManagerOpen(true)}
                  />

                  {/* Upcoming Renewals Calendar Strip */}
                  <RenewalCalendarStrip
                    subscriptions={store.subscriptions}
                    currency={store.currency}
                    todayStr={DEMO_TODAY}
                    compact
                    onAddSubscription={() => {
                      setEditingSub(null);
                      setSubModalOpen(true);
                    }}
                    onEditSubscription={(sub) => {
                      setEditingSub(sub);
                      setSubModalOpen(true);
                    }}
                    onDeleteSubscription={(id) => void store.deleteSubscription(id)}
                    onToggleStatus={(sub) => void store.toggleSubscriptionStatus(sub)}
                    onMarkPaid={(sub) => void store.markSubscriptionPaid(sub)}
                  />

                  {/* Savings Goals Snapshot */}
                  <GoalsSection
                    goals={store.goals}
                    currency={store.currency}
                    todayStr={DEMO_TODAY}
                    compact
                    onAddGoal={() => {
                      setEditingGoal(null);
                      setGoalModalOpen(true);
                    }}
                    onEditGoal={(goal) => {
                      setEditingGoal(goal);
                      setGoalModalOpen(true);
                    }}
                    onContributeGoal={(goal) => setContributingGoal(goal)}
                    onDeleteGoal={(id) => void store.deleteGoal(id)}
                  />

                  {/* Recent Transactions */}
                  <TransactionsView
                    transactions={store.transactions}
                    monthKey={monthKey}
                    currency={store.currency}
                    selectedCategoryFilter={selectedCategory}
                    onClearCategoryFilter={() => setSelectedCategory(null)}
                    compact
                    onAddTransaction={() => {
                      setEditingTx(null);
                      setDuplicateTx(null);
                      setTxModalOpen(true);
                    }}
                    onEditTransaction={(tx) => {
                      setDuplicateTx(null);
                      setEditingTx(tx);
                      setTxModalOpen(true);
                    }}
                    onDuplicateTransaction={(tx) => {
                      setEditingTx(null);
                      setDuplicateTx(tx);
                      setTxModalOpen(true);
                    }}
                    onDeleteTransaction={(id) => void store.deleteTransaction(id)}
                    onViewAll={() => setActiveView('transactions')}
                  />
                </>
              )}

              {activeView === 'transactions' && (
                <TransactionsView
                  transactions={store.transactions}
                  monthKey={monthKey}
                  currency={store.currency}
                  selectedCategoryFilter={selectedCategory}
                  onClearCategoryFilter={() => setSelectedCategory(null)}
                  onAddTransaction={() => {
                    setEditingTx(null);
                    setDuplicateTx(null);
                    setTxModalOpen(true);
                  }}
                  onEditTransaction={(tx) => {
                    setDuplicateTx(null);
                    setEditingTx(tx);
                    setTxModalOpen(true);
                  }}
                  onDuplicateTransaction={(tx) => {
                    setEditingTx(null);
                    setDuplicateTx(tx);
                    setTxModalOpen(true);
                  }}
                  onDeleteTransaction={(id) => void store.deleteTransaction(id)}
                />
              )}

              {activeView === 'subscriptions' && (
                <RenewalCalendarStrip
                  subscriptions={store.subscriptions}
                  currency={store.currency}
                  todayStr={DEMO_TODAY}
                  onAddSubscription={() => {
                    setEditingSub(null);
                    setSubModalOpen(true);
                  }}
                  onEditSubscription={(sub) => {
                    setEditingSub(sub);
                    setSubModalOpen(true);
                  }}
                  onDeleteSubscription={(id) => void store.deleteSubscription(id)}
                  onToggleStatus={(sub) => void store.toggleSubscriptionStatus(sub)}
                  onMarkPaid={(sub) => void store.markSubscriptionPaid(sub)}
                />
              )}

              {activeView === 'goals' && (
                <GoalsSection
                  goals={store.goals}
                  currency={store.currency}
                  todayStr={DEMO_TODAY}
                  onAddGoal={() => {
                    setEditingGoal(null);
                    setGoalModalOpen(true);
                  }}
                  onEditGoal={(goal) => {
                    setEditingGoal(goal);
                    setGoalModalOpen(true);
                  }}
                  onContributeGoal={(goal) => setContributingGoal(goal)}
                  onDeleteGoal={(id) => void store.deleteGoal(id)}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Modals */}
      <TransactionModal
        open={txModalOpen}
        initialTx={editingTx}
        duplicateFrom={duplicateTx}
        defaultDate={defaultEntryDate}
        currency={store.currency}
        onClose={() => {
          setTxModalOpen(false);
          setEditingTx(null);
          setDuplicateTx(null);
        }}
        onSave={store.saveTransaction}
      />

      <SubscriptionModal
        open={subModalOpen}
        initialSub={editingSub}
        defaultDate={DEMO_TODAY}
        currency={store.currency}
        onClose={() => {
          setSubModalOpen(false);
          setEditingSub(null);
        }}
        onSave={store.saveSubscription}
      />

      <GoalModal
        open={goalModalOpen}
        initialGoal={editingGoal}
        currency={store.currency}
        onClose={() => {
          setGoalModalOpen(false);
          setEditingGoal(null);
        }}
        onSave={store.saveGoal}
      />

      <ContributeGoalModal
        goal={contributingGoal}
        currency={store.currency}
        onClose={() => setContributingGoal(null)}
        onContribute={store.contributeToGoal}
      />

      <BudgetLimitModal
        target={budgetModalTarget}
        currency={store.currency}
        onClose={() => setBudgetModalTarget(null)}
        onSave={async (category, limitCents) => {
          await store.saveCategoryBudget(category, monthKey, limitCents);
        }}
        onRemove={async (category) => {
          await store.deleteCategoryBudget(category, monthKey);
        }}
      />

      <BudgetManagerModal
        open={budgetManagerOpen}
        monthKey={monthKey}
        budgets={store.budgets}
        currency={store.currency}
        onClose={() => setBudgetManagerOpen(false)}
        onSaveCap={async (category, limitCents) => {
          await store.saveCategoryBudget(category, monthKey, limitCents);
        }}
        onRemoveCap={async (category) => {
          await store.deleteCategoryBudget(category, monthKey);
        }}
        onCopyPrevious={() => store.copyBudgetsFromPreviousMonth(monthKey)}
      />

      <OfflineIndicator />
    </div>
  );
}
