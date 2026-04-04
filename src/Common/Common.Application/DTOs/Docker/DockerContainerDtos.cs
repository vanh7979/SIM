namespace Common.Application.DTOs.Docker;

public class DockerContainerInspectDto
{
    public string Id { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string Image { get; set; } = string.Empty;
    public ContainerStateDto State { get; set; } = new();
    public List<string> Env { get; set; } = [];
    public List<ContainerPortDto> Ports { get; set; } = [];
    public List<ContainerMountDto> Mounts { get; set; } = [];
    public RestartPolicyDto RestartPolicy { get; set; } = new();
    public string NetworkMode { get; set; } = string.Empty;
    public List<string> Networks { get; set; } = [];
}

public class ContainerStateDto
{
    public string Status { get; set; } = string.Empty;
    public bool Running { get; set; }
    public bool Paused { get; set; }
    public bool Restarting { get; set; }
    public int ExitCode { get; set; }
    public string StartedAt { get; set; } = string.Empty;
    public string FinishedAt { get; set; } = string.Empty;
}

public class ContainerPortDto
{
    public string ContainerPort { get; set; } = string.Empty;
    public string HostIp { get; set; } = string.Empty;
    public string HostPort { get; set; } = string.Empty;
}

public class ContainerMountDto
{
    public string Type { get; set; } = string.Empty;
    public string Source { get; set; } = string.Empty;
    public string Destination { get; set; } = string.Empty;
    public string Mode { get; set; } = string.Empty;
    public bool Rw { get; set; }
}

public class RestartPolicyDto
{
    public string Name { get; set; } = string.Empty;
    public int MaximumRetryCount { get; set; }
}

public class DockerContainerStatsDto
{
    public string ContainerId { get; set; } = string.Empty;
    public string ContainerName { get; set; } = string.Empty;
    public double CpuPercent { get; set; }
    public double MemoryUsageMb { get; set; }
    public double MemoryLimitMb { get; set; }
    public double MemoryPercent { get; set; }
}

public class DockerRedeployResultDto
{
    public string ContainerId { get; set; } = string.Empty;
    public string ContainerName { get; set; } = string.Empty;
    public string Image { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public DockerPulledImageDto ImagePulled { get; set; } = new();
}