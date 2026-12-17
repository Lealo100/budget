import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  User,
  getAuth,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  CollectionReference,
  DocumentData,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getFirestore,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  CategoryBudget,
  CurrencyCode,
  SavingsGoal,
  Subscription,
  Transaction,
  UserProfile,
} from '../types/finance';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();

export function subscribeToAuth(callback: (user: User | null) => void): () => void {
  return onAuthStateChanged(auth, callback);
}

export async function signInWithGoogle(): Promise<User> {
  const credential = await signInWithPopup(auth, googleProvider);
  return credential.user;
}

export async function signOutAccount(): Promise<void> {
  await signOut(auth);
}

export async function ensureUserProfile(user: User): Promise<UserProfile> {
  const userPath = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data() as DocumentData;
      return {
        uid: String(data.uid ?? user.uid),
        displayName: String(data.displayName ?? user.displayName ?? 'Clearflow User'),
        currency: (data.currency as CurrencyCode) || 'ZMW',
      };
    }
    const cleanName = (user.displayName || 'Clearflow User').slice(0, 100);
    await setDoc(ref, {
      uid: user.uid,
      displayName: cleanName,
      currency: 'ZMW',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      uid: user.uid,
      displayName: cleanName,
      currency: 'ZMW',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }
}

export async function updateUserCurrency(uid: string, displayName: string, currency: CurrencyCode): Promise<void> {
  const userPath = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: displayName.slice(0, 100),
      currency,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, userPath);
  }
}

function userCollection(uid: string, name: 'transactions' | 'subscriptions' | 'budgets' | 'goals'): CollectionReference<DocumentData> {
  return collection(db, 'users', uid, name);
}

export function subscribeTransactions(
  uid: string,
  onData: (items: Transaction[]) => void,
  onError: (err: Error) => void
): () => void {
  const path = `users/${uid}/transactions`;
  const q = query(userCollection(uid, 'transactions'), where('ownerId', '==', uid), limit(250));
  return onSnapshot(
    q,
    (snapshot) => {
      const rows: Transaction[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          ownerId: String(data.ownerId),
          type: data.type === 'income' ? 'income' : 'expense',
          description: String(data.description),
          amountCents: Number(data.amountCents),
          category: String(data.category),
          date: String(data.date),
          notes: data.notes ? String(data.notes) : undefined,
          subscriptionId: data.subscriptionId ? String(data.subscriptionId) : undefined,
        };
      });
      onData(rows);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    }
  );
}

export function subscribeSubscriptions(
  uid: string,
  onData: (items: Subscription[]) => void,
  onError: (err: Error) => void
): () => void {
  const path = `users/${uid}/subscriptions`;
  const q = query(userCollection(uid, 'subscriptions'), where('ownerId', '==', uid), limit(100));
  return onSnapshot(
    q,
    (snapshot) => {
      const rows: Subscription[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          ownerId: String(data.ownerId),
          name: String(data.name),
          amountCents: Number(data.amountCents),
          billingCycle: data.billingCycle === 'yearly' || data.billingCycle === 'weekly' ? data.billingCycle : 'monthly',
          category: String(data.category),
          nextRenewalDate: String(data.nextRenewalDate),
          status: data.status === 'paused' ? 'paused' : 'active',
          autoLog: Boolean(data.autoLog),
        };
      });
      onData(rows);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    }
  );
}

export function subscribeBudgets(
  uid: string,
  onData: (items: CategoryBudget[]) => void,
  onError: (err: Error) => void
): () => void {
  const path = `users/${uid}/budgets`;
  const q = query(userCollection(uid, 'budgets'), where('ownerId', '==', uid), limit(150));
  return onSnapshot(
    q,
    (snapshot) => {
      const rows: CategoryBudget[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          ownerId: String(data.ownerId),
          category: String(data.category),
          monthlyLimitCents: Number(data.monthlyLimitCents),
          monthKey: String(data.monthKey),
        };
      });
      onData(rows);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    }
  );
}

export function subscribeGoals(
  uid: string,
  onData: (items: SavingsGoal[]) => void,
  onError: (err: Error) => void
): () => void {
  const path = `users/${uid}/goals`;
  const q = query(userCollection(uid, 'goals'), where('ownerId', '==', uid), limit(50));
  return onSnapshot(
    q,
    (snapshot) => {
      const rows: SavingsGoal[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          ownerId: String(data.ownerId),
          name: String(data.name),
          targetAmountCents: Number(data.targetAmountCents),
          currentAmountCents: Number(data.currentAmountCents),
          monthlyContributionCents: Number(data.monthlyContributionCents),
          targetDate: String(data.targetDate),
          category: String(data.category),
        };
      });
      onData(rows);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    }
  );
}

export async function createOrUpdateTransaction(uid: string, tx: Transaction, isNew: boolean): Promise<void> {
  const path = `users/${uid}/transactions/${tx.id}`;
  const ref = doc(db, 'users', uid, 'transactions', tx.id);
  const payload: Record<string, unknown> = {
    ownerId: uid,
    type: tx.type,
    description: tx.description.trim().slice(0, 120),
    amountCents: Math.round(tx.amountCents),
    category: tx.category.trim().slice(0, 40),
    date: tx.date,
    updatedAt: serverTimestamp(),
  };
  if (tx.notes && tx.notes.trim()) {
    payload.notes = tx.notes.trim().slice(0, 240);
  }
  if (tx.subscriptionId && /^[a-zA-Z0-9_-]+$/.test(tx.subscriptionId)) {
    payload.subscriptionId = tx.subscriptionId;
  }
  try {
    if (isNew) {
      await setDoc(ref, { ...payload, createdAt: serverTimestamp() });
    } else {
      await updateDoc(ref, payload);
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function removeTransaction(uid: string, id: string): Promise<void> {
  const path = `users/${uid}/transactions/${id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'transactions', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createOrUpdateSubscription(uid: string, sub: Subscription, isNew: boolean): Promise<void> {
  const path = `users/${uid}/subscriptions/${sub.id}`;
  const ref = doc(db, 'users', uid, 'subscriptions', sub.id);
  const payload = {
    ownerId: uid,
    name: sub.name.trim().slice(0, 80),
    amountCents: Math.round(sub.amountCents),
    billingCycle: sub.billingCycle,
    category: sub.category.trim().slice(0, 40),
    nextRenewalDate: sub.nextRenewalDate,
    status: sub.status,
    autoLog: Boolean(sub.autoLog),
    updatedAt: serverTimestamp(),
  };
  try {
    if (isNew) {
      await setDoc(ref, { ...payload, createdAt: serverTimestamp() });
    } else {
      await updateDoc(ref, payload);
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function removeSubscription(uid: string, id: string): Promise<void> {
  const path = `users/${uid}/subscriptions/${id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'subscriptions', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function upsertBudget(uid: string, budget: CategoryBudget): Promise<void> {
  const path = `users/${uid}/budgets/${budget.id}`;
  const ref = doc(db, 'users', uid, 'budgets', budget.id);
  try {
    const existingSnap = await getDoc(ref);
    if (existingSnap.exists()) {
      await updateDoc(ref, {
        monthlyLimitCents: Math.round(budget.monthlyLimitCents),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerId: uid,
        category: budget.category.trim().slice(0, 40),
        monthlyLimitCents: Math.round(budget.monthlyLimitCents),
        monthKey: budget.monthKey,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function removeBudget(uid: string, id: string): Promise<void> {
  const path = `users/${uid}/budgets/${id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'budgets', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createOrUpdateGoal(uid: string, goal: SavingsGoal, isNew: boolean): Promise<void> {
  const path = `users/${uid}/goals/${goal.id}`;
  const ref = doc(db, 'users', uid, 'goals', goal.id);
  const payload = {
    ownerId: uid,
    name: goal.name.trim().slice(0, 80),
    targetAmountCents: Math.round(goal.targetAmountCents),
    currentAmountCents: Math.round(goal.currentAmountCents),
    monthlyContributionCents: Math.round(goal.monthlyContributionCents),
    targetDate: goal.targetDate,
    category: goal.category.trim().slice(0, 40),
    updatedAt: serverTimestamp(),
  };
  try {
    if (isNew) {
      await setDoc(ref, { ...payload, createdAt: serverTimestamp() });
    } else {
      await updateDoc(ref, payload);
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function removeGoal(uid: string, id: string): Promise<void> {
  const path = `users/${uid}/goals/${id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'goals', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function importWorkspaceToFirestore(
  uid: string,
  data: {
    transactions: Transaction[];
    subscriptions: Subscription[];
    budgets: CategoryBudget[];
    goals: SavingsGoal[];
  }
): Promise<void> {
  const batch = writeBatch(db);
  for (const tx of data.transactions.slice(0, 50)) {
    const ref = doc(db, 'users', uid, 'transactions', tx.id);
    const payload: Record<string, unknown> = {
      ownerId: uid,
      type: tx.type,
      description: tx.description.trim().slice(0, 120),
      amountCents: Math.round(tx.amountCents),
      category: tx.category.trim().slice(0, 40),
      date: tx.date,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (tx.notes) payload.notes = tx.notes.slice(0, 240);
    if (tx.subscriptionId) payload.subscriptionId = tx.subscriptionId;
    batch.set(ref, payload);
  }
  for (const sub of data.subscriptions.slice(0, 30)) {
    const ref = doc(db, 'users', uid, 'subscriptions', sub.id);
    batch.set(ref, {
      ownerId: uid,
      name: sub.name.trim().slice(0, 80),
      amountCents: Math.round(sub.amountCents),
      billingCycle: sub.billingCycle,
      category: sub.category.trim().slice(0, 40),
      nextRenewalDate: sub.nextRenewalDate,
      status: sub.status,
      autoLog: sub.autoLog,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  for (const b of data.budgets.slice(0, 20)) {
    const ref = doc(db, 'users', uid, 'budgets', b.id);
    batch.set(ref, {
      ownerId: uid,
      category: b.category.trim().slice(0, 40),
      monthlyLimitCents: Math.round(b.monthlyLimitCents),
      monthKey: b.monthKey,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  for (const g of data.goals.slice(0, 20)) {
    const ref = doc(db, 'users', uid, 'goals', g.id);
    batch.set(ref, {
      ownerId: uid,
      name: g.name.trim().slice(0, 80),
      targetAmountCents: Math.round(g.targetAmountCents),
      currentAmountCents: Math.round(g.currentAmountCents),
      monthlyContributionCents: Math.round(g.monthlyContributionCents),
      targetDate: g.targetDate,
      category: g.category.trim().slice(0, 40),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
  }
}
