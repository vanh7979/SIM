namespace SIM.Application.Constants;

public static class AuditActions
{
    // Auth
    public const string LoginSuccess    = "LOGIN_SUCCESS";
    public const string LoginFailed     = "LOGIN_FAILED";
    public const string PasswordChanged = "PASSWORD_CHANGED";
    public const string PasswordReset   = "PASSWORD_RESET";

    // User
    public const string UserCreated      = "USER_CREATED";
    public const string UserRoleChange   = "USER_ROLE_CHANGE";
    public const string UserStatusChange = "USER_STATUS_CHANGE";
    public const string UserDeleted      = "USER_DELETED";

    // Server
    public const string ServerAdd    = "SERVER_ADD";
    public const string ServerUpdate = "SERVER_UPDATE";
    public const string ServerDelete = "SERVER_DELETE";

    // Container
    public const string ContainerStart   = "CONTAINER_START";
    public const string ContainerStop    = "CONTAINER_STOP";
    public const string ContainerRestart = "CONTAINER_RESTART";

    // Service
    public const string ServiceStart   = "SERVICE_START";
    public const string ServiceStop    = "SERVICE_STOP";
    public const string ServiceRestart = "SERVICE_RESTART";

    // File
    public const string FileWrite  = "FILE_WRITE";
    public const string FileDelete = "FILE_DELETE";
    public const string FileMkdir  = "FILE_MKDIR";
    public const string FileRename = "FILE_RENAME";

    // Terminal
    public const string TerminalConnect    = "TERMINAL_CONNECT";
    public const string TerminalDisconnect = "TERMINAL_DISCONNECT";
    public const string TerminalCommand    = "TERMINAL_COMMAND";

    // Process
    public const string ProcessKill = "PROCESS_KILL";

    // Alert
    public const string AlertSent      = "ALERT_SENT";
    public const string AlertRecovered = "ALERT_RECOVERED";
}
