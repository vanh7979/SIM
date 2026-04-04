using Common.Application.DTOs.Docker;
using Common.Application.Interfaces;
using MediatR;
using Microsoft.EntityFrameworkCore;
using SIM.Domain.Entities;
using SIM.Domain.Exceptions;

namespace SIM.Application.UseCases.Docker.Compose.Queries.GetDeployHistory;

public class GetDeployHistoryQueryHandler : IRequestHandler<GetDeployHistoryQuery, List<DeployHistoryDto>>
{
    private readonly IReadRepository<Server>        _serverRepo;
    private readonly IReadRepository<DeployHistory> _historyRepo;

    public GetDeployHistoryQueryHandler(
        IReadRepository<Server>        serverRepo,
        IReadRepository<DeployHistory> historyRepo)
    {
        _serverRepo  = serverRepo;
        _historyRepo = historyRepo;
    }

    public async Task<List<DeployHistoryDto>> Handle(GetDeployHistoryQuery request, CancellationToken ct)
    {
        var serverExists = await _serverRepo.Query()
            .AnyAsync(s => s.Id == request.ServerId && s.IsActive, ct);

        if (!serverExists)
            throw new NotFoundException(nameof(Server), request.ServerId);

        return await _historyRepo.SelectAsync<DeployHistoryDto>(
            q => q.Where(h => h.ServerId == request.ServerId)
                  .OrderByDescending(h => h.ExecutedAt)
                  .Select(h => new DeployHistoryDto
                  {
                      Id          = h.Id,
                      ServerId    = h.ServerId,
                      FilePath    = h.FilePath,
                      ServiceName = h.ServiceName,
                      ImageName   = h.ImageName,
                      ExecutedBy  = h.ExecutedBy,
                      ExecutedAt  = h.ExecutedAt,
                      Success     = h.Success,
                      ExitCode    = h.ExitCode,
                      Stdout      = h.Stdout,
                      Stderr      = h.Stderr,
                  }),
            ct);
    }
}
