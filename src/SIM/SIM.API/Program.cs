using System.Security.Claims;
using System.Text;
using System.Text.Json.Serialization;
using System.Threading.RateLimiting;
using Common.Application.Alert;
using Common.Application.Interfaces;
using Common.Infrastructure.Configuration;
using Common.Infrastructure.Repositories;
using Common.Infrastructure.Services;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi.Models;
using Serilog;
using SIM.API.BackgroundJobs;
using SIM.API.Hubs;
using SIM.Application.Interfaces;
using SIM.API.Logging;
using SIM.API.MediatR;
using SIM.API.Middleware;
using SIM.API.Services;
using SIM.Application;
using SIM.Infrastructure.Services;
using SIM.Application.UseCases.Auth.Commands.Login;
using SIM.Infrastructure.Persistence.DbContext;

var builder = WebApplication.CreateBuilder(args);

builder.Host.UseSerilog(SerilogSetup.Configure);

builder.Services.Configure<JwtOptions>(builder.Configuration.GetSection(JwtOptions.SectionName));
builder.Services.Configure<AgentOptions>(builder.Configuration.GetSection(AgentOptions.SectionName));
builder.Services.Configure<SmtpOptions>(builder.Configuration.GetSection("Smtp"));
builder.Services.Configure<TelegramOptions>(builder.Configuration.GetSection(TelegramOptions.SectionName));

var jwtOpts = builder.Configuration.GetSection(JwtOptions.SectionName).Get<JwtOptions>()
    ?? throw new InvalidOperationException("Jwt configuration section is missing.");

if (string.IsNullOrWhiteSpace(jwtOpts.Key))
    throw new InvalidOperationException(
        "Jwt:Key is not configured. " +
        "Dev: dotnet user-secrets set \"Jwt:Key\" \"<256-bit-secret>\" | " +
        "Prod: environment variable SIM__Jwt__Key=<value>");

builder.Services.AddDbContext<SimDbContext>(opts =>
    opts.UseNpgsql(builder.Configuration.GetConnectionString("Sim")));

builder.Services.AddScoped(typeof(IReadRepository<>),  typeof(ReadRepository<>));
builder.Services.AddScoped(typeof(IWriteRepository<>), typeof(WriteRepository<>));
builder.Services.AddScoped<IServerRepository,  ServerRepository>();
builder.Services.AddScoped<IUserRepository,    UserRepository>();
builder.Services.AddScoped<IPasswordHasher,    PasswordHasher>();
builder.Services.AddScoped<IJwtTokenGenerator, JwtTokenGenerator>();
builder.Services.AddScoped<IAlertNotifier,     EmailAlertNotifier>();
builder.Services.AddScoped<IAuditLogService,    AuditLogService>();
builder.Services.AddScoped<IAuditLogPusher,     AuditLogPusher>();
builder.Services.AddScoped<ICurrentUserService, CurrentUserService>();
builder.Services.AddSingleton<TerminalCommandBuffer>();
builder.Services.AddScoped<AlertEvaluator>();
builder.Services.AddScoped<MonitoringService>();

builder.Services.AddScoped(sp =>
    sp.GetRequiredService<Microsoft.Extensions.Options.IOptions<SmtpOptions>>().Value);

builder.Services.AddScoped(sp =>
    sp.GetRequiredService<Microsoft.Extensions.Options.IOptions<TelegramOptions>>().Value);

builder.Services.AddHttpClient<TelegramNotifier>();
builder.Services.AddScoped<ITelegramNotifier, TelegramNotifier>();

builder.Services.AddMediatR(cfg =>
{
    cfg.RegisterServicesFromAssembly(typeof(LoginCommand).Assembly);
    cfg.AddOpenBehavior(typeof(LoggingBehavior<,>));
    cfg.AddOpenBehavior(typeof(UnitOfWorkBehavior<,>));
});

builder.Services.AddApplication();

builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer           = true,
            ValidateAudience         = true,
            ValidateLifetime         = true,
            ValidateIssuerSigningKey = true,
            ClockSkew                = TimeSpan.Zero,
            ValidIssuer              = jwtOpts.Issuer,
            ValidAudience            = jwtOpts.Audience,
            IssuerSigningKey         = new SymmetricSecurityKey(
                Encoding.UTF8.GetBytes(jwtOpts.Key)),
            NameClaimType            = "preferred_username",
            RoleClaimType            = ClaimTypes.Role
        };

        // SignalR WebSocket does not support Authorization header — read token from query string
        options.Events = new JwtBearerEvents
        {
            OnMessageReceived = ctx =>
            {
                var token = ctx.Request.Query["access_token"];
                if (!string.IsNullOrEmpty(token))
                {
                    var path = ctx.HttpContext.Request.Path;
                    if (path.StartsWithSegments("/hubs/terminal") ||
                        path.StartsWithSegments("/hubs/audit")         ||
                        path.StartsWithSegments("/hubs/compose"))
                    {
                        ctx.Token = token;
                    }
                }
                return Task.CompletedTask;
            }
        };
    });

builder.Services.AddAuthorization();

var allowedOrigins = builder.Configuration
    .GetSection("Cors:AllowedOrigins")
    .Get<string[]>() ?? [];

builder.Services.AddCors(options =>
    options.AddPolicy("AllowFrontend", policy =>
        policy.WithOrigins(allowedOrigins)
              .AllowAnyHeader()
              .AllowAnyMethod()
              .AllowCredentials()));

builder.Services.AddRateLimiter(opts =>
{
    opts.AddFixedWindowLimiter("login", cfg =>
    {
        cfg.PermitLimit          = 20;
        cfg.Window               = TimeSpan.FromMinutes(1);
        cfg.QueueProcessingOrder = QueueProcessingOrder.OldestFirst;
        cfg.QueueLimit           = 0;
    });
    opts.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
});

builder.Services.AddHttpClient<PrometheusService>(client =>
    client.BaseAddress = new Uri(builder.Configuration["Prometheus:BaseUrl"]!));

builder.Services.AddHttpClient<AgentClient>(client =>
    client.Timeout = TimeSpan.FromSeconds(30));

// All agent interfaces resolve to the same AgentClient instance per scope
builder.Services.AddScoped<IProcessAgentClient>(sp        => sp.GetRequiredService<AgentClient>());
builder.Services.AddScoped<IContainerAgentClient>(sp      => sp.GetRequiredService<AgentClient>());
builder.Services.AddScoped<ISystemServiceAgentClient>(sp  => sp.GetRequiredService<AgentClient>());
builder.Services.AddScoped<IFileAgentClient>(sp           => sp.GetRequiredService<AgentClient>());
builder.Services.AddScoped<IDockerImageAgentClient>(sp    => sp.GetRequiredService<AgentClient>());
builder.Services.AddScoped<IDockerVolumeAgentClient>(sp   => sp.GetRequiredService<AgentClient>());
builder.Services.AddScoped<IDockerNetworkAgentClient>(sp  => sp.GetRequiredService<AgentClient>());
builder.Services.AddScoped<IDockerComposeAgentClient>(sp  => sp.GetRequiredService<AgentClient>());

builder.Services.AddSignalR();
builder.Services.AddSingleton<TerminalProxyService>();
builder.Services.AddHttpContextAccessor();

builder.Services.AddSingleton<IRedeployJobQueue, RedeployJobQueue>();
builder.Services.AddSingleton<IJobStore, JobStore>();
builder.Services.AddHostedService<AgentWorker>();
builder.Services.AddHostedService<MonitoringWorker>();
builder.Services.AddHostedService<MetricsCollectorWorker>();

builder.Services.AddControllers()
    .AddJsonOptions(opts =>
        opts.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter()));

builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(c =>
{
    c.SwaggerDoc("v1", new OpenApiInfo { Title = "SIM API", Version = "v1" });

    c.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
    {
        Name         = "Authorization",
        Type         = SecuritySchemeType.Http,
        Scheme       = "Bearer",
        BearerFormat = "JWT",
        In           = ParameterLocation.Header,
        Description  = "Paste your JWT token here."
    });

    c.AddSecurityRequirement(new OpenApiSecurityRequirement
    {
        {
            new OpenApiSecurityScheme
            {
                Reference = new OpenApiReference
                    { Type = ReferenceType.SecurityScheme, Id = "Bearer" }
            },
            Array.Empty<string>()
        }
    });
});

builder.Services.AddHealthChecks();

var app = builder.Build();

if (!app.Environment.IsProduction())
{
    using var scope = app.Services.CreateScope();
    scope.ServiceProvider.GetRequiredService<SimDbContext>().Database.Migrate();
}

app.UseMiddleware<GlobalExceptionHandlerMiddleware>();

if (app.Environment.IsProduction())
{
    app.UseHsts();
    app.UseHttpsRedirection();
}

if (!app.Environment.IsProduction())
{
    app.UseSwagger();
    app.UseSwaggerUI(c =>
    {
        c.SwaggerEndpoint("/swagger/v1/swagger.json", "SIM API V1");
        c.RoutePrefix = "swagger";
    });
}

app.UseRouting();

app.UseCors("AllowFrontend");

app.UseRateLimiter();

app.UseAuthentication();
app.UseAuthorization();

app.MapHub<TerminalHub>("/hubs/terminal");
app.MapHub<AuditHub>("/hubs/audit");
app.MapHub<DockerComposeHub>("/hubs/compose");
app.MapControllers();
app.MapHealthChecks("/health");

app.Run();
