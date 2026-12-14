import React from 'react';
import {LogOut, Plus, ShieldCheck, Wallet} from 'lucide-react';

interface HeaderProps {
  username: string;
  displayName: string;
  isAdmin: boolean;
  onOpenAccount: () => void;
  onOpenAdmin: () => void;
  onLogout: () => void;
}

/**
 * Shiriti kryesor i CryptoPulse me logon, butonin e llogarisë/wallet-it të përdoruesit,
 * butonin Admin (vetëm për administratorin) dhe butonin Dil.
 */
export const Header: React.FC<HeaderProps> = ({
  username,
  displayName,
  isAdmin,
  onOpenAccount,
  onOpenAdmin,
  onLogout,
}) => {
  const label = displayName.trim() || `@${username}`;

  return (
    <header className="sticky top-0 z-30 pt-safe bg-[#090a0d]/85 backdrop-blur-md border-b border-white/[0.08]">
      <div className="mx-auto flex w-full max-w-[1080px] items-center justify-between gap-2.5 px-4 py-3.5 sm:px-8 sm:py-5">
        {/* Zona e Brand-it */}
        <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0">
          <div
            className="flex h-10 w-10 sm:h-11 sm:w-11 shrink-0 items-center justify-center rounded-xl bg-[#14171f] border border-[#ff5500]/35 shadow-[0_0_20px_rgba(255,85,0,0.15)]"
            aria-hidden="true"
          >
            <svg viewBox="0 0 32 32" className="h-5 w-5 sm:h-6 sm:w-6" fill="none">
              <path
                d="M4 17H9.5L12.5 9.5L16.5 23L20 13.5L22.5 17H28"
                stroke="#ff5500"
                strokeWidth="2.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
          <span className="font-display text-lg sm:text-[1.75rem] font-extrabold tracking-[-0.04em] text-white leading-none whitespace-nowrap shrink-0">
            CryptoPulse
          </span>
        </div>

        {/* Zona e llogarisë së përdoruesit dhe veprimeve */}
        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onOpenAccount}
            title="Llogaria dhe Wallet-i im"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-[10px] bg-[#14171f] border border-white/[0.1] px-3 py-2 transition-colors hover:border-[#ff5500]/45 hover:bg-white/[0.06] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ff5500]"
          >
            {isAdmin ? (
              <ShieldCheck className="h-3.5 w-3.5 text-[#ff5500] shrink-0" aria-hidden="true" />
            ) : (
              <Wallet className="h-3.5 w-3.5 text-[#ff5500] shrink-0" aria-hidden="true" />
            )}
            <span className="max-w-[92px] sm:max-w-[130px] truncate font-mono text-xs font-medium text-white/90">
              {label}
            </span>
          </button>

          {isAdmin && (
            <button
              type="button"
              onClick={onOpenAdmin}
              className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-[10px] bg-[#ff5500] px-3 py-2 sm:px-4.5 sm:py-2.5 font-mono text-xs font-bold uppercase tracking-[0.06em] text-white shadow-[0_4px_18px_rgba(255,85,0,0.3)] transition-colors duration-150 hover:bg-[#ff661a] active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ff5500]"
            >
              <Plus className="h-4 w-4 stroke-[2.5]" aria-hidden="true" />
              <span>Admin</span>
            </button>
          )}

          <button
            type="button"
            onClick={onLogout}
            title="Dil nga llogaria"
            aria-label="Dil nga llogaria"
            className="flex h-10 w-10 items-center justify-center rounded-[10px] bg-[#14171f] border border-white/[0.08] text-white/55 transition-colors hover:border-white/[0.16] hover:text-white cursor-pointer"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </header>
  );
};
