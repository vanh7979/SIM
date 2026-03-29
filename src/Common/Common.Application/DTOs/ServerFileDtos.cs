namespace Common.Application.DTOs;

public class FileItemDto
{
    public string Name { get; set; } = string.Empty;
    public string Path { get; set; } = string.Empty;
    public bool IsDirectory { get; set; }
    public long Size { get; set; }
    public string Extension { get; set; } = string.Empty;
}

public class FileContentDto
{
    public string Content { get; set; } = string.Empty;
}

public class WriteFileRequestDto
{
    public string Content { get; set; } = string.Empty;
}

public class RenameFileRequestDto
{
    public string NewName { get; set; } = string.Empty;
}