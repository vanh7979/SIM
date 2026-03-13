using Common.Application.DTOs;
using MediatR;

namespace SIM.Application.UseCases.SystemServices.Queries.GetSystemServices;

public record GetSystemServicesQuery(Guid ServerId) : IRequest<List<SystemServiceDto>>;