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
    public DbSet<AuditLog> AuditLogs => Set<AuditLog>();
    public DbSet<DeployHistory>        DeployHistories     => Set<DeployHistory>();
    public DbSet<UserServerPermission> UserServerPermissions => Set<UserServerPermission>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<DeployHistory>()
            .HasOne(d => d.Server)
            .WithMany()
            .HasForeignKey(d => d.ServerId)
            .OnDelete(DeleteBehavior.Cascade);

        modelBuilder.Entity<AuditLog>()
            .HasOne(a => a.Server)
            .WithMany(s => s.AuditLogs)
            .HasForeignKey(a => a.ServerId)
            .OnDelete(DeleteBehavior.SetNull);

        modelBuilder.Entity<AuditLog>()
            .HasOne(a => a.User)
            .WithMany(u => u.AuditLogs)
            .HasForeignKey(a => a.UserId)
            .OnDelete(DeleteBehavior.SetNull);

        modelBuilder.Entity<ServerAssignment>()
            .HasOne(sa => sa.Server)
            .WithMany(s => s.Assignments)
            .HasForeignKey(sa => sa.ServerId);

        modelBuilder.Entity<ServerAssignment>()
            .HasOne(sa => sa.User)
            .WithMany(u => u.Assignments)
            .HasForeignKey(sa => sa.UserId)
            .OnDelete(DeleteBehavior.Cascade);

        modelBuilder.Entity<UserServerPermission>()
            .HasOne(p => p.Server)
            .WithMany(s => s.UserPermissions)
            .HasForeignKey(p => p.ServerId)
            .OnDelete(DeleteBehavior.Cascade);

        modelBuilder.Entity<UserServerPermission>()
            .HasOne(p => p.User)
            .WithMany(u => u.ServerPermissions)
            .HasForeignKey(p => p.UserId)
            .OnDelete(DeleteBehavior.Cascade);

        modelBuilder.Entity<UserServerPermission>()
            .HasIndex(p => new { p.UserId, p.ServerId })
            .IsUnique();
        
        modelBuilder.Entity<Server>().HasData(
            new Server
            {
                Id = Guid.Parse("00000000-0000-0000-0000-000000000225"),
                Name = "Server-225",
                IpAddress = "101.96.66.225",
                InternalIp = "101.96.66.225",
                Role = "MONITORING",
                JobName = "node_225",
                AgentPort = 9200,
                AgentUrl = "http://101.96.66.225:9200",
                IsActive = true
            },
            new Server
            {
                Id = Guid.Parse("00000000-0000-0000-0000-000000000223"),
                Name = "Server-223",
                IpAddress = "101.96.66.223",
                InternalIp = "101.96.66.223",
                Role = "WEB",
                JobName = "node_223",
                AgentPort = 9200,
                AgentUrl = "http://101.96.66.223:9200",
                IsActive = true
            },
            new Server
            {
                Id = Guid.Parse("00000000-0000-0000-0000-000000000224"),
                Name = "Server-224",
                IpAddress = "101.96.66.224",
                InternalIp = "101.96.66.224",
                Role = "WEB",
                JobName = "node_224",
                AgentPort = 9200,
                AgentUrl = "http://101.96.66.224:9200",
                IsActive = true
            }
        );
        
        modelBuilder.Entity<User>()
            .Property(u => u.CreatedAt)
            .HasDefaultValueSql("NOW()");

        modelBuilder.Entity<User>().HasData(
            new User
            {
                Id = Guid.Parse("aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"),
                Username = "admin",
                PasswordHash = "$2a$12$WpHtZIA5/X3PA0PBOyP1DeJ9yOMSV0m7h8uh.KQHlgthOjAJ6RccW",
                FullName = "System Admin",
                Email = "vanhacc79@gmail.com",
                Role = "Admin",
                IsActive = true,
                CreatedAt = new DateTime(2026, 1, 1, 0, 0, 0, DateTimeKind.Utc)
            }
        );
    }
}