import { useMemo, useState } from 'react';
import { faChartPie, faSliders } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { CurrencyCode, TransactionType } from '../types/finance';
import {
  BudgetHealthMetrics,
  CategoryBreakdownItem,
  MonthlyTrendPoint,
  formatCurrency,
} from '../utils/budgetMath';

interface SpendingChartsProps {
  expenseBreakdown: CategoryBreakdownItem[];
  incomeBreakdown: CategoryBreakdownItem[];
  monthlyTrend: MonthlyTrendPoint[];
  budgetHealth: BudgetHealthMetrics;
  currency: CurrencyCode;
  selectedCategory: string | null;
  onSelectCategory: (category: string | null) => void;
  onEditBudget: (category: string, currentLimitCents: number | null) => void;
  onOpenBudgetManager: () => void;
}

const STATUS_BADGE_MAP: Record<CategoryBreakdownItem['status'], { label: string; className: string }> = {
  'on-track': {
    label: 'On track',
    className: 'text-emerald-700',
  },
  'near-limit': {
    label: 'Near limit',
    className: 'text-amber-700',
  },
  'over-budget': {
    label: 'Over budget',
    className: 'text-red-700',
  },
  unbudgeted: {
    label: 'No cap',
    className: 'text-slate-500',
  },
};

export function SpendingCharts({
  expenseBreakdown,
  incomeBreakdown,
  monthlyTrend,
  budgetHealth,
  currency,
  selectedCategory,
  onSelectCategory,
  onEditBudget,
  onOpenBudgetManager,
}: SpendingChartsProps) {
  const [breakdownType, setBreakdownType] = useState<TransactionType>('expense');
  const [hoveredCategory, setHoveredCategory] = useState<string | null>(null);
  const [hoveredMonthKey, setHoveredMonthKey] = useState<string | null>(null);

  const activeItems = breakdownType === 'expense' ? expenseBreakdown : incomeBreakdown;
  const totalAmountCents = useMemo(
    () => activeItems.reduce((sum, item) => sum + item.amountCents, 0),
    [activeItems]
  );

  // Build SVG Donut arcs cleanly
  const donutSegments = useMemo(() => {
    const positiveItems = activeItems.filter((item) => item.amountCents > 0);
    if (positiveItems.length === 0 || totalAmountCents === 0) return [];
    const radius = 68;
    const circumference = 2 * Math.PI * radius;
    let accumulatedPct = 0;

    return positiveItems.map((item) => {
      const fraction = item.amountCents / totalAmountCents;
      const dashLength = Math.max(2, fraction * circumference - 2);
      const dashOffset = -accumulatedPct * circumference;
      accumulatedPct += fraction;
      return {
        ...item,
        radius,
        circumference,
        dashArray: `${dashLength} ${circumference}`,
        dashOffset,
      };
    });
  }, [activeItems, totalAmountCents]);

  const focusedItem = useMemo(() => {
    const target = hoveredCategory || selectedCategory;
    if (!target) return null;
    return activeItems.find((i) => i.category === target) ?? null;
  }, [activeItems, hoveredCategory, selectedCategory]);

  const maxTrendCents = useMemo(() => {
    let maxVal = 10000;
    for (const pt of monthlyTrend) {
      if (pt.incomeCents > maxVal) maxVal = pt.incomeCents;
      if (pt.expenseCents > maxVal) maxVal = pt.expenseCents;
    }
    return maxVal;
  }, [monthlyTrend]);

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
      {/* Category Breakdown Donut & Budget Bars */}
      <section className="xl:col-span-7 bg-white border border-slate-200 rounded-xl p-6 flex flex-col gap-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Category Breakdown
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Click any category to filter the ledger or adjust monthly limits.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {breakdownType === 'expense' && (
              <button
                type="button"
                onClick={onOpenBudgetManager}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-slate-200 text-slate-700 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
              >
                <FontAwesomeIcon icon={faSliders} className="text-[11px]" />
                <span>Manage Caps</span>
              </button>
            )}
            <div
              className="inline-flex items-center p-1 bg-slate-100 rounded-lg"
              role="tablist"
              aria-label="Breakdown type"
            >
              <button
                type="button"
                role="tab"
                aria-selected={breakdownType === 'expense'}
                onClick={() => {
                  setBreakdownType('expense');
                  onSelectCategory(null);
                }}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  breakdownType === 'expense'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Expenses
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={breakdownType === 'income'}
                onClick={() => {
                  setBreakdownType('income');
                  onSelectCategory(null);
                }}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  breakdownType === 'income'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Income
              </button>
            </div>
          </div>
        </div>

        {breakdownType === 'expense' && budgetHealth.totalBudgetCapCents > 0 && (
          <div className="bg-slate-50 rounded-lg px-4 py-3 space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-medium text-slate-700">
                Capped Categories Pool{' '}
                <span className="font-mono tabular-nums text-slate-900">
                  ({budgetHealth.budgetUtilizationPct ?? 0}%)
                </span>
              </span>
              <span className="inline-flex flex-wrap items-center gap-x-2 font-mono tabular-nums text-slate-700">
                <span className="whitespace-nowrap">
                  {formatCurrency(budgetHealth.totalBudgetedSpentCents, currency)} /{' '}
                  {formatCurrency(budgetHealth.totalBudgetCapCents, currency)}
                </span>
                <span aria-hidden="true" className="text-slate-300">
                  ·
                </span>
                <span
                  className={`whitespace-nowrap ${
                    budgetHealth.remainingBudgetCents >= 0
                      ? 'text-emerald-700 font-medium'
                      : 'text-red-700 font-medium'
                  }`}
                >
                  {budgetHealth.remainingBudgetCents >= 0
                    ? `${formatCurrency(budgetHealth.remainingBudgetCents, currency)} left`
                    : `${formatCurrency(Math.abs(budgetHealth.remainingBudgetCents), currency)} over`}
                </span>
              </span>
            </div>
            <div className="h-1.5 bg-slate-200 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-200 ${
                  budgetHealth.remainingBudgetCents < 0
                    ? 'bg-red-600'
                    : (budgetHealth.budgetUtilizationPct ?? 0) >= 85
                    ? 'bg-amber-600'
                    : 'bg-emerald-700'
                }`}
                style={{
                  width: `${Math.min(100, budgetHealth.budgetUtilizationPct ?? 0)}%`,
                }}
              />
            </div>
          </div>
        )}

        {activeItems.length === 0 ? (
          <div className="py-12 text-center border border-dashed border-slate-200 rounded-lg space-y-2">
            <div className="text-slate-400 text-xl" aria-hidden="true">
              <FontAwesomeIcon icon={faChartPie} />
            </div>
            <p className="text-sm font-medium text-slate-700">
              No {breakdownType} entries logged for this month
            </p>
            <p className="text-xs text-slate-500">
              Log an entry to visualize your {breakdownType} distribution by category.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
            {/* Interactive Donut Chart */}
            <div className="md:col-span-5 flex flex-col items-center justify-center">
              <div className="relative w-48 h-48 flex items-center justify-center">
                <svg
                  viewBox="0 0 160 160"
                  className="w-full h-full -rotate-90"
                  role="img"
                  aria-label={`${breakdownType} category breakdown donut chart`}
                >
                  <circle
                    cx="80"
                    cy="80"
                    r="68"
                    fill="none"
                    stroke="#F1F5F9"
                    strokeWidth="15"
                  />
                  {donutSegments.map((seg) => {
                    const isDimmed =
                      (hoveredCategory || selectedCategory) &&
                      hoveredCategory !== seg.category &&
                      selectedCategory !== seg.category;
                    return (
                      <circle
                        key={seg.category}
                        cx="80"
                        cy="80"
                        r={seg.radius}
                        fill="none"
                        stroke={seg.color}
                        strokeWidth="15"
                        strokeDasharray={seg.dashArray}
                        strokeDashoffset={seg.dashOffset}
                        strokeLinecap="butt"
                        opacity={isDimmed ? 0.3 : 1}
                        className="cursor-pointer transition-opacity duration-150"
                        onMouseEnter={() => setHoveredCategory(seg.category)}
                        onMouseLeave={() => setHoveredCategory(null)}
                        onClick={() =>
                          onSelectCategory(
                            selectedCategory === seg.category ? null : seg.category
                          )
                        }
                      />
                    );
                  })}
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-5">
                  <span className="text-[11px] text-slate-500 truncate max-w-[116px]">
                    {focusedItem ? focusedItem.category : `Total ${breakdownType}`}
                  </span>
                  <span className="text-[15px] font-semibold font-mono tabular-nums text-slate-900 mt-0.5 whitespace-nowrap">
                    {formatCurrency(
                      focusedItem ? focusedItem.amountCents : totalAmountCents,
                      currency
                    )}
                  </span>
                  {focusedItem && (
                    <span className="text-[11px] font-mono tabular-nums text-slate-500">
                      {focusedItem.sharePct}%
                    </span>
                  )}
                </div>
              </div>
              {selectedCategory && (
                <button
                  type="button"
                  onClick={() => onSelectCategory(null)}
                  className="mt-2 text-xs font-medium text-emerald-700 hover:text-emerald-800 underline underline-offset-2"
                >
                  Clear filter ({selectedCategory})
                </button>
              )}
            </div>

            {/* Category Progress & Budget Cap Rows */}
            <div className="md:col-span-7 space-y-2">
              {activeItems.map((item) => {
                const isSelected = selectedCategory === item.category;
                const statusMeta = STATUS_BADGE_MAP[item.status];
                const barWidthPct =
                  item.utilizationPct !== null
                    ? Math.min(100, item.utilizationPct)
                    : Math.min(100, item.sharePct);

                return (
                  <div
                    key={item.category}
                    onMouseEnter={() => setHoveredCategory(item.category)}
                    onMouseLeave={() => setHoveredCategory(null)}
                    className={`rounded-lg px-3 py-1.5 transition-colors ${
                      isSelected ? 'bg-slate-100' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-sm">
                      <button
                        type="button"
                        onClick={() =>
                          onSelectCategory(isSelected ? null : item.category)
                        }
                        className="flex items-center gap-2.5 text-left min-w-0 flex-1 focus-visible:outline-2 focus-visible:outline-emerald-700 rounded"
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-xs shrink-0"
                          style={{ backgroundColor: item.color }}
                          aria-hidden="true"
                        />
                        <span className="font-medium text-slate-900 truncate">
                          {item.category}
                        </span>
                        <span className="text-xs font-mono tabular-nums text-slate-500 shrink-0">
                          {item.sharePct}%
                        </span>
                      </button>

                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-mono tabular-nums font-medium text-slate-900 text-xs sm:text-sm">
                          {formatCurrency(item.amountCents, currency)}
                        </span>
                        {breakdownType === 'expense' && (
                          <button
                            type="button"
                            onClick={() =>
                              onEditBudget(item.category, item.budgetLimitCents)
                            }
                            aria-label={`Edit budget limit for ${item.category}`}
                            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-md hover:bg-slate-200/60 transition-colors"
                          >
                            <FontAwesomeIcon icon={faSliders} className="text-xs" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="mt-1.5 flex items-center gap-3">
                      <div className="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-200"
                          style={{
                            width: `${barWidthPct}%`,
                            backgroundColor:
                              item.status === 'over-budget'
                                ? '#DC2626'
                                : item.status === 'near-limit'
                                ? '#D97706'
                                : item.color,
                          }}
                        />
                      </div>
                      {breakdownType === 'expense' && (
                        <div className="flex items-center gap-1.5 text-[11px] shrink-0">
                          <span className={statusMeta.className}>
                            {statusMeta.label}
                          </span>
                          {item.budgetLimitCents !== null && (
                            <>
                              <span aria-hidden="true" className="text-slate-300">
                                ·
                              </span>
                              <span className="font-mono tabular-nums text-slate-500">
                                Cap {formatCurrency(item.budgetLimitCents, currency)}
                              </span>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* 6-Month Cashflow Comparison Chart */}
      <section className="xl:col-span-5 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              6-Month Cashflow
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Income versus total monthly spending.
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs text-slate-600 shrink-0">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-emerald-700" aria-hidden="true" />
              Income
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-slate-900" aria-hidden="true" />
              Expenses
            </span>
          </div>
        </div>

        <div className="flex items-end justify-between gap-2 sm:gap-4 h-48 pt-6 border-b border-slate-200 pb-2">
          {monthlyTrend.map((pt) => {
            const incomePct = Math.round((pt.incomeCents / maxTrendCents) * 100);
            const expensePct = Math.round((pt.expenseCents / maxTrendCents) * 100);
            const isHovered = hoveredMonthKey === pt.monthKey;

            return (
              <div
                key={pt.monthKey}
                onMouseEnter={() => setHoveredMonthKey(pt.monthKey)}
                onMouseLeave={() => setHoveredMonthKey(null)}
                className="flex-1 flex flex-col items-center h-full justify-end group relative"
              >
                {isHovered && (
                  <div className="absolute -top-2 z-10 bg-slate-900 text-white text-[11px] rounded-md px-2 py-1 whitespace-nowrap shadow-sm pointer-events-none">
                    <div className="font-mono tabular-nums">
                      In: {formatCurrency(pt.incomeCents, currency)}
                    </div>
                    <div className="font-mono tabular-nums text-slate-300">
                      Out: {formatCurrency(pt.expenseCents, currency)}
                    </div>
                  </div>
                )}
                <div className="w-full flex items-end justify-center gap-1.5 h-36">
                  <div
                    className="w-3 sm:w-4 bg-emerald-700 rounded-t-xs transition-opacity duration-150"
                    style={{
                      height: `${Math.max(pt.incomeCents > 0 ? 4 : 0, incomePct)}%`,
                    }}
                    aria-label={`${pt.label} income ${formatCurrency(pt.incomeCents, currency)}`}
                  />
                  <div
                    className="w-3 sm:w-4 bg-slate-900 rounded-t-xs transition-opacity duration-150"
                    style={{
                      height: `${Math.max(pt.expenseCents > 0 ? 4 : 0, expensePct)}%`,
                    }}
                    aria-label={`${pt.label} expenses ${formatCurrency(pt.expenseCents, currency)}`}
                  />
                </div>
                <span className="mt-2 text-xs text-slate-600 font-medium">
                  {pt.label}
                </span>
              </div>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <span>Hover any month to inspect exact cashflow</span>
          <span className="font-mono tabular-nums text-slate-700 whitespace-nowrap shrink-0">
            Peak: {formatCurrency(maxTrendCents, currency)}
          </span>
        </div>
      </section>
    </div>
  );
}
