import { Component, createContext, useContext, useLayoutEffect, useMemo, useRef, type ReactNode } from 'react';

type ChunkLoadScope = Map<string, ChunkLoadScope>;
interface ChunkFailureScope {
  loadScope: ChunkLoadScope;
  reportFailure: () => void;
}

const ChunkFailureContext = createContext<ChunkFailureScope | null>(null);

export function useChunkFailureScope() {
  return useContext(ChunkFailureContext);
}

function ChunkFailureProvider({ resetKey, reportFailure, children }: {
  resetKey: string;
  reportFailure: () => void;
  children: ReactNode;
}) {
  const parent = useChunkFailureScope()?.loadScope;
  // An outer Suspense may restart the render before this nested provider can commit.
  const scope = useMemo(() => {
    const loadScope = parent?.get(resetKey) ?? new Map<string, ChunkLoadScope>();
    parent?.set(resetKey, loadScope);
    return { loadScope, reportFailure };
  }, [parent, reportFailure, resetKey]);
  useLayoutEffect(() => {
    parent?.set(resetKey, scope.loadScope);
    return () => {
      if (parent?.get(resetKey) === scope.loadScope) parent.delete(resetKey);
    };
  }, [parent, resetKey, scope]);
  return <ChunkFailureContext.Provider value={scope}>{children}</ChunkFailureContext.Provider>;
}

// Expected import failures can show the boundary's fallback without a React render error.
export function ChunkLoadFailure({ error }: { error: unknown }) {
  const scope = useChunkFailureScope();
  useLayoutEffect(() => {
    scope?.reportFailure();
  }, [scope]);
  if (!scope) throw error;
  return null;
}

interface ChunkErrorBoundaryProps {
  resetKey: string;
  label: string;
  className?: string;
  dialog?: { open: boolean; onDismiss: () => void };
  children: ReactNode;
}

interface ChunkErrorBoundaryState {
  resetKey: string;
  failed: boolean;
}

function ChunkErrorDialog({ children, onDismiss }: { children: ReactNode; onDismiss: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={dialogRef}
      className="modal-backdrop"
      data-state="open"
      aria-label="加载失败"
      onCancel={(event) => { event.preventDefault(); onDismiss(); }}
    >
      <div className="modal-panel">
        {children}
      </div>
    </dialog>
  );
}

export class ChunkErrorBoundary extends Component<ChunkErrorBoundaryProps, ChunkErrorBoundaryState> {
  state = { resetKey: this.props.resetKey, failed: false };

  static getDerivedStateFromError(): Partial<ChunkErrorBoundaryState> {
    return { failed: true };
  }

  static getDerivedStateFromProps({ resetKey }: ChunkErrorBoundaryProps, state: ChunkErrorBoundaryState) {
    return resetKey === state.resetKey ? null : { resetKey, failed: false };
  }

  private reportFailure = () => this.setState({ failed: true });
  private retry = () => this.setState({ failed: false });

  render() {
    const { children, className, label, dialog, resetKey } = this.props;
    if (!this.state.failed) {
      return (
        <ChunkFailureProvider resetKey={resetKey} reportFailure={this.reportFailure}>
          {children}
        </ChunkFailureProvider>
      );
    }
    if (dialog && !dialog.open) return null;

    const notice = (
      <div className={className}>
        <p role="alert" style={{ color: 'var(--muted)' }}>{label}暂时加载失败。</p>
        <div className="chunk-error-actions">
          <button type="button" className="btn-secondary" onClick={this.retry}>重试加载</button>
          <button type="button" className="btn-ghost" onClick={() => window.location.reload()}>刷新页面</button>
          {dialog && <button type="button" className="btn-ghost" onClick={dialog.onDismiss}>关闭</button>}
        </div>
      </div>
    );
    return dialog ? <ChunkErrorDialog onDismiss={dialog.onDismiss}>{notice}</ChunkErrorDialog> : notice;
  }
}
