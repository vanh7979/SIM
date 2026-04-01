namespace SIM.API.Requests;

public record KillProcessRequest(Guid ServerId, int Pid);
