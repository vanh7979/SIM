using Common.Application.Interfaces;
using MediatR;
using SIM.Domain.Entities;
using SIM.Domain.Exceptions;

namespace SIM.Application.UseCases.Users.Commands.DeleteUser;

public class DeleteUserCommandHandler : IRequestHandler<DeleteUserCommand, bool>
{
    private readonly IUserRepository        _userRepo;
    private readonly IWriteRepository<User> _writeRepo;

    public DeleteUserCommandHandler(
        IUserRepository        userRepo,
        IWriteRepository<User> writeRepo)
    {
        _userRepo  = userRepo;
        _writeRepo = writeRepo;
    }

    public async Task<bool> Handle(DeleteUserCommand request, CancellationToken ct)
    {
        if (request.TargetUserId == request.CurrentAdminId)
            throw new InvalidOperationException("You cannot delete your own account.");

        // GetWithAssignmentsAsync encapsulates EF Include in Infrastructure — Application stays clean
        var user = await _userRepo.GetWithAssignmentsAsync(request.TargetUserId, ct)
            ?? throw new NotFoundException(nameof(User), request.TargetUserId);

        if (user.Assignments.Any())
            throw new InvalidOperationException(
                "User has active server assignments. Remove all assignments before deleting.");

        _writeRepo.Remove(user);
        await _writeRepo.SaveChangesAsync(ct);
        return true;
    }
}
