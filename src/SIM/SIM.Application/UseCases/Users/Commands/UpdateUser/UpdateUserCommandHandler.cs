using Common.Application.Interfaces;
using MediatR;
using SIM.Domain.Entities;
using SIM.Domain.Exceptions;

namespace SIM.Application.UseCases.Users.Commands.UpdateUser;

public class UpdateUserCommandHandler : IRequestHandler<UpdateUserCommand>
{
    private readonly IReadRepository<User>  _readRepo;
    private readonly IWriteRepository<User> _writeRepo;

    public UpdateUserCommandHandler(
        IReadRepository<User>  readRepo,
        IWriteRepository<User> writeRepo)
    {
        _readRepo  = readRepo;
        _writeRepo = writeRepo;
    }

    public async Task Handle(UpdateUserCommand request, CancellationToken ct)
    {
        var user = await _readRepo.GetByIdAsync<Guid>(request.Id, ct)
            ?? throw new NotFoundException(nameof(User), request.Id);

        if (!string.IsNullOrWhiteSpace(request.Email) && request.Email != user.Email)
        {
            if (await _readRepo.AnyAsync(u => u.Email == request.Email && u.Id != request.Id, ct))
                throw new InvalidOperationException($"Email '{request.Email}' is already in use.");

            user.Email = request.Email;
        }

        if (!string.IsNullOrWhiteSpace(request.FullName))
            user.FullName = request.FullName;

        _writeRepo.Update(user);
    }
}
