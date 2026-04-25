import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import { useToastStore } from '@/store/toastStore';

const CFG = {
  success: { color: '#34d399', bg: 'rgba(52,211,153,0.08)',  border: 'rgba(52,211,153,0.2)',  Icon: CheckCircle2 },
  error:   { color: '#f87171', bg: 'rgba(248,113,113,0.08)', border: 'rgba(248,113,113,0.2)', Icon: AlertCircle  },
  info:    { color: '#38bdf8', bg: 'rgba(56,189,248,0.08)',  border: 'rgba(56,189,248,0.2)',  Icon: Info         },
};

export default function Toaster() {
  const { toasts, remove } = useToastStore();
  if (toasts.length === 0) return null;

  return (
    <div style={{ position: 'fixed', bottom: 20, right: 20, zIndex: 9999, display: 'flex', flexDirection: 'column', gap: 8 }}>
      {toasts.map((t) => {
        const { color, border, Icon } = CFG[t.type];
        return (
          <div key={t.id} style={{
            background: 'var(--card)', border: `1px solid ${border}`, borderRadius: 10,
            padding: '10px 14px', display: 'flex', alignItems: 'flex-start', gap: 10,
            minWidth: 260, maxWidth: 400, boxShadow: '0 8px 24px rgba(0,0,0,0.18)',
            animation: 'fadeUp 0.2s ease',
          }}>
            <Icon size={14} color={color} style={{ flexShrink: 0, marginTop: 1 }} />
            <span style={{ fontSize: 12, fontFamily: 'ui-monospace,monospace', color: 'color-mix(in srgb, var(--foreground) 75%, transparent)', flex: 1, lineHeight: 1.5 }}>
              {t.message}
            </span>
            <button onClick={() => remove(t.id)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'color-mix(in srgb, var(--foreground) 25%, transparent)', padding: 0, flexShrink: 0 }}>
              <X size={12} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
