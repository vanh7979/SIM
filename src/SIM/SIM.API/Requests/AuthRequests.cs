namespace SIM.API.Requests;

public record ChangePasswordRequest(string OldPassword, string NewPassword);
public record ResetPasswordRequest(string NewPassword);
