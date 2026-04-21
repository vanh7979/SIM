using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SIM.API.Filters;
using SIM.Application.Interfaces;
using SIM.Application.UseCases.Docker.Compose.Queries.GetComposeServices;
using SIM.Application.UseCases.Docker.Compose.Queries.GetDeployHistory;
using SIM.Application.UseCases.Docker.Containers.Commands.DeleteContainer;
using SIM.Application.UseCases.Docker.Containers.Commands.RedeployContainer;
using SIM.Application.UseCases.Docker.Containers.Queries.GetContainerStats;
using SIM.Application.UseCases.Docker.Containers.Queries.InspectContainer;
using SIM.Application.UseCases.Docker.Images.Commands.DeleteDockerImage;
using SIM.Application.UseCases.Docker.Images.Commands.PullDockerImage;
using SIM.Application.UseCases.Docker.Images.Queries.GetDockerImages;
using SIM.Application.UseCases.Docker.Networks.Commands.CreateDockerNetwork;
using SIM.Application.UseCases.Docker.Networks.Commands.DeleteDockerNetwork;
using SIM.Application.UseCases.Docker.Networks.Queries.GetDockerNetworks;
using SIM.Application.UseCases.Docker.Volumes.Commands.CreateDockerVolume;
using SIM.Application.UseCases.Docker.Volumes.Commands.DeleteDockerVolume;
using SIM.Application.UseCases.Docker.Volumes.Queries.GetDockerVolumes;

namespace SIM.API.Controllers;

[Route("docker")]
[ApiController]
[Authorize]
[RequireServerAccess]
public class DockerController : ControllerBase
{
    private readonly ISender   _sender;
    private readonly IJobStore _jobStore;

    public DockerController(ISender sender, IJobStore jobStore)
    {
        _sender   = sender;
        _jobStore = jobStore;
    }

    // ── Images ───────────────────────────────────────────────────────────────

    [HttpGet("images")]
    public async Task<IActionResult> GetImages([FromQuery] Guid serverId, CancellationToken ct)
    {
        var result = await _sender.Send(new GetDockerImagesQuery { ServerId = serverId }, ct);
        return Ok(result);
    }

    [HttpPost("images/pull")]
    public async Task<IActionResult> PullImage([FromBody] PullDockerImageCommand command, CancellationToken ct)
    {
        var result = await _sender.Send(command, ct);
        return Ok(result);
    }

    [HttpDelete("images/{imageId}")]
    public async Task<IActionResult> DeleteImage(
        string imageId,
        [FromQuery] Guid serverId,
        [FromQuery] bool force = false,
        CancellationToken ct = default)
    {
        var message = await _sender.Send(new DeleteDockerImageCommand
        {
            ServerId = serverId,
            ImageId  = imageId,
            Force    = force,
        }, ct);
        return Ok(new { message });
    }

    // ── Containers ────────────────────────────────────────────────────────────

    [HttpGet("containers/inspect")]
    public async Task<IActionResult> InspectContainer(
        [FromQuery] Guid serverId,
        [FromQuery] string containerId,
        CancellationToken ct)
    {
        var result = await _sender.Send(new InspectContainerQuery
        {
            ServerId    = serverId,
            ContainerId = containerId,
        }, ct);
        return Ok(result);
    }

    [HttpGet("containers/stats")]
    public async Task<IActionResult> GetContainerStats(
        [FromQuery] Guid serverId,
        [FromQuery] string containerId,
        CancellationToken ct)
    {
        var result = await _sender.Send(new GetContainerStatsQuery
        {
            ServerId    = serverId,
            ContainerId = containerId,
        }, ct);
        return Ok(result);
    }

    [HttpDelete("containers/{containerId}")]
    public async Task<IActionResult> DeleteContainer(
        string containerId,
        [FromQuery] Guid serverId,
        [FromQuery] bool force = false,
        CancellationToken ct = default)
    {
        var message = await _sender.Send(new DeleteContainerCommand
        {
            ServerId    = serverId,
            ContainerId = containerId,
            Force       = force,
        }, ct);
        return Ok(new { message });
    }

    [HttpPost("containers/redeploy")]
    public async Task<IActionResult> RedeployContainer([FromBody] RedeployContainerCommand command, CancellationToken ct)
    {
        var jobId = await _sender.Send(command, ct);
        return Accepted(new { jobId });
    }

    [HttpGet("jobs/{jobId:guid}")]
    public IActionResult GetRedeployJob(Guid jobId)
    {
        var result = _jobStore.Get(jobId);
        if (result is null) return NotFound();
        return Ok(result);
    }

    // ── Volumes ───────────────────────────────────────────────────────────────

    [HttpGet("volumes")]
    public async Task<IActionResult> GetVolumes([FromQuery] Guid serverId, CancellationToken ct)
    {
        var result = await _sender.Send(new GetDockerVolumesQuery { ServerId = serverId }, ct);
        return Ok(result);
    }

    [HttpPost("volumes")]
    public async Task<IActionResult> CreateVolume([FromBody] CreateDockerVolumeCommand command, CancellationToken ct)
    {
        var result = await _sender.Send(command, ct);
        return Ok(result);
    }

    [HttpDelete("volumes/{name}")]
    public async Task<IActionResult> DeleteVolume(
        string name,
        [FromQuery] Guid serverId,
        CancellationToken ct)
    {
        var message = await _sender.Send(new DeleteDockerVolumeCommand
        {
            ServerId = serverId,
            Name     = name,
        }, ct);
        return Ok(new { message });
    }

    // ── Networks ──────────────────────────────────────────────────────────────

    [HttpGet("networks")]
    public async Task<IActionResult> GetNetworks([FromQuery] Guid serverId, CancellationToken ct)
    {
        var result = await _sender.Send(new GetDockerNetworksQuery { ServerId = serverId }, ct);
        return Ok(result);
    }

    [HttpPost("networks")]
    public async Task<IActionResult> CreateNetwork([FromBody] CreateDockerNetworkCommand command, CancellationToken ct)
    {
        var result = await _sender.Send(command, ct);
        return Ok(result);
    }

    [HttpDelete("networks/{networkId}")]
    public async Task<IActionResult> DeleteNetwork(
        string networkId,
        [FromQuery] Guid serverId,
        CancellationToken ct)
    {
        var message = await _sender.Send(new DeleteDockerNetworkCommand
        {
            ServerId  = serverId,
            NetworkId = networkId,
        }, ct);
        return Ok(new { message });
    }

    // ── Compose ───────────────────────────────────────────────────────────────

    [HttpGet("compose/services")]
    public async Task<IActionResult> GetComposeServices(
        [FromQuery] Guid serverId,
        [FromQuery] string filePath,
        CancellationToken ct)
    {
        var result = await _sender.Send(new GetComposeServicesQuery
        {
            ServerId = serverId,
            FilePath = filePath,
        }, ct);
        return Ok(result);
    }

    [HttpGet("compose/history")]
    public async Task<IActionResult> GetDeployHistory([FromQuery] Guid serverId, CancellationToken ct)
    {
        var result = await _sender.Send(new GetDeployHistoryQuery { ServerId = serverId }, ct);
        return Ok(result);
    }
}
