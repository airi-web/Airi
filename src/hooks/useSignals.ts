import {useCallback, useEffect, useMemo, useState} from 'react';
import type {Signal, SignalInput, SignalStatus} from '../types/signal';
import {
  SIGNALS_STORAGE_KEY,
  calculateTrackRecord,
  createSignalId,
  loadSignalsFromStorage,
  saveSignalsToStorage,
  sortSignals,
} from '../utils/signals';

/**
 * Hook qendror për menaxhimin e sinjaleve në localStorage,
 * sinkronizimin midis dritareve dhe llogaritjen e Track Record.
 */
export function useSignals() {
  const [signals, setSignals] = useState<Signal[]>(() => loadSignalsFromStorage());

  // Ruan automatikisht çdo ndryshim në localStorage
  useEffect(() => {
    saveSignalsToStorage(signals);
  }, [signals]);

  // Sinkronizon në kohë reale nëse admini shton sinjal në një tab tjetër
  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (event.key === SIGNALS_STORAGE_KEY) {
        setSignals(loadSignalsFromStorage());
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  const sortedSignals = useMemo(() => sortSignals(signals), [signals]);
  const stats = useMemo(() => calculateTrackRecord(signals), [signals]);

  const addSignal = useCallback((input: SignalInput): Signal => {
    const normalizedPair = input.pair.trim().toUpperCase();
    const newSignal: Signal = {
      id: createSignalId(),
      pair: normalizedPair,
      direction: input.direction,
      entry: input.entry.trim(),
      sl: input.sl.trim(),
      tp1: input.tp1.trim(),
      tp2: input.tp2?.trim() || undefined,
      timeframe: input.timeframe,
      note: input.note.trim(),
      status: 'active',
      createdAt: new Date().toISOString(),
    };

    setSignals((prev) => [newSignal, ...prev]);
    return newSignal;
  }, []);

  const updateSignalStatus = useCallback((id: string, status: SignalStatus) => {
    setSignals((prev) =>
      prev.map((item) => (item.id === id ? {...item, status} : item))
    );
  }, []);

  const deleteSignal = useCallback((id: string) => {
    setSignals((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const clearAllSignals = useCallback(() => {
    setSignals([]);
  }, []);

  return {
    signals: sortedSignals,
    stats,
    addSignal,
    updateSignalStatus,
    deleteSignal,
    clearAllSignals,
  };
}
