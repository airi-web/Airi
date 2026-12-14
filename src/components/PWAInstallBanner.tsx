import React, {useState} from 'react';
import {Download, Share, Smartphone, X} from 'lucide-react';
import {usePWAInstall} from '../hooks/usePWAInstall';

const DISMISS_KEY = 'cryptopulse_install_banner_dismissed';

/**
 * Banner "Shto në Home Screen" që shfaqet në mobile (dhe në desktop kur
 * shfletuesi mbështet instalimin direkt). Fshihet automatikisht kur app-i
 * është hapur si PWA i instaluar (standalone).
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

  // Mos e shfaq nëse aplikacioni është tashmë i instaluar ose i mbyllur për sesionin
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

  // Në desktop shfaqet vetëm kur shfletuesi ofron beforeinstallprompt;
  // në mobile (<= md) shfaqet gjithmonë për udhëzimin Add to Home Screen
  const visibilityClass = isInstallable ? 'flex' : 'flex md:hidden';

  return (
    <>
      <div
        className={`${visibilityClass} items-center justify-between gap-3 rounded-2xl bg-[#141414] border border-[#ff5a1f]/30 px-4 py-3`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <div
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#ff5a1f]/15 text-[#ff5a1f]"
            aria-hidden="true"
          >
            <Smartphone className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-white truncate">
              Shto në Home Screen
            </p>
            <p className="text-[11px] text-neutral-400 truncate">
              Përdor CryptoPulse si aplikacion me qasje offline
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={handleAction}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#ff5a1f] px-3 text-xs font-semibold text-white transition-colors hover:bg-[#ff6f3c] active:scale-[0.98] whitespace-nowrap cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isInstallable ? 'Instalo' : 'Shto'}</span>
          </button>

          <button
            type="button"
            onClick={handleDismiss}
            aria-label="Mbyll njoftimin për instalim"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-neutral-500 hover:bg-white/[0.06] hover:text-neutral-300 cursor-pointer"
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
          <div className="w-full max-w-[440px] rounded-t-3xl sm:rounded-2xl bg-[#141414] border-t sm:border border-white/[0.1] p-5 pb-safe shadow-2xl">
            <div className="flex items-center justify-between gap-3">
              <h3 id="install-guide-title" className="text-base font-bold text-white">
                Shto CryptoPulse në Home Screen
              </h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Mbyll udhëzimet"
                className="flex h-10 w-10 items-center justify-center rounded-xl text-neutral-400 hover:bg-white/[0.06] hover:text-white cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {isIOS ? (
              <ol className="mt-4 space-y-3 text-sm text-neutral-300">
                <li className="flex items-start gap-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#0a0a0a] border border-white/[0.08] font-mono text-xs font-semibold text-[#ff5a1f]">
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
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#0a0a0a] border border-white/[0.08] font-mono text-xs font-semibold text-[#ff5a1f]">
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
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#0a0a0a] border border-white/[0.08] font-mono text-xs font-semibold text-[#ff5a1f]">
                    3
                  </span>
                  <span>
                    Prek <strong className="font-semibold text-white">Add</strong> për ta
                    hapur si aplikacion të plotë.
                  </span>
                </li>
              </ol>
            ) : (
              <ol className="mt-4 space-y-3 text-sm text-neutral-300">
                <li className="flex items-start gap-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#0a0a0a] border border-white/[0.08] font-mono text-xs font-semibold text-[#ff5a1f]">
                    1
                  </span>
                  <span>
                    Hap menunë e shfletuesit (<strong className="text-white">⋮</strong> në
                    Chrome ose <strong className="text-white">Share</strong> në Safari).
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#0a0a0a] border border-white/[0.08] font-mono text-xs font-semibold text-[#ff5a1f]">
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
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#0a0a0a] border border-white/[0.08] font-mono text-xs font-semibold text-[#ff5a1f]">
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
              className="mt-5 flex h-11 w-full items-center justify-center rounded-xl bg-white/[0.08] text-sm font-semibold text-white hover:bg-white/[0.12] transition-colors cursor-pointer"
            >
              E kuptova
            </button>
          </div>
        </div>
      )}
    </>
  );
};
