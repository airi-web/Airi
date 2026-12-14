import React, {useEffect, useMemo, useState} from 'react';
import * as QRCodeLib from 'qrcode';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  QrCode,
  RefreshCw,
  Search,
  UserPlus,
  UserX,
} from 'lucide-react';
import {shortenWalletAddress} from '../hooks/useUserWallet';
import type {EvmNetworkConfig, WalletPoolMetadata} from '../utils/walletVault';

interface AdminWalletsTabProps {
  pool: WalletPoolMetadata | null;
  networkConfig: EvmNetworkConfig;
  onAssignSlot: (slotIndex: number, username: string | null) => void;
  onRegeneratePool: () => Promise<void>;
  onRestoreFromPhrase: (phrase: string) => Promise<{ok: boolean; error?: string}>;
  onRevealMasterPhrase: () => Promise<string>;
}

type WalletFilter = 'all' | 'assigned' | 'free';

/**
 * Tab-i Admin për menaxhimin e të 100 wallet-ave realë EVM (#001-#100),
 * caktimin e tyre te përdoruesit, shkarkimin e listës publike dhe backup-in e kasafortës.
 */
export const AdminWalletsTab: React.FC<AdminWalletsTabProps> = ({
  pool,
  networkConfig,
  onAssignSlot,
  onRegeneratePool,
  onRestoreFromPhrase,
  onRevealMasterPhrase,
}) => {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<WalletFilter>('all');
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const [assigningIndex, setAssigningIndex] = useState<number | null>(null);
  const [assignUsername, setAssignUsername] = useState('');
  const [expandedQrIndex, setExpandedQrIndex] = useState<number | null>(null);
  const [expandedQrUrl, setExpandedQrUrl] = useState<string | null>(null);

  // Backup / Restore state
  const [masterPhrase, setMasterPhrase] = useState<string | null>(null);
  const [copiedPhrase, setCopiedPhrase] = useState(false);
  const [showRestoreBox, setShowRestoreBox] = useState(false);
  const [restoreInput, setRestoreInput] = useState('');
  const [restoreFeedback, setRestoreFeedback] = useState<string | null>(null);
  const [confirmRegen, setConfirmRegen] = useState(false);
  const [busy, setBusy] = useState(false);

  const slots = pool?.slots ?? [];

  useEffect(() => {
    if (expandedQrIndex === null) {
      setExpandedQrUrl(null);
      return;
    }
    const target = slots.find((s) => s.index === expandedQrIndex);
    if (!target) {
      setExpandedQrUrl(null);
      return;
    }
    let cancelled = false;
    const qrApi =
      (QRCodeLib as unknown as {default?: typeof QRCodeLib}).default ?? QRCodeLib;

    qrApi
      .toDataURL(target.address, {
        width: 180,
        margin: 2,
        color: {dark: '#090a0d', light: '#ffffff'},
      })
      .then((url) => {
        if (!cancelled) setExpandedQrUrl(url);
      })
      .catch(() => {
        if (!cancelled) setExpandedQrUrl(null);
      });

    return () => {
      cancelled = true;
    };
  }, [expandedQrIndex, slots]);

  const assignedCount = useMemo(
    () => slots.filter((s) => Boolean(s.assignedTo)).length,
    [slots]
  );
  const freeCount = slots.length - assignedCount;

  const filteredSlots = useMemo(() => {
    const q = search.trim().toLowerCase();
    return slots.filter((slot) => {
      if (filter === 'assigned' && !slot.assignedTo) return false;
      if (filter === 'free' && slot.assignedTo) return false;
      if (!q) return true;
      return (
        slot.slotNumber.toLowerCase().includes(q) ||
        slot.address.toLowerCase().includes(q) ||
        (slot.assignedTo?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [slots, filter, search]);

  const handleCopyAddress = async (index: number, address: string) => {
    try {
      await navigator.clipboard.writeText(address);
      setCopiedIndex(index);
      window.setTimeout(() => setCopiedIndex(null), 1500);
    } catch {
      // Injoro
    }
  };

  const handleConfirmAssign = (e: React.FormEvent, slotIndex: number) => {
    e.preventDefault();
    const cleaned = assignUsername.trim().toLowerCase();
    if (!cleaned) return;
    onAssignSlot(slotIndex, cleaned);
    setAssigningIndex(null);
    setAssignUsername('');
  };

  const handleDownloadCsv = () => {
    if (slots.length === 0) return;
    const header = 'Slot,Username,Address';
    const rows = slots.map(
      (s) => `${s.slotNumber},${s.assignedTo ?? 'FREE'},${s.address}`
    );
    const csv = [header, ...rows].join('\n');
    const blob = new Blob([csv], {type: 'text/csv;charset=utf-8;'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'cryptopulse-100-wallets.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleTogglePhrase = async () => {
    if (masterPhrase) {
      setMasterPhrase(null);
      return;
    }
    try {
      const phrase = await onRevealMasterPhrase();
      setMasterPhrase(phrase);
    } catch {
      setRestoreFeedback('Nuk u gjet fraza master në këtë pajisje.');
    }
  };

  const handleCopyPhrase = async () => {
    if (!masterPhrase) return;
    try {
      await navigator.clipboard.writeText(masterPhrase);
      setCopiedPhrase(true);
      window.setTimeout(() => setCopiedPhrase(false), 1800);
    } catch {
      // Injoro
    }
  };

  const handleRestoreSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setRestoreFeedback(null);
    const res = await onRestoreFromPhrase(restoreInput);
    setBusy(false);
    if (!res.ok) {
      setRestoreFeedback(res.error ?? 'Gabim gjatë rikthimit.');
    } else {
      setRestoreInput('');
      setShowRestoreBox(false);
      setMasterPhrase(null);
      setRestoreFeedback('100 wallet-at u rikthyen me sukses.');
    }
  };

  const handleRegenerateConfirm = async () => {
    setBusy(true);
    try {
      await onRegeneratePool();
      setMasterPhrase(null);
      setConfirmRegen(false);
      setRestoreFeedback('U krijuan 100 wallet-a të rinj realë.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
        {/* Përmbledhja e 100 wallet-ave */}
        <div className="flex items-center justify-between gap-2 rounded-xl bg-black/35 border border-white/[0.08] px-3.5 py-3">
          <div className="font-mono text-xs text-white/75 tabular-nums">
            <span className="font-bold text-white">{slots.length}</span> total
            {' · '}
            <span className="text-[#00e599]">{assignedCount} të caktuar</span>
            {' · '}
            <span className="text-white/50">{freeCount} të lirë</span>
          </div>
          <button
            type="button"
            onClick={handleDownloadCsv}
            className="inline-flex min-h-[32px] items-center gap-1.5 rounded-lg bg-[#14171f] border border-white/[0.1] px-2.5 font-mono text-[11px] font-semibold text-white/80 hover:border-[#ff5500]/50 hover:text-white cursor-pointer"
          >
            <Download className="h-3.5 w-3.5 text-[#ff5500]" aria-hidden="true" />
            <span>CSV</span>
          </button>
        </div>

        {/* Kërkimi dhe filtrat */}
        <div className="space-y-2">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/35"
              aria-hidden="true"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Kërko #001, @admin ose adresën 0x..."
              className="h-10 w-full rounded-xl bg-black/35 border border-white/[0.08] pl-9 pr-3 font-mono text-xs text-white placeholder:text-white/30 focus:border-[#ff5500] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-3 gap-1 rounded-[10px] bg-[#14171f] border border-white/[0.08] p-1">
            {(
              [
                {id: 'all', label: `Të gjithë (${slots.length})`},
                {id: 'assigned', label: `Të caktuar (${assignedCount})`},
                {id: 'free', label: `Të lirë (${freeCount})`},
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`min-h-[32px] rounded-[7px] font-mono text-[11px] font-semibold transition-colors cursor-pointer ${
                  filter === tab.id
                    ? 'bg-[#ff5500] text-white'
                    : 'text-white/50 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Lista e 100 wallet-ave */}
        <div className="max-h-[260px] space-y-1.5 overflow-y-auto pr-0.5">
          {filteredSlots.map((slot) => (
            <div
              key={slot.index}
              className="rounded-xl bg-black/35 border border-white/[0.06] px-3 py-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-[#ff5500] tabular-nums">
                      {slot.slotNumber}
                    </span>
                    {slot.assignedTo ? (
                      <span className="font-mono text-xs font-bold text-white truncate">
                        @{slot.assignedTo}
                      </span>
                    ) : (
                      <span className="font-mono text-xs text-white/35">I lirë</span>
                    )}
                  </div>
                  <p className="mt-0.5 font-mono text-[11px] text-white/50 tabular-nums">
                    {shortenWalletAddress(slot.address)}
                  </p>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedQrIndex(expandedQrIndex === slot.index ? null : slot.index)
                    }
                    title="Shiko QR Code"
                    aria-label={`Shiko QR Code për ${slot.slotNumber}`}
                    className={`flex h-8 w-8 items-center justify-center rounded-lg border cursor-pointer ${
                      expandedQrIndex === slot.index
                        ? 'bg-[#ff5500]/15 border-[#ff5500]/50 text-[#ff5500]'
                        : 'bg-[#14171f] border-white/[0.08] text-white/60 hover:text-white'
                    }`}
                  >
                    <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    onClick={() => handleCopyAddress(slot.index, slot.address)}
                    title="Kopjo adresën"
                    className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#14171f] border border-white/[0.08] text-white/60 hover:text-white cursor-pointer"
                  >
                    {copiedIndex === slot.index ? (
                      <Check className="h-3.5 w-3.5 text-[#00e599]" aria-hidden="true" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                  </button>

                  <a
                    href={`${networkConfig.explorerUrl}/address/${slot.address}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    title="Shiko në Explorer"
                    className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#14171f] border border-white/[0.08] text-white/60 hover:text-white"
                  >
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>

                  {slot.assignedTo ? (
                    <button
                      type="button"
                      onClick={() => onAssignSlot(slot.index, null)}
                      title="Liro wallet-in"
                      className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#14171f] border border-white/[0.08] text-white/45 hover:text-[#ff3b57] cursor-pointer"
                    >
                      <UserX className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setAssigningIndex(
                          assigningIndex === slot.index ? null : slot.index
                        );
                        setAssignUsername('');
                      }}
                      title="Caktoje te një përdorues"
                      className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#14171f] border border-white/[0.08] text-white/60 hover:text-[#00e599] cursor-pointer"
                    >
                      <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>

              {expandedQrIndex === slot.index && (
                <div className="mt-2.5 flex flex-col items-center gap-2.5 border-t border-white/[0.06] pt-3 text-center">
                  <div className="flex h-[156px] w-[156px] items-center justify-center rounded-xl bg-white p-2">
                    {expandedQrUrl ? (
                      <img
                        src={expandedQrUrl}
                        alt={`QR Code ${slot.slotNumber}`}
                        className="block h-[140px] w-[140px]"
                      />
                    ) : (
                      <span className="font-mono text-[10px] text-black/50">
                        Duke krijuar QR…
                      </span>
                    )}
                  </div>
                  <p className="w-full break-all rounded-lg bg-[#14171f] border border-white/[0.08] px-2.5 py-2 font-mono text-[11px] text-white/90 select-all">
                    {slot.address}
                  </p>
                </div>
              )}

              {assigningIndex === slot.index && (
                <form
                  onSubmit={(e) => handleConfirmAssign(e, slot.index)}
                  className="mt-2 flex gap-1.5 border-t border-white/[0.06] pt-2"
                >
                  <input
                    type="text"
                    required
                    value={assignUsername}
                    onChange={(e) => setAssignUsername(e.target.value.toLowerCase())}
                    placeholder="Shkruaj username (p.sh. leo)"
                    className="h-9 flex-1 rounded-lg bg-[#14171f] border border-white/[0.1] px-2.5 font-mono text-xs text-white placeholder:text-white/30 focus:border-[#ff5500] focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="h-9 rounded-lg bg-[#ff5500] px-3 font-mono text-[11px] font-bold text-white cursor-pointer"
                  >
                    Cakto
                  </button>
                </form>
              )}
            </div>
          ))}
        </div>

        {/* Backup / Restore / Gjenero 100 të rinj */}
        <div className="space-y-3 border-t border-white/[0.08] pt-3.5">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleTogglePhrase}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#14171f] border border-white/[0.1] px-3 text-xs font-semibold text-white hover:border-[#ff5500]/50 cursor-pointer"
            >
              {masterPhrase ? (
                <>
                  <EyeOff className="h-3.5 w-3.5 text-white/60" aria-hidden="true" />
                  <span>Fshih Frazën Backup</span>
                </>
              ) : (
                <>
                  <Eye className="h-3.5 w-3.5 text-[#ff5500]" aria-hidden="true" />
                  <span>Fraza 12-Fjalëshe (100 Wallet-a)</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setShowRestoreBox((prev) => !prev)}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#14171f] border border-white/[0.1] px-3 text-xs font-semibold text-white/80 hover:text-white cursor-pointer"
            >
              <KeyRound className="h-3.5 w-3.5 text-white/60" aria-hidden="true" />
              <span>Rikthe nga Fraza</span>
            </button>
          </div>

          {masterPhrase && (
            <div className="space-y-2 rounded-xl bg-black/45 border border-[#ff5500]/30 p-3">
              <p className="text-[11px] text-white/55">
                Ruaje këtë frazë 12-fjalëshe në vend të sigurt. Me të hap të njëjtët 100
                wallet-a në çdo telefon tjetër.
              </p>
              <p className="font-mono text-xs text-white select-all leading-relaxed">
                {masterPhrase}
              </p>
              <button
                type="button"
                onClick={handleCopyPhrase}
                className="inline-flex items-center gap-1 font-mono text-xs font-bold text-[#ff5500] hover:underline cursor-pointer"
              >
                {copiedPhrase ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-[#00e599]" aria-hidden="true" />
                    <span className="text-[#00e599]">U kopjua</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Kopjo Frazën</span>
                  </>
                )}
              </button>
            </div>
          )}

          {showRestoreBox && (
            <form onSubmit={handleRestoreSubmit} className="space-y-2">
              <textarea
                rows={2}
                required
                value={restoreInput}
                onChange={(e) => setRestoreInput(e.target.value)}
                placeholder="Ngjit frazën 12-fjalëshe për të rikthyer 100 wallet-at..."
                className="w-full resize-none rounded-xl bg-black/35 border border-white/[0.1] p-3 font-mono text-xs text-white placeholder:text-white/30 focus:border-[#ff5500] focus:outline-none"
              />
              <button
                type="submit"
                disabled={busy}
                className="min-h-[38px] rounded-xl bg-[#ff5500] px-4 font-mono text-xs font-bold text-white disabled:opacity-60 cursor-pointer"
              >
                Rikthe 100 Wallet-at
              </button>
            </form>
          )}

          {restoreFeedback && (
            <p className="text-xs text-[#00e599]">{restoreFeedback}</p>
          )}

          {/* Gjenero 100 wallet-a të rinj (me konfirmim) */}
          <div className="pt-1">
            {!confirmRegen ? (
              <button
                type="button"
                onClick={() => setConfirmRegen(true)}
                className="inline-flex items-center gap-1.5 text-xs text-white/40 hover:text-[#ff3b57] cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Gjenero 100 wallet-a të rinj</span>
              </button>
            ) : (
              <div className="flex items-center justify-between gap-2 rounded-xl bg-[#ff3b57]/10 border border-[#ff3b57]/25 px-3 py-2">
                <span className="text-[11px] text-[#ff3b57]">
                  Ruaj frazën e vjetër më parë! Krijon 100 adresa krejt të reja?
                </span>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setConfirmRegen(false)}
                    className="rounded-lg px-2 py-1 text-xs text-white/60 hover:text-white cursor-pointer"
                  >
                    Anulo
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleRegenerateConfirm}
                    className="rounded-lg bg-[#ff3b57] px-2.5 py-1 text-xs font-semibold text-white cursor-pointer"
                  >
                    Gjenero
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
