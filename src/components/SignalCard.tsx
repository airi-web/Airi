import React from 'react';
import {ArrowDownRight, ArrowUpRight, ChevronRight} from 'lucide-react';
import type {Signal} from '../types/signal';
import {
  calculateLiveSignalPnl,
  formatCryptoPrice,
  formatPercentChange,
} from '../utils/market';
import {
  calculateRiskReward,
  formatSignalTime,
  getStatusLabel,
} from '../utils/signals';

interface SignalCardProps {
  signal: Signal;
  livePrice?: number;
  onSelect: (signal: Signal) => void;
  onPaperTrade?: (signal: Signal) => void;
}

/**
 * Kartela individuale e një sinjali tregtimi në stilin e Variation 2:
 * Syne pair-name, tag-direction / tag-tf, data-grid e errët dhe çmim live me PnL %.
 */
export const SignalCard: React.FC<SignalCardProps> = ({
  signal,
  livePrice,
  onSelect,
  onPaperTrade,
}) => {
  const isLong = signal.direction === 'LONG';
  const hasTp2 = Boolean(signal.tp2 && signal.tp2.trim().length > 0);
  const rr = calculateRiskReward(signal.entry, signal.sl, signal.tp1);
  const livePnl =
    signal.status === 'active' && livePrice !== undefined
      ? calculateLiveSignalPnl(signal.direction, signal.entry, livePrice)
      : null;

  const statusColorClass =
    signal.status === 'active'
      ? 'text-[#ff5500]'
      : signal.status === 'hit_tp'
        ? 'text-[#00e599]'
        : 'text-[#ff3b57]';

  return (
    <article className="group flex w-full flex-col rounded-2xl bg-[#101217] border border-white/[0.08] transition-all duration-150 hover:bg-[#13161c] hover:border-white/[0.16]">
      <button
        type="button"
        onClick={() => onSelect(signal)}
        className="flex w-full flex-col gap-3.5 p-4 sm:px-6 sm:py-[18px] text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ff5500] rounded-2xl"
      >
        {/* Rreshti i sipërm: Pair, Direction, Timeframe dhe Status */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
            <h3 className="font-display text-base sm:text-[1.15rem] font-extrabold tracking-[-0.02em] text-white truncate">
              {signal.pair}
            </h3>
            <span
              className={`inline-flex items-center gap-0.5 rounded-md px-2 py-[3px] font-mono text-xs font-bold whitespace-nowrap shrink-0 ${
                isLong
                  ? 'bg-[#00e599]/12 text-[#00e599]'
                  : 'bg-[#ff3b57]/12 text-[#ff3b57]'
              }`}
            >
              {isLong ? (
                <ArrowUpRight className="h-[13px] w-[13px] stroke-[2.5]" aria-hidden="true" />
              ) : (
                <ArrowDownRight className="h-[13px] w-[13px] stroke-[2.5]" aria-hidden="true" />
              )}
              {signal.direction}
            </span>
            <span className="rounded bg-white/[0.05] px-[7px] py-[3px] font-mono text-xs text-white/45 whitespace-nowrap shrink-0">
              {signal.timeframe}
            </span>
          </div>

          <div
            className={`flex items-center gap-1.5 sm:gap-2 text-xs sm:text-[0.78rem] font-semibold shrink-0 ${statusColorClass}`}
          >
            <span className="whitespace-nowrap">{getStatusLabel(signal.status)}</span>
            <ChevronRight
              className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </div>
        </div>

        {/* Data Grid e niveleve të çmimit: Entry, Stop Loss, TP1, TP2 */}
        <div
          className={`grid gap-3 rounded-xl bg-black/35 border border-white/[0.04] px-3.5 py-3 sm:px-[18px] sm:py-3 ${
            hasTp2 ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-3'
          }`}
        >
          <div className="min-w-0">
            <p className="mb-0.5 font-mono text-[10px] sm:text-[0.68rem] uppercase tracking-[0.08em] text-white/40">
              Entry
            </p>
            <span className="block font-mono tabular-nums text-sm sm:text-base font-bold text-white truncate">
              {signal.entry}
            </span>
          </div>

          <div className="min-w-0">
            <p className="mb-0.5 font-mono text-[10px] sm:text-[0.68rem] uppercase tracking-[0.08em] text-white/40">
              Stop Loss
            </p>
            <span className="block font-mono tabular-nums text-sm sm:text-base font-bold text-[#ff3b57] truncate">
              {signal.sl}
            </span>
          </div>

          <div className="min-w-0">
            <p className="mb-0.5 font-mono text-[10px] sm:text-[0.68rem] uppercase tracking-[0.08em] text-white/40">
              TP1
            </p>
            <span className="block font-mono tabular-nums text-sm sm:text-base font-bold text-[#00e599] truncate">
              {signal.tp1}
            </span>
          </div>

          {hasTp2 && (
            <div className="min-w-0">
              <p className="mb-0.5 font-mono text-[10px] sm:text-[0.68rem] uppercase tracking-[0.08em] text-white/40">
                TP2
              </p>
              <span className="block font-mono tabular-nums text-sm sm:text-base font-bold text-[#00e599] truncate">
                {signal.tp2}
              </span>
            </div>
          )}
        </div>

        {/* Footer i kartelës: Koha, R:R, çmimi live dhe shënimi */}
        <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 text-xs text-white/45">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <span className="whitespace-nowrap">{formatSignalTime(signal.createdAt)}</span>
            {rr && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums text-white whitespace-nowrap shrink-0">
                  R:R {rr}
                </span>
              </>
            )}
            {signal.status === 'active' && livePrice !== undefined && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums text-white/80 whitespace-nowrap shrink-0">
                  Live ${formatCryptoPrice(livePrice)}
                  {livePnl !== null && (
                    <span
                      className={`ml-1.5 font-bold ${
                        livePnl >= 0 ? 'text-[#00e599]' : 'text-[#ff3b57]'
                      }`}
                    >
                      ({formatPercentChange(livePnl)})
                    </span>
                  )}
                </span>
              </>
            )}
          </div>

          {signal.note && (
            <span className="max-w-full sm:max-w-[420px] truncate text-white/55">
              {signal.note}
            </span>
          )}
        </div>
      </button>

      {signal.status === 'active' && onPaperTrade && (
        <div className="flex items-center justify-between gap-2 border-t border-white/[0.06] px-4 py-2.5 sm:px-6">
          <span className="font-mono text-[11px] text-white/40">
            Testo me çmimin real të tregut
          </span>
          <button
            type="button"
            onClick={() => onPaperTrade(signal)}
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-[#14171f] border border-white/[0.1] px-3 font-mono text-[11px] font-semibold text-white transition-colors hover:border-[#ff5500]/50 hover:text-[#ff5500] cursor-pointer whitespace-nowrap shrink-0"
          >
            <span>Testo në Demo (250 DEMO)</span>
          </button>
        </div>
      )}
    </article>
  );
};
