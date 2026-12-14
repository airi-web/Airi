import {useCallback, useEffect, useMemo, useState} from 'react';
import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {auth, db, handleFirestoreError, OperationType} from '../firebase';
import type {Signal, SignalInput, SignalStatus} from '../types/signal';
import {
  calculateTrackRecord,
  createSignalId,
  loadSignalsFromStorage,
  saveSignalsToStorage,
  sortSignals,
} from '../utils/signals';

const PAIR_PATTERN = /^[A-Z0-9]{2,10}\/[A-Z0-9]{2,10}$/;
const NUMBER_PATTERN = /^[0-9]+(\.[0-9]+)?$/;

function sanitizePriceInput(raw: string): string {
  return raw.trim().replace(/[$,\s]/g, '');
}

function sanitizePairInput(raw: string): string {
  const upper = raw.trim().toUpperCase().replace(/\s+/g, '');
  if (PAIR_PATTERN.test(upper)) return upper;
  // Nëse përdoruesi shkruan p.sh. "BTCUSDT", e formaton në "BTC/USDT"
  if (/^[A-Z0-9]{2,10}USDT$/.test(upper)) {
    return `${upper.slice(0, -4)}/USDT`;
  }
  return upper;
}

function toIsoDate(value: unknown): string {
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (typeof value === 'string') return value;
  return new Date().toISOString();
}

interface UseSignalsOptions {
  authReady: boolean;
  firebaseUserId: string | null;
  isAuthenticated: boolean;
}

/**
 * Sinkronizon sinjalet e tregtimit në kohë reale nga Firebase Firestore
 * kur përdoruesi është i kyçur në Cloud, ose i ruan lokalisht në pajisje.
 */
export function useSignals({authReady, firebaseUserId, isAuthenticated}: UseSignalsOptions) {
  const [signals, setSignals] = useState<Signal[]>(() => loadSignalsFromStorage());
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!authReady) return;

    if (!firebaseUserId) {
      if (isAuthenticated) {
        setSignals(loadSignalsFromStorage());
      }
      setLoading(false);
      return;
    }

    setLoading(true);
    const signalsPath = 'signals';
    const q = query(
      collection(db, signalsPath),
      where('visibility', '==', 'members'),
      limit(100)
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const docs: Signal[] = snapshot.docs.map((docSnap) => {
          const data = docSnap.data();
          return {
            id: docSnap.id,
            pair: String(data.pair ?? ''),
            direction: data.direction === 'SHORT' ? 'SHORT' : 'LONG',
            entry: String(data.entry ?? ''),
            sl: String(data.sl ?? ''),
            tp1: String(data.tp1 ?? ''),
            tp2: data.tp2 ? String(data.tp2) : undefined,
            timeframe:
              data.timeframe === '15m' ||
              data.timeframe === '1h' ||
              data.timeframe === '4h' ||
              data.timeframe === '1D'
                ? data.timeframe
                : '1h',
            note: String(data.note ?? ''),
            status:
              data.status === 'hit_tp' || data.status === 'stopped_out'
                ? data.status
                : 'active',
            createdAt: toIsoDate(data.createdAt),
          };
        });

        setSignals(docs);
        saveSignalsToStorage(docs);
        setLoading(false);
      },
      (error) => {
        setLoading(false);
        handleFirestoreError(error, OperationType.LIST, signalsPath);
      }
    );

    return unsubscribe;
  }, [authReady, firebaseUserId, isAuthenticated]);

  const sortedSignals = useMemo(() => sortSignals(signals), [signals]);
  const stats = useMemo(() => calculateTrackRecord(signals), [signals]);

  const addSignal = useCallback(
    async (input: SignalInput): Promise<void> => {
      if (!isAuthenticated) {
        throw new Error('Duhet të jesh i kyçur si Admin.');
      }

      const pair = sanitizePairInput(input.pair);
      const entry = sanitizePriceInput(input.entry);
      const sl = sanitizePriceInput(input.sl);
      const tp1 = sanitizePriceInput(input.tp1);
      const tp2 = input.tp2 ? sanitizePriceInput(input.tp2) : '';
      const note = input.note.trim().slice(0, 600);

      if (!PAIR_PATTERN.test(pair)) {
        throw new Error('Çifti duhet të jetë në formatin p.sh. BTC/USDT.');
      }
      if (!NUMBER_PATTERN.test(entry) || !NUMBER_PATTERN.test(sl) || !NUMBER_PATTERN.test(tp1)) {
        throw new Error('Entry, Stop Loss dhe TP1 duhet të jenë numra të vlefshëm.');
      }
      if (tp2 && !NUMBER_PATTERN.test(tp2)) {
        throw new Error('TP2 duhet të jetë numër i vlefshëm.');
      }

      const id = createSignalId().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
      const uid = auth.currentUser?.uid;

      if (!uid) {
        const localSignal: Signal = {
          id,
          pair,
          direction: input.direction,
          entry,
          sl,
          tp1,
          tp2: tp2 || undefined,
          timeframe: input.timeframe,
          note,
          status: 'active',
          createdAt: new Date().toISOString(),
        };
        setSignals((prev) => {
          const next = [localSignal, ...prev];
          saveSignalsToStorage(next);
          return next;
        });
        return;
      }

      const path = `signals/${id}`;
      const payload: Record<string, unknown> = {
        pair,
        direction: input.direction,
        entry,
        sl,
        tp1,
        timeframe: input.timeframe,
        note,
        status: 'active',
        visibility: 'members',
        authorId: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (tp2) {
        payload.tp2 = tp2;
      }

      try {
        await setDoc(doc(db, 'signals', id), payload);
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, path);
      }
    },
    [isAuthenticated]
  );

  const updateSignalStatus = useCallback(
    async (id: string, status: SignalStatus) => {
      if (!auth.currentUser?.uid) {
        if (!isAuthenticated) return;
        setSignals((prev) => {
          const next = prev.map((item) => (item.id === id ? {...item, status} : item));
          saveSignalsToStorage(next);
          return next;
        });
        return;
      }

      const path = `signals/${id}`;
      try {
        await updateDoc(doc(db, 'signals', id), {
          status,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [isAuthenticated]
  );

  const deleteSignal = useCallback(
    async (id: string) => {
      if (!auth.currentUser?.uid) {
        if (!isAuthenticated) return;
        setSignals((prev) => {
          const next = prev.filter((item) => item.id !== id);
          saveSignalsToStorage(next);
          return next;
        });
        return;
      }

      const path = `signals/${id}`;
      try {
        await deleteDoc(doc(db, 'signals', id));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, path);
      }
    },
    [isAuthenticated]
  );

  const clearAllSignals = useCallback(async () => {
    if (signals.length === 0) return;

    if (!auth.currentUser?.uid) {
      if (!isAuthenticated) return;
      setSignals([]);
      saveSignalsToStorage([]);
      return;
    }

    const batch = writeBatch(db);
    for (const item of signals) {
      batch.delete(doc(db, 'signals', item.id));
    }
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, 'signals');
    }
  }, [signals, isAuthenticated]);

  return {
    signals: sortedSignals,
    stats,
    loading,
    addSignal,
    updateSignalStatus,
    deleteSignal,
    clearAllSignals,
  };
}
