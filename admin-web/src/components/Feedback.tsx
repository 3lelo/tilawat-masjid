'use client';

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { CheckCircle2, AlertCircle, Info, Trash2, AlertTriangle } from 'lucide-react';

/* ───────── Toasts (replace window.alert) ───────── */

type ToastKind = 'success' | 'info' | 'error';
interface ToastState { id: number; message: string; kind: ToastKind }

/* ───────── Confirm (replace window.confirm) ───────── */

interface ConfirmOptions {
  title: string;
  message?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
}

interface FeedbackContextType {
  toast: (message: string, kind?: ToastKind) => void;
  confirm: (opts: ConfirmOptions) => Promise<boolean>;
}

const FeedbackContext = createContext<FeedbackContextType | null>(null);

export function FeedbackProvider({ children }: { children: React.ReactNode }) {
  const [toastState, setToastState] = useState<ToastState | null>(null);
  const [confirmState, setConfirmState] = useState<(ConfirmOptions & { resolve: (v: boolean) => void }) | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const confirmBtn = useRef<HTMLButtonElement | null>(null);

  const toast = useCallback((message: string, kind: ToastKind = 'success') => {
    if (timer.current) clearTimeout(timer.current);
    setToastState({ id: Date.now(), message, kind });
    timer.current = setTimeout(() => setToastState(null), kind === 'error' ? 6000 : 3200);
  }, []);

  const confirm = useCallback(
    (opts: ConfirmOptions) => new Promise<boolean>((resolve) => setConfirmState({ ...opts, resolve })),
    []
  );

  const close = (value: boolean) => {
    confirmState?.resolve(value);
    setConfirmState(null);
  };

  useEffect(() => {
    if (!confirmState) return;
    confirmBtn.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [confirmState]);

  const ToastIcon = toastState?.kind === 'error' ? AlertCircle : toastState?.kind === 'info' ? Info : CheckCircle2;

  return (
    <FeedbackContext.Provider value={{ toast, confirm }}>
      {children}

      {confirmState && (
        <div className="scrim" onMouseDown={(e) => e.target === e.currentTarget && close(false)}>
          <div className="dialog" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title">
            <div className="icon-chip" style={confirmState.destructive ? { background: 'var(--danger-soft)', color: 'var(--danger-text)' } : undefined}>
              {confirmState.destructive ? <Trash2 size={18} /> : <AlertTriangle size={18} />}
            </div>
            <h2 id="confirm-title" className="t-section">{confirmState.title}</h2>
            {confirmState.message && <p className="muted" style={{ fontSize: 14 }}>{confirmState.message}</p>}
            <div className="dialog-actions">
              <button className="btn btn-secondary" onClick={() => close(false)}>
                {confirmState.cancelLabel ?? 'إلغاء'}
              </button>
              <button
                ref={confirmBtn}
                className={`btn ${confirmState.destructive ? 'btn-danger' : 'btn-primary'}`}
                onClick={() => close(true)}
              >
                {confirmState.confirmLabel ?? 'تأكيد'}
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="toast-wrap" aria-live="polite">
        {toastState && (
          <div key={toastState.id} className={`toast ${toastState.kind === 'error' ? 'error' : ''}`} role={toastState.kind === 'error' ? 'alert' : 'status'}>
            <span className="toast-icon"><ToastIcon size={20} /></span>
            <span style={{ flex: 1 }}>{toastState.message}</span>
          </div>
        )}
      </div>
    </FeedbackContext.Provider>
  );
}

export function useFeedback(): FeedbackContextType {
  const ctx = useContext(FeedbackContext);
  if (!ctx) throw new Error('useFeedback must be used within FeedbackProvider');
  return ctx;
}
