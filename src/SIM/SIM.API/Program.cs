using System.Text.Json.Serialization;
using Common.Application.Alert;
using Common.Application.Interfaces;
using Common.Infrastructure.Repositories;
using Common.Infrastructure.Services;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using SIM.API.BackgroundJobs;
using SIM.API.Hubs;
using SIM.API.Services;
using SIM.Application;
using SIM.Infrastructure.Persistence.DbContext;

var builder = WebApplication.CreateBuilder(args);

var connectionString = builder.Configuration.GetConnectionString("Sim");

builder.Services.AddDbContext<SimDbContext>(options =>
    options.UseNpgsql(connectionString));

builder.Services.AddHttpClient<PrometheusService>(client =>
{
    client.BaseAddress = new Uri(builder.Configuration["Prometheus:BaseUrl"]!);
});

builder.Services.AddCors(options =>
{
    options.AddPolicy("CorsPolicy", policy =>
    {
        policy.WithOrigins("http://127.0.0.1:5501", "http://localhost:5500", "http://localhost:3000") 
            .AllowAnyMethod()
            .AllowAnyHeader()
            .AllowCredentials(); 
    });
});

builder.Services.AddScoped(typeof(IReadRepository<>), typeof(ReadRepository<>) );
builder.Services.AddScoped(typeof(IWriteRepository<>), typeof(WriteRepository<>) );
builder.Services.AddScoped<IJwtTokenGenerator, JwtTokenGenerator>();
builder.Services.AddScoped<AlertEvaluator>();
builder.Services.AddScoped<IAlertNotifier, EmailAlertNotifier>();
builder.Services.AddScoped<MonitoringService>();
builder.Services.AddScoped<AlertEvaluator>();
builder.Services.AddHostedService<MonitoringWorker>();
builder.Services.AddHealthChecks();
builder.Services.AddSignalR();
builder.Services.AddSingleton<TerminalProxyService>();


builder.Services.Configure<SmtpOptions>(builder.Configuration.GetSection("Smtp"));

builder.Services.AddScoped(sp => sp.GetRequiredService<IOptions<SmtpOptions>>().Value);
builder.Services.AddScoped<IServerRepository, ServerRepository>();

builder.Services.AddHttpClient();
builder.Services.AddHttpClient<IAgentClient, AgentClient>(client =>
{
    client.Timeout = TimeSpan.FromSeconds(5);
});
builder.Services.AddApplication();

builder.Services.AddControllers()
    .AddJsonOptions(options =>
    {
        options.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter());
    });
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();
var app = builder.Build();

using (var scope = app.Services.CreateScope()) {
    var db = scope.ServiceProvider.GetRequiredService<SimDbContext>();
    db.Database.Migrate();
}
// Configure the HTTP request pipeline.
if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI(c =>
    {
        c.SwaggerEndpoint("/swagger/v1/swagger.json", "SIM API V1");
        c.RoutePrefix = "swagger";
    });
}

// app.UseHttpsRedirection();

app.UseRouting(); 
app.UseCors("CorsPolicy");
app.MapHub<TerminalHub>("/hubs/terminal");


var summaries = new[]
{
    "Freezing", "Bracing", "Chilly", "Cool", "Mild", "Warm", "Balmy", "Hot", "Sweltering", "Scorching"
};

app.MapGet("/weatherforecast", () =>
    {
        var forecast = Enumerable.Range(1, 5).Select(index =>
                new WeatherForecast
                (
                    DateOnly.FromDateTime(DateTime.Now.AddDays(index)),
                    Random.Shared.Next(-20, 55),
                    summaries[Random.Shared.Next(summaries.Length)]
                ))
            .ToArray();
        return forecast;
    })
    .WithName("GetWeatherForecast");

app.MapControllers();

app.MapHealthChecks("/health");
app.Run();

record WeatherForecast(DateOnly Date, int TemperatureC, string? Summary)
{
    public int TemperatureF => 32 + (int)(TemperatureC / 0.5556);
}