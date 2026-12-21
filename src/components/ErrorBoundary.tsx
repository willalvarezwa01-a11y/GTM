import { Component, ErrorInfo, ReactNode } from 'react';
import { RotateCcw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public state: ErrorBoundaryState = { hasError: false, message: '' };

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Ocurrió un error inesperado al cargar el juego.',
    };
  }

  public componentDidCatch(error: Error, info: ErrorInfo) {
    void error;
    void info;
  }

  private handleReload = () => {
    this.setState({ hasError: false, message: '' });
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="fixed inset-0 flex flex-col items-center justify-center bg-[#0b1014] text-[#eef2f5] p-6 text-center">
          <p className="text-xs font-mono tracking-[0.22em] text-[#f5b841] mb-2">
            GT MADERA
          </p>
          <h1 className="font-display text-4xl font-extrabold mb-3">
            Algo salió mal
          </h1>
          <p className="text-sm text-[#eef2f5]/75 max-w-md mb-6">
            {this.state.message}
          </p>
          <button
            type="button"
            onClick={this.handleReload}
            className="flex items-center gap-2 bg-[#f5b841] hover:bg-[#ffca5c] text-[#0b1014] font-bold text-sm px-6 py-3 rounded-md cursor-pointer transition-colors"
          >
            <RotateCcw className="w-4 h-4" />
            Recargar juego
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
