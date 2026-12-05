import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { getFriendlyErrorMessage } from '../utils/validation';
import { FooterCopyright } from './FooterCopyright';

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  override componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('Application ErrorBoundary caught error:', error, info);
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null });
    window.location.reload();
  };

  override render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-slate-50 flex flex-col">
          <div className="flex-1 flex items-center justify-center p-6">
            <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl shadow-sm p-6">
              <div className="flex items-center gap-3 text-red-600 mb-3">
                <AlertTriangle className="w-5 h-5 shrink-0" />
                <h1 className="text-lg font-semibold text-slate-900">
                  Something went wrong
                </h1>
              </div>
              <p className="text-sm text-slate-600 leading-relaxed mb-5">
                {getFriendlyErrorMessage(this.state.error)}
              </p>
              <button
                type="button"
                onClick={this.handleReset}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition-colors cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
                Reload Application
              </button>
            </div>
          </div>
          <FooterCopyright variant="plain" />
        </div>
      );
    }

    return this.props.children;
  }
}
