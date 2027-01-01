import { useEffect } from 'react';
import { CheckCircle2, Info, X } from 'lucide-react';

export interface ToastMessage {
  id: string;
  message: string;
  tone?: 'success' | 'info';
}

interface ToastProps {
  toast: ToastMessage | null;
  onDismiss: () => void;
}

export function Toast({ toast, onDismiss }: ToastProps) {
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(onDismiss, 3800);
    return () => clearTimeout(t);
  }, [toast, onDismiss]);

  if (!toast) return null;

  return (
    <div
      className="fixed bottom-5 right-5 z-50 max-w-sm w-[calc(100vw-2.5rem)]"
      role="status"
      aria-live="polite"
    >
      <div className="flex items-center gap-3 px-4 py-3 bg-slate-900 text-white rounded-lg shadow-lg border border-slate-800">
        {toast.tone === 'info' ? (
          <Info className="h-4 w-4 text-blue-300 shrink-0" />
        ) : (
          <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
        )}
        <p className="text-sm leading-snug flex-1">{toast.message}</p>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss message"
          className="p-1 text-slate-400 hover:text-white rounded"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
