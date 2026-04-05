namespace SIM.API.Requests;

public record ChangeRoleRequest(string Role);
public record ChangeStatusRequest(bool IsActive);

public record CreateUserRequest(
    string Username,
    string Email,
    string FullName,
    string Password,
    string Role);

public record UpdateMyProfileRequest(
    string? FullName,
    string? Email);

public record UpdateUserRequest(
    string? FullName,
    string? Email);
