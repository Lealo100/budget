import {
  faCircleCheck,
  faClock,
  faGaugeHigh,
  faPen,
  faPiggyBank,
  faPlus,
  faTrashCan,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { CurrencyCode, SavingsGoal } from '../types/finance';
import {
  calculateGoalProgress,
  formatCurrency,
  formatShortDate,
} from '../utils/budgetMath';

interface GoalsSectionProps {
  goals: SavingsGoal[];
  currency: CurrencyCode;
  todayStr?: string;
  compact?: boolean;
  onAddGoal: () => void;
  onEditGoal: (goal: SavingsGoal) => void;
  onContributeGoal: (goal: SavingsGoal) => void;
  onDeleteGoal: (id: string) => void;
}

export function GoalsSection({
  goals,
  currency,
  todayStr,
  compact = false,
  onAddGoal,
  onEditGoal,
  onContributeGoal,
  onDeleteGoal,
}: GoalsSectionProps) {
  const totalSavedCents = goals.reduce((s, g) => s + g.currentAmountCents, 0);
  const totalTargetCents = goals.reduce((s, g) => s + g.targetAmountCents, 0);

  return (
    <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Savings Goals</h2>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mt-0.5">
            <span>
              Total saved{' '}
              <strong className="font-mono tabular-nums font-medium text-emerald-700">
                {formatCurrency(totalSavedCents, currency)}
              </strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Combined target{' '}
              <strong className="font-mono tabular-nums font-medium text-slate-700">
                {formatCurrency(totalTargetCents, currency)}
              </strong>
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={onAddGoal}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-slate-900 text-white rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
        >
          <FontAwesomeIcon icon={faPlus} className="text-xs" />
          New Goal
        </button>
      </div>

      {goals.length === 0 ? (
        <div className="py-10 text-center border border-dashed border-slate-200 rounded-lg space-y-2">
          <div className="text-slate-400 text-xl" aria-hidden="true">
            <FontAwesomeIcon icon={faPiggyBank} />
          </div>
          <p className="text-sm font-medium text-slate-700">No savings goals yet</p>
          <p className="text-xs text-slate-500">
            Create an emergency fund, travel reserve, or purchase target to track monthly progress.
          </p>
          <button
            type="button"
            onClick={onAddGoal}
            className="mt-2 inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-emerald-700 text-white rounded-lg hover:bg-emerald-800 transition-colors"
          >
            <FontAwesomeIcon icon={faPlus} className="text-xs" />
            Create First Goal
          </button>
        </div>
      ) : (
        <div className={`grid grid-cols-1 ${compact ? 'md:grid-cols-3' : 'md:grid-cols-2 lg:grid-cols-3'} gap-4`}>
          {goals.map((goal) => {
            const metrics = calculateGoalProgress(goal, todayStr);
            return (
              <article
                key={goal.id}
                className="rounded-lg p-4 flex flex-col justify-between gap-4 bg-slate-50"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold text-slate-900 truncate">
                        {goal.name}
                      </h3>
                      <div className="flex items-center gap-1.5 text-xs text-slate-500 mt-0.5">
                        <span>{goal.category}</span>
                        <span aria-hidden="true">·</span>
                        <span>Target {formatShortDate(goal.targetDate)}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onEditGoal(goal)}
                        aria-label={`Edit goal '${goal.name}'`}
                        className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 rounded-md transition-colors"
                      >
                        <FontAwesomeIcon icon={faPen} className="text-xs" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteGoal(goal.id)}
                        aria-label={`Delete goal '${goal.name}'`}
                        className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors"
                      >
                        <FontAwesomeIcon icon={faTrashCan} className="text-xs" />
                      </button>
                    </div>
                  </div>

                  <div className="flex items-baseline justify-between gap-2 pt-1">
                    <span className="text-base font-semibold font-mono tabular-nums text-slate-900">
                      {formatCurrency(goal.currentAmountCents, currency)}
                    </span>
                    <span className="text-xs font-mono tabular-nums text-slate-500">
                      of {formatCurrency(goal.targetAmountCents, currency)}
                    </span>
                  </div>

                  <div className="h-2 bg-slate-200 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-200 ${
                        metrics.isCompleted ? 'bg-emerald-600' : 'bg-emerald-700'
                      }`}
                      style={{ width: `${metrics.progressPct}%` }}
                    />
                  </div>

                  <div className="text-[11px] text-slate-500 flex items-center gap-1.5 pt-0.5">
                    {metrics.paceStatus === 'completed' ? (
                      <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                        <FontAwesomeIcon icon={faCircleCheck} />
                        Goal reached
                      </span>
                    ) : metrics.paceStatus === 'ahead' ? (
                      <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                        <FontAwesomeIcon icon={faGaugeHigh} />
                        Ahead of pace ({formatCurrency(goal.monthlyContributionCents, currency)}/mo)
                      </span>
                    ) : metrics.paceStatus === 'on-pace' ? (
                      <span className="inline-flex items-center gap-1 text-slate-700 font-medium">
                        <FontAwesomeIcon icon={faGaugeHigh} />
                        On pace ({formatCurrency(goal.monthlyContributionCents, currency)}/mo)
                      </span>
                    ) : metrics.paceStatus === 'behind' && metrics.requiredMonthlyCents ? (
                      <span className="inline-flex items-center gap-1 text-amber-700 font-medium">
                        <FontAwesomeIcon icon={faClock} />
                        Needs {formatCurrency(metrics.requiredMonthlyCents, currency)}/mo for target date
                      </span>
                    ) : (
                      <span>Set a monthly plan to track target pace</span>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200/70">
                  <div className="text-xs text-slate-600">
                    <span className="font-mono tabular-nums font-semibold text-slate-900">
                      {metrics.progressPct}%
                    </span>{' '}
                    {metrics.isCompleted ? (
                      <span className="text-emerald-700 font-medium">Completed</span>
                    ) : metrics.estimatedMonthsLeft !== null ? (
                      <span>· ~{metrics.estimatedMonthsLeft} mo left</span>
                    ) : (
                      <span>· {formatCurrency(metrics.remainingCents, currency)} left</span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => onContributeGoal(goal)}
                    aria-label={`Contribute to '${goal.name}'`}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded-md transition-colors whitespace-nowrap shrink-0"
                  >
                    <FontAwesomeIcon icon={faPlus} className="text-[10px]" />
                    <span>Contribute</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
