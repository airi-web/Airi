export interface LiveTicker {
  symbol: string; // p.sh. BTCUSDT
  pair: string; // p.sh. BTC/USDT
  baseAsset: string; // p.sh. BTC
  price: number;
  changePercent24h: number;
  high24h: number;
  low24h: number;
  quoteVolume24h: number;
  lastTickDirection: 'up' | 'down' | 'flat';
  updatedAt: number;
}

export interface PricePoint {
  time: number;
  price: number;
  high: number;
  low: number;
}

export type ChartInterval = '15m' | '1h' | '4h' | '1D';

export const DEFAULT_WATCHLIST_PAIRS = [
  'BTC/USDT',
  'ETH/USDT',
  'SOL/USDT',
  'BNB/USDT',
  'XRP/USDT',
] as const;

/**
 * Konverton emrin e çiftit (p.sh. "BTC/USDT", "btc-usdt") në simbol Binance ("BTCUSDT").
 */
export function normalizePairToSymbol(pair: string): string | null {
  const cleaned = pair.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (cleaned.length < 5) return null;
  return cleaned;
}

/**
 * Formaton çmimin e kriptomonedhës me saktësinë e duhur dhjetore.
 */
export function formatCryptoPrice(price: number): string {
  if (!Number.isFinite(price)) return '—';
  if (price >= 1000) {
    return price.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  }
  if (price >= 1) {
    return price.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 4,
    });
  }
  if (price >= 0.01) {
    return price.toLocaleString('en-US', {
      minimumFractionDigits: 4,
      maximumFractionDigits: 5,
    });
  }
  return price.toLocaleString('en-US', {
    minimumFractionDigits: 6,
    maximumFractionDigits: 8,
  });
}

/**
 * Formaton çmimin pa presje për fushën Entry në formën Admin.
 */
export function formatRawPrice(price: number): string {
  if (!Number.isFinite(price)) return '';
  if (price >= 1000) return price.toFixed(2);
  if (price >= 1) return price.toFixed(3).replace(/0+$/, '').replace(/\.$/, '');
  return price.toFixed(5).replace(/0+$/, '').replace(/\.$/, '');
}

/**
 * Formaton ndryshimin në përqindje (p.sh. +2.45% ose -1.12%).
 */
export function formatPercentChange(pct: number): string {
  if (!Number.isFinite(pct)) return '0.00%';
  const sign = pct > 0 ? '+' : '';
  return `${sign}${pct.toFixed(2)}%`;
}

/**
 * Llogarit lëvizjen aktuale (PnL %) të një sinjali aktiv bazuar në çmimin live.
 */
export function calculateLiveSignalPnl(
  direction: 'LONG' | 'SHORT',
  entryRaw: string,
  livePrice: number
): number | null {
  const entry = parseFloat(entryRaw.replace(/,/g, ''));
  if (!Number.isFinite(entry) || entry <= 0 || !Number.isFinite(livePrice)) {
    return null;
  }
  const diff = direction === 'LONG' ? livePrice - entry : entry - livePrice;
  return (diff / entry) * 100;
}

/**
 * Formaton kohën për grafikun live.
 */
export function formatChartTimestamp(ms: number, interval: ChartInterval): string {
  const d = new Date(ms);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  if (interval === '1D' || interval === '4h') {
    const day = d.getDate();
    const months = ['Jan', 'Shk', 'Mar', 'Pri', 'Maj', 'Qer', 'Kor', 'Gus', 'Sht', 'Tet', 'Nën', 'Dhj'];
    return `${day} ${months[d.getMonth()]} ${hh}:${mm}`;
  }
  return `${hh}:${mm}`;
}
