import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'An unexpected error occurred.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="relative min-h-screen overflow-hidden flex items-center justify-center p-6">
          <div className="ambient-backdrop no-print" aria-hidden="true">
            <div className="ambient-orb ambient-orb-emerald" />
            <div className="ambient-orb ambient-orb-gold" />
            <div className="ambient-orb ambient-orb-rose" />
            <div className="ambient-orb ambient-orb-teal" />
          </div>
          <div className="relative z-10 glass-card-strong animate-enter max-w-lg w-full rounded-3xl overflow-hidden">
            <div className="accent-stripe-top w-full" aria-hidden="true" />
            <div className="p-8">
              <h1 className="font-serif text-2xl font-semibold text-[var(--color-slate-navy-ink)]">
                Unable to load archive
              </h1>
              <p className="mt-3 text-sm text-[var(--color-slate-navy-muted)] leading-relaxed">
                {this.state.message}
              </p>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="btn-gradient-primary mt-6 px-4 py-2 text-sm font-semibold rounded-lg cursor-pointer"
              >
                Reload Page
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
