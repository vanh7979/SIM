using SIM.Domain.Entities;

namespace Common.Application.Interfaces;

public interface IJwtTokenGenerator
{
    string Generate(User user);
}