using Common.Application.DTOs.Docker;
using MediatR;

namespace SIM.Application.UseCases.Docker.Compose.Commands.RunCompose;

public class RunComposeCommand : IRequest<DockerComposeResultDto>
{
    public Guid ServerId { get; set; }
    public string FilePath { get; set; } = string.Empty;
    public string? ServiceName { get; set; }
}
