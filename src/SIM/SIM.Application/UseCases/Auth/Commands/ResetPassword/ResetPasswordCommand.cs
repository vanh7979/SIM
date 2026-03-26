using MediatR;

namespace SIM.Application.UseCases.Auth.Commands.ResetPassword;

public class ResetPasswordCommand : IRequest<bool>
{
    public Guid   TargetUserId { get; set; }
    public string NewPassword  { get; set; } = string.Empty;
}
