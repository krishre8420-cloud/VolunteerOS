import { useEffect, useRef } from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

export interface ToastMessage {
  id: string;
  message: string;
  tone?: 'success' | 'info' | 'error';
}

interface ToastProps {
  toast: ToastMessage | null;
  onDismiss: () => void;
}

export function Toast({ toast, onDismiss }: ToastProps) {
  const onDismissRef = useRef(onDismiss);
  onDismissRef.current = onDismiss;

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => onDismissRef.current(), 3800);
    return () => clearTimeout(t);
  }, [toast?.id]);

  if (!toast) return null;

  return (
    <div
      className="fixed bottom-5 right-5 z-50 max-w-sm w-[calc(100vw-2.5rem)]"
      role={toast.tone === 'error' ? 'alert' : 'status'}
      aria-live={toast.tone === 'error' ? 'assertive' : 'polite'}
    >
      <div
        className={`flex items-center gap-3 px-4 py-3 text-white rounded-lg shadow-lg border ${
          toast.tone === 'error'
            ? 'bg-red-900 border-red-800'
            : 'bg-slate-900 border-slate-800'
        }`}
      >
        {toast.tone === 'error' ? (
          <AlertCircle className="h-4 w-4 text-red-300 shrink-0" />
        ) : toast.tone === 'info' ? (
          <Info className="h-4 w-4 text-blue-300 shrink-0" />
        ) : (
          <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
        )}
        <p className="text-sm leading-snug flex-1">{toast.message}</p>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss message"
          className="p-1 text-slate-300 hover:text-white rounded"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
