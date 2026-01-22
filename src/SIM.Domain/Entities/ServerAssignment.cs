namespace SIM.Domain.Entities;

public class ServerAssignment
{
    public Guid Id { get; init; }

    public Guid ServerId { get; init; }  
    public Server Server { get; init; } = null!;

    public Guid UserId { get; init; }    
    public User User { get; init; } = null!;
}
