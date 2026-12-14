import React, {useState} from 'react';
import {Download, Share, Smartphone, X} from 'lucide-react';
import {usePWAInstall} from '../hooks/usePWAInstall';

const DISMISS_KEY = 'cryptopulse_install_banner_dismissed';

/**
 * Banner "Shto në Home Screen" në stilin e Variation 2.
 * Fshihet automatikisht kur aplikacioni është hapur si PWA i instaluar (standalone).
 */
export const PWAInstallBanner: React.FC = () => {
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();
  const [dismissed, setDismissed] = useState(() => {
    try {
      return window.sessionStorage.getItem(DISMISS_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled || dismissed) {
    return null;
  }

  const handleDismiss = () => {
    setDismissed(true);
    try {
      window.sessionStorage.setItem(DISMISS_KEY, 'true');
    } catch {
      // Injoro nëse sessionStorage nuk është i disponueshëm
    }
  };

  const handleAction = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowGuide(true);
    }
  };

  return (
    <>
      <div className="flex items-center justify-between gap-3 rounded-[14px] bg-gradient-to-r from-[#ff5500]/10 to-[#101217]/70 border border-[#ff5500]/25 px-4 py-3 sm:px-5">
        <div className="flex items-center gap-3 sm:gap-3.5 min-w-0">
          <div
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[9px] bg-[#ff5500]/15 text-[#ff5500]"
            aria-hidden="true"
          >
            <Smartphone className="h-[18px] w-[18px]" />
          </div>
          <div className="min-w-0">
            <h4 className="text-[0.88rem] font-semibold text-white truncate">
              Shto në Home Screen
            </h4>
            <p className="text-xs text-white/55 truncate">
              Përdor CryptoPulse si aplikacion me qasje offline
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleAction}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#ff5500] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#ff661a] active:scale-[0.98] whitespace-nowrap cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isInstallable ? 'Instalo' : 'Shto'}</span>
          </button>

          <button
            type="button"
            onClick={handleDismiss}
            aria-label="Mbyll njoftimin për instalim"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-white/40 transition-colors hover:bg-white/[0.06] hover:text-white/80 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Modali me udhëzime të qarta për iOS Safari & Android */}
      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="install-guide-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowGuide(false);
          }}
        >
          <div className="w-full max-w-[460px] rounded-t-3xl sm:rounded-2xl bg-[#101217] border-t sm:border border-white/[0.1] p-5 pb-safe shadow-2xl">
            <div className="flex items-center justify-between gap-3">
              <h3
                id="install-guide-title"
                className="font-display text-lg font-bold text-white"
              >
                Shto CryptoPulse në Home Screen
              </h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Mbyll udhëzimet"
                className="flex h-10 w-10 items-center justify-center rounded-xl text-white/50 hover:bg-white/[0.06] hover:text-white cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {isIOS ? (
              <ol className="mt-4 space-y-3 text-sm text-white/75">
                <li className="flex items-start gap-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#14171f] border border-white/[0.08] font-mono text-xs font-bold text-[#ff5500]">
                    1
                  </span>
                  <span>
                    Prek butonin{' '}
                    <span className="inline-flex items-center gap-1 font-semibold text-white">
                      Share <Share className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>{' '}
                    në shiritin e poshtëm të Safari.
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#14171f] border border-white/[0.08] font-mono text-xs font-bold text-[#ff5500]">
                    2
                  </span>
                  <span>
                    Zbrit poshtë dhe zgjidh{' '}
                    <strong className="font-semibold text-white">
                      Add to Home Screen
                    </strong>
                    .
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#14171f] border border-white/[0.08] font-mono text-xs font-bold text-[#ff5500]">
                    3
                  </span>
                  <span>
                    Prek <strong className="font-semibold text-white">Add</strong> për ta
                    hapur si aplikacion të plotë.
                  </span>
                </li>
              </ol>
            ) : (
              <ol className="mt-4 space-y-3 text-sm text-white/75">
                <li className="flex items-start gap-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#14171f] border border-white/[0.08] font-mono text-xs font-bold text-[#ff5500]">
                    1
                  </span>
                  <span>
                    Hap menunë e shfletuesit (<strong className="text-white">⋮</strong> në
                    Chrome ose <strong className="text-white">Share</strong> në Safari).
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#14171f] border border-white/[0.08] font-mono text-xs font-bold text-[#ff5500]">
                    2
                  </span>
                  <span>
                    Zgjidh{' '}
                    <strong className="font-semibold text-white">
                      Install app / Add to Home Screen
                    </strong>
                    .
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#14171f] border border-white/[0.08] font-mono text-xs font-bold text-[#ff5500]">
                    3
                  </span>
                  <span>
                    Konfirmo instalimin për ta pasur CryptoPulse direkt në ekranin kryesor.
                  </span>
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-5 flex h-11 w-full items-center justify-center rounded-xl bg-[#14171f] border border-white/[0.08] text-sm font-semibold text-white hover:bg-white/[0.1] transition-colors cursor-pointer"
            >
              E kuptova
            </button>
          </div>
        </div>
      )}
    </>
  );
};
