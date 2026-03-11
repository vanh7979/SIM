using Common.Application.Interfaces;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using SIM.Domain.Entities;
using SIM.Domain.Enums;

namespace Common.Infrastructure.Services;

public class MonitoringService
{
    private readonly AlertEvaluator _alertEvaluator;
    private readonly IAgentClient _agentClient;
    private readonly ILogger<MonitoringService> _logger;
    private readonly IServerRepository _serverRepo;
    private readonly IReadRepository<AlertRecord> _readAlertRecordRepo;
    private readonly IWriteRepository<AlertRecord> _writeRepo;


    public MonitoringService(
        AlertEvaluator alertEvaluator,
        IAgentClient agentClient,
        ILogger<MonitoringService> logger, IServerRepository serverRepo, IReadRepository<AlertRecord> readAlertRecordRepo, IWriteRepository<AlertRecord> writeRepo)
    {
        _alertEvaluator = alertEvaluator;
        _agentClient = agentClient;
        _logger = logger;
        _serverRepo = serverRepo;
        _readAlertRecordRepo = readAlertRecordRepo;
        _writeRepo = writeRepo;
    }

    public async Task CheckAsync(CancellationToken ct)
    {
        var servers = await _serverRepo.GetActiveAsync(ct);

        foreach (var server in servers)
        {
            double cpu;

            try
            {
                cpu = await _agentClient
                    .GetMaxCpuAsync(server.AgentUrl, ct);
            }
            catch (Exception ex)
            {
                _logger.LogError(
                    ex,
                    "Failed to fetch CPU from {Server} ({Ip}) via {AgentUrl}",
                    server.Name,
                    server.IpAddress,
                    server.AgentUrl);
                continue;
            }

            _logger.LogInformation(
                "Monitoring {Server} ({Ip}) via {AgentUrl} | CPU = {Cpu}%",
                server.Name,
                server.IpAddress,
                server.AgentUrl,
                cpu);

            await _alertEvaluator.EvaluateCpuAsync(
                server,
                cpu,
                ct);
            
            var serviceRecords = await _readAlertRecordRepo.Query()
                .Where(x => x.ServerId == server.Id && x.Metric == AlertMetric.Service)
                .ToListAsync(ct);
            
            var services = await _agentClient.GetServiceStatusesAsync(server.AgentUrl, ct);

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
    }
}