import React, {useEffect, useState} from 'react';
import {ArrowDownRight, ArrowUpRight, Trash2, X} from 'lucide-react';
import type {SignalDirection, SignalInput, SignalTimeframe} from '../types/signal';
import {calculateRiskReward} from '../utils/signals';

interface AdminModalProps {
  isOpen: boolean;
  hasExistingSignals: boolean;
  onClose: () => void;
  onAddSignal: (input: SignalInput) => void;
  onClearAll: () => void;
}

const TIMEFRAMES: SignalTimeframe[] = ['15m', '1h', '4h', '1D'];
const QUICK_PAIRS = ['BTC/USDT', 'ETH/USDT', 'SOL/USDT', 'BNB/USDT'];

/**
 * Modal për administratorin që të publikojë shpejt një sinjal të ri tregtimi.
 */
export const AdminModal: React.FC<AdminModalProps> = ({
  isOpen,
  hasExistingSignals,
  onClose,
  onAddSignal,
  onClearAll,
}) => {
  const [pair, setPair] = useState('');
  const [direction, setDirection] = useState<SignalDirection>('LONG');
  const [entry, setEntry] = useState('');
  const [sl, setSl] = useState('');
  const [tp1, setTp1] = useState('');
  const [tp2, setTp2] = useState('');
  const [timeframe, setTimeframe] = useState<SignalTimeframe>('1h');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  // Mbyll modalin me tastin Escape dhe bllokon scroll-in në prapavijë
  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const previewRR = calculateRiskReward(entry, sl, tp1);

  const resetForm = () => {
    setPair('');
    setDirection('LONG');
    setEntry('');
    setSl('');
    setTp1('');
    setTp2('');
    setTimeframe('1h');
    setNote('');
    setError(null);
    setConfirmClear(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pair.trim() || !entry.trim() || !sl.trim() || !tp1.trim()) {
      setError('Ju lutem plotësoni Pair, Entry, Stop Loss dhe TP1.');
      return;
    }

    onAddSignal({
      pair,
      direction,
      entry,
      sl,
      tp1,
      tp2: tp2.trim() || undefined,
      timeframe,
      note,
    });

    resetForm();
    onClose();
  };

  const handleClearConfirm = () => {
    onClearAll();
    setConfirmClear(false);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[92dvh] w-full max-w-[480px] flex-col rounded-t-3xl sm:rounded-2xl bg-[#141414] border-t sm:border border-white/[0.1] shadow-2xl">
        {/* Shiriti i sipërm i bottom sheet-it */}
        <div className="flex justify-center pt-3 sm:hidden" aria-hidden="true">
          <div className="h-1 w-10 rounded-full bg-white/20" />
        </div>

        <div className="flex items-center justify-between border-b border-white/[0.07] px-5 py-4">
          <div>
            <h2 id="admin-modal-title" className="text-base font-bold text-white">
              Shto Sinjal të Ri
            </h2>
            <p className="text-xs text-neutral-400">
              Publikohet menjëherë me status Aktiv
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Mbyll panelin Admin"
            className="flex h-11 w-11 items-center justify-center rounded-xl text-neutral-400 transition-colors hover:bg-white/[0.06] hover:text-white cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Forma me scroll */}
        <form onSubmit={handleSubmit} className="flex flex-1 flex-col overflow-hidden">
          <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
            {/* Pair */}
            <div>
              <label
                htmlFor="signal-pair"
                className="block text-xs font-medium text-neutral-300"
              >
                Pair
              </label>
              <input
                id="signal-pair"
                type="text"
                required
                placeholder="p.sh. BTC/USDT"
                value={pair}
                onChange={(e) => {
                  setPair(e.target.value.toUpperCase());
                  if (error) setError(null);
                }}
                className="mt-1.5 h-11 w-full rounded-xl bg-[#0a0a0a] border border-white/[0.1] px-3.5 font-mono text-sm text-white placeholder:text-neutral-600 focus:border-[#ff5a1f] focus:outline-none"
              />
              {/* Zgjedhje e shpejtë e çifteve kryesore */}
              <div className="mt-2 flex items-center gap-1.5 overflow-x-auto pb-0.5">
                {QUICK_PAIRS.map((quickPair) => (
                  <button
                    key={quickPair}
                    type="button"
                    onClick={() => setPair(quickPair)}
                    className={`min-h-[32px] rounded-lg px-2.5 text-xs font-mono font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      pair === quickPair
                        ? 'bg-white/15 text-white'
                        : 'bg-[#0a0a0a] text-neutral-400 hover:text-white border border-white/[0.06]'
                    }`}
                  >
                    {quickPair}
                  </button>
                ))}
              </div>
            </div>

            {/* Direction: LONG / SHORT */}
            <div>
              <span className="block text-xs font-medium text-neutral-300">
                Direction
              </span>
              <div className="mt-1.5 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setDirection('LONG')}
                  className={`flex h-11 items-center justify-center gap-1.5 rounded-xl border text-sm font-semibold transition-colors cursor-pointer ${
                    direction === 'LONG'
                      ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-400'
                      : 'border-white/[0.08] bg-[#0a0a0a] text-neutral-400 hover:text-neutral-200'
                  }`}
                >
                  <ArrowUpRight className="h-4 w-4 stroke-[2.5]" aria-hidden="true" />
                  LONG
                </button>
                <button
                  type="button"
                  onClick={() => setDirection('SHORT')}
                  className={`flex h-11 items-center justify-center gap-1.5 rounded-xl border text-sm font-semibold transition-colors cursor-pointer ${
                    direction === 'SHORT'
                      ? 'border-red-500/50 bg-red-500/15 text-red-400'
                      : 'border-white/[0.08] bg-[#0a0a0a] text-neutral-400 hover:text-neutral-200'
                  }`}
                >
                  <ArrowDownRight className="h-4 w-4 stroke-[2.5]" aria-hidden="true" />
                  SHORT
                </button>
              </div>
            </div>

            {/* Nivelet e çmimit */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="signal-entry"
                  className="block text-xs font-medium text-neutral-300"
                >
                  Entry
                </label>
                <input
                  id="signal-entry"
                  type="text"
                  inputMode="decimal"
                  required
                  placeholder="96450"
                  value={entry}
                  onChange={(e) => setEntry(e.target.value)}
                  className="mt-1.5 h-11 w-full rounded-xl bg-[#0a0a0a] border border-white/[0.1] px-3.5 font-mono tabular-nums text-sm text-white placeholder:text-neutral-600 focus:border-[#ff5a1f] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="signal-sl"
                  className="block text-xs font-medium text-red-400"
                >
                  Stop Loss
                </label>
                <input
                  id="signal-sl"
                  type="text"
                  inputMode="decimal"
                  required
                  placeholder="94800"
                  value={sl}
                  onChange={(e) => setSl(e.target.value)}
                  className="mt-1.5 h-11 w-full rounded-xl bg-[#0a0a0a] border border-white/[0.1] px-3.5 font-mono tabular-nums text-sm text-white placeholder:text-neutral-600 focus:border-red-500/60 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="signal-tp1"
                  className="block text-xs font-medium text-emerald-400"
                >
                  TP1
                </label>
                <input
                  id="signal-tp1"
                  type="text"
                  inputMode="decimal"
                  required
                  placeholder="99200"
                  value={tp1}
                  onChange={(e) => setTp1(e.target.value)}
                  className="mt-1.5 h-11 w-full rounded-xl bg-[#0a0a0a] border border-white/[0.1] px-3.5 font-mono tabular-nums text-sm text-white placeholder:text-neutral-600 focus:border-emerald-500/60 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="signal-tp2"
                  className="block text-xs font-medium text-neutral-400"
                >
                  TP2 <span className="text-neutral-500">(opsionale)</span>
                </label>
                <input
                  id="signal-tp2"
                  type="text"
                  inputMode="decimal"
                  placeholder="101800"
                  value={tp2}
                  onChange={(e) => setTp2(e.target.value)}
                  className="mt-1.5 h-11 w-full rounded-xl bg-[#0a0a0a] border border-white/[0.1] px-3.5 font-mono tabular-nums text-sm text-white placeholder:text-neutral-600 focus:border-emerald-500/60 focus:outline-none"
                />
              </div>
            </div>

            {/* Llogaritja paraprake e Risk/Reward */}
            {previewRR && (
              <div className="flex items-center justify-between rounded-xl bg-[#0a0a0a] border border-white/[0.06] px-3.5 py-2.5 text-xs">
                <span className="text-neutral-400">Raporti Risk / Reward (TP1)</span>
                <span className="font-mono tabular-nums font-semibold text-[#ff5a1f]">
                  {previewRR}
                </span>
              </div>
            )}

            {/* Timeframe */}
            <div>
              <span className="block text-xs font-medium text-neutral-300">
                Timeframe
              </span>
              <div className="mt-1.5 grid grid-cols-4 gap-2">
                {TIMEFRAMES.map((tf) => (
                  <button
                    key={tf}
                    type="button"
                    onClick={() => setTimeframe(tf)}
                    className={`h-11 rounded-xl border font-mono text-xs font-semibold transition-colors cursor-pointer ${
                      timeframe === tf
                        ? 'border-[#ff5a1f] bg-[#ff5a1f]/15 text-[#ff5a1f]'
                        : 'border-white/[0.08] bg-[#0a0a0a] text-neutral-400 hover:text-white'
                    }`}
                  >
                    {tf}
                  </button>
                ))}
              </div>
            </div>

            {/* Note / Arsye */}
            <div>
              <label
                htmlFor="signal-note"
                className="block text-xs font-medium text-neutral-300"
              >
                Note / Arsye
              </label>
              <textarea
                id="signal-note"
                rows={3}
                placeholder="Analiza teknike, niveli i mbështetjes/rezistencës ose arsyeja e hyrjes..."
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="mt-1.5 w-full resize-none rounded-xl bg-[#0a0a0a] border border-white/[0.1] p-3.5 text-sm text-white placeholder:text-neutral-600 focus:border-[#ff5a1f] focus:outline-none"
              />
            </div>

            {error && (
              <p className="text-xs font-medium text-red-400" role="alert">
                {error}
              </p>
            )}

            {/* Opsion administrimi për pastrimin e listës */}
            {hasExistingSignals && (
              <div className="border-t border-white/[0.06] pt-3">
                {!confirmClear ? (
                  <button
                    type="button"
                    onClick={() => setConfirmClear(true)}
                    className="inline-flex min-h-[40px] items-center gap-1.5 text-xs font-medium text-neutral-500 hover:text-red-400 transition-colors cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Pastro të gjitha sinjalet</span>
                  </button>
                ) : (
                  <div className="flex items-center justify-between gap-2 rounded-xl bg-red-500/10 border border-red-500/20 px-3 py-2">
                    <span className="text-xs text-red-300">
                      Fshi të gjitha sinjalet nga pajisja?
                    </span>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setConfirmClear(false)}
                        className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-neutral-300 hover:text-white cursor-pointer"
                      >
                        Anulo
                      </button>
                      <button
                        type="button"
                        onClick={handleClearConfirm}
                        className="rounded-lg bg-red-500 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-red-600 cursor-pointer"
                      >
                        Fshi
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Butoni kryesor i publikimit */}
          <div className="border-t border-white/[0.07] px-5 pt-3 pb-safe">
            <button
              type="submit"
              className="flex h-12 w-full items-center justify-center rounded-xl bg-[#ff5a1f] text-sm font-semibold text-white transition-colors duration-150 hover:bg-[#ff6f3c] active:scale-[0.98] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ff5a1f]"
            >
              Publiko Sinjalin
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
