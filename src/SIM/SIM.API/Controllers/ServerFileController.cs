using Common.Application.DTOs;
using MediatR;
using Microsoft.AspNetCore.Mvc;
using SIM.Application.UseCases.ServerFile.Commands.CreateServerDirectory;
using SIM.Application.UseCases.ServerFile.Commands.DeleteServerItem;
using SIM.Application.UseCases.ServerFile.Commands.RenameServerItem;
using SIM.Application.UseCases.ServerFile.Commands.WriteServerFile;
using SIM.Application.UseCases.ServerFile.Query.GetServerFiles;
using SIM.Application.UseCases.ServerFile.Query.ReadServerFile;

namespace SIM.API.Controllers;

[ApiController]
[Route("api/server-files")]
public class ServerFileController : ControllerBase
{
    private readonly ISender _sender;

    public ServerFileController(ISender sender)
    {
        _sender = sender;
    }

    [HttpGet("list")]
    public async Task<IActionResult> ListFiles([FromQuery] Guid serverId, [FromQuery] string path = "/opt",
        CancellationToken ct = default)
    {
        if (serverId == Guid.Empty) return BadRequest("ServerId is required.");

        var result = await _sender.Send(new GetServerFilesQuery(serverId, path), ct);
        return Ok(result);
    }

    [HttpGet("read")]
    public async Task<IActionResult> ReadFile([FromQuery] Guid serverId, [FromQuery] string path,
        CancellationToken ct = default)
    {
        if (serverId == Guid.Empty) return BadRequest("ServerId is required.");
        if (string.IsNullOrWhiteSpace(path)) return BadRequest("Path is required.");

        var content = await _sender.Send(new ReadServerFileQuery(serverId, path), ct);
        return Ok(new { content });
    }

    [HttpPost("write")]
    public async Task<IActionResult> WriteFile([FromQuery] Guid serverId, [FromQuery] string path,
        [FromBody] WriteFileRequestDto payload, CancellationToken ct = default)
    {
        if (serverId == Guid.Empty) return BadRequest("ServerId is required.");
        if (string.IsNullOrWhiteSpace(path)) return BadRequest("Path is required.");

        var success = await _sender.Send(new WriteServerFileCommand(serverId, path, payload.Content), ct);
        return success ? Ok(new { message = "File saved successfully." }) : StatusCode(500, "Failed to save file.");
    }

    [HttpPost("mkdir")]
    public async Task<IActionResult> CreateDirectory([FromQuery] Guid serverId, [FromQuery] string path,
        CancellationToken ct = default)
    {
        if (serverId == Guid.Empty) return BadRequest("ServerId is required.");
        if (string.IsNullOrWhiteSpace(path)) return BadRequest("Path is required.");

        var success = await _sender.Send(new CreateServerDirectoryCommand(serverId, path), ct);
        return success
            ? Ok(new { message = "Directory created successfully." })
            : StatusCode(500, "Failed to create directory.");
    }

    [HttpDelete("delete")]
    public async Task<IActionResult> DeleteItem([FromQuery] Guid serverId, [FromQuery] string path,
        CancellationToken ct = default)
    {
        if (serverId == Guid.Empty) return BadRequest("ServerId is required.");
        if (string.IsNullOrWhiteSpace(path)) return BadRequest("Path is required.");

        var success = await _sender.Send(new DeleteServerItemCommand(serverId, path), ct);
        return success ? Ok(new { message = "Item deleted successfully." }) : StatusCode(500, "Failed to delete item.");
    }

    [HttpPut("rename")]
    public async Task<IActionResult> RenameItem([FromQuery] Guid serverId, [FromQuery] string path,
        [FromBody] RenameFileRequestDto payload, CancellationToken ct = default)
    {
        if (serverId == Guid.Empty) return BadRequest("ServerId is required.");
        if (string.IsNullOrWhiteSpace(path) || string.IsNullOrWhiteSpace(payload.NewName))
            return BadRequest("Path and NewName are required.");

        var success = await _sender.Send(new RenameServerItemCommand(serverId, path, payload.NewName), ct);
        return success ? Ok(new { message = "Item renamed successfully." }) : StatusCode(500, "Failed to rename item.");
    }
}