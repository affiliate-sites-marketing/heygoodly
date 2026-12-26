'use client';

import { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, X } from 'lucide-react';

export interface GlobalToastPayload {
  type: 'ok' | 'err';
  text: string;
}

interface ToastItem extends GlobalToastPayload {
  id: number;
}

export default function AdminGlobalToastHost() {
  const [items, setItems] = useState<ToastItem[]>([]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    let seq = 1;
    let lastText = '';
    let lastAt = 0;

    const onToast = (ev: Event) => {
      const detail = (ev as CustomEvent<GlobalToastPayload>).detail;
      if (!detail || !detail.text) return;
      const now = Date.now();
      if (detail.text === lastText && now - lastAt < 500) return;
      lastText = detail.text;
      lastAt = now;

      const id = seq++;
      const duration = detail.type === 'err' ? 4800 : 2400;
      setItems((prev) => [...prev.slice(-2), { id, type: detail.type, text: detail.text }]);
      setTimeout(() => {
        setItems((prev) => prev.filter((x) => x.id !== id));
      }, duration);
    };

    window.addEventListener('admin:action-toast', onToast);
    return () => window.removeEventListener('admin:action-toast', onToast);
  }, []);

  if (items.length === 0) return null;

  return (
    <div className="fixed top-4 right-4 z-[9999] flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)] pointer-events-none">
      {items.map((t) => (
        <div
          key={t.id}
          className={`pointer-events-auto flex items-start gap-2.5 px-3.5 py-2.5 rounded-xl shadow-xl border text-xs font-bold backdrop-blur-md transition-all ${
            t.type === 'ok'
              ? 'bg-emerald-600/95 border-emerald-400/50 text-white'
              : 'bg-rose-600/95 border-rose-400/50 text-white'
          }`}
        >
          {t.type === 'ok' ? (
            <CheckCircle2 size={16} className="shrink-0 mt-0.5 text-emerald-100" />
          ) : (
            <AlertTriangle size={16} className="shrink-0 mt-0.5 text-rose-100" />
          )}
          <div className="flex-1 leading-snug whitespace-pre-line">{t.text}</div>
          <button
            type="button"
            onClick={() => setItems((prev) => prev.filter((x) => x.id !== t.id))}
            className="p-0.5 opacity-80 hover:opacity-100 cursor-pointer shrink-0"
            aria-label="Close notification"
          >
            <X size={14} />
          </button>
        </div>
      ))}
    </div>
  );
}
