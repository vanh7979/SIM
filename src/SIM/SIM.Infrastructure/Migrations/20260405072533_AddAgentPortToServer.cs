using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace SIM.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddAgentPortToServer : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "AgentPort",
                table: "Servers",
                type: "integer",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.UpdateData(
                table: "Servers",
                keyColumn: "Id",
                keyValue: new Guid("00000000-0000-0000-0000-000000000223"),
                columns: new[] { "AgentPort", "AgentUrl", "InternalIp" },
                values: new object[] { 9200, "http://101.96.66.223:9200", "101.96.66.223" });

            migrationBuilder.UpdateData(
                table: "Servers",
                keyColumn: "Id",
                keyValue: new Guid("00000000-0000-0000-0000-000000000224"),
                columns: new[] { "AgentPort", "AgentUrl", "InternalIp" },
                values: new object[] { 9200, "http://101.96.66.224:9200", "101.96.66.224" });

            migrationBuilder.UpdateData(
                table: "Servers",
                keyColumn: "Id",
                keyValue: new Guid("00000000-0000-0000-0000-000000000225"),
                columns: new[] { "AgentPort", "AgentUrl", "InternalIp" },
                values: new object[] { 9200, "http://101.96.66.225:9200", "101.96.66.225" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "AgentPort",
                table: "Servers");

            migrationBuilder.UpdateData(
                table: "Servers",
                keyColumn: "Id",
                keyValue: new Guid("00000000-0000-0000-0000-000000000223"),
                columns: new[] { "AgentUrl", "InternalIp" },
                values: new object[] { "http://localhost:9201", "" });

            migrationBuilder.UpdateData(
                table: "Servers",
                keyColumn: "Id",
                keyValue: new Guid("00000000-0000-0000-0000-000000000224"),
                columns: new[] { "AgentUrl", "InternalIp" },
                values: new object[] { "http://localhost:9202", "" });

            migrationBuilder.UpdateData(
                table: "Servers",
                keyColumn: "Id",
                keyValue: new Guid("00000000-0000-0000-0000-000000000225"),
                columns: new[] { "AgentUrl", "InternalIp" },
                values: new object[] { "http://localhost:9200", "" });
        }
    }
}
