namespace Common.Application.DTOs;

public record AgentProcessDto
{
    public int Pid { get; set; }
    public string Command { get; set; } = "";
    public double Cpu { get; set; }
}