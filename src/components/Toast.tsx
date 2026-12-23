'use client';

import { useEffect, useState } from 'react';
import { Icon } from './Icon';

export interface ToastMsg {
  id: number;
  message: string;
  action?: { label: string; run: () => void };
}

type Listener = (t: ToastMsg | null) => void;
const listeners = new Set<Listener>();
let seq = 0;

/** Shows a short message at the bottom of the screen, optionally with one action (e.g. "Anular"). */
export function showToast(message: string, action?: ToastMsg['action']) {
  const t = { id: ++seq, message, action };
  listeners.forEach((l) => l(t));
}

export function Toaster() {
  const [toast, setToast] = useState<ToastMsg | null>(null);

  useEffect(() => {
    const l: Listener = (t) => setToast(t);
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast((t) => (t?.id === toast.id ? null : t)), toast.action ? 6000 : 2500);
    return () => clearTimeout(timer);
  }, [toast]);

  if (!toast) return <div className="toast-region" aria-live="polite" />;
  return (
    <div className="toast-region" aria-live="polite">
      <div className="toast" key={toast.id}>
        <Icon name="check" size={16} />
        <span>{toast.message}</span>
        {toast.action && (
          <button
            onClick={() => {
              toast.action!.run();
              setToast(null);
            }}
          >
            {toast.action.label}
          </button>
        )}
      </div>
    </div>
  );
}
