namespace SIM.Domain.Entities;

public class UserServerPermission
{
    public Guid Id       { get; init; } = Guid.NewGuid();
    public Guid UserId   { get; init; }
    public Guid ServerId { get; init; }

    public User   User   { get; init; } = null!;
    public Server Server { get; init; } = null!;
}
