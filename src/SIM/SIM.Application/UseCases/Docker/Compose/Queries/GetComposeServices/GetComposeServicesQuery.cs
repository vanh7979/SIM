using MediatR;

namespace SIM.Application.UseCases.Docker.Compose.Queries.GetComposeServices;

public class GetComposeServicesQuery : IRequest<List<string>>
{
    public Guid ServerId { get; set; }
    public string FilePath { get; set; } = string.Empty;
}
