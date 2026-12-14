import React, {useEffect, useState} from 'react';
import * as QRCodeLib from 'qrcode';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  LogOut,
  RefreshCw,
  Send,
  User,
  Wallet,
  X,
} from 'lucide-react';
import {shortenWalletAddress} from '../hooks/useUserWallet';
import {
  EVM_NETWORK_LIST,
  type EvmNetworkConfig,
  type EvmNetworkId,
  type ManagedWalletSlot,
  type OnChainBalances,
  type WalletTransactionRecord,
} from '../utils/walletVault';
import type {WalletModalTab} from './AccountWalletCard';

interface AccountWalletModalProps {
  isOpen: boolean;
  initialTab: WalletModalTab;
  username: string;
  customName: string;
  isAdmin: boolean;
  isCloudSynced: boolean;
  poolReady: boolean;
  userSlot: ManagedWalletSlot | null;
  assignedMembers: ManagedWalletSlot[];
  selectedNetwork: EvmNetworkId;
  networkConfig: EvmNetworkConfig;
  balances: OnChainBalances;
  balanceLoading: boolean;
  balanceError: string | null;
  totalBalanceUsd: number;
  transactions: WalletTransactionRecord[];
  sending: boolean;
  onClose: () => void;
  onRetryInitWallet: () => Promise<void>;
  onSelectNetwork: (net: EvmNetworkId) => void;
  onRefreshBalances: () => void;
  onSaveName: (name: string) => void;
  onSendTransfer: (
    toAddress: string,
    amount: string,
    asset: 'NATIVE' | 'STABLE'
  ) => Promise<{ok: boolean; tx?: WalletTransactionRecord; error?: string}>;
  onRevealPrivateKey: () => Promise<string>;
  onLogout: () => Promise<void>;
}

function formatUsd(value: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

function formatCoin(value: number): string {
  if (value === 0) return '0';
  if (value < 0.0001) return value.toFixed(6);
  if (value < 1) return value.toFixed(4);
  return value.toLocaleString('en-US', {maximumFractionDigits: 5});
}

/**
 * Modali i plotë i Wallet-it personal (#001-#100):
 * - Prano: Adresa reale 0x... + QR code skanueshëm + Explorer + Balanca On-Chain
 * - Dërgo: Transferim real on-chain drejt çdo wallet-i të jashtëm (MetaMask, Trust, Binance) ose anëtari tjetër
 * - Llogaria: Ndrysho emrin + eksporto çelësin privat (për import në MetaMask / Trust Wallet)
 */
export const AccountWalletModal: React.FC<AccountWalletModalProps> = ({
  isOpen,
  initialTab,
  username,
  customName,
  isAdmin,
  isCloudSynced,
  poolReady,
  userSlot,
  assignedMembers,
  selectedNetwork,
  networkConfig,
  balances,
  balanceLoading,
  balanceError,
  totalBalanceUsd,
  transactions,
  sending,
  onClose,
  onRetryInitWallet,
  onSelectNetwork,
  onRefreshBalances,
  onSaveName,
  onSendTransfer,
  onRevealPrivateKey,
  onLogout,
}) => {
  const [activeTab, setActiveTab] = useState<WalletModalTab>(initialTab);
  const [copiedAddress, setCopiedAddress] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);

  // Send form state
  const [sendAsset, setSendAsset] = useState<'NATIVE' | 'STABLE'>('NATIVE');
  const [recipient, setRecipient] = useState('');
  const [amount, setAmount] = useState('');
  const [sendError, setSendError] = useState<string | null>(null);
  const [lastTx, setLastTx] = useState<WalletTransactionRecord | null>(null);

  // Account & private key export state
  const [nameInput, setNameInput] = useState(customName || username);
  const [nameSaved, setNameSaved] = useState(false);
  const [revealedKey, setRevealedKey] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState(false);
  const [keyError, setKeyError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) {
      // Pastron gjithmonë çelësin privat nga gjendja sapo mbyllet modali
      setRevealedKey(null);
      setKeyError(null);
      return;
    }
    setActiveTab(initialTab);
    setNameInput(customName || username);
    setSendError(null);
    setLastTx(null);
    setNameSaved(false);
  }, [isOpen, initialTab, customName, username]);

  // Reset asset nëse rrjeti s'ka stablecoin (p.sh. Sepolia)
  useEffect(() => {
    if (!networkConfig.stableSymbol && sendAsset === 'STABLE') {
      setSendAsset('NATIVE');
    }
  }, [networkConfig.stableSymbol, sendAsset]);

  // Gjeneron QR code real lokalisht si Data URL (funksionon 100% në Safari, iPhone dhe Chrome)
  useEffect(() => {
    if (!isOpen || !userSlot?.address) {
      setQrDataUrl(null);
      return;
    }
    let cancelled = false;
    const qrApi =
      (QRCodeLib as unknown as {default?: typeof QRCodeLib}).default ?? QRCodeLib;

    qrApi
      .toDataURL(userSlot.address, {
        width: 220,
        margin: 2,
        color: {
          dark: '#090a0d',
          light: '#ffffff',
        },
      })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl(null);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, userSlot?.address]);

  if (!isOpen) return null;

  const otherMembers = assignedMembers.filter(
    (slot) => slot.assignedTo && slot.assignedTo !== username.toLowerCase()
  );

  const handleCopyAddress = async () => {
    if (!userSlot?.address) return;
    try {
      await navigator.clipboard.writeText(userSlot.address);
      setCopiedAddress(true);
      window.setTimeout(() => setCopiedAddress(false), 1800);
    } catch {
      // Injoro
    }
  };

  const handleSendSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSendError(null);
    setLastTx(null);

    const res = await onSendTransfer(recipient, amount, sendAsset);
    if (!res.ok) {
      setSendError(res.error ?? 'Transaksioni dështoi.');
    } else if (res.tx) {
      setLastTx(res.tx);
      setAmount('');
      setRecipient('');
    }
  };

  const handleFillMax = () => {
    if (sendAsset === 'STABLE') {
      setAmount(balances.stableBalance > 0 ? String(balances.stableBalance) : '');
    } else {
      // Lë një rezervë të vogël për gas fee
      const safeMax = Math.max(0, balances.nativeBalance - 0.0005);
      setAmount(safeMax > 0 ? safeMax.toFixed(6) : '');
    }
  };

  const handleSaveName = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveName(nameInput);
    setNameSaved(true);
    window.setTimeout(() => setNameSaved(false), 1800);
  };

  const handleTogglePrivateKey = async () => {
    if (revealedKey) {
      setRevealedKey(null);
      return;
    }
    setKeyError(null);
    try {
      const pk = await onRevealPrivateKey();
      setRevealedKey(pk);
    } catch (err) {
      setKeyError(err instanceof Error ? err.message : 'Nuk u arrit shfaqja e çelësit.');
    }
  };

  const handleCopyKey = async () => {
    if (!revealedKey) return;
    try {
      await navigator.clipboard.writeText(revealedKey);
      setCopiedKey(true);
      window.setTimeout(() => setCopiedKey(false), 1800);
    } catch {
      // Injoro
    }
  };

  const handleLogoutClick = async () => {
    setRevealedKey(null);
    onClose();
    await onLogout();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="wallet-modal-title"
      onClick={onClose}
    >
      <div
        className="flex max-h-[93dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl sm:rounded-2xl bg-[#101217] border-t sm:border border-white/[0.1] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Grab handle për mobile */}
        <div className="flex justify-center pt-3 sm:hidden" aria-hidden="true">
          <div className="h-1 w-10 rounded-full bg-white/20" />
        </div>

        {/* Koka e modalit + 3 tab-et */}
        <div className="border-b border-white/[0.08] px-5 pt-4 pb-3.5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <Wallet className="h-5 w-5 text-[#ff5500] shrink-0" aria-hidden="true" />
              <div className="min-w-0">
                <h2
                  id="wallet-modal-title"
                  className="font-display text-lg font-bold text-white leading-tight truncate"
                >
                  {customName.trim() || username}{' '}
                  {userSlot && (
                    <span className="font-mono text-xs font-normal text-white/45">
                      · Wallet {userSlot.slotNumber}
                    </span>
                  )}
                </h2>
                <p className="font-mono text-xs text-white/45 truncate">
                  @{username} · {isAdmin ? 'Admin' : 'Anëtar'} ·{' '}
                  {isCloudSynced ? 'Cloud' : 'Pajisje'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Mbyll"
              className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#14171f] border border-white/[0.08] text-white/55 transition-colors hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {/* 3 Tab-et: Prano / Dërgo / Llogaria */}
          <div className="mt-3.5 grid grid-cols-3 gap-1 rounded-[10px] bg-[#14171f] border border-white/[0.08] p-1">
            <button
              type="button"
              onClick={() => setActiveTab('receive')}
              className={`inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-[7px] text-xs font-semibold transition-colors cursor-pointer ${
                activeTab === 'receive'
                  ? 'bg-[#ff5500] text-white'
                  : 'text-white/55 hover:text-white'
              }`}
            >
              <ArrowDownLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Prano</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('send')}
              className={`inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-[7px] text-xs font-semibold transition-colors cursor-pointer ${
                activeTab === 'send'
                  ? 'bg-[#ff5500] text-white'
                  : 'text-white/55 hover:text-white'
              }`}
            >
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Dërgo</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('account')}
              className={`inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-[7px] text-xs font-semibold transition-colors cursor-pointer ${
                activeTab === 'account'
                  ? 'bg-[#ff5500] text-white'
                  : 'text-white/55 hover:text-white'
              }`}
            >
              <User className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Llogaria</span>
            </button>
          </div>
        </div>

        {/* Përmbajtja */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
          {/* Zgjedhësi i rrjetit (për Prano dhe Dërgo) */}
          {activeTab !== 'account' && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-white/45">
                  Rrjeti Blockchain
                </span>
                <button
                  type="button"
                  onClick={onRefreshBalances}
                  disabled={balanceLoading}
                  className="inline-flex items-center gap-1 font-mono text-[11px] text-white/55 hover:text-white cursor-pointer"
                >
                  <RefreshCw
                    className={`h-3 w-3 ${balanceLoading ? 'animate-spin' : ''}`}
                    aria-hidden="true"
                  />
                  <span>Rifresko</span>
                </button>
              </div>
              <div className="grid grid-cols-5 gap-1 rounded-[10px] bg-[#14171f] border border-white/[0.08] p-1">
                {EVM_NETWORK_LIST.map((net) => (
                  <button
                    key={net.id}
                    type="button"
                    onClick={() => onSelectNetwork(net.id)}
                    className={`min-h-[34px] rounded-[7px] px-1 font-mono text-[11px] font-semibold transition-colors truncate cursor-pointer ${
                      selectedNetwork === net.id
                        ? 'bg-[#ff5500] text-white'
                        : 'text-white/55 hover:text-white'
                    }`}
                  >
                    {net.shortName}
                  </button>
                ))}
              </div>
              {balanceError && (
                <p className="text-[11px] text-[#ff3b57]">{balanceError}</p>
              )}
            </div>
          )}

          {/* Gjendja e ngarkimit ose rikrijimit nëse wallet-i nuk është ngarkuar ende */}
          {activeTab !== 'account' && !userSlot && (
            <div className="flex flex-col items-center gap-3 rounded-xl bg-black/35 border border-white/[0.08] px-5 py-10 text-center">
              <p className="font-mono text-xs text-white/65">
                {poolReady
                  ? 'Nuk u gjet wallet i lirë në këtë sesion.'
                  : 'Duke përgatitur wallet-in tënd…'}
              </p>
              {poolReady && (
                <button
                  type="button"
                  onClick={() => {
                    onRetryInitWallet();
                  }}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#ff5500] px-4 font-mono text-xs font-bold uppercase text-white cursor-pointer"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Ngarko Wallet-in</span>
                </button>
              )}
            </div>
          )}

          {/* TAB 1: PRANO (Receive + QR) */}
          {activeTab === 'receive' && userSlot && (
            <div className="space-y-4">
              {/* Balanca live në rrjetin e zgjedhur */}
              <div className="flex items-center justify-between rounded-xl bg-black/35 border border-white/[0.06] px-4 py-3">
                <div>
                  <p className="font-mono text-[11px] text-white/45">
                    {networkConfig.name}
                  </p>
                  <p className="mt-0.5 font-mono text-xl font-bold text-white tabular-nums">
                    {networkConfig.isTestnet
                      ? `${formatCoin(balances.nativeBalance)} ${networkConfig.nativeSymbol}`
                      : formatUsd(totalBalanceUsd)}
                  </p>
                </div>
                <div className="text-right font-mono text-xs text-white/70 tabular-nums">
                  <p>
                    {formatCoin(balances.nativeBalance)} {networkConfig.nativeSymbol}
                  </p>
                  {networkConfig.stableSymbol && (
                    <p className="text-[#00e599]">
                      {formatCoin(balances.stableBalance)} {networkConfig.stableSymbol}
                    </p>
                  )}
                </div>
              </div>

              {/* QR Code + Adresa e plotë */}
              <div className="flex flex-col items-center gap-3.5 rounded-xl bg-black/35 border border-white/[0.08] p-5 text-center">
                <div className="flex h-[196px] w-[196px] items-center justify-center rounded-xl bg-white p-2.5">
                  {qrDataUrl ? (
                    <img
                      src={qrDataUrl}
                      alt={`QR Code për ${userSlot.address}`}
                      className="block h-[176px] w-[176px]"
                    />
                  ) : (
                    <span className="font-mono text-[11px] text-black/50">
                      Duke krijuar QR…
                    </span>
                  )}
                </div>

                <div className="w-full space-y-1.5">
                  <p className="font-mono text-[11px] text-white/45">
                    Adresa jote reale ({userSlot.slotNumber} · EVM)
                  </p>
                  <p className="break-all rounded-lg bg-[#14171f] border border-white/[0.08] px-3 py-2.5 font-mono text-xs text-white/90 select-all">
                    {userSlot.address}
                  </p>
                </div>

                <div className="flex w-full gap-2">
                  <button
                    type="button"
                    onClick={handleCopyAddress}
                    className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#ff5500] px-4 font-mono text-xs font-bold uppercase tracking-[0.05em] text-white hover:bg-[#ff661a] cursor-pointer"
                  >
                    {copiedAddress ? (
                      <>
                        <Check className="h-4 w-4" aria-hidden="true" />
                        <span>U kopjua</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-4 w-4" aria-hidden="true" />
                        <span>Kopjo Adresën</span>
                      </>
                    )}
                  </button>

                  <a
                    href={`${networkConfig.explorerUrl}/address/${userSlot.address}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#14171f] border border-white/[0.1] px-3.5 text-xs font-semibold text-white/80 hover:border-white/25 hover:text-white"
                  >
                    <ExternalLink className="h-4 w-4" aria-hidden="true" />
                    <span>Explorer</span>
                  </a>
                </div>

                <p className="text-[11px] leading-relaxed text-white/45">
                  Dërgo {networkConfig.nativeSymbol}
                  {networkConfig.stableSymbol ? ` ose ${networkConfig.stableSymbol}` : ''} nga
                  MetaMask, Trust Wallet, Binance apo Bybit në rrjetin{' '}
                  <strong className="text-white/75">{networkConfig.name}</strong> dhe balanca do të
                  shfaqet këtu sapo të konfirmohet.
                </p>
              </div>
            </div>
          )}

          {/* TAB 2: DËRGO (Real On-Chain Send) */}
          {activeTab === 'send' && userSlot && (
            <div className="space-y-5">
              <form onSubmit={handleSendSubmit} className="space-y-3.5">
                {/* Zgjidh monedhën */}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setSendAsset('NATIVE')}
                    className={`flex min-h-[44px] flex-col items-start justify-center rounded-xl border px-3.5 py-2 text-left transition-colors cursor-pointer ${
                      sendAsset === 'NATIVE'
                        ? 'border-[#ff5500] bg-[#ff5500]/12 text-white'
                        : 'border-white/[0.08] bg-[#14171f] text-white/60 hover:text-white'
                    }`}
                  >
                    <span className="font-mono text-xs font-bold">
                      {networkConfig.nativeSymbol}
                    </span>
                    <span className="font-mono text-[11px] text-white/50 tabular-nums">
                      Balancë: {formatCoin(balances.nativeBalance)}
                    </span>
                  </button>

                  {networkConfig.stableSymbol && (
                    <button
                      type="button"
                      onClick={() => setSendAsset('STABLE')}
                      className={`flex min-h-[44px] flex-col items-start justify-center rounded-xl border px-3.5 py-2 text-left transition-colors cursor-pointer ${
                        sendAsset === 'STABLE'
                          ? 'border-[#00e599] bg-[#00e599]/12 text-white'
                          : 'border-white/[0.08] bg-[#14171f] text-white/60 hover:text-white'
                      }`}
                    >
                      <span className="font-mono text-xs font-bold">
                        {networkConfig.stableSymbol}
                      </span>
                      <span className="font-mono text-[11px] text-white/50 tabular-nums">
                        Balancë: {formatCoin(balances.stableBalance)}
                      </span>
                    </button>
                  )}
                </div>

                {/* Adresa marrëse (çdo wallet i jashtëm 0x... ose përdorues i app-it) */}
                <div>
                  <label
                    htmlFor="send-to-address"
                    className="block font-mono text-[11px] uppercase tracking-[0.08em] text-white/50"
                  >
                    Adresa marrëse (MetaMask, Trust, Binance ose anëtar)
                  </label>
                  <input
                    id="send-to-address"
                    type="text"
                    required
                    value={recipient}
                    onChange={(e) => {
                      setRecipient(e.target.value);
                      if (sendError) setSendError(null);
                    }}
                    placeholder="0x..."
                    className="mt-1.5 min-h-[44px] w-full rounded-xl bg-black/35 border border-white/[0.1] px-3.5 font-mono text-xs text-white placeholder:text-white/25 focus:border-[#ff5500] focus:outline-none"
                  />

                  {/* Zgjedhje e shpejtë për transferim te një anëtar tjetër i app-it */}
                  {otherMembers.length > 0 && (
                    <div className="mt-2 flex items-center gap-1.5 overflow-x-auto pb-0.5">
                      <span className="font-mono text-[10px] text-white/35 shrink-0">
                        Anëtarë:
                      </span>
                      {otherMembers.slice(0, 8).map((member) => (
                        <button
                          key={member.index}
                          type="button"
                          onClick={() => setRecipient(member.address)}
                          className="min-h-[28px] rounded-lg bg-[#14171f] border border-white/[0.08] px-2.5 font-mono text-[11px] text-white/70 hover:border-[#ff5500]/50 hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          @{member.assignedTo}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Shuma */}
                <div>
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="send-amount"
                      className="block font-mono text-[11px] uppercase tracking-[0.08em] text-white/50"
                    >
                      Shuma ({sendAsset === 'STABLE' ? networkConfig.stableSymbol : networkConfig.nativeSymbol})
                    </label>
                    <button
                      type="button"
                      onClick={handleFillMax}
                      className="font-mono text-[11px] font-bold text-[#ff5500] hover:underline cursor-pointer"
                    >
                      Maks
                    </button>
                  </div>
                  <input
                    id="send-amount"
                    type="number"
                    inputMode="decimal"
                    step="any"
                    min="0"
                    required
                    value={amount}
                    onChange={(e) => {
                      setAmount(e.target.value);
                      if (sendError) setSendError(null);
                    }}
                    placeholder="0.01"
                    className="mt-1.5 min-h-[44px] w-full rounded-xl bg-black/35 border border-white/[0.1] px-3.5 font-mono text-sm text-white placeholder:text-white/25 focus:border-[#ff5500] focus:outline-none tabular-nums"
                  />
                </div>

                {sendError && (
                  <p className="text-xs leading-relaxed text-[#ff3b57]" role="alert">
                    {sendError}
                  </p>
                )}

                {lastTx && (
                  <div className="rounded-xl bg-[#00e599]/10 border border-[#00e599]/30 p-3 text-xs space-y-1">
                    <p className="font-semibold text-[#00e599]">
                      Transaksioni u dërgua në blockchain!
                    </p>
                    <a
                      href={lastTx.explorerUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-mono text-[11px] text-white underline"
                    >
                      <span>Hash: {shortenWalletAddress(lastTx.txHash)}</span>
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={sending}
                  className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#ff5500] px-4 font-mono text-xs font-bold uppercase tracking-[0.06em] text-white shadow-[0_4px_18px_rgba(255,85,0,0.3)] transition-colors hover:bg-[#ff661a] active:scale-[0.99] disabled:opacity-60 cursor-pointer"
                >
                  <Send className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {sending
                      ? 'Duke nënshkruar & dërguar…'
                      : `Dërgo në ${networkConfig.shortName}`}
                  </span>
                </button>
              </form>

              {/* Historiku i transaksioneve të dërguara */}
              {transactions.length > 0 && (
                <div className="space-y-2 border-t border-white/[0.08] pt-4">
                  <h3 className="font-mono text-[11px] uppercase tracking-[0.08em] text-white/45">
                    Transaksionet e fundit ({transactions.length})
                  </h3>
                  <div className="divide-y divide-white/[0.06] rounded-xl bg-black/30 border border-white/[0.06]">
                    {transactions.slice(0, 8).map((tx) => (
                      <div
                        key={tx.id}
                        className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="font-mono font-bold text-white tabular-nums">
                            -{tx.amount} {tx.symbol}
                          </p>
                          <p className="font-mono text-[11px] text-white/45 truncate">
                            Tek: {shortenWalletAddress(tx.toAddress)} · {tx.networkId.toUpperCase()}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span
                            className={`font-mono text-[10px] font-bold uppercase ${
                              tx.status === 'confirmed'
                                ? 'text-[#00e599]'
                                : tx.status === 'failed'
                                  ? 'text-[#ff3b57]'
                                  : 'text-[#ff5500]'
                            }`}
                          >
                            {tx.status === 'confirmed'
                              ? 'Konfirmuar'
                              : tx.status === 'failed'
                                ? 'Dështoi'
                                : 'Në proces'}
                          </span>
                          <a
                            href={tx.explorerUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label="Shiko transaksionin në explorer"
                            className="text-white/45 hover:text-white"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: LLOGARIA & BACKUP I ÇELËSIT PRIVAT */}
          {activeTab === 'account' && (
            <div className="space-y-5">
              {/* Emri i shfaqur */}
              <form onSubmit={handleSaveName} className="space-y-2.5">
                <label
                  htmlFor="account-display-name"
                  className="block font-display text-sm font-bold text-white"
                >
                  Emri im i shfaqur
                </label>
                <div className="flex gap-2">
                  <input
                    id="account-display-name"
                    type="text"
                    value={nameInput}
                    onChange={(e) => setNameInput(e.target.value)}
                    maxLength={40}
                    placeholder={username}
                    className="min-h-[44px] flex-1 rounded-xl bg-black/35 border border-white/[0.1] px-3.5 text-sm text-white placeholder:text-white/30 focus:border-[#ff5500] focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#14171f] border border-white/[0.12] px-4 text-xs font-semibold text-white hover:border-[#ff5500]/50 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {nameSaved ? (
                      <>
                        <Check className="h-4 w-4 text-[#00e599]" aria-hidden="true" />
                        <span className="text-[#00e599]">U ruajt</span>
                      </>
                    ) : (
                      <span>Ruaj emrin</span>
                    )}
                  </button>
                </div>
              </form>

              <hr className="border-white/[0.08]" />

              {/* Backup i çelësit privat për import në MetaMask / Trust Wallet */}
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <KeyRound className="h-4 w-4 text-[#ff5500]" aria-hidden="true" />
                  <h3 className="font-display text-sm font-bold text-white">
                    Çelësi Privat i Wallet-it tim ({userSlot?.slotNumber ?? '—'})
                  </h3>
                </div>
                <p className="text-xs leading-relaxed text-white/50">
                  Me këtë çelës mund ta hapësh të njëjtin wallet edhe në MetaMask ose Trust Wallet.
                  Mos ia jep askujt tjetër.
                </p>

                <button
                  type="button"
                  onClick={handleTogglePrivateKey}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#14171f] border border-white/[0.1] px-4 text-xs font-semibold text-white hover:border-[#ff5500]/50 cursor-pointer"
                >
                  {revealedKey ? (
                    <>
                      <EyeOff className="h-4 w-4 text-white/60" aria-hidden="true" />
                      <span>Fshih Çelësin Privat</span>
                    </>
                  ) : (
                    <>
                      <Eye className="h-4 w-4 text-[#ff5500]" aria-hidden="true" />
                      <span>Shfaq Çelësin Privat</span>
                    </>
                  )}
                </button>

                {keyError && <p className="text-xs text-[#ff3b57]">{keyError}</p>}

                {revealedKey && (
                  <div className="space-y-2 rounded-xl bg-black/45 border border-[#ff5500]/30 p-3.5">
                    <p className="break-all font-mono text-[11px] text-white/90 select-all">
                      {revealedKey}
                    </p>
                    <button
                      type="button"
                      onClick={handleCopyKey}
                      className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-[#ff5500] hover:underline cursor-pointer"
                    >
                      {copiedKey ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-[#00e599]" aria-hidden="true" />
                          <span className="text-[#00e599]">U kopjua</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Kopjo Çelësin</span>
                        </>
                      )}
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer i modalit */}
        <div className="flex items-center justify-between gap-3 border-t border-white/[0.08] px-5 py-3.5 pb-safe">
          <button
            type="button"
            onClick={handleLogoutClick}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl px-3 text-xs font-semibold text-[#ff3b57] transition-colors hover:bg-[#ff3b57]/10 cursor-pointer"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span>Dil nga llogaria</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] rounded-xl bg-[#14171f] border border-white/[0.1] px-5 text-xs font-semibold text-white transition-colors hover:bg-white/[0.08] cursor-pointer"
          >
            Mbyll
          </button>
        </div>
      </div>
    </div>
  );
};
