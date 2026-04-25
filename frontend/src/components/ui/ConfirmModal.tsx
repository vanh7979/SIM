import { RefreshCw, AlertTriangle } from 'lucide-react';

interface Props {
  title: string;
  message: React.ReactNode;
  confirmLabel?: string;
  danger?: boolean;
  isLoading?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

export default function ConfirmModal({
  title,
  message,
  confirmLabel = 'Confirm',
  danger = false,
  isLoading = false,
  onConfirm,
  onClose,
}: Props) {
  const accent = danger ? '#f87171' : '#00ffb2';
  const accentAlpha = danger ? 'rgba(248,113,113,' : 'rgba(0,255,178,';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div
        className="w-full mx-4 overflow-hidden shadow-2xl"
        style={{
          background: 'var(--card)',
          border: `1px solid ${accentAlpha}0.18)`,
          borderRadius: 16,
          maxWidth: 360,
        }}
      >
        <div style={{ height: 2, background: `linear-gradient(90deg, transparent, ${accentAlpha}0.4), transparent)` }} />

        <div style={{ padding: 24 }}>
          <div className="flex items-center gap-3 mb-4">
            <div style={{
              width: 36, height: 36, borderRadius: '50%', flexShrink: 0,
              background: `${accentAlpha}0.1)`, border: `1px solid ${accentAlpha}0.2)`,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}>
              <AlertTriangle size={14} color={accent} />
            </div>
            <div>
              <p className="text-sm font-mono font-semibold text-foreground/85">
                {title}
              </p>
              <p className="text-xs font-mono text-foreground/30 mt-0.5">
                This action requires confirmation.
              </p>
            </div>
          </div>

          <div className="text-sm font-mono mb-6 text-foreground/50">
            {message}
          </div>

          <div className="flex gap-2 justify-end">
            <button
              type="button"
              onClick={onClose}
              disabled={isLoading}
              className="px-4 py-2 rounded-lg text-sm font-mono transition-colors disabled:opacity-40 text-foreground/35"
              style={{ border: '1px solid var(--border)', background: 'transparent' }}
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={onConfirm}
              disabled={isLoading}
              className="px-4 py-2 rounded-lg text-sm font-mono transition-colors disabled:opacity-50 flex items-center gap-1.5"
              style={{ color: accent, background: `${accentAlpha}0.1)`, border: `1px solid ${accentAlpha}0.22)` }}
            >
              {isLoading
                ? <><RefreshCw size={12} className="animate-spin" /> Processing...</>
                : confirmLabel
              }
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
