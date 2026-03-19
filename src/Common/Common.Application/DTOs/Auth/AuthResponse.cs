namespace Common.Application.DTOs.Auth;

public record AuthResponse(string Token, string Username, string FullName, string Role);