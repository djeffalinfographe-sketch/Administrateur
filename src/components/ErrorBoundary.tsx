import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'Erreur inattendue' };
  }

  componentDidCatch(error: Error): void {
    console.error('ErrorBoundary caught:', error);
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    let display = this.state.message;
    try {
      const parsed = JSON.parse(this.state.message) as { error?: string; path?: string; operationType?: string };
      if (parsed.error) {
        display = `${parsed.error}${parsed.path ? ` (${parsed.operationType || 'op'} · ${parsed.path})` : ''}`;
      }
    } catch {
      // keep raw message
    }
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f6f7f8] p-6">
        <div className="max-w-lg w-full bg-white border border-slate-200 rounded-xl p-8 text-center">
          <div className="w-11 h-11 rounded-lg bg-red-50 text-red-700 flex items-center justify-center mx-auto mb-4">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <h1 className="text-lg font-semibold text-slate-900 mb-2">
            Une erreur applicative s'est produite
          </h1>
          <p className="text-xs font-mono text-slate-600 bg-slate-50 border border-slate-200 rounded-lg p-3 mb-6 break-words text-start">
            {display}
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#0e6b5e] rounded-lg hover:bg-[#0a544a] transition-colors"
          >
            <RotateCcw className="w-4 h-4" />
            Recharger l'application
          </button>
        </div>
      </div>
    );
  }
}
