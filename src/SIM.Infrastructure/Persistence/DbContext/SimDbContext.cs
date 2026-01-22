using Microsoft.EntityFrameworkCore;
using SIM.Domain.Entities;

namespace SIM.Infrastructure.Persistence;

public class SimDbContext : DbContext
{
    public SimDbContext(DbContextOptions<SimDbContext> options) : base(options)
    {
    }

    public DbSet<Server> Servers => Set<Server>();
    public DbSet<User> Users => Set<User>();
    public DbSet<ServerAssignment> ServerAssignments => Set<ServerAssignment>();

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
    }
}