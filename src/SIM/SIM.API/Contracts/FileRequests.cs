namespace SIM.API.Contracts;

public class WriteFileRequest
{
    public Guid ServerId { get; set; }
    public string Path { get; set; } = string.Empty;
    public string Content { get; set; } = string.Empty;
}

public class MkdirRequest
{
    public Guid ServerId { get; set; }
    public string Path { get; set; } = string.Empty;
}

public class RenameRequest
{
    public Guid ServerId { get; set; }
    public string Path { get; set; } = string.Empty;
    public string NewName { get; set; } = string.Empty;
}
