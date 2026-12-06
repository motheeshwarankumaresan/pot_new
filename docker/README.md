# THE MOTHEE FILES — Isolated Docker Lab Infrastructure

Google AI Studio's preview runtime runs inside a sandboxed gVisor container without a Docker daemon (`docker: not found`).
Therefore, the application server (`server.ts`) implements the authenticated WebSocket PTY gateway protocol and checks for a live Docker Lab Gateway (`LAB_GATEWAY_URL`) or local Docker socket before allowing live container terminal sessions. It **never** fakes or simulates terminal command execution when Docker is offline.

## Architecture for Live Kali PTY Deployment

Deploy the lab stack on a dedicated Linux host with Docker Engine installed:

1. **Isolated Internal Network (`lab_internal`, `internal: true`)**:
   - No outbound internet access from player containers.
   - Only the isolated fictional `target-node` (`172.28.0.20`) is reachable from the player's Kali sandbox.
2. **Hardened Container Defaults**:
   - Non-root `student` user (`UID 10001`), `no-new-privileges:true`, `cap_drop: ALL`, `privileged: false`.
   - CPU (`0.75`), memory (`512m`), and PID (`96`) limits per session container.
   - Automatic idle session timeout (`15 minutes`) and container removal on session exit.
   - Docker socket is NEVER exposed to browser clients; only the backend server authenticates with the gateway using `LAB_GATEWAY_TOKEN`.

## Quick Start on a Docker Host

```bash
cd docker
docker compose build
docker compose up -d target-node
```

Then configure your external PTY gateway service URL in `.env`:

```env
LAB_GATEWAY_URL="http://127.0.0.1:4100"
LAB_GATEWAY_TOKEN="<strong-random-secret>"
```
