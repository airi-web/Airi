import React from 'react';
import type {TrackRecordStats} from '../types/signal';

interface StatsGridProps {
  stats: TrackRecordStats;
}

/**
 * 3 kartelat kryesore të Track Record:
 * Total Sinjale, Win Rate (llogaritur automatikisht), Sinjale Aktive.
 */
export const StatsGrid: React.FC<StatsGridProps> = ({stats}) => {
  const winRateDisplay = stats.winRate !== null ? `${stats.winRate}%` : '—';
  const winRateColor =
    stats.winRate === null
      ? 'text-neutral-300'
      : stats.winRate >= 50
        ? 'text-emerald-400'
        : 'text-red-400';

  return (
    <section aria-label="Statistikat e Track Record" className="grid grid-cols-3 gap-2.5">
      {/* Total Sinjale */}
      <div className="rounded-2xl bg-[#141414] border border-white/[0.07] p-3.5">
        <p className="text-xs font-medium text-neutral-400 truncate">Total Sinjale</p>
        <p className="mt-1.5 font-mono tabular-nums text-2xl font-bold tracking-tight text-white">
          {stats.total}
        </p>
        <p className="mt-1 text-[11px] text-neutral-500 font-mono tabular-nums truncate">
          {stats.closed} të mbyllura
        </p>
      </div>

      {/* Win Rate */}
      <div className="rounded-2xl bg-[#141414] border border-white/[0.07] p-3.5">
        <p className="text-xs font-medium text-neutral-400 truncate">Win Rate</p>
        <p
          className={`mt-1.5 font-mono tabular-nums text-2xl font-bold tracking-tight ${winRateColor}`}
        >
          {winRateDisplay}
        </p>
        <p className="mt-1 text-[11px] text-neutral-500 font-mono tabular-nums truncate">
          {stats.closed > 0 ? `${stats.wins}W · ${stats.losses}L` : 'Pa rezultate'}
        </p>
      </div>

      {/* Sinjale Aktive */}
      <div className="rounded-2xl bg-[#141414] border border-white/[0.07] p-3.5">
        <p className="text-xs font-medium text-neutral-400 truncate">Sinjale Aktive</p>
        <p
          className={`mt-1.5 font-mono tabular-nums text-2xl font-bold tracking-tight ${
            stats.active > 0 ? 'text-[#ff5a1f]' : 'text-neutral-300'
          }`}
        >
          {stats.active}
        </p>
        <p className="mt-1 text-[11px] text-neutral-500 truncate">
          {stats.active === 1 ? 'Në treg tani' : 'Pozicione hapur'}
        </p>
      </div>
    </section>
  );
};
