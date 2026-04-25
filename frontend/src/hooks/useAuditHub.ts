import { useState, useEffect } from 'react';
import { createAuditHubConnection, AuditHubEvents } from '@/api/signalr';
import { useAuthStore } from '@/store/authStore';
import type { AuditLogDto } from '@/api/auditLogs';

export type HubStatus = 'connecting' | 'connected' | 'disconnected' | 'error';

export interface UseAuditHubReturn {
  newLogs:   AuditLogDto[];
  hubStatus: HubStatus;
  clearNew:  () => void;
}

export function useAuditHub(): UseAuditHubReturn {
  const token = useAuthStore(s => s.token) ?? '';
  const [newLogs,   setNewLogs]   = useState<AuditLogDto[]>([]);
  const [hubStatus, setHubStatus] = useState<HubStatus>('connecting');

  useEffect(() => {
    if (!token) { setHubStatus('error'); return; }

    let mounted = true;
    const conn  = createAuditHubConnection(token);

    conn.on(AuditHubEvents.ReceiveAuditLog, (log: AuditLogDto) => {
      if (!mounted) return;
      setNewLogs(prev => [log, ...prev].slice(0, 200)); // cap buffer
    });

    conn.onreconnecting(() => { if (mounted) setHubStatus('connecting'); });
    conn.onreconnected(()   => { if (mounted) setHubStatus('connected');  });
    conn.onclose(()         => { if (mounted) setHubStatus('disconnected'); });

    conn.start()
      .then(() => { if (mounted) setHubStatus('connected'); })
      .catch(() => { if (mounted) setHubStatus('error');    });

    return () => {
      mounted = false;
      conn.stop().catch(() => {});
    };
  }, [token]);

  return { newLogs, hubStatus, clearNew: () => setNewLogs([]) };
}
