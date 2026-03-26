using MediatR;

namespace SIM.Application.UseCases.Servers.Commands.DeleteServer;

public class DeleteServerCommand : IRequest<bool>
{
    public Guid Id { get; set; }
}