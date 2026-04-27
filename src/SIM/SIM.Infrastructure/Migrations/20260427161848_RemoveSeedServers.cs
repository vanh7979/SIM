using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

#pragma warning disable CA1814 // Prefer jagged arrays over multidimensional

namespace SIM.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class RemoveSeedServers : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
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
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.InsertData(
                table: "Servers",
                columns: new[] { "Id", "AgentPort", "AgentUrl", "InternalIp", "IpAddress", "IsActive", "JobName", "Name", "Role" },
                values: new object[,]
                {
                    { new Guid("00000000-0000-0000-0000-000000000223"), 9200, "http://101.96.66.223:9200", "101.96.66.223", "101.96.66.223", true, "node_223", "Server-223", "WEB" },
                    { new Guid("00000000-0000-0000-0000-000000000224"), 9200, "http://101.96.66.224:9200", "101.96.66.224", "101.96.66.224", true, "node_224", "Server-224", "WEB" },
                    { new Guid("00000000-0000-0000-0000-000000000225"), 9200, "http://101.96.66.225:9200", "101.96.66.225", "101.96.66.225", true, "node_225", "Server-225", "MONITORING" }
                });
        }
    }
}
