import React, {useState} from 'react';
import {ArrowDownLeft, ArrowUpRight, Check, Copy, RefreshCw} from 'lucide-react';
import {shortenWalletAddress} from '../hooks/useUserWallet';
import type {
  EvmNetworkConfig,
  ManagedWalletSlot,
  OnChainBalances,
} from '../utils/walletVault';

export type WalletModalTab = 'receive' | 'send' | 'account';

interface AccountWalletCardProps {
  username: string;
  customName: string;
  isAdmin: boolean;
  userSlot: ManagedWalletSlot | null;
  networkConfig: EvmNetworkConfig;
  balances: OnChainBalances;
  balanceLoading: boolean;
  totalBalanceUsd: number;
  onRefreshBalances: () => void;
  onOpenWalletModal: (tab: WalletModalTab) => void;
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
  return value.toLocaleString('en-US', {maximumFractionDigits: 4});
}

function getInitials(name: string): string {
  const clean = name.trim();
  if (!clean) return 'CP';
  const parts = clean.split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return clean.slice(0, 2).toUpperCase();
}

/**
 * Kartela e thjeshtë kryesore ku çdo përdorues sheh menjëherë
 * emrin e vet, numrin e wallet-it (#001-#100), adresën reale 0x...,
 * balancën on-chain dhe butonat e shpejtë Prano / Dërgo.
 */
export const AccountWalletCard: React.FC<AccountWalletCardProps> = ({
  username,
  customName,
  isAdmin,
  userSlot,
  networkConfig,
  balances,
  balanceLoading,
  totalBalanceUsd,
  onRefreshBalances,
  onOpenWalletModal,
}) => {
  const [copied, setCopied] = useState(false);

  const visibleName = customName.trim() || username;

  const handleCopyAddress = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!userSlot?.address) return;
    try {
      await navigator.clipboard.writeText(userSlot.address);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Injorojmë nëse clipboard nuk lejohet
    }
  };

  return (
    <section
      aria-label="Llogaria dhe Wallet-i im"
      className="relative overflow-hidden rounded-2xl bg-[#101217] border border-white/[0.08] p-4 sm:p-5"
    >
      {/* Vija e hollë e dritës në krye */}
      <div
        className="pointer-events-none absolute top-0 left-5 right-5 h-px bg-gradient-to-r from-transparent via-white/15 to-transparent"
        aria-hidden="true"
      />

      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        {/* Identiteti + Adresa e Wallet-it */}
        <div className="flex items-start gap-3.5 min-w-0">
          <button
            type="button"
            onClick={() => onOpenWalletModal('account')}
            title="Ndrysho emrin dhe llogarinë"
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#14171f] border border-[#ff5500]/30 font-display text-base font-extrabold tracking-[-0.02em] text-[#ff5500] transition-colors hover:border-[#ff5500] cursor-pointer"
          >
            {getInitials(visibleName)}
          </button>

          <div className="min-w-0 flex-1">
            <div className="flex items-baseline gap-2 min-w-0">
              <button
                type="button"
                onClick={() => onOpenWalletModal('account')}
                className="truncate font-display text-lg sm:text-xl font-bold tracking-[-0.02em] text-white leading-tight hover:text-[#ff5500] transition-colors cursor-pointer"
              >
                {visibleName}
              </button>
              {userSlot && (
                <span className="font-mono text-xs text-white/40 shrink-0">
                  Wallet {userSlot.slotNumber}
                </span>
              )}
            </div>

            <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-xs text-white/50">
              <span className="truncate text-white/75">@{username}</span>
              <span aria-hidden="true">·</span>
              <span className={isAdmin ? 'text-[#ff5500]' : 'text-white/55'}>
                {isAdmin ? 'Admin' : 'Anëtar'}
              </span>
              <span aria-hidden="true">·</span>
              <span>{networkConfig.shortName}</span>
            </p>

            {userSlot ? (
              <div className="mt-2 flex items-center gap-1.5">
                <span className="font-mono text-xs font-medium text-white/85 tabular-nums">
                  {shortenWalletAddress(userSlot.address)}
                </span>
                <button
                  type="button"
                  onClick={handleCopyAddress}
                  title="Kopjo adresën e wallet-it"
                  aria-label="Kopjo adresën e wallet-it"
                  className="inline-flex h-7 items-center gap-1 rounded-md px-2 font-mono text-[11px] text-white/55 transition-colors hover:bg-white/[0.06] hover:text-white cursor-pointer"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-[#00e599]" aria-hidden="true" />
                      <span className="text-[#00e599]">Kopjuar</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Kopjo</span>
                    </>
                  )}
                </button>
              </div>
            ) : (
              <p className="mt-2 font-mono text-xs text-white/40">
                Duke përgatitur adresën e wallet-it…
              </p>
            )}
          </div>
        </div>

        {/* Balanca On-Chain + Butonat Prano / Dërgo */}
        <div className="flex flex-col gap-3 border-t border-white/[0.07] pt-3.5 sm:flex-row sm:items-center sm:justify-between lg:border-t-0 lg:pt-0 lg:gap-5">
          <div className="flex items-center justify-between gap-4 sm:justify-start">
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-mono text-[0.68rem] tracking-[0.06em] text-white/40">
                  Balanca ({networkConfig.shortName})
                </span>
                <button
                  type="button"
                  onClick={onRefreshBalances}
                  disabled={balanceLoading}
                  aria-label="Rifresko balancën on-chain"
                  title="Rifresko balancën on-chain"
                  className="inline-flex h-6 w-6 items-center justify-center rounded-md text-white/45 transition-colors hover:bg-white/[0.06] hover:text-white disabled:opacity-40 cursor-pointer"
                >
                  <RefreshCw
                    className={`h-3 w-3 ${balanceLoading ? 'animate-spin' : ''}`}
                    aria-hidden="true"
                  />
                </button>
              </div>

              <p className="mt-0.5 font-mono text-lg sm:text-xl font-bold tracking-[-0.02em] text-white tabular-nums">
                {networkConfig.isTestnet
                  ? `${formatCoin(balances.nativeBalance)} ${networkConfig.nativeSymbol}`
                  : formatUsd(totalBalanceUsd)}
              </p>

              <p className="mt-0.5 font-mono text-[11px] text-white/45 tabular-nums">
                {formatCoin(balances.nativeBalance)} {networkConfig.nativeSymbol}
                {networkConfig.stableSymbol && (
                  <>
                    {' · '}
                    {formatCoin(balances.stableBalance)} {networkConfig.stableSymbol}
                  </>
                )}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center shrink-0">
            <button
              type="button"
              onClick={() => onOpenWalletModal('receive')}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-[10px] bg-[#14171f] border border-white/[0.1] px-4 py-2 text-xs font-semibold text-white transition-colors hover:border-[#00e599]/50 hover:text-[#00e599] active:scale-[0.98] whitespace-nowrap cursor-pointer"
            >
              <ArrowDownLeft className="h-4 w-4 text-[#00e599]" aria-hidden="true" />
              <span>Prano</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenWalletModal('send')}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-[10px] bg-[#ff5500] px-4 py-2 font-mono text-xs font-bold uppercase tracking-[0.05em] text-white shadow-[0_4px_18px_rgba(255,85,0,0.28)] transition-colors hover:bg-[#ff661a] active:scale-[0.98] whitespace-nowrap cursor-pointer"
            >
              <ArrowUpRight className="h-4 w-4 stroke-[2.5]" aria-hidden="true" />
              <span>Dërgo</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
