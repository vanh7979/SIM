namespace SIM.Application.Models;

public record AgentJob(
    Guid     JobId,
    Guid     ServerId,
    string   AgentUrl,
    string   ServerName,
    string   ContainerName,
    string   ImageName,
    DateTime CreatedAt,
    string   ExecutedBy,
    Guid?    ExecutedByUserId
);
