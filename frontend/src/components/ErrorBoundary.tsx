import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error?.message || 'Unexpected rendering error' };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[TwiggyGenie UI ErrorBoundary]', error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#090706] p-6 text-center text-[#FAF3E8]">
          <div className="glass-panel max-w-md rounded-3xl p-8">
            <img src="/logo.svg" alt="Twiggy Genie" className="mx-auto h-12 w-12 rounded-full" />
            <h2 className="font-editorial mt-4 text-3xl font-bold text-[#FAF3E8]">
              Something hiccupped in the kitchen
            </h2>
            <p className="mt-2 text-xs text-[#C9B6A2]">{this.state.message}</p>
            <button
              onClick={() => window.location.reload()}
              className="mt-6 rounded-full bg-gradient-to-r from-[#FF5A1F] to-[#E63E00] px-6 py-2.5 text-xs font-bold uppercase tracking-wider text-white"
            >
              Reload Twiggy Genie
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
