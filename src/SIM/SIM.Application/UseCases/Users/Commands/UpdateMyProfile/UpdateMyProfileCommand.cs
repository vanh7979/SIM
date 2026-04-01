using MediatR;

namespace SIM.Application.UseCases.Users.Commands.UpdateMyProfile;

public class UpdateMyProfileCommand : IRequest
{
    public Guid    UserId   { get; set; }
    public string? FullName { get; set; }
    public string? Email    { get; set; }
}
