import { useMemo, useState } from 'react';
import {
  faArrowRight,
  faCopy,
  faDownload,
  faMagnifyingGlass,
  faPen,
  faPlus,
  faReceipt,
  faSort,
  faSortDown,
  faSortUp,
  faTrashCan,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  CurrencyCode,
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  Transaction,
} from '../types/finance';
import {
  exportTransactionsCsv,
  formatCurrency,
  formatShortDate,
  getMonthKey,
} from '../utils/budgetMath';

type SortField = 'date' | 'category' | 'amount';
type SortDirection = 'asc' | 'desc';

interface TransactionsViewProps {
  transactions: Transaction[];
  monthKey: string;
  currency: CurrencyCode;
  selectedCategoryFilter: string | null;
  onClearCategoryFilter: () => void;
  compact?: boolean;
  onAddTransaction: () => void;
  onEditTransaction: (tx: Transaction) => void;
  onDuplicateTransaction?: (tx: Transaction) => void;
  onDeleteTransaction: (id: string) => void;
  onViewAll?: () => void;
}

export function TransactionsView({
  transactions,
  monthKey,
  currency,
  selectedCategoryFilter,
  onClearCategoryFilter,
  compact = false,
  onAddTransaction,
  onEditTransaction,
  onDuplicateTransaction,
  onDeleteTransaction,
  onViewAll,
}: TransactionsViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'income' | 'expense'>('all');
  const [categorySelect, setCategorySelect] = useState<string>('all');
  const [sortField, setSortField] = useState<SortField>('date');
  const [sortDir, setSortDir] = useState<SortDirection>('desc');

  const activeCategory =
    selectedCategoryFilter || (categorySelect !== 'all' ? categorySelect : null);

  const monthTransactions = useMemo(() => {
    return transactions.filter((tx) => getMonthKey(tx.date) === monthKey);
  }, [transactions, monthKey]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const matched = monthTransactions.filter((tx) => {
      if (typeFilter !== 'all' && tx.type !== typeFilter) return false;
      if (activeCategory && tx.category !== activeCategory) return false;
      if (
        q &&
        !tx.description.toLowerCase().includes(q) &&
        !tx.category.toLowerCase().includes(q) &&
        !(tx.notes || '').toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });

    return [...matched].sort((a, b) => {
      let cmp = 0;
      if (sortField === 'date') {
        cmp = a.date.localeCompare(b.date) || a.description.localeCompare(b.description);
      } else if (sortField === 'category') {
        cmp = a.category.localeCompare(b.category) || b.date.localeCompare(a.date);
      } else {
        const aVal = a.type === 'income' ? a.amountCents : -a.amountCents;
        const bVal = b.type === 'income' ? b.amountCents : -b.amountCents;
        cmp = aVal - bVal;
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [monthTransactions, typeFilter, activeCategory, searchQuery, sortField, sortDir]);

  const filteredTotals = useMemo(() => {
    let inflowCents = 0;
    let outflowCents = 0;
    for (const tx of filtered) {
      if (tx.type === 'income') inflowCents += tx.amountCents;
      else outflowCents += tx.amountCents;
    }
    return {
      inflowCents,
      outflowCents,
      netCents: inflowCents - outflowCents,
    };
  }, [filtered]);

  const allCategories = useMemo(
    () => Array.from(new Set([...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES])),
    []
  );

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir(field === 'category' ? 'asc' : 'desc');
    }
  };

  const renderSortIcon = (field: SortField) => {
    if (sortField !== field) {
      return <FontAwesomeIcon icon={faSort} className="text-[10px] text-slate-300" />;
    }
    return (
      <FontAwesomeIcon
        icon={sortDir === 'asc' ? faSortUp : faSortDown}
        className="text-[10px] text-slate-700"
      />
    );
  };

  const handleDownloadCsv = () => {
    const csv = exportTransactionsCsv(filtered, currency);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `clearflow-${monthKey}-${currency.toLowerCase()}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const rowsToRender = compact ? filtered.slice(0, 8) : filtered;

  return (
    <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            {compact ? 'Recent Transactions' : 'Monthly Ledger'}
          </h2>
          <div className="flex items-center gap-2 text-xs text-slate-500 mt-0.5">
            <span>
              <strong className="font-mono tabular-nums text-slate-700">
                {filtered.length}
              </strong>{' '}
              {filtered.length === 1 ? 'entry' : 'entries'}
            </span>
            {activeCategory && (
              <>
                <span aria-hidden="true">·</span>
                <span>Filtered by {activeCategory}</span>
                <button
                  type="button"
                  onClick={() => {
                    onClearCategoryFilter();
                    setCategorySelect('all');
                  }}
                  className="text-emerald-700 hover:text-emerald-800 underline underline-offset-2"
                >
                  Clear
                </button>
              </>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!compact && (
            <button
              type="button"
              onClick={handleDownloadCsv}
              disabled={filtered.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-slate-200 text-slate-700 rounded-lg hover:bg-slate-50 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0"
            >
              <FontAwesomeIcon icon={faDownload} className="text-xs" />
              Export CSV
            </button>
          )}
          {compact && onViewAll && (
            <button
              type="button"
              onClick={onViewAll}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 hover:text-slate-900 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              <span>View Full Ledger</span>
              <FontAwesomeIcon icon={faArrowRight} className="text-[11px]" />
            </button>
          )}
          <button
            type="button"
            onClick={onAddTransaction}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-slate-900 text-white rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            <FontAwesomeIcon icon={faPlus} className="text-xs" />
            Log Entry
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[220px]">
          <div className="relative flex-1 max-w-xs">
            <FontAwesomeIcon
              icon={faMagnifyingGlass}
              className="text-xs text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search merchant or note..."
              aria-label="Search transactions"
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-emerald-700"
            />
          </div>

          {!compact && (
            <select
              value={selectedCategoryFilter || categorySelect}
              onChange={(e) => {
                onClearCategoryFilter();
                setCategorySelect(e.target.value);
              }}
              aria-label="Filter by category"
              className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white text-slate-700 focus:outline-none focus:border-emerald-700"
            >
              <option value="all">All categories</option>
              {allCategories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg">
          {(['all', 'income', 'expense'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTypeFilter(t)}
              className={`px-3 py-1 text-xs font-medium rounded-md capitalize transition-colors whitespace-nowrap ${
                typeFilter === t
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t === 'expense' ? 'Expenses' : t}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      {rowsToRender.length === 0 ? (
        <div className="py-10 text-center border border-dashed border-slate-200 rounded-lg space-y-2">
          <div className="text-slate-400 text-xl" aria-hidden="true">
            <FontAwesomeIcon icon={faReceipt} />
          </div>
          <p className="text-sm font-medium text-slate-700">
            No matching transactions for this month
          </p>
          <p className="text-xs text-slate-500">
            Log an income deposit or expense to see it reflected in your monthly budget.
          </p>
          <button
            type="button"
            onClick={onAddTransaction}
            className="mt-2 inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-emerald-700 text-white rounded-lg hover:bg-emerald-800 transition-colors"
          >
            <FontAwesomeIcon icon={faPlus} className="text-xs" />
            Log First Entry
          </button>
        </div>
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                  <th className="py-2.5 pr-4">
                    <button
                      type="button"
                      onClick={() => handleSort('date')}
                      className="inline-flex items-center gap-1.5 hover:text-slate-900 transition-colors"
                    >
                      <span>Date</span>
                      {renderSortIcon('date')}
                    </button>
                  </th>
                  <th className="py-2.5 pr-4">Description</th>
                  <th className="py-2.5 pr-4">
                    <button
                      type="button"
                      onClick={() => handleSort('category')}
                      className="inline-flex items-center gap-1.5 hover:text-slate-900 transition-colors"
                    >
                      <span>Category</span>
                      {renderSortIcon('category')}
                    </button>
                  </th>
                  <th className="py-2.5 pr-4 text-right">
                    <button
                      type="button"
                      onClick={() => handleSort('amount')}
                      className="inline-flex items-center gap-1.5 hover:text-slate-900 transition-colors ml-auto"
                    >
                      <span>Amount</span>
                      {renderSortIcon('amount')}
                    </button>
                  </th>
                  <th className="py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {rowsToRender.map((tx) => (
                  <tr key={tx.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 pr-4 font-mono tabular-nums text-xs text-slate-500 whitespace-nowrap">
                      {formatShortDate(tx.date)}
                    </td>
                    <td className="py-3 pr-4 min-w-[180px]">
                      <div className="font-medium text-slate-900">{tx.description}</div>
                      {tx.notes && (
                        <div className="text-xs text-slate-500 truncate max-w-xs">
                          {tx.notes}
                        </div>
                      )}
                    </td>
                    <td className="py-3 pr-4 text-xs text-slate-600 whitespace-nowrap">
                      <span>{tx.category}</span>
                      <span className="text-slate-400">
                        {' '}
                        · {tx.type === 'income' ? 'Income' : 'Expense'}
                      </span>
                    </td>
                    <td
                      className={`py-3 pr-4 text-right font-mono tabular-nums font-medium whitespace-nowrap ${
                        tx.type === 'income' ? 'text-emerald-700' : 'text-slate-900'
                      }`}
                    >
                      {tx.type === 'income' ? '+' : '−'}
                      {formatCurrency(tx.amountCents, currency)}
                    </td>
                    <td className="py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        {onDuplicateTransaction && (
                          <button
                            type="button"
                            onClick={() => onDuplicateTransaction(tx)}
                            aria-label={`Duplicate '${tx.description}'`}
                            title="Duplicate entry"
                            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-md transition-colors"
                          >
                            <FontAwesomeIcon icon={faCopy} className="text-xs" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onEditTransaction(tx)}
                          aria-label={`Edit '${tx.description}'`}
                          className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-md transition-colors"
                        >
                          <FontAwesomeIcon icon={faPen} className="text-xs" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteTransaction(tx.id)}
                          aria-label={`Delete '${tx.description}'`}
                          className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors"
                        >
                          <FontAwesomeIcon icon={faTrashCan} className="text-xs" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
            <span>
              Showing {rowsToRender.length} of {filtered.length} matching{' '}
              {filtered.length === 1 ? 'entry' : 'entries'}
            </span>
            <div className="flex flex-wrap items-center gap-4">
              <span>
                Inflow{' '}
                <strong className="font-mono tabular-nums text-emerald-700 font-medium">
                  +{formatCurrency(filteredTotals.inflowCents, currency)}
                </strong>
              </span>
              <span>
                Outflow{' '}
                <strong className="font-mono tabular-nums text-slate-900 font-medium">
                  −{formatCurrency(filteredTotals.outflowCents, currency)}
                </strong>
              </span>
              <span>
                Net{' '}
                <strong
                  className={`font-mono tabular-nums font-semibold ${
                    filteredTotals.netCents >= 0 ? 'text-emerald-700' : 'text-red-700'
                  }`}
                >
                  {filteredTotals.netCents >= 0 ? '+' : '−'}
                  {formatCurrency(Math.abs(filteredTotals.netCents), currency)}
                </strong>
              </span>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
