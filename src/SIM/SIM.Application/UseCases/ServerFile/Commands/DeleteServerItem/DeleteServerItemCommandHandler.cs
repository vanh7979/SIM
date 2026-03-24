using Common.Application.Interfaces;
using MediatR;
using Microsoft.EntityFrameworkCore;
using SIM.Domain.Entities;
using SIM.Domain.Exceptions;

namespace SIM.Application.UseCases.ServerFile.Commands.DeleteServerItem;

public class DeleteServerItemCommandHandler : IRequestHandler<DeleteServerItemCommand, bool>
{
    private readonly IFileAgentClient _fileClient;
    private readonly IReadRepository<Server> _serverRepo;

    public DeleteServerItemCommandHandler(IFileAgentClient fileClient, IReadRepository<Server> serverRepo)
    {
        _fileClient = fileClient;
        _serverRepo = serverRepo;
    }

    public async Task<bool> Handle(DeleteServerItemCommand request, CancellationToken ct)
    {
        var agentUrl = await _serverRepo.Query()
            .Where(s => s.Id == request.ServerId && s.IsActive)
            .Select(s => s.AgentUrl)
            .FirstOrDefaultAsync(ct)
            ?? throw new NotFoundException(nameof(Server), request.ServerId);

        return await _fileClient.DeleteItemAsync(agentUrl, request.Path, ct);
    }
}
