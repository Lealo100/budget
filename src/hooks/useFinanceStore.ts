import { useCallback, useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import {
  DEMO_MONTH_KEY,
  createSeedBudgets,
  createSeedGoals,
  createSeedSubscriptions,
  createSeedTransactions,
} from '../data/seedData';
import {
  createOrUpdateGoal,
  createOrUpdateSubscription,
  createOrUpdateTransaction,
  ensureUserProfile,
  importWorkspaceToFirestore,
  removeBudget,
  removeGoal,
  removeSubscription,
  removeTransaction,
  signInWithGoogle,
  signOutAccount,
  subscribeBudgets,
  subscribeGoals,
  subscribeSubscriptions,
  subscribeToAuth,
  subscribeTransactions,
  updateUserCurrency,
  upsertBudget,
} from '../services/firebase';
import {
  CategoryBudget,
  CurrencyCode,
  SavingsGoal,
  Subscription,
  Transaction,
} from '../types/finance';
import { advanceRenewalDate, shiftMonthKey } from '../utils/budgetMath';

const STORAGE_KEY = 'clearflow_workspace_zmw_v2';

interface LocalWorkspaceData {
  currency: CurrencyCode;
  transactions: Transaction[];
  subscriptions: Subscription[];
  budgets: CategoryBudget[];
  goals: SavingsGoal[];
}

function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now().toString(36)}-${rand}`;
}

function loadInitialLocalData(): LocalWorkspaceData {
  if (typeof window !== 'undefined') {
    const params = new URLSearchParams(window.location.search);
    if (params.get('empty') === '1') {
      return {
        currency: 'ZMW',
        transactions: [],
        subscriptions: [],
        budgets: [],
        goals: [],
      };
    }
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<LocalWorkspaceData>;
        if (
          Array.isArray(parsed.transactions) &&
          Array.isArray(parsed.subscriptions) &&
          Array.isArray(parsed.budgets) &&
          Array.isArray(parsed.goals)
        ) {
          return {
            currency: parsed.currency || 'ZMW',
            transactions: parsed.transactions,
            subscriptions: parsed.subscriptions,
            budgets: parsed.budgets,
            goals: parsed.goals,
          };
        }
      }
    } catch {
      // Fallback to seeded workspace if localStorage is corrupt
    }
  }
  return {
    currency: 'ZMW',
    transactions: createSeedTransactions('local'),
    subscriptions: createSeedSubscriptions('local'),
    budgets: createSeedBudgets('local', DEMO_MONTH_KEY),
    goals: createSeedGoals('local'),
  };
}

export function useFinanceStore() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [cloudLoading, setCloudLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [cloudError, setCloudError] = useState<string | null>(null);

  const [localData, setLocalData] = useState<LocalWorkspaceData>(() => loadInitialLocalData());
  const [cloudTransactions, setCloudTransactions] = useState<Transaction[]>([]);
  const [cloudSubscriptions, setCloudSubscriptions] = useState<Subscription[]>([]);
  const [cloudBudgets, setCloudBudgets] = useState<CategoryBudget[]>([]);
  const [cloudGoals, setCloudGoals] = useState<SavingsGoal[]>([]);
  const [cloudCurrency, setCloudCurrency] = useState<CurrencyCode>('ZMW');

  // Persist local workspace whenever it changes
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(localData));
    } catch {
      // Ignore storage quota errors
    }
  }, [localData]);

  // Auth listener
  useEffect(() => {
    const unsub = subscribeToAuth((nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Firestore real-time subscriptions when authenticated
  useEffect(() => {
    if (!authReady || !user) {
      setCloudLoading(false);
      return;
    }

    let cancelled = false;
    setCloudLoading(true);
    setCloudError(null);

    ensureUserProfile(user)
      .then((profile) => {
        if (!cancelled) {
          setCloudCurrency(profile.currency);
        }
      })
      .catch((err: Error) => {
        if (!cancelled) setCloudError(err.message);
      });

    let loadedCount = 0;
    const markLoaded = () => {
      loadedCount += 1;
      if (loadedCount >= 4 && !cancelled) {
        setCloudLoading(false);
      }
    };

    const unsubTx = subscribeTransactions(
      user.uid,
      (items) => {
        if (!cancelled) {
          setCloudTransactions(items);
          markLoaded();
        }
      },
      (err) => {
        if (!cancelled) {
          setCloudError(err.message);
          setCloudLoading(false);
        }
      }
    );
    const unsubSub = subscribeSubscriptions(
      user.uid,
      (items) => {
        if (!cancelled) {
          setCloudSubscriptions(items);
          markLoaded();
        }
      },
      (err) => {
        if (!cancelled) {
          setCloudError(err.message);
          setCloudLoading(false);
        }
      }
    );
    const unsubBud = subscribeBudgets(
      user.uid,
      (items) => {
        if (!cancelled) {
          setCloudBudgets(items);
          markLoaded();
        }
      },
      (err) => {
        if (!cancelled) {
          setCloudError(err.message);
          setCloudLoading(false);
        }
      }
    );
    const unsubGoal = subscribeGoals(
      user.uid,
      (items) => {
        if (!cancelled) {
          setCloudGoals(items);
          markLoaded();
        }
      },
      (err) => {
        if (!cancelled) {
          setCloudError(err.message);
          setCloudLoading(false);
        }
      }
    );

    return () => {
      cancelled = true;
      unsubTx();
      unsubSub();
      unsubBud();
      unsubGoal();
    };
  }, [authReady, user]);

  const isCloudMode = Boolean(user);
  const currency = isCloudMode ? cloudCurrency : localData.currency;
  const transactions = isCloudMode ? cloudTransactions : localData.transactions;
  const subscriptions = isCloudMode ? cloudSubscriptions : localData.subscriptions;
  const budgets = isCloudMode ? cloudBudgets : localData.budgets;
  const goals = isCloudMode ? cloudGoals : localData.goals;

  const handleSignIn = useCallback(async () => {
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to complete sign-in.');
    }
  }, []);

  const handleSignOut = useCallback(async () => {
    setAuthError(null);
    try {
      await signOutAccount();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to sign out.');
    }
  }, []);

  const setCurrency = useCallback(
    async (next: CurrencyCode) => {
      if (user) {
        setCloudCurrency(next);
        await updateUserCurrency(user.uid, user.displayName || 'Clearflow User', next);
      } else {
        setLocalData((prev) => ({ ...prev, currency: next }));
      }
    },
    [user]
  );

  const saveTransaction = useCallback(
    async (draft: Omit<Transaction, 'id' | 'ownerId'> & { id?: string }) => {
      const isNew = !draft.id;
      const id = draft.id || makeId('tx');
      const ownerId = user ? user.uid : 'local';
      const entry: Transaction = { ...draft, id, ownerId };

      if (user) {
        await createOrUpdateTransaction(user.uid, entry, isNew);
      } else {
        setLocalData((prev) => ({
          ...prev,
          transactions: isNew
            ? [entry, ...prev.transactions]
            : prev.transactions.map((t) => (t.id === id ? entry : t)),
        }));
      }
    },
    [user]
  );

  const deleteTransaction = useCallback(
    async (id: string) => {
      if (user) {
        await removeTransaction(user.uid, id);
      } else {
        setLocalData((prev) => ({
          ...prev,
          transactions: prev.transactions.filter((t) => t.id !== id),
        }));
      }
    },
    [user]
  );

  const saveSubscription = useCallback(
    async (draft: Omit<Subscription, 'id' | 'ownerId'> & { id?: string }) => {
      const isNew = !draft.id;
      const id = draft.id || makeId('sub');
      const ownerId = user ? user.uid : 'local';
      const sub: Subscription = { ...draft, id, ownerId };

      if (user) {
        await createOrUpdateSubscription(user.uid, sub, isNew);
      } else {
        setLocalData((prev) => ({
          ...prev,
          subscriptions: isNew
            ? [sub, ...prev.subscriptions]
            : prev.subscriptions.map((s) => (s.id === id ? sub : s)),
        }));
      }
    },
    [user]
  );

  const deleteSubscription = useCallback(
    async (id: string) => {
      if (user) {
        await removeSubscription(user.uid, id);
      } else {
        setLocalData((prev) => ({
          ...prev,
          subscriptions: prev.subscriptions.filter((s) => s.id !== id),
        }));
      }
    },
    [user]
  );

  const toggleSubscriptionStatus = useCallback(
    async (sub: Subscription) => {
      const updated: Subscription = {
        ...sub,
        status: sub.status === 'active' ? 'paused' : 'active',
      };
      if (user) {
        await createOrUpdateSubscription(user.uid, updated, false);
      } else {
        setLocalData((prev) => ({
          ...prev,
          subscriptions: prev.subscriptions.map((s) => (s.id === sub.id ? updated : s)),
        }));
      }
    },
    [user]
  );

  const markSubscriptionPaid = useCallback(
    async (sub: Subscription) => {
      const ownerId = user ? user.uid : 'local';
      const tx: Transaction = {
        id: makeId('tx'),
        ownerId,
        type: 'expense',
        description: `${sub.name} Renewal`,
        amountCents: sub.amountCents,
        category: sub.category,
        date: sub.nextRenewalDate,
        notes: `Recurring ${sub.billingCycle} payment`,
        subscriptionId: sub.id,
      };
      const nextDate = advanceRenewalDate(sub.nextRenewalDate, sub.billingCycle);
      const updatedSub: Subscription = { ...sub, nextRenewalDate: nextDate };

      if (user) {
        await createOrUpdateTransaction(user.uid, tx, true);
        await createOrUpdateSubscription(user.uid, updatedSub, false);
      } else {
        setLocalData((prev) => ({
          ...prev,
          transactions: [tx, ...prev.transactions],
          subscriptions: prev.subscriptions.map((s) => (s.id === sub.id ? updatedSub : s)),
        }));
      }
    },
    [user]
  );

  const saveCategoryBudget = useCallback(
    async (category: string, monthKey: string, monthlyLimitCents: number) => {
      const ownerId = user ? user.uid : 'local';
      const slug = category.toLowerCase().replace(/[^a-z0-9]+/g, '-');
      const existing = budgets.find((b) => b.category === category && b.monthKey === monthKey);
      const budget: CategoryBudget = {
        id: existing ? existing.id : `bud-${monthKey}-${slug}`,
        ownerId,
        category,
        monthlyLimitCents,
        monthKey,
      };
      if (user) {
        await upsertBudget(user.uid, budget);
      } else {
        setLocalData((prev) => {
          const found = prev.budgets.some((b) => b.id === budget.id);
          return {
            ...prev,
            budgets: found
              ? prev.budgets.map((b) => (b.id === budget.id ? budget : b))
              : [...prev.budgets, budget],
          };
        });
      }
    },
    [budgets, user]
  );

  const deleteCategoryBudget = useCallback(
    async (category: string, monthKey: string) => {
      const existing = budgets.find((b) => b.category === category && b.monthKey === monthKey);
      if (!existing) return;
      if (user) {
        await removeBudget(user.uid, existing.id);
      } else {
        setLocalData((prev) => ({
          ...prev,
          budgets: prev.budgets.filter((b) => b.id !== existing.id),
        }));
      }
    },
    [budgets, user]
  );

  const copyBudgetsFromPreviousMonth = useCallback(
    async (targetMonthKey: string): Promise<number> => {
      const prevMonthKey = shiftMonthKey(targetMonthKey, -1);
      const source = budgets.filter((b) => b.monthKey === prevMonthKey);
      const fallback = source.length > 0 ? source : createSeedBudgets(user ? user.uid : 'local', targetMonthKey);
      let copied = 0;

      for (const b of fallback) {
        const exists = budgets.some(
          (curr) => curr.monthKey === targetMonthKey && curr.category === b.category
        );
        if (exists) continue;
        await saveCategoryBudget(b.category, targetMonthKey, b.monthlyLimitCents);
        copied += 1;
      }
      return copied;
    },
    [budgets, saveCategoryBudget, user]
  );

  const saveGoal = useCallback(
    async (draft: Omit<SavingsGoal, 'id' | 'ownerId'> & { id?: string }) => {
      const isNew = !draft.id;
      const id = draft.id || makeId('goal');
      const ownerId = user ? user.uid : 'local';
      const goal: SavingsGoal = { ...draft, id, ownerId };

      if (user) {
        await createOrUpdateGoal(user.uid, goal, isNew);
      } else {
        setLocalData((prev) => ({
          ...prev,
          goals: isNew
            ? [goal, ...prev.goals]
            : prev.goals.map((g) => (g.id === id ? goal : g)),
        }));
      }
    },
    [user]
  );

  const contributeToGoal = useCallback(
    async (goal: SavingsGoal, addCents: number) => {
      const updated: SavingsGoal = {
        ...goal,
        currentAmountCents: Math.min(1000000000, goal.currentAmountCents + addCents),
      };
      if (user) {
        await createOrUpdateGoal(user.uid, updated, false);
      } else {
        setLocalData((prev) => ({
          ...prev,
          goals: prev.goals.map((g) => (g.id === goal.id ? updated : g)),
        }));
      }
    },
    [user]
  );

  const deleteGoal = useCallback(
    async (id: string) => {
      if (user) {
        await removeGoal(user.uid, id);
      } else {
        setLocalData((prev) => ({
          ...prev,
          goals: prev.goals.filter((g) => g.id !== id),
        }));
      }
    },
    [user]
  );

  const loadSampleData = useCallback(async () => {
    const ownerId = user ? user.uid : 'local';
    const sample = {
      transactions: createSeedTransactions(ownerId),
      subscriptions: createSeedSubscriptions(ownerId),
      budgets: createSeedBudgets(ownerId, DEMO_MONTH_KEY),
      goals: createSeedGoals(ownerId),
    };
    if (user) {
      await importWorkspaceToFirestore(user.uid, sample);
    } else {
      setLocalData((prev) => ({ ...prev, ...sample }));
    }
  }, [user]);

  const clearLocalWorkspace = useCallback(() => {
    if (user) return;
    setLocalData((prev) => ({
      ...prev,
      transactions: [],
      subscriptions: [],
      budgets: [],
      goals: [],
    }));
  }, [user]);

  return {
    user,
    authReady,
    isCloudMode,
    cloudLoading,
    authError,
    cloudError,
    currency,
    transactions,
    subscriptions,
    budgets,
    goals,
    handleSignIn,
    handleSignOut,
    setCurrency,
    saveTransaction,
    deleteTransaction,
    saveSubscription,
    deleteSubscription,
    toggleSubscriptionStatus,
    markSubscriptionPaid,
    saveCategoryBudget,
    deleteCategoryBudget,
    copyBudgetsFromPreviousMonth,
    saveGoal,
    contributeToGoal,
    deleteGoal,
    loadSampleData,
    clearLocalWorkspace,
  };
}
