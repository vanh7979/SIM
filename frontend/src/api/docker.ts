import api from './axiosInstance';

// ── Types ──────────────────────────────────────────────────────────────────

export interface DockerImage {
  id: string;
  fullId: string;
  tags: string[];
  size: number;
  created: string;
}

export interface PulledImage {
  id: string;
  tags: string[];
  size: number;
}

export interface DockerVolume {
  name: string;
  driver: string;
  mountpoint: string;
  created?: string;
  scope?: string;
}

export interface DockerNetwork {
  id: string;
  name: string;
  driver: string;
  scope?: string;
  internal: boolean;
  created?: string;
}

export interface ComposeResult {
  success: boolean;
  exitCode: number;
  stdout: string;
  stderr: string;
  commandExecuted: string;
}

export interface DeployHistory {
  id: string;
  serverId: string;
  filePath: string;
  imageName?: string | null;
  serviceName?: string;
  executedBy: string;
  executedAt: string;
  success: boolean;
  exitCode: number;
  stdout?: string;
  stderr?: string;
}

// ── Images ─────────────────────────────────────────────────────────────────

export const getImages = (serverId: string) =>
  api.get<DockerImage[]>('/docker/images', { params: { serverId } }).then(r => r.data);

export const pullImage = (serverId: string, imageName: string) =>
  api.post<PulledImage>('/docker/images/pull', { serverId, imageName }).then(r => r.data);

export const deleteImage = (serverId: string, imageId: string, force = false) =>
  api.delete<{ message: string }>(`/docker/images/${imageId}`, { params: { serverId, force } }).then(r => r.data);

// ── Volumes ────────────────────────────────────────────────────────────────

export const getVolumes = (serverId: string) =>
  api.get<DockerVolume[]>('/docker/volumes', { params: { serverId } }).then(r => r.data);

export const createVolume = (serverId: string, name: string) =>
  api.post<DockerVolume>('/docker/volumes', { serverId, name }).then(r => r.data);

export const deleteVolume = (serverId: string, name: string) =>
  api.delete<{ message: string }>(`/docker/volumes/${encodeURIComponent(name)}`, { params: { serverId } }).then(r => r.data);

// ── Networks ───────────────────────────────────────────────────────────────

export const getNetworks = (serverId: string) =>
  api.get<DockerNetwork[]>('/docker/networks', { params: { serverId } }).then(r => r.data);

export const createNetwork = (serverId: string, name: string, driver: string) =>
  api.post<DockerNetwork>('/docker/networks', { serverId, name, driver }).then(r => r.data);

export const deleteNetwork = (serverId: string, networkId: string) =>
  api.delete<{ message: string }>(`/docker/networks/${networkId}`, { params: { serverId } }).then(r => r.data);

// ── Compose ────────────────────────────────────────────────────────────────

export const getComposeServices = (serverId: string, filePath: string) =>
  api.get<string[]>('/docker/compose/services', { params: { serverId, filePath } }).then(r => r.data);

export const runCompose = (serverId: string, filePath: string, serviceName?: string) =>
  api.post<ComposeResult>('/docker/compose/run', { serverId, filePath, serviceName }).then(r => r.data);

export const getDeployHistory = (serverId: string) =>
  api.get<DeployHistory[]>('/docker/compose/history', { params: { serverId } }).then(r => r.data);
