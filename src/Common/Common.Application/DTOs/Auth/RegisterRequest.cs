namespace Common.Application.DTOs.Auth;

public record RegisterRequest(string Username, string Password, string FullName, string Role);