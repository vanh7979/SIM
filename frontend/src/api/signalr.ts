import {
  HubConnectionBuilder,
  HubConnection,
  LogLevel,
} from '@microsoft/signalr';

const BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8081';

const RECONNECT_DELAYS = [0, 2000, 5000, 10000];

/* ── Event / method name constants ───────────────────────────────────────── */
export const AuditHubEvents = {
  ReceiveAuditLog: 'ReceiveAuditLog',
} as const;

/* ── Hub: /hubs/audit  (Admin only) ─────────────────────────────────────── */
export function createAuditHubConnection(token: string): HubConnection {
  return new HubConnectionBuilder()
    .withUrl(`${BASE_URL}/hubs/audit`, {
      accessTokenFactory: () => token,
    })
    .withAutomaticReconnect(RECONNECT_DELAYS)
    .configureLogging(LogLevel.Warning)
    .build();
}

/* ── Hub: /hubs/compose ──────────────────────────────────────────────────── */
export const ComposeHubEvents = {
  ReceiveComposeOutput:     'ReceiveComposeOutput',
  ReceiveComposeDone:       'ReceiveComposeDone',
  ReceiveComposeError:      'ReceiveComposeError',
  ReceiveComposeSelfDeploy: 'ReceiveComposeSelfDeploy',
} as const;

export const ComposeHubMethods = {
  StartCompose: 'StartCompose',
} as const;

export function createComposeHubConnection(token: string): HubConnection {
  return new HubConnectionBuilder()
    .withUrl(`${BASE_URL}/hubs/compose`, {
      accessTokenFactory: () => token,
    })
    .withAutomaticReconnect(RECONNECT_DELAYS)
    .configureLogging(LogLevel.Warning)
    .build();
}
