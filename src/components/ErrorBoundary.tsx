import React, { Component, ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    message: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'An unexpected error occurred.',
    };
  }

  public componentDidCatch(error: Error) {
    console.error('Application boundary caught error:', error);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F6F7F9] dark:bg-[#0F1115] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white dark:bg-[#171A21] border border-[#E2E6ED] dark:border-[#2B303B] rounded-xl p-8 space-y-4">
            <h1 className="text-xl font-semibold text-[#0F172A] dark:text-[#F5F5F4]">
              Something interrupted your session
            </h1>
            <p className="text-sm text-[#475569] dark:text-[#D1D5DB] leading-relaxed">
              We hit an unexpected issue while syncing data. Your local progress is safe—reload to
              resume.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 text-sm font-medium text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF] transition-colors whitespace-nowrap"
            >
              Reload Lattice
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
