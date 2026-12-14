import React from 'react';
import type {TrackRecordStats} from '../types/signal';

interface StatsGridProps {
  stats: TrackRecordStats;
}

/**
 * 3 kartelat kryesore të Track Record në stilin e Variation 2:
 * Total Sinjale, Win Rate, Sinjale Aktive me shkëlqim delikat lart dhe shifra monospace.
 */
export const StatsGrid: React.FC<StatsGridProps> = ({stats}) => {
  const winRateDisplay = stats.winRate !== null ? `${stats.winRate}%` : '—';
  const winRateColor =
    stats.winRate === null
      ? 'text-white/75'
      : stats.winRate >= 50
        ? 'text-[#00e599]'
        : 'text-[#ff3b57]';

  return (
    <section
      aria-label="Statistikat e Track Record"
      className="grid grid-cols-3 gap-2.5 sm:gap-4"
    >
      {/* Total Sinjale */}
      <div className="relative rounded-2xl bg-[#101217] border border-white/[0.08] p-3.5 sm:px-[22px] sm:py-[18px] before:pointer-events-none before:absolute before:top-0 before:left-5 before:right-5 before:h-px before:bg-gradient-to-r before:from-transparent before:via-white/15 before:to-transparent">
        <p className="font-mono text-[10px] sm:text-[0.7rem] uppercase tracking-[0.12em] text-white/50 truncate">
          Total Sinjale
        </p>
        <p className="my-1.5 font-mono tabular-nums text-2xl sm:text-[2.5rem] font-bold tracking-[-0.04em] leading-none text-white">
          {stats.total}
        </p>
        <p className="font-mono tabular-nums text-[11px] sm:text-xs text-white/40 truncate">
          {stats.closed} të mbyllura
        </p>
      </div>

      {/* Win Rate */}
      <div className="relative rounded-2xl bg-[#101217] border border-white/[0.08] p-3.5 sm:px-[22px] sm:py-[18px] before:pointer-events-none before:absolute before:top-0 before:left-5 before:right-5 before:h-px before:bg-gradient-to-r before:from-transparent before:via-white/15 before:to-transparent">
        <p className="font-mono text-[10px] sm:text-[0.7rem] uppercase tracking-[0.12em] text-white/50 truncate">
          Win Rate
        </p>
        <p
          className={`my-1.5 font-mono tabular-nums text-2xl sm:text-[2.5rem] font-bold tracking-[-0.04em] leading-none ${winRateColor}`}
        >
          {winRateDisplay}
        </p>
        <p className="font-mono tabular-nums text-[11px] sm:text-xs text-white/40 truncate">
          {stats.closed > 0 ? `${stats.wins}W · ${stats.losses}L` : 'Pa rezultate'}
        </p>
      </div>

      {/* Sinjale Aktive */}
      <div className="relative rounded-2xl bg-[#101217] border border-white/[0.08] p-3.5 sm:px-[22px] sm:py-[18px] before:pointer-events-none before:absolute before:top-0 before:left-5 before:right-5 before:h-px before:bg-gradient-to-r before:from-transparent before:via-white/15 before:to-transparent">
        <p className="font-mono text-[10px] sm:text-[0.7rem] uppercase tracking-[0.12em] text-white/50 truncate">
          Sinjale Aktive
        </p>
        <p
          className={`my-1.5 font-mono tabular-nums text-2xl sm:text-[2.5rem] font-bold tracking-[-0.04em] leading-none ${
            stats.active > 0 ? 'text-[#ff5500]' : 'text-white/75'
          }`}
        >
          {stats.active}
        </p>
        <p className="font-mono text-[11px] sm:text-xs text-white/40 truncate">
          {stats.active === 1 ? 'Në treg tani' : 'Pozicione hapur'}
        </p>
      </div>
    </section>
  );
};
