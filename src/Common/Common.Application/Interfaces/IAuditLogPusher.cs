using Common.Application.DTOs;

namespace Common.Application.Interfaces;

public interface IAuditLogPusher
{
    void PushToAdmins(AuditLogDto log);
}
