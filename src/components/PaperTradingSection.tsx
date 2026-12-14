import React, {useState} from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  Check,
  History,
  RotateCcw,
  Share2,
  X,
} from 'lucide-react';
import type {DemoClosedTrade} from '../hooks/usePaperTrading';
import type {SignalDirection} from '../types/signal';
import {
  DEFAULT_WATCHLIST_PAIRS,
  formatCryptoPrice,
  normalizePairToSymbol,
  type LiveTicker,
} from '../utils/market';

interface LiveDemoPosition {
  id: string;
  pair: string;
  direction: SignalDirection;
  entryPrice: number;
  stakeUsdt: number;
  openedAt: string;
  markPrice: number;
  pnlUsdt: number;
  pnlPercent: number;
}

interface PaperTradingSectionProps {
  tickers: Record<string, LiveTicker>;
  demoBalance: number;
  totalDemoEquity: number;
  totalUnrealizedPnl: number;
  openPositions: LiveDemoPosition[];
  closedTrades: DemoClosedTrade[];
  inviteUrl: string;
  invitedCount: number;
  isVip: boolean;
  referredBy: string | null;
  onOpenPosition: (
    pair: string,
    direction: SignalDirection,
    stakeUsdt: number
  ) => {ok: boolean; error?: string};
  onClosePosition: (positionId: string) => {ok: boolean; error?: string};
  onResetDemo: () => void;
}

const QUICK_STAKES = [250, 500, 1000] as const;

function formatDemoNumber(value: number): string {
  return value.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

/**
 * Seksioni transparent Paper Trading (DEMO me çmime reale live të Binance)
 * dhe sistemi i ftesave (?ref=USERNAME) me status Standard / VIP.
 */
export const PaperTradingSection: React.FC<PaperTradingSectionProps> = ({
  tickers,
  demoBalance,
  totalDemoEquity,
  totalUnrealizedPnl,
  openPositions,
  closedTrades,
  inviteUrl,
  invitedCount,
  isVip,
  referredBy,
  onOpenPosition,
  onClosePosition,
  onResetDemo,
}) => {
  const [selectedPair, setSelectedPair] = useState<string>('BTC/USDT');
  const [direction, setDirection] = useState<SignalDirection>('LONG');
  const [stakeInput, setStakeInput] = useState<string>('250');
  const [tradeError, setTradeError] = useState<string | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const [copiedInvite, setCopiedInvite] = useState(false);

  const selectedSymbol = normalizePairToSymbol(selectedPair);
  const liveTicker = selectedSymbol ? tickers[selectedSymbol] : undefined;

  const handleOpenDemoTrade = (e: React.FormEvent) => {
    e.preventDefault();
    setTradeError(null);
    const amount = Number(stakeInput.replace(',', '.'));
    const res = onOpenPosition(selectedPair, direction, amount);
    if (!res.ok) {
      setTradeError(res.error ?? 'Nuk u hap pozicioni demo.');
    }
  };

  const handleCopyInvite = async () => {
    if (!inviteUrl) return;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopiedInvite(true);
      window.setTimeout(() => setCopiedInvite(false), 1800);
    } catch {
      // Injoro
    }
  };

  return (
    <section
      aria-label="Paper Trading DEMO dhe Ftesat"
      className="space-y-4"
    >
      {/* Rreshti 1: Linku i Ftesës (?ref=) + Statusi i Komunitetit */}
      <div className="relative overflow-hidden rounded-2xl bg-[#101217] border border-white/[0.08] p-4 sm:p-5">
        <div
          className="pointer-events-none absolute top-0 left-5 right-5 h-px bg-gradient-to-r from-transparent via-white/15 to-transparent"
          aria-hidden="true"
        />

        <div className="flex flex-col gap-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
              <h2 className="font-display text-base sm:text-lg font-bold text-white">
                Linku i Ftesës
              </h2>
              <span className="font-mono text-xs text-white/50 tabular-nums">
                {invitedCount} {invitedCount === 1 ? 'i ftuar' : 'të ftuar'}
                {' · '}
                <span className={isVip ? 'text-[#00e599] font-semibold' : 'text-white/65'}>
                  {isVip ? 'Status VIP' : `Standard (${Math.max(0, 3 - invitedCount)} për VIP)`}
                </span>
              </span>
            </div>
            <p className="mt-1 font-mono text-xs text-white/45 truncate">
              {inviteUrl || 'Duke gjeneruar linkun…'}
            </p>
            {referredBy && (
              <p className="mt-1 font-mono text-[11px] text-white/40">
                Ftuar nga @{referredBy}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={handleCopyInvite}
            className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-[10px] bg-[#14171f] border border-white/[0.1] px-4 text-xs font-semibold text-white transition-colors hover:border-[#ff5500]/50 hover:text-white active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copiedInvite ? (
              <>
                <Check className="h-4 w-4 text-[#00e599]" aria-hidden="true" />
                <span className="text-[#00e599]">Linku u kopjua</span>
              </>
            ) : (
              <>
                <Share2 className="h-4 w-4 text-[#ff5500]" aria-hidden="true" />
                <span>Kopjo Linkun e Ftesës</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Rreshti 2: Simulatori Transparent Paper Trading (DEMO) */}
      <div className="relative overflow-hidden rounded-2xl bg-[#101217] border border-white/[0.08] p-4 sm:p-5 space-y-4">
        <div
          className="pointer-events-none absolute top-0 left-5 right-5 h-px bg-gradient-to-r from-transparent via-white/15 to-transparent"
          aria-hidden="true"
        />

        {/* Koka e Simulatorit DEMO */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-white/[0.07] pb-4">
          <div>
            <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
              <h2 className="font-display text-base sm:text-lg font-bold text-white">
                Paper Trading (DEMO)
              </h2>
              <span className="font-mono text-xs text-[#ff5500]">
                Balancë Virtuale · Çmime Reale Live
              </span>
            </div>
            <p className="mt-0.5 text-xs text-white/45">
              Testo sinjalet me pikë virtuale DEMO — fitimi dhe humbja lëvizin drejtpërdrejt nga
              çmimet reale të tregut.
            </p>
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0">
            <div className="sm:text-right">
              <p className="font-mono text-[11px] text-white/45">Balanca DEMO</p>
              <p className="font-mono text-lg sm:text-xl font-bold text-white tabular-nums">
                {formatDemoNumber(totalDemoEquity)}{' '}
                <span className="text-xs font-normal text-white/45">DEMO USDT</span>
              </p>
              {openPositions.length > 0 && (
                <p
                  className={`font-mono text-xs font-semibold tabular-nums ${
                    totalUnrealizedPnl >= 0 ? 'text-[#00e599]' : 'text-[#ff3b57]'
                  }`}
                >
                  Live PnL: {totalUnrealizedPnl >= 0 ? '+' : ''}
                  {formatDemoNumber(totalUnrealizedPnl)} DEMO USDT
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={onResetDemo}
              title="Rifillo balancën DEMO në 10,000"
              className="flex h-10 w-10 items-center justify-center rounded-[10px] bg-[#14171f] border border-white/[0.08] text-white/55 transition-colors hover:border-white/20 hover:text-white cursor-pointer shrink-0"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Forma e shpejtë për hapjen e një pozicioni DEMO */}
        <form
          onSubmit={handleOpenDemoTrade}
          className="grid grid-cols-1 gap-3 sm:grid-cols-12 sm:items-end"
        >
          {/* Çifti */}
          <div className="sm:col-span-3">
            <label
              htmlFor="demo-pair"
              className="block font-mono text-[11px] uppercase tracking-[0.08em] text-white/45"
            >
              Çifti
            </label>
            <select
              id="demo-pair"
              value={selectedPair}
              onChange={(e) => {
                setSelectedPair(e.target.value);
                setTradeError(null);
              }}
              className="mt-1.5 h-11 w-full rounded-xl bg-black/35 border border-white/[0.1] px-3 font-mono text-xs font-bold text-white focus:border-[#ff5500] focus:outline-none"
            >
              {DEFAULT_WATCHLIST_PAIRS.map((p) => (
                <option key={p} value={p} className="bg-[#101217] text-white">
                  {p}
                </option>
              ))}
            </select>
          </div>

          {/* Drejtimi LONG / SHORT */}
          <div className="sm:col-span-3">
            <span className="block font-mono text-[11px] uppercase tracking-[0.08em] text-white/45">
              Drejtimi
            </span>
            <div className="mt-1.5 grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => setDirection('LONG')}
                className={`flex h-11 items-center justify-center gap-1 rounded-xl border font-mono text-xs font-bold cursor-pointer ${
                  direction === 'LONG'
                    ? 'border-[#00e599]/50 bg-[#00e599]/12 text-[#00e599]'
                    : 'border-white/[0.08] bg-[#14171f] text-white/50 hover:text-white'
                }`}
              >
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                <span>LONG</span>
              </button>
              <button
                type="button"
                onClick={() => setDirection('SHORT')}
                className={`flex h-11 items-center justify-center gap-1 rounded-xl border font-mono text-xs font-bold cursor-pointer ${
                  direction === 'SHORT'
                    ? 'border-[#ff3b57]/50 bg-[#ff3b57]/12 text-[#ff3b57]'
                    : 'border-white/[0.08] bg-[#14171f] text-white/50 hover:text-white'
                }`}
              >
                <ArrowDownRight className="h-3.5 w-3.5" aria-hidden="true" />
                <span>SHORT</span>
              </button>
            </div>
          </div>

          {/* Shuma DEMO USDT */}
          <div className="sm:col-span-3">
            <div className="flex items-center justify-between">
              <label
                htmlFor="demo-stake"
                className="font-mono text-[11px] uppercase tracking-[0.08em] text-white/45"
              >
                Shuma DEMO
              </label>
              <span className="font-mono text-[10px] text-white/40 tabular-nums">
                Lirë: {formatDemoNumber(demoBalance)}
              </span>
            </div>
            <input
              id="demo-stake"
              type="number"
              inputMode="decimal"
              min="10"
              step="any"
              required
              value={stakeInput}
              onChange={(e) => {
                setStakeInput(e.target.value);
                setTradeError(null);
              }}
              className="mt-1.5 h-11 w-full rounded-xl bg-black/35 border border-white/[0.1] px-3 font-mono text-xs font-bold text-white tabular-nums focus:border-[#ff5500] focus:outline-none"
            />
          </div>

          {/* Butoni Hap Pozicion */}
          <div className="sm:col-span-3">
            <button
              type="submit"
              className="flex h-11 w-full items-center justify-center rounded-xl bg-[#ff5500] px-4 font-mono text-xs font-bold uppercase tracking-[0.05em] text-white shadow-[0_4px_16px_rgba(255,85,0,0.28)] transition-colors hover:bg-[#ff661a] active:scale-[0.98] whitespace-nowrap cursor-pointer"
            >
              Hap Demo
              {liveTicker ? ` · $${formatCryptoPrice(liveTicker.price)}` : ''}
            </button>
          </div>
        </form>

        {/* Butonat e shpejtë të shumës DEMO */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            {QUICK_STAKES.map((val) => (
              <button
                key={val}
                type="button"
                onClick={() => setStakeInput(String(val))}
                className={`min-h-[30px] rounded-lg px-2.5 font-mono text-[11px] font-semibold transition-colors cursor-pointer ${
                  stakeInput === String(val)
                    ? 'bg-[#ff5500]/20 text-[#ff5500] border border-[#ff5500]/40'
                    : 'bg-[#14171f] text-white/50 border border-white/[0.08] hover:text-white'
                }`}
              >
                {val} DEMO
              </button>
            ))}
          </div>

          {closedTrades.length > 0 && (
            <button
              type="button"
              onClick={() => setShowHistory((prev) => !prev)}
              className="inline-flex items-center gap-1.5 font-mono text-xs text-white/55 hover:text-white cursor-pointer"
            >
              <History className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {showHistory
                  ? 'Fshih Historikun'
                  : `Historiku Demo (${closedTrades.length})`}
              </span>
            </button>
          )}
        </div>

        {tradeError && (
          <p className="text-xs text-[#ff3b57]" role="alert">
            {tradeError}
          </p>
        )}

        {/* Pozicionet Aktive DEMO (lëvizin live nga çmimi real Binance) */}
        {openPositions.length > 0 && (
          <div className="space-y-2 pt-1">
            <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-white/45">
              Pozicionet Aktive Demo ({openPositions.length})
            </p>
            <div className="divide-y divide-white/[0.06] rounded-xl bg-black/35 border border-white/[0.06]">
              {openPositions.map((pos) => {
                const isProfit = pos.pnlUsdt >= 0;
                return (
                  <div
                    key={pos.id}
                    className="flex flex-col gap-2.5 px-3.5 py-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-display text-sm font-bold text-white">
                          {pos.pair}
                        </span>
                        <span
                          className={`font-mono text-[11px] font-bold ${
                            pos.direction === 'LONG' ? 'text-[#00e599]' : 'text-[#ff3b57]'
                          }`}
                        >
                          {pos.direction}
                        </span>
                        <span className="font-mono text-[11px] text-white/45 tabular-nums">
                          {formatDemoNumber(pos.stakeUsdt)} DEMO
                        </span>
                      </div>
                      <p className="mt-0.5 font-mono text-[11px] text-white/45 tabular-nums">
                        Hyrja: ${formatCryptoPrice(pos.entryPrice)} · Tani: $
                        {formatCryptoPrice(pos.markPrice)}
                      </p>
                    </div>

                    <div className="flex items-center justify-between gap-3 sm:justify-end">
                      <div className="text-left sm:text-right font-mono tabular-nums">
                        <p
                          className={`text-sm font-bold ${
                            isProfit ? 'text-[#00e599]' : 'text-[#ff3b57]'
                          }`}
                        >
                          {isProfit ? '+' : ''}
                          {formatDemoNumber(pos.pnlUsdt)} DEMO
                        </p>
                        <p
                          className={`text-[11px] ${
                            isProfit ? 'text-[#00e599]/80' : 'text-[#ff3b57]/80'
                          }`}
                        >
                          {isProfit ? '+' : ''}
                          {pos.pnlPercent.toFixed(2)}%
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => onClosePosition(pos.id)}
                        className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-[#14171f] border border-white/[0.1] px-3 font-mono text-xs font-semibold text-white hover:border-[#ff5500]/50 hover:text-[#ff5500] cursor-pointer shrink-0"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Mbyll</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Historiku i Tregtimeve të Mbyllura DEMO */}
        {showHistory && closedTrades.length > 0 && (
          <div className="space-y-2 border-t border-white/[0.08] pt-3.5">
            <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-white/45">
              Historiku i Mbyllur Demo
            </p>
            <div className="divide-y divide-white/[0.06] rounded-xl bg-black/30 border border-white/[0.06]">
              {closedTrades.slice(0, 10).map((trade) => {
                const isProfit = trade.pnlUsdt >= 0;
                return (
                  <div
                    key={trade.id}
                    className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-mono font-bold text-white">
                        {trade.pair}{' '}
                        <span
                          className={
                            trade.direction === 'LONG' ? 'text-[#00e599]' : 'text-[#ff3b57]'
                          }
                        >
                          {trade.direction}
                        </span>
                      </p>
                      <p className="font-mono text-[11px] text-white/45 tabular-nums">
                        ${formatCryptoPrice(trade.entryPrice)} → $
                        {formatCryptoPrice(trade.exitPrice)}
                      </p>
                    </div>
                    <div className="text-right font-mono tabular-nums shrink-0">
                      <p
                        className={`font-bold ${
                          isProfit ? 'text-[#00e599]' : 'text-[#ff3b57]'
                        }`}
                      >
                        {isProfit ? '+' : ''}
                        {formatDemoNumber(trade.pnlUsdt)} DEMO
                      </p>
                      <p className="text-[10px] text-white/45">
                        {isProfit ? '+' : ''}
                        {trade.pnlPercent.toFixed(2)}%
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
