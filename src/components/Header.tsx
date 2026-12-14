import React from 'react';
import {Plus} from 'lucide-react';

interface HeaderProps {
  onOpenAdmin: () => void;
}

/**
 * Shiriti kryesor i CryptoPulse me logon, emrin e aplikacionit
 * dhe butonin e drejtpërdrejtë për modalin Admin.
 */
export const Header: React.FC<HeaderProps> = ({onOpenAdmin}) => {
  return (
    <header className="sticky top-0 z-30 pt-safe bg-[#0a0a0a]/90 backdrop-blur-md border-b border-white/[0.08]">
      <div className="mx-auto flex h-14 max-w-[480px] items-center justify-between gap-4 px-4">
        {/* Zona e Brand-it */}
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#141414] border border-white/[0.08]"
            aria-hidden="true"
          >
            <svg viewBox="0 0 32 32" className="h-5 w-5" fill="none">
              <path
                d="M4 17H9.5L12.5 9.5L16.5 23L20 13.5L22.5 17H28"
                stroke="#ff5a1f"
                strokeWidth="2.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
          <span className="text-[17px] font-bold tracking-tight text-white whitespace-nowrap shrink-0">
            CryptoPulse
          </span>
        </div>

        {/* Butoni Admin për publikimin e sinjaleve të reja */}
        <button
          type="button"
          onClick={onOpenAdmin}
          className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-[#ff5a1f] px-4 py-2 text-sm font-semibold text-white transition-colors duration-150 hover:bg-[#ff6f3c] active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ff5a1f]"
        >
          <Plus className="h-4 w-4 stroke-[2.5]" aria-hidden="true" />
          <span>Admin</span>
        </button>
      </div>
    </header>
  );
};
