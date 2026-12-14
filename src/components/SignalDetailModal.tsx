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
  calculateRiskReward,
  formatSignalTime,
  getStatusLabel,
} from '../utils/signals';

interface SignalDetailModalProps {
  signal: Signal | null;
  onClose: () => void;
  onUpdateStatus: (id: string, status: SignalStatus) => void;
  onDelete: (id: string) => void;
}

/**
 * Modal me të gjitha detajet e sinjalit të zgjedhur dhe butonat
 * "Hit TP" / "Stop Out" për përditësimin e menjëhershëm të statusit.
 */
export const SignalDetailModal: React.FC<SignalDetailModalProps> = ({
  signal,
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

  const statusColorClass =
    signal.status === 'active'
      ? 'text-[#ff5a1f]'
      : signal.status === 'hit_tp'
        ? 'text-emerald-400'
        : 'text-red-400';

  const handleStatusChange = (status: SignalStatus) => {
    onUpdateStatus(signal.id, status);
    onClose();
  };

  const handleDelete = () => {
    onDelete(signal.id);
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
      <div className="flex max-h-[90dvh] w-full max-w-[480px] flex-col rounded-t-3xl sm:rounded-2xl bg-[#141414] border-t sm:border border-white/[0.1] shadow-2xl">
        {/* Grab handle për mobile */}
        <div className="flex justify-center pt-3 sm:hidden" aria-hidden="true">
          <div className="h-1 w-10 rounded-full bg-white/20" />
        </div>

        {/* Header i detajeve */}
        <div className="flex items-start justify-between gap-3 border-b border-white/[0.07] px-5 py-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2
                id="detail-modal-title"
                className="text-lg font-bold tracking-tight text-white truncate"
              >
                {signal.pair}
              </h2>
              <span className="text-neutral-700" aria-hidden="true">
                ·
              </span>
              <span
                className={`inline-flex items-center gap-0.5 text-xs font-semibold ${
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
            </div>
            <p className="mt-1 flex items-center gap-1.5 text-xs text-neutral-400">
              <span className={`font-semibold ${statusColorClass}`}>
                {getStatusLabel(signal.status)}
              </span>
              <span className="text-neutral-700" aria-hidden="true">
                ·
              </span>
              <span className="font-mono">{signal.timeframe}</span>
              <span className="text-neutral-700" aria-hidden="true">
                ·
              </span>
              <span>{formatSignalTime(signal.createdAt)}</span>
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Mbyll detajet e sinjalit"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-neutral-400 transition-colors hover:bg-white/[0.06] hover:text-white cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Përmbajtja e detajeve */}
        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
          {/* Tabela e çmimeve */}
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-[#0a0a0a] border border-white/[0.06] p-3.5">
              <p className="text-xs text-neutral-500">Entry</p>
              <p className="mt-1 font-mono tabular-nums text-base font-bold text-white">
                {signal.entry}
              </p>
            </div>

            <div className="rounded-xl bg-[#0a0a0a] border border-white/[0.06] p-3.5">
              <p className="text-xs text-neutral-500">Stop Loss</p>
              <p className="mt-1 font-mono tabular-nums text-base font-bold text-red-400">
                {signal.sl}
              </p>
            </div>

            <div className="rounded-xl bg-[#0a0a0a] border border-white/[0.06] p-3.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs text-neutral-500">TP1</p>
                {rr1 && (
                  <span className="font-mono tabular-nums text-[11px] text-neutral-400">
                    {rr1}
                  </span>
                )}
              </div>
              <p className="mt-1 font-mono tabular-nums text-base font-bold text-emerald-400">
                {signal.tp1}
              </p>
            </div>

            {signal.tp2 && (
              <div className="rounded-xl bg-[#0a0a0a] border border-white/[0.06] p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs text-neutral-500">TP2</p>
                  {rr2 && (
                    <span className="font-mono tabular-nums text-[11px] text-neutral-400">
                      {rr2}
                    </span>
                  )}
                </div>
                <p className="mt-1 font-mono tabular-nums text-base font-bold text-emerald-400">
                  {signal.tp2}
                </p>
              </div>
            )}
          </div>

          {/* Shënimi / Arsyeja e sinjalit */}
          <div>
            <p className="text-xs font-medium text-neutral-400">Note / Arsye</p>
            <div className="mt-2 rounded-xl bg-[#0a0a0a] border border-white/[0.06] p-3.5">
              <p className="text-sm leading-relaxed text-neutral-200 whitespace-pre-wrap">
                {signal.note || 'Nuk është shtuar shënim për këtë sinjal.'}
              </p>
            </div>
          </div>

          {/* Veprime administrimi sekondare (ri-aktivizo ose fshi) */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-3">
            {signal.status !== 'active' ? (
              <button
                type="button"
                onClick={() => handleStatusChange('active')}
                className="inline-flex min-h-[40px] items-center gap-1.5 text-xs font-medium text-neutral-400 hover:text-white transition-colors cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Kthe në Aktiv</span>
              </button>
            ) : (
              <span className="text-xs text-neutral-500">
                Përditëso rezultatin më poshtë
              </span>
            )}

            {!confirmDelete ? (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex min-h-[40px] items-center gap-1.5 text-xs font-medium text-neutral-500 hover:text-red-400 transition-colors cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Fshi</span>
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="min-h-[36px] rounded-lg px-2.5 text-xs font-medium text-neutral-400 hover:text-white cursor-pointer"
                >
                  Anulo
                </button>
                <button
                  type="button"
                  onClick={handleDelete}
                  className="min-h-[36px] rounded-lg bg-red-500 px-3 text-xs font-semibold text-white hover:bg-red-600 cursor-pointer"
                >
                  Konfirmo fshirjen
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Butonat kryesorë të statusit: Hit TP dhe Stop Out */}
        <div className="grid grid-cols-2 gap-3 border-t border-white/[0.07] px-5 pt-3.5 pb-safe">
          <button
            type="button"
            onClick={() => handleStatusChange('hit_tp')}
            className={`flex h-12 items-center justify-center gap-2 rounded-xl text-sm font-semibold transition-all duration-150 active:scale-[0.98] cursor-pointer ${
              signal.status === 'hit_tp'
                ? 'bg-emerald-500 text-black'
                : 'bg-emerald-500/15 border border-emerald-500/35 text-emerald-400 hover:bg-emerald-500/25'
            }`}
          >
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            <span>Hit TP</span>
          </button>

          <button
            type="button"
            onClick={() => handleStatusChange('stopped_out')}
            className={`flex h-12 items-center justify-center gap-2 rounded-xl text-sm font-semibold transition-all duration-150 active:scale-[0.98] cursor-pointer ${
              signal.status === 'stopped_out'
                ? 'bg-red-500 text-white'
                : 'bg-red-500/15 border border-red-500/35 text-red-400 hover:bg-red-500/25'
            }`}
          >
            <XCircle className="h-4 w-4" aria-hidden="true" />
            <span>Stop Out</span>
          </button>
        </div>
      </div>
    </div>
  );
};
