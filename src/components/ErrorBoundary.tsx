import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    errorMessage: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      errorMessage: error.message || 'An unexpected error occurred.',
    };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    console.error('Cadence ErrorBoundary caught:', error, errorInfo);
  }

  public render(): ReactNode {
    if (this.state.hasError) {
      let parsedMsg = this.state.errorMessage;
      try {
        const parsed = JSON.parse(this.state.errorMessage) as {
          error?: string;
          operationType?: string;
          path?: string;
        };
        if (parsed.error) {
          parsedMsg = `${parsed.error}${parsed.path ? ` (${parsed.operationType} at ${parsed.path})` : ''}`;
        }
      } catch {
        // Use raw message
      }

      return (
        <div className="min-h-screen flex items-center justify-center p-6 bg-[var(--cadence-bg)] text-[var(--cadence-text)]">
          <div className="w-full max-w-md rounded-2xl border border-[var(--cadence-border)] bg-[var(--cadence-surface)] p-6 space-y-4">
            <h1 className="font-display text-xl font-bold tracking-tight">
              Sync interrupted
            </h1>
            <p className="text-sm text-[var(--cadence-text-muted)] break-words">
              {parsedMsg}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-xl text-sm font-semibold bg-[var(--cadence-primary)] text-[#0B0F14] hover:opacity-90 transition-opacity cursor-pointer"
            >
              Reload Cadence
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
