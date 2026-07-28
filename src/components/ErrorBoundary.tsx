import { Component, type ErrorInfo, type ReactNode } from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";

type Props = { children: ReactNode };
type State = { error: Error | null };

/**
 * Top-level error boundary — a render crash shows a friendly recovery screen
 * instead of a white page.
 */
export default class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("[ErrorBoundary]", error, info.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;

    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        <div className="max-w-md w-full text-center space-y-4">
          <div className="mx-auto h-12 w-12 rounded-xl bg-destructive/10 flex items-center justify-center">
            <AlertTriangle className="h-6 w-6 text-destructive" />
          </div>
          <h1 className="text-lg font-semibold text-foreground">Something went wrong</h1>
          <p className="text-sm text-muted-foreground">
            An unexpected error occurred. Your data is safe in this browser — reloading
            usually fixes it.
          </p>
          <pre className="text-left text-[11px] text-muted-foreground bg-secondary rounded-lg p-3 overflow-auto max-h-32">
            {this.state.error.message}
          </pre>
          <Button onClick={() => window.location.reload()} className="gap-2">
            <RotateCcw className="h-4 w-4" />
            Reload app
          </Button>
        </div>
      </div>
    );
  }
}
