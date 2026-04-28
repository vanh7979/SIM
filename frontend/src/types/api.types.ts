export interface ApiMessageResponse {
  message: string;
}

export interface ContainerActionParams {
  serverId: string;
  containerId: string;
}

export interface ContainerLogsParams extends ContainerActionParams {
  tail?: number;
}

export interface ContainerDto {
  id: string;
  name: string;
  status: string;
  image?: string;
  cpuPercent?: number;
  memoryPercent?: number;
  memoryUsedMb?: number;
  memoryLimitMb?: number;
}

export interface ContainerInspect {
  id: string;
  name: string;
  image: string;
  state: {
    status: string;
    running: boolean;
    paused: boolean;
    restarting: boolean;
    exitCode: number;
    startedAt: string;
    finishedAt: string;
  };
  env: string[];
  ports: { containerPort: number; hostIp: string; hostPort: number }[];
  mounts: { type: string; source: string; destination: string; mode: string; rw: boolean }[];
  restartPolicy: { name: string; maximumRetryCount: number };
  networkMode: string;
  networks: string[];
}

export interface ContainerStats {
  containerId: string;
  containerName: string;
  cpuPercent: number;
  memoryUsageMb: number;
  memoryLimitMb: number;
  memoryPercent: number;
}

export interface RedeployResult {
  containerId: string;
  containerName: string;
  image: string;
  status: string;
  imagePulled: { id: string; tags: string[]; size: number };
}

export interface RedeployJobAccepted {
  jobId: string;
}

export type JobStatus = 'pending' | 'running' | 'done' | 'failed';

export interface JobResponse {
  status: JobStatus;
  data: Record<string, unknown> | null;
  error: string | null;
}
