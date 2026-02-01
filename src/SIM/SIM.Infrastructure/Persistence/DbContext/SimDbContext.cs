using Microsoft.EntityFrameworkCore;
using SIM.Domain.Entities;

namespace SIM.Infrastructure.Persistence.DbContext;

public class SimDbContext : Microsoft.EntityFrameworkCore.DbContext
{
    public SimDbContext(DbContextOptions<SimDbContext> options) : base(options)
    {
    }

    public DbSet<Server> Servers => Set<Server>();
    public DbSet<User> Users => Set<User>();
    public DbSet<ServerAssignment> ServerAssignments => Set<ServerAssignment>();
    public DbSet<AlertRecord> AlertRecords => Set<AlertRecord>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<ServerAssignment>()
            .HasOne(sa => sa.Server)
            .WithMany(s => s.Assignments)
            .HasForeignKey(sa => sa.ServerId);

        modelBuilder.Entity<ServerAssignment>()
            .HasOne(sa => sa.User)
            .WithMany(u => u.Assignments)
            .HasForeignKey(sa => sa.UserId);
        
        modelBuilder.Entity<Server>().HasData(
            new Server
            {
                Id = Guid.Parse("11111111-1111-1111-1111-111111111225"),
                Name = "Server-225",
                IpAddress = "101.96.66.225",
                Role = "MONITORING",
                JobName = "node_225",
                AgentUrl = "http://101.96.66.225:9200",
                IsActive = true
            },
            new Server
            {
                Id = Guid.Parse("11111111-1111-1111-1111-111111111223"),
                Name = "Server-223",
                IpAddress = "101.96.66.223",
                Role = "WEB",
                JobName = "node_223",
                AgentUrl = "http://10.2.13.54:9200",
                IsActive = true
            }
        );
        
        modelBuilder.Entity<User>().HasData(
            new User
            {
                Id = Guid.Parse("aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"),
                Username = "admin",
                FullName = "System Admin",
                Role = "Admin",
                IsActive = true
            },
            new User
            {
                Id = Guid.Parse("bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb"),
                Username = "operator",
                FullName = "System Operator",
                Role = "Operator",
                IsActive = true
            },
            new User
            {
                Id = Guid.Parse("cccccccc-cccc-cccc-cccc-cccccccccccc"),
                Username = "viewer",
                FullName = "System Viewer",
                Role = "Viewer",
                IsActive = true
            }
        );
    }
}