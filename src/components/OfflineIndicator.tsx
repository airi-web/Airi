import React from 'react';
import {WifiOff} from 'lucide-react';
import {useOnlineStatus} from '../hooks/useOnlineStatus';

/**
 * Shfaq një njoftim diskret kur pajisja është offline,
 * duke konfirmuar që lista e sinjaleve vazhdon të punojë lokalisht.
 */
export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="flex items-center gap-2.5 rounded-[14px] bg-[#101217] border border-amber-500/35 px-4 py-2.5 text-xs text-amber-300"
    >
      <WifiOff className="h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
      <span>Modaliteti Offline — Po shfaqen sinjalet e ruajtura lokalisht.</span>
    </div>
  );
};
