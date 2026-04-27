# SIM — Server Infrastructure Monitoring and Management System

A full-stack platform for monitoring and managing Linux server infrastructure. Manage Docker containers, system services, processes, and files across multiple nodes from a single dashboard — with real-time metrics, alerts, and a built-in web terminal.

![.NET](https://img.shields.io/badge/.NET_9-512BD4?logo=dotnet&logoColor=white)
![React](https://img.shields.io/badge/React_19-61DAFB?logo=react&logoColor=black)
![Python](https://img.shields.io/badge/Python_3.11-3776AB?logo=python&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL_15-4169E1?logo=postgresql&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-2496ED?logo=docker&logoColor=white)

## Features

- **Multi-server management** — Add and monitor multiple Linux servers from one place
- **Docker container management** — Start, stop, restart, redeploy, inspect containers; manage images, volumes, and networks
- **Docker Compose support** — View and manage compose services, track deploy history
- **System services** — Monitor and control systemd services (start/stop/restart/enable/disable)
- **Process management** — List running processes, kill by PID
- **File browser** — Browse, read, edit, upload, download files on remote servers
- **Web terminal** — Full interactive terminal via WebSocket (SignalR)
- **Real-time metrics** — CPU, memory, disk, network usage via Prometheus integration
- **Alerts & notifications** — Email (SMTP/Brevo) and Telegram alerts
- **Audit logging** — Track all user actions across the system
- **User management** — Role-based access control (Admin/User), server assignments with granular permissions
- **Light/Dark theme** — System-aware theme with manual toggle
- **Auto-update agents** — Watchtower keeps agents up-to-date automatically
- **Centralized logging** — Structured logs via OpenTelemetry → Grafana Alloy → Loki

## Screenshots

<!-- Replace these placeholders with actual screenshots -->

| Dashboard | Server Detail |
|:-:|:-:|
| ![Dashboard](docs/screenshots/dashboard.png) | ![Server Detail](docs/screenshots/server-detail.png) |

| Docker Containers | Web Terminal |
|:-:|:-:|
| ![Containers](docs/screenshots/containers.png) | ![Terminal](docs/screenshots/terminal.png) |

## Architecture

```
                          ┌──────────────────────┐
                          │       Browser         │
                          │  React 19 + Vite SPA  │
                          └──────────┬───────────┘
                                     │ REST / SignalR
                ┌────────────────────▼─────────────────────┐
                │            Central Server                 │
                │                                           │
                │  ┌──────────────────────────────────┐    │
                │  │  SIM API (.NET 9)    :8081       │    │
                │  │  MediatR · JWT · EF Core         │    │
                │  └──────┬───────────────┬───────────┘    │
                │         │               │                │
                │  ┌──────▼───────┐ ┌─────▼────────────┐  │
                │  │ PostgreSQL   │ │  Alloy → Loki    │  │
                │  │   :5432      │ │  :4317    :3100   │  │
                │  └──────────────┘ └──────────────────┘  │
                │  ┌──────────────┐ ┌──────────────────┐  │
                │  │ Prometheus   │ │  Grafana         │  │
                │  │   :9090      │ │   :3001          │  │
                │  └──────────────┘ └──────────────────┘  │
                │  ┌──────────────────────────────────┐    │
                │  │  Frontend (nginx)    :3000       │    │
                │  └──────────────────────────────────┘    │
                └────────────────────┬─────────────────────┘
                                     │ HTTP + API Key
                  ┌──────────────────┼──────────────────┐
                  │                  │                   │
           ┌──────▼──────┐   ┌──────▼──────┐   ┌───────▼─────┐
           │  Node A      │   │  Node B      │   │  Node C      │
           │  Agent :9200 │   │  Agent :9200 │   │  Agent :9200 │
           │  node_export │   │  node_export │   │  node_export │
           │  + Watchtower│   │  + Watchtower│   │  + Watchtower│
           └─────────────┘   └─────────────┘   └──────────────┘
```

- **Central server** runs the SIM API, PostgreSQL, Frontend, Loki/Alloy (Docker), and Prometheus + Grafana (systemd).
- **Each managed node** runs a lightweight Agent (Python FastAPI) behind an API-key-secured endpoint, plus `node_exporter` for Prometheus scraping and Watchtower for auto-updates.

## Tech Stack

| Layer | Technology |
|---|---|
| Backend | ASP.NET Core 9, EF Core 9, MediatR, SignalR, Serilog |
| Frontend | React 19, TypeScript 5.9, Vite 8, TailwindCSS 4, Zustand, React Query |
| Agent | Python 3.11, FastAPI, Docker SDK, psutil, WebSockets |
| Database | PostgreSQL 15 |
| Monitoring | Prometheus + node_exporter, Grafana |
| Logging | Grafana Loki 3.2 + Alloy 1.6 (OpenTelemetry) |
| CI/CD | GitHub Actions → Docker Hub → SSH deploy |

---

## Deployment (Production)

### Prerequisites

- A **central server** (Linux) with Docker & Docker Compose installed
- One or more **managed nodes** (Linux) with Docker installed
- SSH access to all servers
- Prometheus & Grafana (installed on central server, see below)
- `node_exporter` on each managed node (for Prometheus scraping)

### Step 1 — Central Server

SSH into your central server and set up the SIM stack:

```bash
mkdir -p ~/sim-stack && cd ~/sim-stack
```

Copy the deploy files from `deploy/central/` in the repo: `compose.yaml`, `loki-config.yaml`, `alloy-config.alloy`.

Create the `.env` file (see `deploy/central/.env.example` for reference):

```env
# Database
DB_USER=postgres
DB_PASSWORD=<strong-password>
DB_NAME=sim_db

# JWT
JWT_ISSUER=sim-api
JWT_AUDIENCE=sim-client
JWT_KEY=<random-string-min-32-chars>

# SMTP (optional — for email alerts)
SMTP_USER=<your-smtp-login>
SMTP_PASS=<your-smtp-password>
SMTP_TO=alerts@example.com
SMTP_FROM=sim-alerts@example.com

# Agent shared secret
AGENT_API_KEY=<your-agent-api-key>

# Prometheus (optional — for metrics)
PROMETHEUS_URL=http://<central-server-internal-ip>:9090
```

Start all services:

```bash
docker compose up -d
```

This starts: PostgreSQL, SIM API (:8081), Frontend (:3000), Loki (:3100), and Alloy (:4317).

#### Install Prometheus & Grafana (systemd)

Prometheus and Grafana run as native systemd services on the central server (not in Docker):

```bash
sudo apt install prometheus
sudo systemctl enable --now prometheus

sudo apt install -y apt-transport-https software-properties-common
sudo wget -q -O /usr/share/keyrings/grafana.key https://apt.grafana.com/gpg.key
echo "deb [signed-by=/usr/share/keyrings/grafana.key] https://apt.grafana.com stable main" | sudo tee /etc/apt/sources.list.d/grafana.list
sudo apt update && sudo apt install grafana
sudo systemctl enable --now grafana-server
```

Add scrape targets in `/etc/prometheus/prometheus.yml`:

```yaml
scrape_configs:
  - job_name: 'node_225'
    static_configs:
      - targets: ['<node-internal-ip>:9100']
  - job_name: 'node_223'
    static_configs:
      - targets: ['<node-internal-ip>:9100']
```

Then reload: `sudo systemctl reload prometheus`

> All communication between central server and managed nodes uses **internal/private IPs**. Ensure nodes are on the same network or connected via VPN.

### Step 2 — Each Managed Node

SSH into each server you want to monitor:

```bash
sudo apt install prometheus-node-exporter
sudo systemctl enable --now prometheus-node-exporter  # :9100
```

Verify connectivity from the central server before proceeding:

```bash
telnet <node-internal-ip> 9100   # node_exporter
telnet <node-internal-ip> 9200   # agent (after starting below)
```

```bash
mkdir -p ~/sim-agent && cd ~/sim-agent
```

Copy the deploy files from `deploy/agent/` in the repo: `compose.yaml`, `agent.config.example.json`.

Create `.env`:

```env
AGENT_API_KEY=<same-key-as-central-server>
DOCKER_USER=<dockerhub-username>
DOCKER_PASS=<dockerhub-access-token>
```

Create `agent.config.json` (see `deploy/agent/agent.config.example.json`):

```json
{
  "node": {
    "name": "my-server-01",
    "role": "worker"
  },
  "features": {
    "services": {
      "enabled": true,
      "watch": ["ssh", "docker", "nginx", "cron"]
    }
  }
}
```

Start the agent:

```bash
docker compose up -d
```

This starts the **SIM Agent** (:9200) and **Watchtower** (auto-updates the agent every 2 minutes).

### Step 3 — Register the Node in SIM

1. Open the SIM frontend at `http://<central-server-internal-ip>:3000`
2. Log in with the default admin account
3. Go to **Admin → Servers → Add Server**
4. Enter the node's internal IP and agent URL (`http://<node-internal-ip>:9200`)

---

## Development Setup

### Prerequisites

- [.NET 9 SDK](https://dotnet.microsoft.com/download/dotnet/9.0)
- [Node.js 22+](https://nodejs.org/) with npm
- [Python 3.11+](https://www.python.org/)
- [Docker](https://docs.docker.com/get-docker/) & Docker Compose

### 1. Start local infrastructure

```bash
docker compose -f deploy/compose.yaml up -d
```

### 2. Backend (API)

```bash
cd src/SIM/SIM.API
dotnet ef database update
dotnet run
```

### 3. Frontend

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

### 4. Agent (optional, for local testing)

```bash
cd agent
pip install -r requirements.txt
AGENT_API_KEY=your_key uvicorn app.main:app --host 0.0.0.0 --port 9200
```

---

## Environment Variables

### Central Server (.env)

| Variable | Description | Required |
|---|---|:-:|
| `DB_USER` | PostgreSQL username | Yes |
| `DB_PASSWORD` | PostgreSQL password | Yes |
| `DB_NAME` | Database name | Yes |
| `JWT_KEY` | JWT signing secret (min 32 chars) | Yes |
| `JWT_ISSUER` | JWT issuer claim | Yes |
| `JWT_AUDIENCE` | JWT audience claim | Yes |
| `AGENT_API_KEY` | Shared secret for agent auth | Yes |
| `SMTP_USER` | SMTP login | No |
| `SMTP_PASS` | SMTP password | No |
| `SMTP_FROM` | Alert sender email | No |
| `SMTP_TO` | Alert recipient email | No |
| `PROMETHEUS_URL` | Prometheus base URL | No |

### Agent Node (.env)

| Variable | Description | Required |
|---|---|:-:|
| `AGENT_API_KEY` | Must match central server's key | Yes |
| `DOCKER_USER` | Docker Hub username (for Watchtower) | Yes |
| `DOCKER_PASS` | Docker Hub access token | Yes |

### Agent Config (agent.config.json)

| Field | Description |
|---|---|
| `node.name` | Display name for this server in SIM |
| `node.role` | `central` or `worker` |
| `features.services.enabled` | Enable systemd service monitoring |
| `features.services.watch` | List of service names to monitor |

---

## CI/CD & Deployment

Three GitHub Actions workflows handle automated builds:

| Workflow | Trigger path | What it does |
|---|---|---|
| `deploy-api.yml` | `src/**` | Build .NET API → push to Docker Hub → SSH deploy |
| `deploy-frontend.yml` | `frontend/**` | Build Vite app → push to Docker Hub → SSH deploy |
| `deploy-agent.yml` | `agent/**` | Build agent image → push to Docker Hub → SSH deploy |

All workflows trigger on push to `dev` or `main` branches.

### Required GitHub Secrets

| Secret | Description |
|---|---|
| `DOCKER_USERNAME` | Docker Hub username |
| `DOCKER_PASSWORD` | Docker Hub password or access token |
| `SERVER_IP` | Central server IP address |
| `SERVER_USER` | SSH username |
| `SERVER_SSH_KEY` | SSH private key for deployment |
| `API_BASE_URL` | Production API URL (used by frontend build) |

---

## Project Structure

```
server-infrastructure-monitoring/
├── src/SIM/
│   ├── SIM.API/             # ASP.NET Core Web API + Controllers
│   ├── SIM.Application/     # Use cases, CQRS handlers (MediatR)
│   ├── SIM.Domain/          # Entities, interfaces
│   └── SIM.Infrastructure/  # EF Core, migrations, external services
├── frontend/                # React SPA (Vite + TailwindCSS)
├── agent/                   # Python FastAPI agent for managed nodes
├── deploy/
│   ├── central/             # Central server: compose, .env, Loki, Alloy
│   ├── agent/               # Agent node: compose, .env, config
│   └── compose.yaml         # Local dev infrastructure
├── .github/workflows/       # CI/CD pipelines
└── benchmarks/              # Performance testing scripts
```

## Default Credentials

The database is seeded with a default admin account:

- **Username:** `admin`
- **Role:** Admin

> The default password is set via bcrypt hash in the seed migration. Check `src/SIM/SIM.Infrastructure/Migrations/20260319154038_SeedUserAndAddPasswordHash.cs` for details. Change the password after first login.

## License

Copyright (c) 2026 Pham Tran Viet Anh. All rights reserved.

This project is part of a graduation thesis at National Economics University. Unauthorized reproduction or distribution is prohibited.
