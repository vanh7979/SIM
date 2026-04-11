using Common.Application.DTOs;

namespace Common.Application.Interfaces;

public interface IFileAgentClient
{
    Task<List<FileItemDto>> GetFilesAsync(string agentUrl, string path, CancellationToken ct);
    Task<string> ReadFileAsync(string agentUrl, string path, CancellationToken ct);
    Task<bool> WriteFileAsync(string agentUrl, string path, string content, CancellationToken ct);
    Task<bool> CreateDirectoryAsync(string agentUrl, string path, CancellationToken ct);
    Task<bool> DeleteItemAsync(string agentUrl, string path, CancellationToken ct);
    Task<bool> RenameItemAsync(string agentUrl, string path, string newName, CancellationToken ct);
    Task<Stream> DownloadFileAsync(string agentUrl, string path, CancellationToken ct);
    Task<long> UploadFileAsync(string agentUrl, string path, Stream content, string fileName, CancellationToken ct);
}
