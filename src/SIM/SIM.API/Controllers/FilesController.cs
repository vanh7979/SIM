using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SIM.API.Contracts;
using SIM.Application.UseCases.ServerFile.Commands.CreateServerDirectory;
using SIM.Application.UseCases.ServerFile.Commands.DeleteServerItem;
using SIM.Application.UseCases.ServerFile.Commands.RenameServerItem;
using SIM.Application.UseCases.ServerFile.Commands.WriteServerFile;
using SIM.Application.UseCases.ServerFile.Query.GetServerFiles;
using SIM.Application.UseCases.ServerFile.Query.ReadServerFile;

namespace SIM.API.Controllers;

[Route("files")]
[ApiController]
[Authorize]
public class FilesController : ControllerBase
{
    private readonly ISender _sender;

    public FilesController(ISender sender)
    {
        _sender = sender;
    }

    [HttpGet]
    public async Task<IActionResult> ListFiles(
        [FromQuery] Guid serverId,
        [FromQuery] string path = "/opt",
        CancellationToken ct = default)
    {
        var result = await _sender.Send(new GetServerFilesQuery(serverId, path), ct);
        return Ok(result);
    }

    [HttpGet("read")]
    public async Task<IActionResult> ReadFile(
        [FromQuery] Guid serverId,
        [FromQuery] string path,
        CancellationToken ct = default)
    {
        var content = await _sender.Send(new ReadServerFileQuery(serverId, path), ct);
        return Ok(new { content });
    }

    [HttpPost("write")]
    public async Task<IActionResult> WriteFile([FromBody] WriteFileRequest request, CancellationToken ct)
    {
        var success = await _sender.Send(
            new WriteServerFileCommand(request.ServerId, request.Path, request.Content), ct);
        return success ? Ok(new { message = "File saved." }) : StatusCode(500, "Failed to save file.");
    }

    [HttpPost("mkdir")]
    public async Task<IActionResult> CreateDirectory([FromBody] MkdirRequest request, CancellationToken ct)
    {
        var success = await _sender.Send(
            new CreateServerDirectoryCommand(request.ServerId, request.Path), ct);
        return success ? Ok(new { message = "Directory created." }) : StatusCode(500, "Failed to create directory.");
    }

    [HttpDelete]
    public async Task<IActionResult> DeleteItem(
        [FromQuery] Guid serverId,
        [FromQuery] string path,
        CancellationToken ct = default)
    {
        var success = await _sender.Send(new DeleteServerItemCommand(serverId, path), ct);
        return success ? Ok(new { message = "Item deleted." }) : StatusCode(500, "Failed to delete item.");
    }

    [HttpPut("rename")]
    public async Task<IActionResult> RenameItem([FromBody] RenameRequest request, CancellationToken ct)
    {
        var success = await _sender.Send(
            new RenameServerItemCommand(request.ServerId, request.Path, request.NewName), ct);
        return success ? Ok(new { message = "Item renamed." }) : StatusCode(500, "Failed to rename item.");
    }
}
