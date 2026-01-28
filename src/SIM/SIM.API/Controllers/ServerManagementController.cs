using MediatR;
using Microsoft.AspNetCore.Mvc;
using SIM.Application.UseCases.ManagementAgentClient.Queries.GetServerProcesses;

namespace SIM.API.Controllers;

[ApiController]
[Route("api/servers")]
public class ServerManagementController : ControllerBase
{
    private readonly ISender _sender;

    public ServerManagementController(ISender mediator)
    {
        _sender = mediator;
    }

    [HttpGet("{id}/processes")]
    public async Task<IActionResult> GetProcesses(Guid id)
    {
        var result = await _sender.Send(
            new GetServerProcessesQuery(id)
        );

        return Ok(result);
    }
}