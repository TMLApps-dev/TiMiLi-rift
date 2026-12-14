import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  render(): React.ReactNode {
    if (this.state.hasError) {
      const isEn =
        typeof navigator !== 'undefined' && /^en/i.test(navigator.language || '');
      return (
        <div className="fixed inset-0 flex items-center justify-center bg-[#0B1938] text-slate-100 p-6 text-center select-none">
          <div className="game-panel max-w-sm w-full rounded-3xl p-6 space-y-4">
            <h1 className="text-xl font-black text-amber-300">
              {isEn ? 'Something went wrong' : 'Une erreur est survenue'}
            </h1>
            <p className="text-sm text-sky-100/85 leading-relaxed">
              {isEn
                ? 'The game encountered an unexpected error. Reload to continue.'
                : 'Le jeu n’a pas pu continuer correctement. Rechargez pour réessayer.'}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="game-btn-primary w-full min-h-[48px] px-5 py-2.5 rounded-2xl font-black text-sm uppercase tracking-wide cursor-pointer"
            >
              {isEn ? 'Reload' : 'Recharger'}
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
