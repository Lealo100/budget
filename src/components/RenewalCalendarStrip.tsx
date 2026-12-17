import { useMemo, useState } from 'react';
import {
  faBell,
  faCalendarDays,
  faChevronLeft,
  faChevronRight,
  faCircleCheck,
  faPause,
  faPen,
  faPlay,
  faPlus,
  faTrashCan,
  faXmark,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { BillingCycle, CurrencyCode, Subscription } from '../types/finance';
import {
  addDaysToDateString,
  advanceRenewalDate,
  formatCurrency,
  formatShortDate,
  getCalendarStripDays,
  normalizeMonthlySubscriptionCents,
} from '../utils/budgetMath';

interface RenewalCalendarStripProps {
  subscriptions: Subscription[];
  currency: CurrencyCode;
  todayStr: string;
  compact?: boolean;
  onAddSubscription: () => void;
  onEditSubscription: (sub: Subscription) => void;
  onDeleteSubscription: (id: string) => void;
  onToggleStatus: (sub: Subscription) => void;
  onMarkPaid: (sub: Subscription) => void;
}

export function RenewalCalendarStrip({
  subscriptions,
  currency,
  todayStr,
  compact = false,
  onAddSubscription,
  onEditSubscription,
  onDeleteSubscription,
  onToggleStatus,
  onMarkPaid,
}: RenewalCalendarStripProps) {
  const [stripStartDate, setStripStartDate] = useState(todayStr);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'paused'>('all');
  const [cycleFilter, setCycleFilter] = useState<'all' | BillingCycle>('all');
  const [lastPaidNotice, setLastPaidNotice] = useState<string | null>(null);

  const days = useMemo(
    () => getCalendarStripDays(subscriptions, stripStartDate, compact ? 14 : 21, todayStr),
    [subscriptions, stripStartDate, compact, todayStr]
  );

  const monthlyEquivalentCents = useMemo(
    () =>
      subscriptions.reduce(
        (sum, sub) => sum + normalizeMonthlySubscriptionCents(sub),
        0
      ),
    [subscriptions]
  );

  const annualizedCents = monthlyEquivalentCents * 12;

  const dueNowSubscriptions = useMemo(
    () =>
      subscriptions.filter(
        (sub) => sub.status === 'active' && sub.nextRenewalDate <= todayStr
      ),
    [subscriptions, todayStr]
  );

  const displayedSubscriptions = useMemo(() => {
    return [...subscriptions]
      .filter((sub) => {
        if (selectedDate && sub.nextRenewalDate !== selectedDate) return false;
        if (statusFilter !== 'all' && sub.status !== statusFilter) return false;
        if (cycleFilter !== 'all' && sub.billingCycle !== cycleFilter) return false;
        return true;
      })
      .sort((a, b) => a.nextRenewalDate.localeCompare(b.nextRenewalDate));
  }, [subscriptions, selectedDate, statusFilter, cycleFilter]);

  const upcomingWindowTotalCents = useMemo(
    () => days.reduce((sum, day) => sum + day.totalCents, 0),
    [days]
  );

  const handleConfirmMarkPaid = (sub: Subscription) => {
    const nextDate = advanceRenewalDate(sub.nextRenewalDate, sub.billingCycle);
    onMarkPaid(sub);
    setLastPaidNotice(
      `Logged ${formatCurrency(sub.amountCents, currency)} for ${sub.name} · Next renewal ${formatShortDate(nextDate)}`
    );
  };

  return (
    <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Upcoming Renewals Calendar
          </h2>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mt-1">
            <span className="whitespace-nowrap">
              Monthly run rate{' '}
              <strong className="font-mono tabular-nums font-medium text-slate-900">
                {formatCurrency(monthlyEquivalentCents, currency)}
              </strong>
            </span>
            <span aria-hidden="true">·</span>
            <span className="whitespace-nowrap">
              Annualized{' '}
              <strong className="font-mono tabular-nums font-medium text-slate-700">
                {formatCurrency(annualizedCents, currency)}
              </strong>
            </span>
            <span aria-hidden="true">·</span>
            <span className="whitespace-nowrap">
              Due in view{' '}
              <strong className="font-mono tabular-nums font-medium text-amber-700">
                {formatCurrency(upcomingWindowTotalCents, currency)}
              </strong>
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="inline-flex items-center border border-slate-200 rounded-lg bg-slate-50">
            <button
              type="button"
              onClick={() => setStripStartDate((prev) => addDaysToDateString(prev, -7))}
              aria-label="Previous 7 days"
              className="p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-l-lg transition-colors"
            >
              <FontAwesomeIcon icon={faChevronLeft} className="text-xs" />
            </button>
            <button
              type="button"
              onClick={() => {
                setStripStartDate(todayStr);
                setSelectedDate(null);
              }}
              className="px-3 py-1.5 text-xs font-medium text-slate-700 hover:text-slate-900 whitespace-nowrap"
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => setStripStartDate((prev) => addDaysToDateString(prev, 7))}
              aria-label="Next 7 days"
              className="p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-r-lg transition-colors"
            >
              <FontAwesomeIcon icon={faChevronRight} className="text-xs" />
            </button>
          </div>

          <button
            type="button"
            onClick={onAddSubscription}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-slate-900 text-white rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            <FontAwesomeIcon icon={faPlus} className="text-xs" />
            Add Subscription
          </button>
        </div>
      </div>

      {dueNowSubscriptions.length > 0 && (
        <div className="bg-amber-50 rounded-lg px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 text-amber-900">
            <FontAwesomeIcon icon={faBell} className="text-amber-700" />
            <span>
              <strong>{dueNowSubscriptions.length}</strong>{' '}
              {dueNowSubscriptions.length === 1 ? 'subscription is' : 'subscriptions are'} due today or overdue ({dueNowSubscriptions.map((s) => s.name).join(', ')}).
            </span>
          </div>
          <button
            type="button"
            onClick={() => handleConfirmMarkPaid(dueNowSubscriptions[0])}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 font-medium bg-white text-emerald-700 border border-amber-200 rounded-md hover:bg-emerald-50 transition-colors whitespace-nowrap shrink-0"
          >
            <FontAwesomeIcon icon={faCircleCheck} />
            <span>Mark {dueNowSubscriptions[0].name} Paid</span>
          </button>
        </div>
      )}

      {lastPaidNotice && (
        <div
          role="status"
          className="bg-emerald-50 rounded-lg px-4 py-2.5 flex items-center justify-between gap-3 text-xs text-emerald-900"
        >
          <span className="inline-flex items-center gap-2">
            <FontAwesomeIcon icon={faCircleCheck} className="text-emerald-700" />
            <span>{lastPaidNotice}</span>
          </span>
          <button
            type="button"
            onClick={() => setLastPaidNotice(null)}
            aria-label="Dismiss payment confirmation"
            className="p-1 text-emerald-700 hover:text-emerald-950 rounded"
          >
            <FontAwesomeIcon icon={faXmark} />
          </button>
        </div>
      )}

      {/* Horizontal Calendar Strip */}
      <div
        className="flex gap-2 overflow-x-auto pb-1 lg:grid lg:grid-cols-14 lg:overflow-visible"
        role="group"
        aria-label="Upcoming renewal dates"
      >
        {days.slice(0, 14).map((day) => {
          const isSelected = selectedDate === day.dateStr;
          const hasRenewals = day.renewals.length > 0;
          return (
            <button
              key={day.dateStr}
              type="button"
              onClick={() =>
                setSelectedDate(isSelected ? null : day.dateStr)
              }
              aria-pressed={isSelected}
              aria-label={`${day.monthShort} ${day.dayOfMonth}, ${day.renewals.length} renewals totaling ${formatCurrency(day.totalCents, currency)}`}
              className={`min-w-[68px] lg:min-w-0 flex flex-col items-center justify-between p-2.5 rounded-lg border text-center transition-colors min-h-[82px] shrink-0 ${
                isSelected
                  ? 'border-emerald-700 bg-emerald-50/70 text-slate-900'
                  : day.isToday
                  ? 'border-slate-900 bg-slate-50 text-slate-900'
                  : hasRenewals
                  ? 'border-amber-200 bg-amber-50/40 hover:border-amber-300 text-slate-900'
                  : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-600'
              }`}
            >
              <span className="text-[11px] font-medium text-slate-500">
                {day.weekdayShort}
              </span>
              <span className="text-sm font-semibold font-mono tabular-nums text-slate-900 my-0.5">
                {day.dayOfMonth}
              </span>
              {hasRenewals ? (
                <span className="text-[11px] font-mono tabular-nums font-medium text-amber-700 truncate max-w-full">
                  {formatCurrency(day.totalCents, currency)}
                </span>
              ) : (
                <span className="text-[11px] text-slate-300" aria-hidden="true">
                  —
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Filter & Queue Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
        <div className="flex items-center gap-2 text-xs text-slate-600">
          <span className="font-medium text-slate-900">
            {selectedDate
              ? `Renewals on ${formatShortDate(selectedDate)}`
              : 'Scheduled Subscriptions'}
          </span>
          {selectedDate && (
            <button
              type="button"
              onClick={() => setSelectedDate(null)}
              className="text-emerald-700 hover:text-emerald-800 underline underline-offset-2"
            >
              Show all dates
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!compact && (
            <div className="inline-flex items-center p-0.5 bg-slate-100 rounded-lg">
              {(['all', 'monthly', 'yearly', 'weekly'] as const).map((cycle) => (
                <button
                  key={cycle}
                  type="button"
                  onClick={() => setCycleFilter(cycle)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md capitalize transition-colors whitespace-nowrap ${
                    cycleFilter === cycle
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {cycle}
                </button>
              ))}
            </div>
          )}

          <div className="inline-flex items-center p-0.5 bg-slate-100 rounded-lg">
            {(['all', 'active', 'paused'] as const).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md capitalize transition-colors whitespace-nowrap ${
                  statusFilter === status
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {status}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Subscriptions List */}
      {displayedSubscriptions.length === 0 ? (
        <div className="py-10 text-center border border-dashed border-slate-200 rounded-lg space-y-2">
          <div className="text-slate-400 text-xl" aria-hidden="true">
            <FontAwesomeIcon icon={faCalendarDays} />
          </div>
          <p className="text-sm font-medium text-slate-700">
            {selectedDate
              ? `No renewals scheduled for ${formatShortDate(selectedDate)}`
              : 'No recurring subscriptions tracked yet'}
          </p>
          <p className="text-xs text-slate-500">
            Add recurring bills, software, or memberships to track renewal dates automatically.
          </p>
          {!selectedDate && (
            <button
              type="button"
              onClick={onAddSubscription}
              className="mt-2 inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-emerald-700 text-white rounded-lg hover:bg-emerald-800 transition-colors"
            >
              <FontAwesomeIcon icon={faPlus} className="text-xs" />
              Add First Subscription
            </button>
          )}
        </div>
      ) : (
        <div className="divide-y divide-slate-100">
          {(compact ? displayedSubscriptions.slice(0, 6) : displayedSubscriptions).map(
            (sub) => {
              const isOverdueOrToday = sub.status === 'active' && sub.nextRenewalDate <= todayStr;
              return (
                <div
                  key={sub.id}
                  className="py-3 flex flex-wrap items-center justify-between gap-3 hover:bg-slate-50/70 px-2 -mx-2 rounded-lg transition-colors"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span
                        className={`text-sm font-medium truncate ${
                          sub.status === 'paused' ? 'text-slate-400 line-through' : 'text-slate-900'
                        }`}
                      >
                        {sub.name}
                      </span>
                      <span className="text-xs text-slate-500 capitalize">
                        · {sub.status}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mt-0.5">
                      <span>{sub.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="capitalize">{sub.billingCycle}</span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={`font-mono tabular-nums ${
                          isOverdueOrToday ? 'text-amber-700 font-medium' : 'text-slate-700'
                        }`}
                      >
                        Next: {formatShortDate(sub.nextRenewalDate)}
                        {sub.nextRenewalDate < todayStr && sub.status === 'active'
                          ? ' (Overdue)'
                          : sub.nextRenewalDate === todayStr && sub.status === 'active'
                          ? ' (Today)'
                          : ''}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <span className="font-mono tabular-nums text-sm font-semibold text-slate-900">
                      {formatCurrency(sub.amountCents, currency)}
                    </span>

                    <div className="flex items-center gap-1">
                      {sub.status === 'active' && (
                        <button
                          type="button"
                          onClick={() => handleConfirmMarkPaid(sub)}
                          aria-label={`Mark '${sub.name}' paid and advance renewal`}
                          title="Log payment and advance renewal date"
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-emerald-700 hover:bg-emerald-50 rounded-md transition-colors whitespace-nowrap"
                        >
                          <FontAwesomeIcon icon={faCircleCheck} className="text-xs" />
                          <span className="hidden sm:inline">Mark Paid</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onToggleStatus(sub)}
                        aria-label={
                          sub.status === 'active'
                            ? `Pause '${sub.name}'`
                            : `Resume '${sub.name}'`
                        }
                        className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-md transition-colors"
                      >
                        {sub.status === 'active' ? (
                          <FontAwesomeIcon icon={faPause} className="text-xs" />
                        ) : (
                          <FontAwesomeIcon icon={faPlay} className="text-xs" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => onEditSubscription(sub)}
                        aria-label={`Edit '${sub.name}'`}
                        className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-md transition-colors"
                      >
                        <FontAwesomeIcon icon={faPen} className="text-xs" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteSubscription(sub.id)}
                        aria-label={`Delete '${sub.name}'`}
                        className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors"
                      >
                        <FontAwesomeIcon icon={faTrashCan} className="text-xs" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            }
          )}
        </div>
      )}
    </section>
  );
}
