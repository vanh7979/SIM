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
    public const string UserProfileUpdate = "USER_PROFILE_UPDATE";

    // Server
    public const string ServerAdd    = "SERVER_ADD";
    public const string ServerUpdate = "SERVER_UPDATE";
    public const string ServerDelete = "SERVER_DELETE";

    // Container
    public const string ContainerStart   = "CONTAINER_START";
    public const string ContainerStop    = "CONTAINER_STOP";
    public const string ContainerRestart = "CONTAINER_RESTART";
    public const string ContainerKill    = "CONTAINER_KILL";
    public const string ContainerRemove  = "CONTAINER_REMOVE";

    // Service
    public const string ServiceStart   = "SERVICE_START";
    public const string ServiceStop    = "SERVICE_STOP";
    public const string ServiceRestart = "SERVICE_RESTART";

    // File
    public const string FileWrite    = "FILE_WRITE";
    public const string FileDelete   = "FILE_DELETE";
    public const string FileMkdir    = "FILE_MKDIR";
    public const string FileRename   = "FILE_RENAME";
    public const string FileDownload = "FILE_DOWNLOAD";
    public const string FileUpload   = "FILE_UPLOAD";

    // Terminal
    public const string TerminalConnect    = "TERMINAL_CONNECT";
    public const string TerminalDisconnect = "TERMINAL_DISCONNECT";
    public const string TerminalCommand    = "TERMINAL_COMMAND";

    // Process
    public const string ProcessKill = "PROCESS_KILL";

    // Alert
    public const string AlertSent      = "ALERT_SENT";
    public const string AlertRecovered = "ALERT_RECOVERED";

    // Docker
    public const string ImagePull      = "DOCKER_IMAGE_PULL";
    public const string ImageDelete    = "DOCKER_IMAGE_DELETE";
    public const string ContainerRedeploy = "DOCKER_CONTAINER_REDEPLOY";
    public const string VolumeCreate   = "DOCKER_VOLUME_CREATE";
    public const string VolumeDelete   = "DOCKER_VOLUME_DELETE";
    public const string NetworkCreate  = "DOCKER_NETWORK_CREATE";
    public const string NetworkDelete  = "DOCKER_NETWORK_DELETE";
    public const string ComposeDeploy  = "DOCKER_COMPOSE_DEPLOY";
}
