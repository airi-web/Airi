import {useMemo, useState} from 'react';
import {Activity, Plus} from 'lucide-react';
import {AdminModal} from './components/AdminModal';
import {Header} from './components/Header';
import {OfflineIndicator} from './components/OfflineIndicator';
import {PWAInstallBanner} from './components/PWAInstallBanner';
import {SignalCard} from './components/SignalCard';
import {SignalDetailModal} from './components/SignalDetailModal';
import {StatsGrid} from './components/StatsGrid';
import {useSignals} from './hooks/useSignals';
import type {SignalFilter} from './types/signal';

const FILTER_OPTIONS: {id: SignalFilter; label: string}[] = [
  {id: 'all', label: 'Të gjitha'},
  {id: 'active', label: 'Aktive'},
  {id: 'hit_tp', label: 'Hit TP'},
  {id: 'stopped_out', label: 'Stopped Out'},
];

export default function App() {
  const {
    signals,
    stats,
    addSignal,
    updateSignalStatus,
    deleteSignal,
    clearAllSignals,
  } = useSignals();

  const [activeFilter, setActiveFilter] = useState<SignalFilter>('all');
  const [isAdminOpen, setIsAdminOpen] = useState(false);
  const [selectedSignalId, setSelectedSignalId] = useState<string | null>(null);

  const selectedSignal = useMemo(
    () => signals.find((item) => item.id === selectedSignalId) ?? null,
    [signals, selectedSignalId]
  );

  const filteredSignals = useMemo(() => {
    if (activeFilter === 'all') return signals;
    return signals.filter((signal) => signal.status === activeFilter);
  }, [signals, activeFilter]);

  return (
    <div className="flex min-h-dvh flex-col bg-[#0a0a0a] text-[#f5f5f5]">
      {/* Header fiks me logon CryptoPulse dhe butonin Admin */}
      <Header onOpenAdmin={() => setIsAdminOpen(true)} />

      {/* Kontejneri kryesor mobile-first (max-width 480px) */}
      <main className="mx-auto flex w-full max-w-[480px] flex-1 flex-col gap-5 px-4 pt-4 pb-8">
        {/* Njoftimi offline kur nuk ka internet */}
        <OfflineIndicator />

        {/* Banner "Shto në Home Screen" për instalim PWA */}
        <PWAInstallBanner />

        {/* 3 kartelat statistike (Track Record) */}
        <StatsGrid stats={stats} />

        {/* Seksioni i listës së sinjaleve */}
        <section aria-label="Lista e sinjaleve" className="space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <h1 className="text-base font-bold tracking-tight text-white">
              Sinjalet e Tregtimit
            </h1>
            <span className="font-mono tabular-nums text-xs text-neutral-500">
              {filteredSignals.length}{' '}
              {filteredSignals.length === 1 ? 'sinjal' : 'sinjale'}
            </span>
          </div>

          {/* Filtrat interaktivë të statusit */}
          <div
            role="tablist"
            aria-label="Filtro sinjalet sipas statusit"
            className="grid grid-cols-4 gap-1 rounded-xl bg-[#141414] border border-white/[0.06] p-1"
          >
            {FILTER_OPTIONS.map((option) => {
              const isSelected = activeFilter === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setActiveFilter(option.id)}
                  className={`min-h-[38px] rounded-lg px-2 text-xs font-semibold transition-colors duration-150 whitespace-nowrap truncate cursor-pointer ${
                    isSelected
                      ? 'bg-[#ff5a1f] text-white'
                      : 'text-neutral-400 hover:text-white'
                  }`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>

          {/* Lista e sinjaleve ose Empty State */}
          {filteredSignals.length > 0 ? (
            <div className="space-y-3">
              {filteredSignals.map((signal) => (
                <SignalCard
                  key={signal.id}
                  signal={signal}
                  onSelect={(item) => setSelectedSignalId(item.id)}
                />
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center rounded-2xl bg-[#141414] border border-white/[0.07] px-6 py-12 text-center">
              <div
                className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#0a0a0a] border border-white/[0.07] text-neutral-500"
                aria-hidden="true"
              >
                <Activity className="h-5 w-5" />
              </div>

              <h2 className="mt-4 text-sm font-semibold text-white">
                {signals.length === 0
                  ? 'Nuk ka sinjale të publikuara ende'
                  : 'Asnjë sinjal në këtë kategori'}
              </h2>
              <p className="mt-1.5 max-w-[260px] text-xs leading-relaxed text-neutral-400">
                {signals.length === 0
                  ? 'Publiko sinjalin e parë nga paneli Admin dhe ai do të shfaqet menjëherë këtu.'
                  : 'Ndrysho filtrin më lart për të parë sinjalet e tjera ose shto një sinjal të ri.'}
              </p>

              {signals.length === 0 ? (
                <button
                  type="button"
                  onClick={() => setIsAdminOpen(true)}
                  className="mt-5 inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#ff5a1f] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#ff6f3c] active:scale-[0.98] cursor-pointer"
                >
                  <Plus className="h-4 w-4 stroke-[2.5]" aria-hidden="true" />
                  <span>Shto Sinjalin e Parë</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setActiveFilter('all')}
                  className="mt-5 inline-flex min-h-[44px] items-center justify-center rounded-xl bg-white/[0.08] px-4 text-xs font-semibold text-white transition-colors hover:bg-white/[0.12] cursor-pointer"
                >
                  Shfaq të gjitha sinjalet
                </button>
              )}
            </div>
          )}
        </section>
      </main>

      {/* Footer me disclaimer të detyrueshëm */}
      <footer className="mt-auto border-t border-white/[0.06]">
        <div className="mx-auto max-w-[480px] px-4 py-5 pb-safe text-center">
          <p className="text-[11px] leading-relaxed text-neutral-500">
            Nuk është këshillë financiare. Tregtimi i crypto përmban rrezik të lartë.
          </p>
        </div>
      </footer>

      {/* Modali Admin për shtimin e sinjalit */}
      <AdminModal
        isOpen={isAdminOpen}
        hasExistingSignals={signals.length > 0}
        onClose={() => setIsAdminOpen(false)}
        onAddSignal={(input) => {
          addSignal(input);
          // Kthehet automatikisht në pamjen ku sinjali i ri aktiv është i dukshëm
          if (activeFilter !== 'all' && activeFilter !== 'active') {
            setActiveFilter('all');
          }
        }}
        onClearAll={clearAllSignals}
      />

      {/* Modali i detajeve të sinjalit me Hit TP / Stop Out */}
      <SignalDetailModal
        signal={selectedSignal}
        onClose={() => setSelectedSignalId(null)}
        onUpdateStatus={updateSignalStatus}
        onDelete={deleteSignal}
      />
    </div>
  );
}
