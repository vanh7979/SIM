using Common.Application.DTOs;
using MediatR;

namespace SIM.Application.UseCases.SystemServices.Queries.GetSystemServices;

public class GetSystemServicesQuery : IRequest<List<SystemServiceDto>>
{
    public Guid ServerId { get; set; }
}
