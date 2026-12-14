import React, {useEffect, useState} from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  CheckCircle2,
  RotateCcw,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import type {Signal, SignalStatus} from '../types/signal';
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

interface SignalDetailModalProps {
  signal: Signal | null;
  livePrice?: number;
  isAdmin: boolean;
  onClose: () => void;
  onUpdateStatus: (id: string, status: SignalStatus) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

/**
 * Modal me të gjitha detajet e sinjalit të zgjedhur, çmimin live
 * dhe butonat "Hit TP" / "Stop Out" (vetëm për Admin).
 */
export const SignalDetailModal: React.FC<SignalDetailModalProps> = ({
  signal,
  livePrice,
  isAdmin,
  onClose,
  onUpdateStatus,
  onDelete,
}) => {
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    setConfirmDelete(false);
  }, [signal?.id]);

  useEffect(() => {
    if (!signal) return;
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
  }, [signal, onClose]);

  if (!signal) return null;

  const isLong = signal.direction === 'LONG';
  const rr1 = calculateRiskReward(signal.entry, signal.sl, signal.tp1);
  const rr2 = signal.tp2
    ? calculateRiskReward(signal.entry, signal.sl, signal.tp2)
    : null;

  const livePnl =
    livePrice !== undefined
      ? calculateLiveSignalPnl(signal.direction, signal.entry, livePrice)
      : null;

  // Llogarit pozicionin e çmimit live midis Stop Loss (0%) dhe TP1 (100%)
  const progressRange = (() => {
    if (livePrice === undefined) return null;
    const sl = parseFloat(signal.sl.replace(/,/g, ''));
    const entry = parseFloat(signal.entry.replace(/,/g, ''));
    const tp1 = parseFloat(signal.tp1.replace(/,/g, ''));
    if (!Number.isFinite(sl) || !Number.isFinite(entry) || !Number.isFinite(tp1)) {
      return null;
    }
    const span = tp1 - sl;
    if (span === 0) return null;
    const livePct = Math.max(0, Math.min(100, ((livePrice - sl) / span) * 100));
    const entryPct = Math.max(0, Math.min(100, ((entry - sl) / span) * 100));
    return {livePct, entryPct};
  })();

  const statusColorClass =
    signal.status === 'active'
      ? 'text-[#ff5500]'
      : signal.status === 'hit_tp'
        ? 'text-[#00e599]'
        : 'text-[#ff3b57]';

  const handleStatusChange = async (status: SignalStatus) => {
    await onUpdateStatus(signal.id, status);
    onClose();
  };

  const handleDelete = async () => {
    await onDelete(signal.id);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="detail-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[90dvh] w-full max-w-[500px] flex-col rounded-t-3xl sm:rounded-2xl bg-[#101217] border-t sm:border border-white/[0.1] shadow-2xl">
        {/* Grab handle për mobile */}
        <div className="flex justify-center pt-3 sm:hidden" aria-hidden="true">
          <div className="h-1 w-10 rounded-full bg-white/20" />
        </div>

        {/* Header i detajeve */}
        <div className="flex items-start justify-between gap-3 border-b border-white/[0.08] px-5 py-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2.5">
              <h2
                id="detail-modal-title"
                className="font-display text-xl font-extrabold tracking-[-0.02em] text-white truncate"
              >
                {signal.pair}
              </h2>
              <span
                className={`inline-flex items-center gap-0.5 rounded-md px-2 py-[3px] font-mono text-xs font-bold ${
                  isLong
                    ? 'bg-[#00e599]/12 text-[#00e599]'
                    : 'bg-[#ff3b57]/12 text-[#ff3b57]'
                }`}
              >
                {isLong ? (
                  <ArrowUpRight className="h-3.5 w-3.5 stroke-[2.5]" aria-hidden="true" />
                ) : (
                  <ArrowDownRight className="h-3.5 w-3.5 stroke-[2.5]" aria-hidden="true" />
                )}
                {signal.direction}
              </span>
              <span className="rounded bg-white/[0.05] px-[7px] py-[3px] font-mono text-xs text-white/45">
                {signal.timeframe}
              </span>
            </div>
            <p className="mt-1.5 flex items-center gap-2 text-xs text-white/45">
              <span className={`font-semibold ${statusColorClass}`}>
                {getStatusLabel(signal.status)}
              </span>
              <span aria-hidden="true">·</span>
              <span>{formatSignalTime(signal.createdAt)}</span>
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Mbyll detajet e sinjalit"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white/45 transition-colors hover:bg-white/[0.06] hover:text-white cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Përmbajtja e detajeve */}
        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
          {/* Çmimi Live & Progresi nga SL te TP1 */}
          {livePrice !== undefined && (
            <div className="rounded-xl bg-[#14171f] border border-white/[0.08] p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[0.68rem] uppercase tracking-[0.1em] text-white/45">
                  Çmimi Live i Tregut
                </span>
                <div className="flex items-center gap-2 font-mono tabular-nums">
                  <span className="text-sm font-bold text-white">
                    ${formatCryptoPrice(livePrice)}
                  </span>
                  {livePnl !== null && (
                    <span
                      className={`text-xs font-bold ${
                        livePnl >= 0 ? 'text-[#00e599]' : 'text-[#ff3b57]'
                      }`}
                    >
                      {formatPercentChange(livePnl)}
                    </span>
                  )}
                </div>
              </div>

              {progressRange && (
                <div className="mt-3">
                  <div className="relative h-2 w-full rounded-full bg-black/50 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${progressRange.livePct}%`,
                        backgroundColor:
                          livePnl !== null && livePnl >= 0 ? '#00e599' : '#ff3b57',
                      }}
                    />
                    <div
                      className="absolute top-0 bottom-0 w-0.5 bg-white/70"
                      style={{left: `${progressRange.entryPct}%`}}
                      title="Entry"
                    />
                  </div>
                  <div className="mt-1.5 flex items-center justify-between font-mono text-[10px] text-white/40">
                    <span className="text-[#ff3b57]">SL {signal.sl}</span>
                    <span>Entry {signal.entry}</span>
                    <span className="text-[#00e599]">TP1 {signal.tp1}</span>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Tabela e çmimeve */}
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-black/35 border border-white/[0.05] p-3.5">
              <p className="font-mono text-[0.68rem] uppercase tracking-[0.08em] text-white/40">
                Entry
              </p>
              <p className="mt-1 font-mono tabular-nums text-base font-bold text-white">
                {signal.entry}
              </p>
            </div>

            <div className="rounded-xl bg-black/35 border border-white/[0.05] p-3.5">
              <p className="font-mono text-[0.68rem] uppercase tracking-[0.08em] text-white/40">
                Stop Loss
              </p>
              <p className="mt-1 font-mono tabular-nums text-base font-bold text-[#ff3b57]">
                {signal.sl}
              </p>
            </div>

            <div className="rounded-xl bg-black/35 border border-white/[0.05] p-3.5">
              <div className="flex items-center justify-between gap-2">
                <p className="font-mono text-[0.68rem] uppercase tracking-[0.08em] text-white/40">
                  TP1
                </p>
                {rr1 && (
                  <span className="font-mono tabular-nums text-[11px] text-white/55">
                    {rr1}
                  </span>
                )}
              </div>
              <p className="mt-1 font-mono tabular-nums text-base font-bold text-[#00e599]">
                {signal.tp1}
              </p>
            </div>

            {signal.tp2 && (
              <div className="rounded-xl bg-black/35 border border-white/[0.05] p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-mono text-[0.68rem] uppercase tracking-[0.08em] text-white/40">
                    TP2
                  </p>
                  {rr2 && (
                    <span className="font-mono tabular-nums text-[11px] text-white/55">
                      {rr2}
                    </span>
                  )}
                </div>
                <p className="mt-1 font-mono tabular-nums text-base font-bold text-[#00e599]">
                  {signal.tp2}
                </p>
              </div>
            )}
          </div>

          {/* Shënimi / Arsyeja e sinjalit */}
          <div>
            <p className="font-mono text-[0.68rem] uppercase tracking-[0.1em] text-white/45">
              Note / Arsye
            </p>
            <div className="mt-2 rounded-xl bg-black/35 border border-white/[0.05] p-3.5">
              <p className="text-sm leading-relaxed text-white/80 whitespace-pre-wrap">
                {signal.note || 'Nuk është shtuar shënim për këtë sinjal.'}
              </p>
            </div>
          </div>

          {/* Veprime administrimi sekondare (vetëm për Admin) */}
          {isAdmin && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.08] pt-3">
              {signal.status !== 'active' ? (
                <button
                  type="button"
                  onClick={() => handleStatusChange('active')}
                  className="inline-flex min-h-[40px] items-center gap-1.5 text-xs font-medium text-white/50 hover:text-white transition-colors cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Kthe në Aktiv</span>
                </button>
              ) : (
                <span className="text-xs text-white/40">
                  Përditëso rezultatin më poshtë
                </span>
              )}

              {!confirmDelete ? (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex min-h-[40px] items-center gap-1.5 text-xs font-medium text-white/40 hover:text-[#ff3b57] transition-colors cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Fshi</span>
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="min-h-[36px] rounded-lg px-2.5 text-xs font-medium text-white/55 hover:text-white cursor-pointer"
                  >
                    Anulo
                  </button>
                  <button
                    type="button"
                    onClick={handleDelete}
                    className="min-h-[36px] rounded-lg bg-[#ff3b57] px-3 text-xs font-semibold text-white hover:bg-[#ff526b] cursor-pointer"
                  >
                    Konfirmo fshirjen
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Butonat kryesorë të statusit: Hit TP dhe Stop Out (vetëm për Admin) */}
        {isAdmin ? (
          <div className="grid grid-cols-2 gap-3 border-t border-white/[0.08] px-5 pt-3.5 pb-safe">
            <button
              type="button"
              onClick={() => handleStatusChange('hit_tp')}
              className={`flex h-12 items-center justify-center gap-2 rounded-[10px] font-mono text-xs font-bold uppercase tracking-[0.06em] transition-all duration-150 active:scale-[0.98] cursor-pointer ${
                signal.status === 'hit_tp'
                  ? 'bg-[#00e599] text-black'
                  : 'bg-[#00e599]/12 border border-[#00e599]/35 text-[#00e599] hover:bg-[#00e599]/20'
              }`}
            >
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              <span>Hit TP</span>
            </button>

            <button
              type="button"
              onClick={() => handleStatusChange('stopped_out')}
              className={`flex h-12 items-center justify-center gap-2 rounded-[10px] font-mono text-xs font-bold uppercase tracking-[0.06em] transition-all duration-150 active:scale-[0.98] cursor-pointer ${
                signal.status === 'stopped_out'
                  ? 'bg-[#ff3b57] text-white'
                  : 'bg-[#ff3b57]/12 border border-[#ff3b57]/35 text-[#ff3b57] hover:bg-[#ff3b57]/20'
              }`}
            >
              <XCircle className="h-4 w-4" aria-hidden="true" />
              <span>Stop Out</span>
            </button>
          </div>
        ) : (
          <div className="border-t border-white/[0.08] px-5 pt-3 pb-safe">
            <button
              type="button"
              onClick={onClose}
              className="flex h-11 w-full items-center justify-center rounded-[10px] bg-[#14171f] border border-white/[0.08] text-xs font-semibold text-white hover:bg-white/[0.1] cursor-pointer"
            >
              Mbyll detajet
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
