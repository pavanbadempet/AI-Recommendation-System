import React from "react";

interface Props {
  children: React.ReactNode;
  fallback?: React.ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

/**
 * React ErrorBoundary — catches render errors in the component tree and
 * displays a graceful fallback instead of a blank screen.
 */
export class ErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    // Log to console in development; in production this would go to Sentry.
    console.error("[ErrorBoundary] Uncaught render error:", error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) return this.props.fallback;
      return (
        <div
          role="alert"
          className="m-6 flex min-h-[200px] flex-col items-center justify-center gap-3 rounded-xl border border-violet-600/30 bg-violet-600/[0.08] p-8 text-[#f0f2f5]"
        >
          <strong className="text-[1.1rem]">Something went wrong</strong>
          <p className="m-0 text-[0.9rem] text-[#9ca3b4]">
            {this.state.error?.message ?? "An unexpected error occurred."}
          </p>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false, error: null })}
            className="mt-2 cursor-pointer rounded-lg border border-violet-600/50 bg-violet-600/20 px-5 py-2 text-[0.9rem] text-white transition-colors hover:bg-violet-600/30"
          >
            Try again
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
