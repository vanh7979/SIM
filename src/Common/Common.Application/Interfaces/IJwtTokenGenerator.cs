using SIM.Domain.Entities;

namespace Common.Application.Interfaces;

public interface IJwtTokenGenerator
{
    string GenerateToken(User user);
}