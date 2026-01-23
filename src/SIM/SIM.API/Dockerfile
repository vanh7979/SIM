FROM mcr.microsoft.com/dotnet/aspnet:9.0 AS base
USER $APP_UID
WORKDIR /app
EXPOSE 8080
EXPOSE 8081

FROM mcr.microsoft.com/dotnet/sdk:9.0 AS build
ARG BUILD_CONFIGURATION=Release
WORKDIR /src
COPY ["src/SIM.API/SIM.API.csproj", "src/SIM.API/"]
COPY ["src/SIM.Infrastructure/SIM.Infrastructure.csproj", "src/SIM.Infrastructure/"]
COPY ["src/SIM.Domain/SIM.Domain.csproj", "src/SIM.Domain/"]
RUN dotnet restore "src/SIM.API/SIM.API.csproj"
COPY . .
WORKDIR "/src/src/SIM.API"
RUN dotnet build "./SIM.API.csproj" -c $BUILD_CONFIGURATION -o /app/build

FROM build AS publish
ARG BUILD_CONFIGURATION=Release
RUN dotnet publish "./SIM.API.csproj" -c $BUILD_CONFIGURATION -o /app/publish /p:UseAppHost=false

FROM base AS final
WORKDIR /app
COPY --from=publish /app/publish .
ENTRYPOINT ["dotnet", "SIM.API.dll"]
