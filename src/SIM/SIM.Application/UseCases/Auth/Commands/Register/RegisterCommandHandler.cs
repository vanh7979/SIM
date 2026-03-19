using Common.Application.Interfaces;
using MediatR;
using Microsoft.EntityFrameworkCore;
using SIM.Domain.Entities;

namespace SIM.Application.UseCases.Auth.Commands.Register;

public class RegisterCommandHandler : IRequestHandler<RegisterCommand, RegisterResponse>
{
    private readonly IWriteRepository<User> _userWriteRepo; // Dùng Repo ghi
    private readonly IReadRepository<User> _userReadRepo; // Dùng Repo đọc để check trùng

    public RegisterCommandHandler(
        IWriteRepository<User> userWriteRepo, 
        IReadRepository<User> userReadRepo)
    {
        _userWriteRepo = userWriteRepo;
        _userReadRepo = userReadRepo;
    }

    public async Task<RegisterResponse> Handle(
        RegisterCommand request, 
        CancellationToken cancellationToken)
    {
        // 1. Kiểm tra User đã tồn tại chưa
        bool isExists = await _userReadRepo.Query()
            .AnyAsync(u => u.Username == request.Username, cancellationToken);

        if (isExists)
            throw new InvalidOperationException("Tài khoản này đã tồn tại trong hệ thống.");

        // 2. Tạo User Entity
        var user = new User
        {
            Id = Guid.NewGuid(),
            Username = request.Username,
            FullName = request.FullName,
            Role = request.Role,
            PasswordHash = BCrypt.Net.BCrypt.HashPassword(request.Password) 
        };

        // 3. Lưu vào DB
        await _userWriteRepo.AddAsync(user, cancellationToken);
        await _userWriteRepo.SaveChangesAsync(cancellationToken); 

        return new RegisterResponse(user.Id, "Tạo tài khoản thành công.");
    }
}