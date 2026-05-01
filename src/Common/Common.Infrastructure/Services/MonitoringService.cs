using Common.Application.Interfaces;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using SIM.Domain.Entities;
using SIM.Domain.Enums;

namespace Common.Infrastructure.Services;

public class MonitoringService
{
    private readonly AlertEvaluator _alertEvaluator;
    private readonly IProcessAgentClient _processClient;
    private readonly ILogger<MonitoringService> _logger;
    private readonly IServerRepository _serverRepo;
    private readonly IReadRepository<AlertRecord> _readAlertRecordRepo;
    private readonly IWriteRepository<AlertRecord> _writeRepo;

    public MonitoringService(
        AlertEvaluator alertEvaluator,
        IProcessAgentClient processClient,
        ILogger<MonitoringService> logger,
        IServerRepository serverRepo,
        IReadRepository<AlertRecord> readAlertRecordRepo,
        IWriteRepository<AlertRecord> writeRepo)
    {
        _alertEvaluator      = alertEvaluator;
        _processClient       = processClient;
        _logger              = logger;
        _serverRepo          = serverRepo;
        _readAlertRecordRepo = readAlertRecordRepo;
        _writeRepo           = writeRepo;
    }

    public async Task CheckAsync(CancellationToken ct)
    {
        var servers = await _serverRepo.GetActiveAsync(ct);

        foreach (var server in servers)
        {
            double cpu;
            int cores;

            try
            {
                (cpu, cores) = await _processClient
                    .GetAverageCpuAsync(server.AgentUrl, ct);
            }
            catch (Exception ex)
            {
                _logger.LogError(
                    ex,
                    "Failed to fetch CPU from {Server} ({Ip}) via {AgentUrl}",
                    server.Name,
                    server.IpAddress,
                    server.AgentUrl);

                await _alertEvaluator.EvaluateAgentAsync(server, isReachable: false, ct);
                continue;
            }

            await _alertEvaluator.EvaluateAgentAsync(server, isReachable: true, ct);

            _logger.LogInformation(
                "Monitoring {Server} ({Ip}) via {AgentUrl} | CPU = {Cpu}% ({Cores} cores)",
                server.Name,
                server.IpAddress,
                server.AgentUrl,
                cpu,
                cores);

            await _alertEvaluator.EvaluateCpuAsync(
                server,
                cpu,
                cores,
                ct);

            try
            {
                var serviceRecords = await _readAlertRecordRepo.Query()
                    .Where(x => x.ServerId == server.Id && x.Metric == AlertMetric.Service)
                    .ToListAsync(ct);

                var services = await _processClient.GetServiceStatusesAsync(server.AgentUrl, ct);

                foreach (var svc in services)
                {
                    await _alertEvaluator.EvaluateServiceAsync(
                        server,
                        svc.Name,
                        svc.IsUp,
                        serviceRecords,
                        ct);
                }
            }
            catch (Exception ex)
            {
                _logger.LogError(
                    ex,
                    "Failed to fetch services from {Server} ({Ip}) via {AgentUrl}",
                    server.Name,
                    server.IpAddress,
                    server.AgentUrl);
            }
        }
    }
}