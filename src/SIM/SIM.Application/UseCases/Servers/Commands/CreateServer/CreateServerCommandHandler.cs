using Common.Application.Interfaces;
using MediatR;
using SIM.Domain.Entities;

namespace SIM.Application.UseCases.Servers.Commands.CreateServer;

public class CreateServerCommandHandler : IRequestHandler<CreateServerCommand, Guid>
{
    private readonly IWriteRepository<Server> _serverRepo;

    public CreateServerCommandHandler(IWriteRepository<Server> serverRepo)
    {
        _serverRepo = serverRepo;
    }

    public async Task<Guid> Handle(CreateServerCommand request, CancellationToken ct)
    {
        Guid customGuid = Guid.NewGuid(); // Dự phòng mặc định nếu IP sai format

        string? ipSuffix = request.IpAddress.Split('.').LastOrDefault()?.Trim();

        if (!string.IsNullOrEmpty(ipSuffix) && int.TryParse(ipSuffix, out _))
        {
            string hexString = ipSuffix.PadLeft(32, '0');
            
            if (Guid.TryParse(hexString, out var parsedGuid))
            {
                customGuid = parsedGuid;
            }
        }

        var newServer = new Server
        {
            Id = customGuid,
            Name = request.Name,
            IpAddress = request.IpAddress,
            Role = request.Role,
            JobName = request.JobName,
            IsActive = true,
            AgentUrl = $"http://{request.IpAddress}:{request.AgentPort}"
        };

        await _serverRepo.AddAsync(newServer, ct);

        return newServer.Id;
    }
}