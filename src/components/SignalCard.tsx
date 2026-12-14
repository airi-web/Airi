import React from 'react';
import {ArrowDownRight, ArrowUpRight, ChevronRight} from 'lucide-react';
import type {Signal} from '../types/signal';
import {
  calculateRiskReward,
  formatSignalTime,
  getStatusLabel,
} from '../utils/signals';

interface SignalCardProps {
  signal: Signal;
  onSelect: (signal: Signal) => void;
}

/**
 * Kartela individuale e një sinjali tregtimi.
 * Shfaq Pair, Direction (LONG/SHORT), Timeframe, Status, Entry, SL, TP1, TP2.
 */
export const SignalCard: React.FC<SignalCardProps> = ({signal, onSelect}) => {
  const isLong = signal.direction === 'LONG';
  const hasTp2 = Boolean(signal.tp2 && signal.tp2.trim().length > 0);
  const rr = calculateRiskReward(signal.entry, signal.sl, signal.tp1);

  const statusColorClass =
    signal.status === 'active'
      ? 'text-[#ff5a1f]'
      : signal.status === 'hit_tp'
        ? 'text-emerald-400'
        : 'text-red-400';

  return (
    <button
      type="button"
      onClick={() => onSelect(signal)}
      className="group w-full rounded-2xl bg-[#141414] border border-white/[0.07] p-4 text-left transition-all duration-150 hover:bg-[#191919] hover:border-white/[0.12] active:scale-[0.99] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ff5a1f]"
    >
      {/* Rreshti i sipërm: Pair, Direction, Timeframe dhe Status */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <h3 className="text-[16px] font-bold tracking-tight text-white truncate">
            {signal.pair}
          </h3>
          <span className="text-neutral-700" aria-hidden="true">
            ·
          </span>
          <span
            className={`inline-flex items-center gap-0.5 text-xs font-semibold tracking-wide whitespace-nowrap shrink-0 ${
              isLong ? 'text-emerald-400' : 'text-red-400'
            }`}
          >
            {isLong ? (
              <ArrowUpRight className="h-3.5 w-3.5 stroke-[2.5]" aria-hidden="true" />
            ) : (
              <ArrowDownRight className="h-3.5 w-3.5 stroke-[2.5]" aria-hidden="true" />
            )}
            {signal.direction}
          </span>
          <span className="text-neutral-700" aria-hidden="true">
            ·
          </span>
          <span className="font-mono text-xs font-medium text-neutral-400 whitespace-nowrap shrink-0">
            {signal.timeframe}
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <span className={`text-xs font-semibold whitespace-nowrap ${statusColorClass}`}>
            {getStatusLabel(signal.status)}
          </span>
          <ChevronRight
            className="h-4 w-4 text-neutral-600 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-neutral-400"
            aria-hidden="true"
          />
        </div>
      </div>

      {/* Nivelet e çmimit: Entry, Stop Loss, TP1, TP2 */}
      <div
        className={`mt-3.5 grid gap-3 border-t border-white/[0.06] pt-3 ${
          hasTp2 ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-3'
        }`}
      >
        <div className="min-w-0">
          <p className="text-[11px] font-medium text-neutral-500">Entry</p>
          <p className="mt-0.5 font-mono tabular-nums text-sm font-semibold text-white truncate">
            {signal.entry}
          </p>
        </div>

        <div className="min-w-0">
          <p className="text-[11px] font-medium text-neutral-500">Stop Loss</p>
          <p className="mt-0.5 font-mono tabular-nums text-sm font-semibold text-red-400 truncate">
            {signal.sl}
          </p>
        </div>

        <div className="min-w-0">
          <p className="text-[11px] font-medium text-neutral-500">TP1</p>
          <p className="mt-0.5 font-mono tabular-nums text-sm font-semibold text-emerald-400 truncate">
            {signal.tp1}
          </p>
        </div>

        {hasTp2 && (
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-neutral-500">TP2</p>
            <p className="mt-0.5 font-mono tabular-nums text-sm font-semibold text-emerald-400 truncate">
              {signal.tp2}
            </p>
          </div>
        )}
      </div>

      {/* Metadata e poshtme: koha dhe raporti R:R */}
      <div className="mt-3 flex items-center justify-between gap-2 text-xs text-neutral-500">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="truncate">{formatSignalTime(signal.createdAt)}</span>
          {rr && (
            <>
              <span className="text-neutral-700" aria-hidden="true">
                ·
              </span>
              <span className="font-mono tabular-nums text-neutral-400 whitespace-nowrap shrink-0">
                R:R {rr}
              </span>
            </>
          )}
        </div>

        {signal.note && (
          <span className="max-w-[170px] truncate text-neutral-400">
            {signal.note}
          </span>
        )}
      </div>
    </button>
  );
};
