namespace Common.Application.DTOs;

public record ServiceStatusDto
{
    public string Name { get; set; } = "";
    public bool IsUp { get; set; }
}