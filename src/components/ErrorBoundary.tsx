import React from 'react';
import {AlertTriangle, RotateCcw} from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

/**
 * Mbron aplikacionin nga gabimet e papritura (përfshirë gabimet e lejeve në Firestore).
 */
export class ErrorBoundary extends React.Component<
  {children: React.ReactNode},
  ErrorBoundaryState
> {
  constructor(props: {children: React.ReactNode}) {
    super(props);
    this.state = {hasError: false, message: ''};
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let readableMessage = 'Ndodhi një gabim i papritur gjatë ngarkimit të të dhënave.';
    try {
      const parsed = JSON.parse(error.message);
      if (parsed && typeof parsed.error === 'string') {
        readableMessage = parsed.error.includes('Missing or insufficient permissions')
          ? 'Nuk ke leje për këtë veprim. Sigurohu që je kyçur me llogarinë e duhur.'
          : parsed.error;
      }
    } catch {
      if (error.message) readableMessage = error.message;
    }
    return {hasError: true, message: readableMessage};
  }

  componentDidCatch(error: Error) {
    console.error('CryptoPulse ErrorBoundary:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-dvh items-center justify-center px-4 py-8 text-[#f0f2f5]">
          <div className="w-full max-w-[440px] rounded-2xl bg-[#101217] border border-white/[0.08] p-6 text-center shadow-2xl">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#ff3b57]/15 text-[#ff3b57]">
              <AlertTriangle className="h-6 w-6" aria-hidden="true" />
            </div>
            <h1 className="mt-4 font-display text-xl font-bold text-white">
              Diçka shkoi gabim
            </h1>
            <p className="mt-2 text-xs leading-relaxed text-white/60">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 inline-flex h-11 items-center justify-center gap-2 rounded-[10px] bg-[#ff5500] px-5 font-mono text-xs font-bold uppercase tracking-[0.06em] text-white hover:bg-[#ff661a] cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>Rifresko faqen</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
