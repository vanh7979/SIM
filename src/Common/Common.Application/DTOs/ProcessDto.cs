namespace Common.Application.DTOs;

public record ProcessDto(
    int Pid,
    string User,
    string Command,
    double Cpu,
    double Memory
);