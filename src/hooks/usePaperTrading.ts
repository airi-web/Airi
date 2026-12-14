import {useCallback, useEffect, useMemo, useState} from 'react';
import type {SignalDirection} from '../types/signal';
import {normalizePairToSymbol, type LiveTicker} from '../utils/market';

export const DEFAULT_DEMO_BALANCE = 10_000;

export interface DemoPosition {
  id: string;
  pair: string;
  direction: SignalDirection;
  entryPrice: number;
  stakeUsdt: number; // Shuma virtuale DEMO USDT
  openedAt: string;
}

export interface DemoClosedTrade {
  id: string;
  pair: string;
  direction: SignalDirection;
  entryPrice: number;
  exitPrice: number;
  stakeUsdt: number;
  pnlUsdt: number;
  pnlPercent: number;
  openedAt: string;
  closedAt: string;
}

interface DemoAccountState {
  demoBalance: number;
  openPositions: DemoPosition[];
  closedTrades: DemoClosedTrade[];
}

const EMPTY_DEMO_ACCOUNT: DemoAccountState = {
  demoBalance: DEFAULT_DEMO_BALANCE,
  openPositions: [],
  closedTrades: [],
};

function getDemoStorageKey(username: string): string {
  const safe = username.trim().toLowerCase().replace(/[^a-z0-9._-]/g, '_');
  return `cryptopulse_demo_paper_v1_${safe || 'guest'}`;
}

function loadDemoAccount(username: string): DemoAccountState {
  if (typeof window === 'undefined' || !username) return EMPTY_DEMO_ACCOUNT;
  try {
    const raw = window.localStorage.getItem(getDemoStorageKey(username));
    if (!raw) return EMPTY_DEMO_ACCOUNT;
    const parsed = JSON.parse(raw) as Partial<DemoAccountState>;
    return {
      demoBalance:
        typeof parsed.demoBalance === 'number' && Number.isFinite(parsed.demoBalance)
          ? parsed.demoBalance
          : DEFAULT_DEMO_BALANCE,
      openPositions: Array.isArray(parsed.openPositions) ? parsed.openPositions : [],
      closedTrades: Array.isArray(parsed.closedTrades) ? parsed.closedTrades : [],
    };
  } catch {
    return EMPTY_DEMO_ACCOUNT;
  }
}

function saveDemoAccount(username: string, state: DemoAccountState): void {
  if (typeof window === 'undefined' || !username) return;
  try {
    window.localStorage.setItem(getDemoStorageKey(username), JSON.stringify(state));
  } catch {
    // Injorojmë gabimet e localStorage
  }
}

export function computeLivePositionPnl(
  position: DemoPosition,
  currentPrice: number | undefined
): {pnlUsdt: number; pnlPercent: number; markPrice: number} {
  if (
    currentPrice === undefined ||
    !Number.isFinite(currentPrice) ||
    position.entryPrice <= 0
  ) {
    return {pnlUsdt: 0, pnlPercent: 0, markPrice: position.entryPrice};
  }

  const rawRatio =
    position.direction === 'LONG'
      ? (currentPrice - position.entryPrice) / position.entryPrice
      : (position.entryPrice - currentPrice) / position.entryPrice;

  const pnlPercent = rawRatio * 100;
  const pnlUsdt = position.stakeUsdt * rawRatio;
  return {pnlUsdt, pnlPercent, markPrice: currentPrice};
}

/**
 * Simulator transparent Paper Trading (DEMO) i ndarë plotësisht nga wallet-i real on-chain.
 * Fitimi/humbja llogaritet 100% nga çmimet reale live të tregut (Binance WebSocket).
 */
export function usePaperTrading(
  username: string,
  tickers: Record<string, LiveTicker>
) {
  const normalizedUser = username.trim().toLowerCase().replace(/\s+/g, '_');
  const [account, setAccount] = useState<DemoAccountState>(() =>
    loadDemoAccount(normalizedUser)
  );

  useEffect(() => {
    setAccount(loadDemoAccount(normalizedUser));
  }, [normalizedUser]);

  const updateAccount = useCallback(
    (updater: (prev: DemoAccountState) => DemoAccountState) => {
      setAccount((prev) => {
        const next = updater(prev);
        saveDemoAccount(normalizedUser, next);
        return next;
      });
    },
    [normalizedUser]
  );

  const getLivePrice = useCallback(
    (pair: string): number | undefined => {
      const symbol = normalizePairToSymbol(pair);
      if (!symbol) return undefined;
      return tickers[symbol]?.price;
    },
    [tickers]
  );

  const openPosition = useCallback(
    (
      pair: string,
      direction: SignalDirection,
      stakeUsdt: number
    ): {ok: boolean; error?: string} => {
      const cleanPair = pair.trim().toUpperCase();
      const livePrice = getLivePrice(cleanPair);
      if (!livePrice || livePrice <= 0) {
        return {
          ok: false,
          error: `Çmimi live për ${cleanPair} nuk është ngarkuar ende. Prit 2 sekonda dhe provo sërish.`,
        };
      }
      if (!Number.isFinite(stakeUsdt) || stakeUsdt < 10) {
        return {ok: false, error: 'Shuma minimale demo është 10 DEMO USDT.'};
      }
      if (stakeUsdt > account.demoBalance) {
        return {
          ok: false,
          error: 'Balanca DEMO nuk mjafton për këtë shumë. Mund ta rifillosh llogarinë DEMO.',
        };
      }

      const newPosition: DemoPosition = {
        id: `demo_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        pair: cleanPair,
        direction,
        entryPrice: livePrice,
        stakeUsdt,
        openedAt: new Date().toISOString(),
      };

      updateAccount((prev) => ({
        ...prev,
        demoBalance: Math.max(0, prev.demoBalance - stakeUsdt),
        openPositions: [newPosition, ...prev.openPositions],
      }));

      return {ok: true};
    },
    [account.demoBalance, getLivePrice, updateAccount]
  );

  const closePosition = useCallback(
    (positionId: string): {ok: boolean; error?: string} => {
      const target = account.openPositions.find((p) => p.id === positionId);
      if (!target) return {ok: false, error: 'Pozicioni nuk u gjet.'};

      const livePrice = getLivePrice(target.pair) ?? target.entryPrice;
      const {pnlUsdt, pnlPercent} = computeLivePositionPnl(target, livePrice);
      const returnedAmount = Math.max(0, target.stakeUsdt + pnlUsdt);

      const closed: DemoClosedTrade = {
        id: target.id,
        pair: target.pair,
        direction: target.direction,
        entryPrice: target.entryPrice,
        exitPrice: livePrice,
        stakeUsdt: target.stakeUsdt,
        pnlUsdt,
        pnlPercent,
        openedAt: target.openedAt,
        closedAt: new Date().toISOString(),
      };

      updateAccount((prev) => ({
        demoBalance: prev.demoBalance + returnedAmount,
        openPositions: prev.openPositions.filter((p) => p.id !== positionId),
        closedTrades: [closed, ...prev.closedTrades].slice(0, 50),
      }));

      return {ok: true};
    },
    [account.openPositions, getLivePrice, updateAccount]
  );

  const resetDemoAccount = useCallback(() => {
    updateAccount(() => ({
      demoBalance: DEFAULT_DEMO_BALANCE,
      openPositions: [],
      closedTrades: [],
    }));
  }, [updateAccount]);

  const positionsWithLivePnl = useMemo(() => {
    return account.openPositions.map((pos) => {
      const currentPrice = getLivePrice(pos.pair);
      const live = computeLivePositionPnl(pos, currentPrice);
      return {
        ...pos,
        markPrice: live.markPrice,
        pnlUsdt: live.pnlUsdt,
        pnlPercent: live.pnlPercent,
      };
    });
  }, [account.openPositions, getLivePrice]);

  const totalUnrealizedPnl = useMemo(
    () => positionsWithLivePnl.reduce((sum, p) => sum + p.pnlUsdt, 0),
    [positionsWithLivePnl]
  );

  const totalLockedMargin = useMemo(
    () => positionsWithLivePnl.reduce((sum, p) => sum + p.stakeUsdt, 0),
    [positionsWithLivePnl]
  );

  const totalDemoEquity = account.demoBalance + totalLockedMargin + totalUnrealizedPnl;

  return {
    demoBalance: account.demoBalance,
    totalDemoEquity,
    totalUnrealizedPnl,
    openPositions: positionsWithLivePnl,
    closedTrades: account.closedTrades,
    openPosition,
    closePosition,
    resetDemoAccount,
  };
}
