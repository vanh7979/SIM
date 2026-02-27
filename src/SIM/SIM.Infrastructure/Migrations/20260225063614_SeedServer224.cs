using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

#pragma warning disable CA1814 // Prefer jagged arrays over multidimensional

namespace SIM.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class SeedServer224 : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DeleteData(
                table: "Servers",
                keyColumn: "Id",
                keyValue: new Guid("11111111-1111-1111-1111-111111111223"));

            migrationBuilder.DeleteData(
                table: "Servers",
                keyColumn: "Id",
                keyValue: new Guid("11111111-1111-1111-1111-111111111225"));

            migrationBuilder.InsertData(
                table: "Servers",
                columns: new[] { "Id", "AgentUrl", "IpAddress", "IsActive", "JobName", "Name", "Role" },
                values: new object[,]
                {
                    { new Guid("00000000-0000-0000-0000-000000000223"), "http://localhost:9201", "101.96.66.223", true, "node_223", "Server-223", "WEB" },
                    { new Guid("00000000-0000-0000-0000-000000000224"), "http://localhost:9202", "101.96.66.224", true, "node_224", "Server-224", "WEB" },
                    { new Guid("00000000-0000-0000-0000-000000000225"), "http://localhost:9200", "101.96.66.225", true, "node_225", "Server-225", "MONITORING" }
                });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DeleteData(
                table: "Servers",
                keyColumn: "Id",
                keyValue: new Guid("00000000-0000-0000-0000-000000000223"));

            migrationBuilder.DeleteData(
                table: "Servers",
                keyColumn: "Id",
                keyValue: new Guid("00000000-0000-0000-0000-000000000224"));

            migrationBuilder.DeleteData(
                table: "Servers",
                keyColumn: "Id",
                keyValue: new Guid("00000000-0000-0000-0000-000000000225"));

            migrationBuilder.InsertData(
                table: "Servers",
                columns: new[] { "Id", "AgentUrl", "IpAddress", "IsActive", "JobName", "Name", "Role" },
                values: new object[,]
                {
                    { new Guid("11111111-1111-1111-1111-111111111223"), "http://10.2.13.54:9200", "101.96.66.223", true, "node_223", "Server-223", "WEB" },
                    { new Guid("11111111-1111-1111-1111-111111111225"), "http://101.96.66.225:9200", "101.96.66.225", true, "node_225", "Server-225", "MONITORING" }
                });
        }
    }
}
