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

// ── Container Reports ──────────────────────────────────────────────────────

export interface ContainerReportDto {
  containerName: string;
  serverId: string;
  serverName: string;
  avgCpu: number;
  maxCpu: number;
  avgMemory: number;
  maxMemory: number;
  avgMemoryMb: number;
  maxMemoryMb: number;
  dataPoints: number;
}

export interface ContainerTimeSeriesDto {
  timestamp: string;
  cpuPercent: number;
  memoryPercent: number;
  memoryUsedMb: number;
}

export interface ContainerReportResponse {
  summary: ContainerReportDto[];
  timeSeries: ContainerTimeSeriesDto[];
}

// ── GPU Reports ───────────────────────────────────────────────────────────

export interface GpuCardDto {
  gpuIndex: number;
  gpuName: string;
  utilizationPercent: number;
  memoryTotalMb: number;
  memoryUsedMb: number;
  temperatureCelsius: number;
  powerDrawWatts: number;
  powerLimitWatts: number;
  fanSpeedPercent: number;
}

export interface GpuContainerUsageDto {
  containerName: string;
  avgGpuMemoryMb: number;
  maxGpuMemoryMb: number;
  dataPoints: number;
}

export interface GpuReportResponse {
  containerUsage: GpuContainerUsageDto[];
  hasGpuData: boolean;
}

export interface GpuContainerRealtimeDto {
  containerName: string;
  gpuMemoryUsedMb: number;
}

export interface GpuRealtimeResponse {
  gpuCards: GpuCardDto[];
  containerUsage: GpuContainerRealtimeDto[];
  hasGpu: boolean;
}

export interface GpuDailyDataPointDto {
  date: string;
  containerName: string;
  avgGpuMemoryMb: number;
  maxGpuMemoryMb: number;
}

export interface GpuDailyReportResponse {
  dataPoints: GpuDailyDataPointDto[];
  containers: string[];
}

export interface GpuAvailabilityResponse {
  hasGpu: boolean;
}
