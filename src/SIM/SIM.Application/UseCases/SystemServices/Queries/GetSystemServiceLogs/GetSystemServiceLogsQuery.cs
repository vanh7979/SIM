using MediatR;

namespace SIM.Application.UseCases.SystemServices.Queries.GetSystemServiceLogs;

public record GetSystemServiceLogsQuery(Guid ServerId, string ServiceName, int Tail) : IRequest<string>;