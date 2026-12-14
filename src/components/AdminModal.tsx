import React, {useEffect, useState} from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  CloudUpload,
  Plus,
  Trash2,
  UserCheck,
  Users,
  UserX,
  Wallet,
  X,
} from 'lucide-react';
import type {MemberAccount} from '../hooks/useMemberAccounts';
import type {SignalDirection, SignalInput, SignalTimeframe} from '../types/signal';
import {formatCryptoPrice, formatRawPrice} from '../utils/market';
import {calculateRiskReward} from '../utils/signals';
import type {EvmNetworkConfig, WalletPoolMetadata} from '../utils/walletVault';
import {AdminWalletsTab} from './AdminWalletsTab';

interface AdminModalProps {
  isOpen: boolean;
  hasExistingSignals: boolean;
  prefill?: {pair: string; entry: string} | null;
  getLivePriceByPair?: (pair: string) => number | undefined;
  members: MemberAccount[];
  unsyncedPresetCount: number;
  walletPool: WalletPoolMetadata | null;
  networkConfig: EvmNetworkConfig;
  onAssignWalletSlot: (slotIndex: number, username: string | null) => void;
  onRegenerateWalletPool: () => Promise<void>;
  onRestoreWalletPool: (phrase: string) => Promise<{ok: boolean; error?: string}>;
  onRevealMasterPhrase: () => Promise<string>;
  onSyncPresets: () => Promise<void>;
  onAddMember: (username: string) => Promise<void>;
  onToggleMember: (member: MemberAccount) => Promise<void>;
  onDeleteMember: (memberId: string) => Promise<void>;
  onClose: () => void;
  onAddSignal: (input: SignalInput) => Promise<void>;
  onClearAll: () => Promise<void>;
}

type AdminTab = 'signal' | 'accounts' | 'wallets';

const TIMEFRAMES: SignalTimeframe[] = ['15m', '1h', '4h', '1D'];
const QUICK_PAIRS = ['BTC/USDT', 'ETH/USDT', 'SOL/USDT', 'BNB/USDT'];

/**
 * Paneli Admin me 2 tab-e:
 * 1) Shtimi i sinjaleve të reja (publikohen live në Firestore për të gjithë)
 * 2) Menaxhimi i 5 llogarive bazë (airi, sayko, kz, pz, pa) + anëtarë të rinj
 */
export const AdminModal: React.FC<AdminModalProps> = ({
  isOpen,
  hasExistingSignals,
  prefill,
  getLivePriceByPair,
  members,
  unsyncedPresetCount,
  walletPool,
  networkConfig,
  onAssignWalletSlot,
  onRegenerateWalletPool,
  onRestoreWalletPool,
  onRevealMasterPhrase,
  onSyncPresets,
  onAddMember,
  onToggleMember,
  onDeleteMember,
  onClose,
  onAddSignal,
  onClearAll,
}) => {
  const [activeTab, setActiveTab] = useState<AdminTab>('signal');
  const [pair, setPair] = useState('');
  const [direction, setDirection] = useState<SignalDirection>('LONG');
  const [entry, setEntry] = useState('');
  const [sl, setSl] = useState('');
  const [tp1, setTp1] = useState('');
  const [tp2, setTp2] = useState('');
  const [timeframe, setTimeframe] = useState<SignalTimeframe>('1h');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);

  // Shtimi i një llogarie të re anëtari
  const [newMemberName, setNewMemberName] = useState('');
  const [memberError, setMemberError] = useState<string | null>(null);
  const [memberBusy, setMemberBusy] = useState(false);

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

  useEffect(() => {
    if (isOpen && prefill) {
      setActiveTab('signal');
      setPair(prefill.pair.toUpperCase());
      setEntry(prefill.entry);
      setError(null);
    }
  }, [isOpen, prefill]);

  if (!isOpen) return null;

  const currentLivePrice = pair.trim() ? getLivePriceByPair?.(pair) : undefined;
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pair.trim() || !entry.trim() || !sl.trim() || !tp1.trim()) {
      setError('Ju lutem plotësoni Pair, Entry, Stop Loss dhe TP1.');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      await onAddSignal({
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
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Nuk u arrit publikimi i sinjalit.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleClearConfirm = async () => {
    setSubmitting(true);
    try {
      await onClearAll();
      setConfirmClear(false);
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateMember = async (e: React.FormEvent) => {
    e.preventDefault();
    setMemberError(null);
    setMemberBusy(true);
    try {
      await onAddMember(newMemberName);
      setNewMemberName('');
    } catch (err) {
      setMemberError(
        err instanceof Error ? err.message : 'Nuk u shtua llogaria e re.'
      );
    } finally {
      setMemberBusy(false);
    }
  };

  const handleSyncPresets = async () => {
    setMemberBusy(true);
    try {
      await onSyncPresets();
    } finally {
      setMemberBusy(false);
    }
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
      <div className="flex max-h-[92dvh] w-full max-w-[520px] flex-col rounded-t-3xl sm:rounded-2xl bg-[#101217] border-t sm:border border-white/[0.1] shadow-2xl">
        {/* Grab handle për mobile */}
        <div className="flex justify-center pt-3 sm:hidden" aria-hidden="true">
          <div className="h-1 w-10 rounded-full bg-white/20" />
        </div>

        {/* Header + Tab switcher */}
        <div className="border-b border-white/[0.08] px-5 pt-4 pb-3.5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2
                id="admin-modal-title"
                className="font-display text-lg font-bold text-white"
              >
                Paneli Admin
              </h2>
              <p className="text-xs text-white/45">
                Menaxho sinjalet live dhe llogaritë e aplikacionit
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Mbyll panelin Admin"
              className="flex h-10 w-10 items-center justify-center rounded-xl text-white/45 transition-colors hover:bg-white/[0.06] hover:text-white cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="mt-3 grid grid-cols-3 gap-1 rounded-[10px] bg-[#14171f] border border-white/[0.08] p-1">
            <button
              type="button"
              onClick={() => setActiveTab('signal')}
              className={`inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-[7px] text-xs font-semibold transition-colors cursor-pointer ${
                activeTab === 'signal'
                  ? 'bg-[#ff5500] text-white'
                  : 'text-white/50 hover:text-white'
              }`}
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sinjal</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('accounts')}
              className={`inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-[7px] text-xs font-semibold transition-colors cursor-pointer ${
                activeTab === 'accounts'
                  ? 'bg-[#ff5500] text-white'
                  : 'text-white/50 hover:text-white'
              }`}
            >
              <Users className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Llogaritë ({members.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('wallets')}
              className={`inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-[7px] text-xs font-semibold transition-colors cursor-pointer ${
                activeTab === 'wallets'
                  ? 'bg-[#ff5500] text-white'
                  : 'text-white/50 hover:text-white'
              }`}
            >
              <Wallet className="h-3.5 w-3.5" aria-hidden="true" />
              <span>100 Wallet-a</span>
            </button>
          </div>
        </div>

        {/* TAB 1: Forma e Sinjalit */}
        {activeTab === 'signal' ? (
          <form onSubmit={handleSubmit} className="flex flex-1 flex-col overflow-hidden">
            <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
              {/* Pair */}
              <div>
                <label
                  htmlFor="signal-pair"
                  className="block font-mono text-[11px] uppercase tracking-[0.1em] text-white/50"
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
                  className="mt-1.5 h-11 w-full rounded-xl bg-black/35 border border-white/[0.08] px-3.5 font-mono text-sm text-white placeholder:text-white/25 focus:border-[#ff5500] focus:outline-none"
                />
                <div className="mt-2 flex items-center gap-1.5 overflow-x-auto pb-0.5">
                  {QUICK_PAIRS.map((quickPair) => (
                    <button
                      key={quickPair}
                      type="button"
                      onClick={() => setPair(quickPair)}
                      className={`min-h-[32px] rounded-lg px-2.5 text-xs font-mono font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        pair === quickPair
                          ? 'bg-[#ff5500]/20 text-[#ff5500] border border-[#ff5500]/40'
                          : 'bg-[#14171f] text-white/55 hover:text-white border border-white/[0.08]'
                      }`}
                    >
                      {quickPair}
                    </button>
                  ))}
                </div>
              </div>

              {/* Direction: LONG / SHORT */}
              <div>
                <span className="block font-mono text-[11px] uppercase tracking-[0.1em] text-white/50">
                  Direction
                </span>
                <div className="mt-1.5 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setDirection('LONG')}
                    className={`flex h-11 items-center justify-center gap-1.5 rounded-xl border font-mono text-xs font-bold tracking-wider transition-colors cursor-pointer ${
                      direction === 'LONG'
                        ? 'border-[#00e599]/50 bg-[#00e599]/12 text-[#00e599]'
                        : 'border-white/[0.08] bg-[#14171f] text-white/50 hover:text-white'
                    }`}
                  >
                    <ArrowUpRight className="h-4 w-4 stroke-[2.5]" aria-hidden="true" />
                    LONG
                  </button>
                  <button
                    type="button"
                    onClick={() => setDirection('SHORT')}
                    className={`flex h-11 items-center justify-center gap-1.5 rounded-xl border font-mono text-xs font-bold tracking-wider transition-colors cursor-pointer ${
                      direction === 'SHORT'
                        ? 'border-[#ff3b57]/50 bg-[#ff3b57]/12 text-[#ff3b57]'
                        : 'border-white/[0.08] bg-[#14171f] text-white/50 hover:text-white'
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
                  <div className="flex items-center justify-between gap-1">
                    <label
                      htmlFor="signal-entry"
                      className="block font-mono text-[11px] uppercase tracking-[0.1em] text-white/50"
                    >
                      Entry
                    </label>
                    {currentLivePrice !== undefined && (
                      <button
                        type="button"
                        onClick={() => setEntry(formatRawPrice(currentLivePrice))}
                        className="font-mono text-[10px] font-bold text-[#ff5500] hover:underline truncate cursor-pointer"
                      >
                        Live ${formatCryptoPrice(currentLivePrice)}
                      </button>
                    )}
                  </div>
                  <input
                    id="signal-entry"
                    type="text"
                    inputMode="decimal"
                    required
                    placeholder="96450"
                    value={entry}
                    onChange={(e) => setEntry(e.target.value)}
                    className="mt-1.5 h-11 w-full rounded-xl bg-black/35 border border-white/[0.08] px-3.5 font-mono tabular-nums text-sm text-white placeholder:text-white/25 focus:border-[#ff5500] focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="signal-sl"
                    className="block font-mono text-[11px] uppercase tracking-[0.1em] text-[#ff3b57]"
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
                    className="mt-1.5 h-11 w-full rounded-xl bg-black/35 border border-white/[0.08] px-3.5 font-mono tabular-nums text-sm text-white placeholder:text-white/25 focus:border-[#ff3b57]/60 focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="signal-tp1"
                    className="block font-mono text-[11px] uppercase tracking-[0.1em] text-[#00e599]"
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
                    className="mt-1.5 h-11 w-full rounded-xl bg-black/35 border border-white/[0.08] px-3.5 font-mono tabular-nums text-sm text-white placeholder:text-white/25 focus:border-[#00e599]/60 focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="signal-tp2"
                    className="block font-mono text-[11px] uppercase tracking-[0.1em] text-white/50"
                  >
                    TP2 <span className="normal-case tracking-normal text-white/35">(ops.)</span>
                  </label>
                  <input
                    id="signal-tp2"
                    type="text"
                    inputMode="decimal"
                    placeholder="101800"
                    value={tp2}
                    onChange={(e) => setTp2(e.target.value)}
                    className="mt-1.5 h-11 w-full rounded-xl bg-black/35 border border-white/[0.08] px-3.5 font-mono tabular-nums text-sm text-white placeholder:text-white/25 focus:border-[#00e599]/60 focus:outline-none"
                  />
                </div>
              </div>

              {previewRR && (
                <div className="flex items-center justify-between rounded-xl bg-black/35 border border-white/[0.06] px-3.5 py-2.5 text-xs">
                  <span className="text-white/50">Raporti Risk / Reward (TP1)</span>
                  <span className="font-mono tabular-nums font-bold text-[#ff5500]">
                    {previewRR}
                  </span>
                </div>
              )}

              {/* Timeframe */}
              <div>
                <span className="block font-mono text-[11px] uppercase tracking-[0.1em] text-white/50">
                  Timeframe
                </span>
                <div className="mt-1.5 grid grid-cols-4 gap-2">
                  {TIMEFRAMES.map((tf) => (
                    <button
                      key={tf}
                      type="button"
                      onClick={() => setTimeframe(tf)}
                      className={`h-11 rounded-xl border font-mono text-xs font-bold transition-colors cursor-pointer ${
                        timeframe === tf
                          ? 'border-[#ff5500] bg-[#ff5500]/15 text-[#ff5500]'
                          : 'border-white/[0.08] bg-[#14171f] text-white/50 hover:text-white'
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
                  className="block font-mono text-[11px] uppercase tracking-[0.1em] text-white/50"
                >
                  Note / Arsye
                </label>
                <textarea
                  id="signal-note"
                  rows={3}
                  maxLength={600}
                  placeholder="Analiza teknike, niveli i mbështetjes/rezistencës ose arsyeja e hyrjes..."
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  className="mt-1.5 w-full resize-none rounded-xl bg-black/35 border border-white/[0.08] p-3.5 text-sm text-white placeholder:text-white/25 focus:border-[#ff5500] focus:outline-none"
                />
              </div>

              {error && (
                <p className="text-xs font-medium text-[#ff3b57]" role="alert">
                  {error}
                </p>
              )}

              {hasExistingSignals && (
                <div className="border-t border-white/[0.08] pt-3">
                  {!confirmClear ? (
                    <button
                      type="button"
                      onClick={() => setConfirmClear(true)}
                      className="inline-flex min-h-[40px] items-center gap-1.5 text-xs font-medium text-white/40 hover:text-[#ff3b57] transition-colors cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Pastro të gjitha sinjalet</span>
                    </button>
                  ) : (
                    <div className="flex items-center justify-between gap-2 rounded-xl bg-[#ff3b57]/10 border border-[#ff3b57]/25 px-3 py-2">
                      <span className="text-xs text-[#ff3b57]">
                        Fshi të gjitha sinjalet nga databaza?
                      </span>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => setConfirmClear(false)}
                          className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-white/60 hover:text-white cursor-pointer"
                        >
                          Anulo
                        </button>
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={handleClearConfirm}
                          className="rounded-lg bg-[#ff3b57] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#ff526b] disabled:opacity-60 cursor-pointer"
                        >
                          Fshi
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="border-t border-white/[0.08] px-5 pt-3.5 pb-safe">
              <button
                type="submit"
                disabled={submitting}
                className="flex h-12 w-full items-center justify-center rounded-[10px] bg-[#ff5500] font-mono text-xs font-bold uppercase tracking-[0.06em] text-white shadow-[0_4px_18px_rgba(255,85,0,0.3)] transition-colors duration-150 hover:bg-[#ff661a] active:scale-[0.98] disabled:opacity-60 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ff5500]"
              >
                {submitting ? 'Duke publikuar…' : 'Publiko Sinjalin'}
              </button>
            </div>
          </form>
        ) : activeTab === 'accounts' ? (
          /* TAB 2: Menaxhimi i 5 Llogarive (airi, sayko, kz, pz, pa) + anëtarë të rinj */
          <div className="flex flex-1 flex-col overflow-hidden">
            <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
              {unsyncedPresetCount > 0 && (
                <div className="flex items-center justify-between gap-3 rounded-xl bg-[#ff5500]/10 border border-[#ff5500]/30 p-3.5">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-white">
                      5 llogaritë bazë janë gati
                    </p>
                    <p className="text-[11px] text-white/55">
                      Ruaji në Firebase Firestore (`airi`, `sayko`, `kz`, `pz`, `pa`)
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={memberBusy}
                    onClick={handleSyncPresets}
                    className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-lg bg-[#ff5500] px-3 font-mono text-[11px] font-bold uppercase text-white hover:bg-[#ff661a] disabled:opacity-60 cursor-pointer"
                  >
                    <CloudUpload className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Ruaj</span>
                  </button>
                </div>
              )}

              {/* Shto llogari të re anëtari */}
              <form onSubmit={handleCreateMember} className="flex gap-2">
                <input
                  type="text"
                  required
                  placeholder="Shto username të ri (p.sh. leo)"
                  value={newMemberName}
                  onChange={(e) => {
                    setNewMemberName(e.target.value.toLowerCase());
                    if (memberError) setMemberError(null);
                  }}
                  className="h-11 flex-1 rounded-xl bg-black/35 border border-white/[0.08] px-3.5 font-mono text-sm text-white placeholder:text-white/25 focus:border-[#ff5500] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={memberBusy}
                  className="inline-flex h-11 items-center gap-1.5 rounded-xl bg-[#14171f] border border-white/[0.12] px-4 font-mono text-xs font-bold uppercase text-white hover:border-[#ff5500] hover:text-[#ff5500] disabled:opacity-60 cursor-pointer"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>Shto</span>
                </button>
              </form>

              {memberError && (
                <p className="text-xs text-[#ff3b57]" role="alert">
                  {memberError}
                </p>
              )}

              {/* Lista e llogarive */}
              <div className="space-y-2">
                {members.map((member) => {
                  const isActive = member.status === 'active';
                  return (
                    <div
                      key={member.id}
                      className="flex items-center justify-between gap-3 rounded-xl bg-black/35 border border-white/[0.06] px-3.5 py-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-sm font-bold text-white truncate">
                            @{member.username}
                          </span>
                          <span
                            className={`font-mono text-[10px] font-bold uppercase ${
                              isActive ? 'text-[#00e599]' : 'text-[#ff3b57]'
                            }`}
                          >
                            {isActive ? 'Aktiv' : 'Pezulluar'}
                          </span>
                        </div>
                        <p className="mt-0.5 font-mono text-[11px] text-white/40 truncate">
                          {member.username}@cryptopulse.app
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          disabled={memberBusy}
                          onClick={() => onToggleMember(member)}
                          title={isActive ? 'Pezullo llogarinë' : 'Aktivizo llogarinë'}
                          className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#14171f] border border-white/[0.08] text-white/60 hover:text-white cursor-pointer"
                        >
                          {isActive ? (
                            <UserX className="h-4 w-4" aria-hidden="true" />
                          ) : (
                            <UserCheck className="h-4 w-4 text-[#00e599]" aria-hidden="true" />
                          )}
                        </button>
                        {member.syncedInCloud && (
                          <button
                            type="button"
                            disabled={memberBusy}
                            onClick={() => onDeleteMember(member.id)}
                            title="Fshi llogarinë"
                            className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#14171f] border border-white/[0.08] text-white/45 hover:text-[#ff3b57] cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="border-t border-white/[0.08] px-5 pt-3 pb-safe">
              <p className="text-[11px] leading-relaxed text-white/45">
                Përdoruesit mund të hyjnë me Google ose me username-in e tyre (p.sh.{' '}
                <span className="font-mono text-white/75">airi</span>,{' '}
                <span className="font-mono text-white/75">sayko</span>,{' '}
                <span className="font-mono text-white/75">kz</span>,{' '}
                <span className="font-mono text-white/75">pz</span>,{' '}
                <span className="font-mono text-white/75">pa</span>).
              </p>
            </div>
          </div>
        ) : (
          /* TAB 3: Menaxhimi i 100 Wallet-ave Realë (#001-#100) */
          <AdminWalletsTab
            pool={walletPool}
            networkConfig={networkConfig}
            onAssignSlot={onAssignWalletSlot}
            onRegeneratePool={onRegenerateWalletPool}
            onRestoreFromPhrase={onRestoreWalletPool}
            onRevealMasterPhrase={onRevealMasterPhrase}
          />
        )}
      </div>
    </div>
  );
};
