import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  DEFAULT_WATCHLIST_PAIRS,
  normalizePairToSymbol,
  type ChartInterval,
  type LiveTicker,
  type PricePoint,
} from '../utils/market';

const BINANCE_REST_BASE = 'https://data-api.binance.vision/api/v3';
const BINANCE_WS_BASE = 'wss://data-stream.binance.vision/stream';
const MARKET_CACHE_KEY = 'cryptopulse_market_cache_v1';

interface BinanceTicker24h {
  symbol: string;
  lastPrice: string;
  priceChangePercent: string;
  highPrice: string;
  lowPrice: string;
  quoteVolume: string;
}

interface BinanceMiniTickerEvent {
  stream: string;
  data: {
    s: string; // symbol
    c: string; // close/last price
    o: string; // open price 24h
    h: string; // high 24h
    l: string; // low 24h
    q: string; // quote volume 24h
  };
}

type ConnectionState = 'connecting' | 'live' | 'offline';

function loadCachedTickers(): Record<string, LiveTicker> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(MARKET_CACHE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveCachedTickers(tickers: Record<string, LiveTicker>) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(MARKET_CACHE_KEY, JSON.stringify(tickers));
  } catch {
    // Injorojmë gabimet e localStorage
  }
}

function symbolToDisplayPair(symbol: string): {pair: string; baseAsset: string} {
  const quotes = ['USDT', 'USDC', 'FDUSD', 'BUSD', 'BTC', 'ETH', 'EUR'];
  for (const quote of quotes) {
    if (symbol.endsWith(quote) && symbol.length > quote.length) {
      const base = symbol.slice(0, -quote.length);
      return {pair: `${base}/${quote}`, baseAsset: base};
    }
  }
  return {pair: symbol, baseAsset: symbol};
}

function mapIntervalToBinance(interval: ChartInterval): string {
  return interval === '1D' ? '1d' : interval;
}

/**
 * Lidhet me Binance Public Market Data (REST + WebSocket) në kohë reale
 * për të marrë çmimet live, ndryshimin 24h dhe historikun e grafikut.
 */
export function useLiveCryptoPrices(extraPairs: string[]) {
  const [tickers, setTickers] = useState<Record<string, LiveTicker>>(() =>
    loadCachedTickers()
  );
  const [sparklines, setSparklines] = useState<Record<string, number[]>>({});
  const [connectionState, setConnectionState] = useState<ConnectionState>(
    typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'connecting'
  );

  // Grumbullon simbolet unike nga watchlist + sinjalet e publikuara
  const symbols = useMemo(() => {
    const set = new Set<string>();
    for (const pair of DEFAULT_WATCHLIST_PAIRS) {
      const sym = normalizePairToSymbol(pair);
      if (sym) set.add(sym);
    }
    for (const pair of extraPairs) {
      const sym = normalizePairToSymbol(pair);
      if (sym) set.add(sym);
    }
    return Array.from(set).sort();
  }, [extraPairs]);

  const symbolsKey = symbols.join(',');
  const tickersRef = useRef(tickers);
  tickersRef.current = tickers;

  // Ruan cache-in periodikisht për modalitetin offline
  useEffect(() => {
    const id = window.setInterval(() => {
      if (Object.keys(tickersRef.current).length > 0) {
        saveCachedTickers(tickersRef.current);
      }
    }, 10000);
    return () => window.clearInterval(id);
  }, []);

  // 1. Ngarkon snapshot-in fillestar 24h + sparklines 15m për watchlist-in
  useEffect(() => {
    if (symbols.length === 0) return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setConnectionState('offline');
      return;
    }

    let cancelled = false;

    const fetchInitialSnapshot = async () => {
      try {
        const requests = symbols.map((sym) =>
          fetch(`${BINANCE_REST_BASE}/ticker/24hr?symbol=${encodeURIComponent(sym)}`)
            .then((res) => (res.ok ? (res.json() as Promise<BinanceTicker24h>) : null))
            .catch(() => null)
        );
        const results = await Promise.all(requests);
        if (cancelled) return;

        setTickers((prev) => {
          const next = {...prev};
          for (const item of results) {
            if (!item || !item.symbol) continue;
            const price = parseFloat(item.lastPrice);
            if (!Number.isFinite(price)) continue;
            const {pair, baseAsset} = symbolToDisplayPair(item.symbol);
            next[item.symbol] = {
              symbol: item.symbol,
              pair,
              baseAsset,
              price,
              changePercent24h: parseFloat(item.priceChangePercent) || 0,
              high24h: parseFloat(item.highPrice) || price,
              low24h: parseFloat(item.lowPrice) || price,
              quoteVolume24h: parseFloat(item.quoteVolume) || 0,
              lastTickDirection: 'flat',
              updatedAt: Date.now(),
            };
          }
          saveCachedTickers(next);
          return next;
        });
      } catch {
        // Mban cache-in ekzistues
      }
    };

    const fetchWatchlistSparklines = async () => {
      const watchSymbols = DEFAULT_WATCHLIST_PAIRS.map((p) =>
        normalizePairToSymbol(p)
      ).filter((s): s is string => Boolean(s));

      const results = await Promise.all(
        watchSymbols.map(async (sym) => {
          try {
            const res = await fetch(
              `${BINANCE_REST_BASE}/klines?symbol=${encodeURIComponent(sym)}&interval=15m&limit=24`
            );
            if (!res.ok) return null;
            const raw = (await res.json()) as unknown[][];
            const closes = raw
              .map((k) => parseFloat(String(k[4])))
              .filter((n) => Number.isFinite(n));
            return {sym, closes};
          } catch {
            return null;
          }
        })
      );

      if (cancelled) return;
      setSparklines((prev) => {
        const next = {...prev};
        for (const item of results) {
          if (item && item.closes.length > 1) {
            next[item.sym] = item.closes;
          }
        }
        return next;
      });
    };

    fetchInitialSnapshot();
    fetchWatchlistSparklines();

    return () => {
      cancelled = true;
    };
  }, [symbolsKey]);

  // 2. WebSocket në kohë reale për përditësim çdo sekondë
  useEffect(() => {
    if (symbols.length === 0) return;

    let ws: WebSocket | null = null;
    let reconnectTimer: number | null = null;
    let closedByCleanup = false;
    let retryDelay = 1500;

    const connect = () => {
      if (closedByCleanup) return;
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setConnectionState('offline');
        return;
      }

      setConnectionState((prev) => (prev === 'live' ? 'live' : 'connecting'));

      const streamQuery = symbols
        .map((sym) => `${sym.toLowerCase()}@miniTicker`)
        .join('/');

      try {
        ws = new WebSocket(`${BINANCE_WS_BASE}?streams=${streamQuery}`);
      } catch {
        setConnectionState('offline');
        return;
      }

      ws.onopen = () => {
        if (closedByCleanup) return;
        retryDelay = 1500;
        setConnectionState('live');
      };

      ws.onmessage = (event) => {
        if (closedByCleanup) return;
        try {
          const parsed = JSON.parse(event.data) as BinanceMiniTickerEvent;
          const d = parsed?.data;
          if (!d || !d.s) return;

          const price = parseFloat(d.c);
          const open24h = parseFloat(d.o);
          if (!Number.isFinite(price)) return;

          const changePercent24h =
            Number.isFinite(open24h) && open24h > 0
              ? ((price - open24h) / open24h) * 100
              : 0;

          const {pair, baseAsset} = symbolToDisplayPair(d.s);

          setTickers((prev) => {
            const existing = prev[d.s];
            const prevPrice = existing?.price ?? price;
            const lastTickDirection: 'up' | 'down' | 'flat' =
              price > prevPrice
                ? 'up'
                : price < prevPrice
                  ? 'down'
                  : existing?.lastTickDirection ?? 'flat';

            return {
              ...prev,
              [d.s]: {
                symbol: d.s,
                pair,
                baseAsset,
                price,
                changePercent24h,
                high24h: parseFloat(d.h) || existing?.high24h || price,
                low24h: parseFloat(d.l) || existing?.low24h || price,
                quoteVolume24h: parseFloat(d.q) || existing?.quoteVolume24h || 0,
                lastTickDirection,
                updatedAt: Date.now(),
              },
            };
          });

          // Përditëson pikën e fundit të sparkline-it live
          setSparklines((prev) => {
            const series = prev[d.s];
            if (!series || series.length === 0) return prev;
            const updated = [...series];
            updated[updated.length - 1] = price;
            return {...prev, [d.s]: updated};
          });
        } catch {
          // Injoro pako të pavlefshme
        }
      };

      ws.onerror = () => {
        ws?.close();
      };

      ws.onclose = () => {
        if (closedByCleanup) return;
        if (typeof navigator !== 'undefined' && !navigator.onLine) {
          setConnectionState('offline');
          return;
        }
        setConnectionState('connecting');
        reconnectTimer = window.setTimeout(() => {
          retryDelay = Math.min(retryDelay * 1.6, 12000);
          connect();
        }, retryDelay);
      };
    };

    const handleOnline = () => {
      retryDelay = 1500;
      connect();
    };
    const handleOffline = () => {
      setConnectionState('offline');
      ws?.close();
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    connect();

    return () => {
      closedByCleanup = true;
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
      ws?.close();
    };
  }, [symbolsKey]);

  // Helper për të marrë ticker-in sipas emrit të Pair (p.sh. "BTC/USDT")
  const getTickerByPair = useCallback(
    (pair: string): LiveTicker | undefined => {
      const sym = normalizePairToSymbol(pair);
      return sym ? tickers[sym] : undefined;
    },
    [tickers]
  );

  // Merr historikun e grafikut për monedhën dhe timeframe-in e zgjedhur
  const fetchChartHistory = useCallback(
    async (symbol: string, interval: ChartInterval): Promise<PricePoint[]> => {
      try {
        const res = await fetch(
          `${BINANCE_REST_BASE}/klines?symbol=${encodeURIComponent(
            symbol
          )}&interval=${mapIntervalToBinance(interval)}&limit=48`
        );
        if (!res.ok) return [];
        const raw = (await res.json()) as unknown[][];
        return raw
          .map((k) => ({
            time: Number(k[0]),
            high: parseFloat(String(k[2])),
            low: parseFloat(String(k[3])),
            price: parseFloat(String(k[4])),
          }))
          .filter((pt) => Number.isFinite(pt.price));
      } catch {
        return [];
      }
    },
    []
  );

  return {
    tickers,
    sparklines,
    connectionState,
    getTickerByPair,
    fetchChartHistory,
  };
}
