# DevPulse

**DevPulse** is a full-stack automated API and web application monitoring platform with real-time telemetry, rule-based alerting, incident lifecycle tracking, and actionable troubleshooting recommendations.

It periodically probes HTTP/HTTPS endpoints from outside your network, computes availability and latency percentiles (P50, P95, P99), opens alerts and incidents when thresholds are breached, and streams live updates to the browser over WebSockets (STOMP).

---

## Key Features

* **Scheduled HTTP/HTTPS Monitoring:** Configurable check intervals (down to 10s), timeouts, HTTP methods (`GET` / `HEAD`), expected status code ranges (e.g., `200-299,304`), redirect following, and response body keyword assertions.
* **State Machine & Telemetry:** Tracks endpoint health across `UP`, `DEGRADED` (latency threshold exceeded), `DOWN` (consecutive failure threshold reached), and `UNKNOWN` states, with a 60-check visual pulse strip and historical logs.
* **Analytics & Latency Percentiles:** Real-time and historical charts (1h, 24h, 7d, 30d) powered by Apache ECharts, displaying uptime percentage, error rates, slowest endpoints, and P50/P95/P99 response time distributions, backed by hourly metric aggregation and automated retention jobs.
* **Rule-Based Alerting Engine:** Every monitor is provisioned with three configurable rules (`CONSECUTIVE_FAILURES`, `HIGH_LATENCY_P95`, `HIGH_ERROR_RATE`) featuring deduplication, cooldown windows, severity levels (`WARNING` / `CRITICAL`), and automatic recovery resolution.
* **Incident Management & Guided Troubleshooting:** Groups related alerts into a single incident with a full audit timeline (`CREATED`, `ALERT_ATTACHED`, `ACKNOWLEDGED`, `RESOLVED`, `RECOMMENDATION_ATTACHED`), similar past incidents lookup, and cause-matched remediation steps (`HTTP_500`, `HTTP_503`, `TIMEOUT`, `HIGH_LATENCY`, `CONNECTION_ERROR`, `HIGH_ERROR_RATE`).
* **Real-Time Live Updates (WebSocket / STOMP):** Instant UI updates, live navigation badges, and toast notifications over private user queues (`/user/queue/monitors`, `/alerts`, `/incidents`, `/notifications`) with automatic JWT renewal and REST resynchronization on reconnect.
* **Notifications (In-App & Email):** Unread badge counter, daily grouped notification center, and asynchronous SMTP email delivery (Mailpit-ready in development) with query-string secret masking.
* **Security & Multi-Tenant Isolation:**
  * **SSRF Protection:** Blocks private, loopback, link-local, cloud metadata (`169.254.169.254`), non-canonical IP encodings (hex/decimal/IPv6-mapped), and unauthorized ports on both initial URLs and every redirect hop.
  * **Authentication & RBAC:** In-memory JWT access tokens (15-minute TTL) paired with `HttpOnly` rotating refresh token cookies (with reuse-detection family revocation), invite-only user registration, account lockout protection, and strict `USER` / `ADMIN` isolation.
  * **RFC 9457 Problem Details:** Standardized API error responses with request correlation (`X-Request-Id` / `traceId`).

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Backend** | Java 21, Spring Boot 3.5.3, Spring Security, Spring Data JPA, Spring WebSocket (STOMP), Flyway, Micrometer / Actuator, OpenAPI (Swagger UI) |
| **Database** | PostgreSQL 16 (with Flyway schema migrations `V1`–`V7`) |
| **Frontend** | Angular (Standalone Components, Signals, Reactive Forms, OnPush), Tailwind CSS, RxJS, `@stomp/rx-stomp`, Apache ECharts |
| **Testing & QA** | JUnit 5, Mockito, ArchUnit (backend architecture rules), Vitest (frontend unit & interceptor tests) |
| **DevOps & Local Mail** | Docker, Docker Compose, Nginx, Mailpit |

---

## Architecture Overview

```text
┌───────────────────┐     HTTP / WebSocket (STOMP)     ┌──────────────────────────────┐
│  Angular Frontend │ ◄──────────────────────────────► │     Spring Boot Backend      │
│  (Signals/ECharts)│                                  │                              │
└───────────────────┘                                  │  ┌────────────────────────┐  │
                                                       │  │     CheckScheduler     │  │
                                                       │  └───────────┬────────────┘  │
                                                       │              ▼               │
┌───────────────────┐          SMTP (Async)            │  ┌────────────────────────┐  │
│  Mailpit / SMTP   │ ◄────────────────────────────────┼──┤   HttpCheckExecutor    │  │
└───────────────────┘                                  │  │   (SSRF-Validated)     │  │
                                                       │  └───────────┬────────────┘  │
                                                       │              ▼               │
┌───────────────────┐         Spring Data JPA          │  ┌────────────────────────┐  │
│   PostgreSQL 16   │ ◄────────────────────────────────┼──┤ CheckResultBatchWriter │  │
└───────────────────┘                                  │  └───────────┬────────────┘  │
                                                       │              │ (afterCommit) │
                                                       │              ▼               │
                                                       │  ┌────────────────────────┐  │
                                                       │  │     AlertEvaluator     │  │
                                                       │  │ & RealtimePublisher    │  │
                                                       │  └────────────────────────┘  │
                                                       └──────────────────────────────┘
```

---

---

---

## Demo

Watch the complete walkthrough of DevPulse in action (dashboard telemetry, HTTP/HTTPS health checks, SSRF protection, alerting rules, incident management, and user invitations):

[![Watch Demo on YouTube](https://img.shields.io/badge/YouTube-Watch_Demo-red?style=for-the-badge&logo=youtube)](https://www.youtube.com/watch?v=UciBkdaPtxI&t=10s)

---



## Getting Started

### Prerequisites

* **Option A (Docker):** Docker & Docker Compose
* **Option B (Local Development):** Java 21, Maven 3.9+, Node.js 20+, and PostgreSQL 16

## Getting Started

### Prerequisites

* **Option A (Docker):** Docker & Docker Compose
* **Option B (Local Development):** Java 21, Maven 3.9+, Node.js 20+, and PostgreSQL 16

---

### Option A: Run with Docker Compose

1. **Create an `.env` file** in the project root:
   ```env
   POSTGRES_DB=devpulse
   POSTGRES_USER=devpulse
   POSTGRES_PASSWORD=devpulse_secure_password_dev
   DEVPULSE_JWT_SECRET=change-me-to-a-32-byte-minimum-secret-key-1234
   DEVPULSE_ADMIN_EMAIL=admin@devpulse.test
   DEVPULSE_ADMIN_PASSWORD=AdminPassword123!
   DEVPULSE_ALLOW_PRIVATE_TARGETS=false
   ```

2. **Start the full stack** (PostgreSQL, Backend, Frontend, and Mailpit):
   ```bash
   docker compose up -d --build
   ```

3. **Access the services:**
   * **Web Application:** `http://localhost`
   * **Backend API & Swagger UI:** `http://localhost:8080/swagger-ui.html`
   * **Mailpit (Email testing UI):** `http://localhost:8025`

---

### Option B: Run Locally (Without Docker)

1. **Database Setup:**
   Ensure PostgreSQL 16 is running on `localhost:5432` with a database named `devpulse` and user/password `devpulse` / `devpulse_secure_password_dev` (or configure `SPRING_DATASOURCE_*` environment variables). Flyway will automatically apply migrations `V1` through `V7` on startup.

2. **Start the Backend:**
   ```bash
   cd backend
   DEVPULSE_ADMIN_EMAIL=admin@devpulse.test DEVPULSE_ADMIN_PASSWORD=AdminPassword123! mvn spring-boot:run "-Dspring-boot.run.profiles=dev"
   ```
   The API starts on `http://localhost:8080` (Actuator health/metrics on `http://localhost:8081`).

3. **Start the Frontend:**
   ```bash
   cd frontend
   npm install
   npm start
   ```
   Open `http://localhost:4200` and sign in with your configured `DEVPULSE_ADMIN_EMAIL` and `DEVPULSE_ADMIN_PASSWORD`.

---

## Project Structure

```text
DevPulse/
├── backend/
│   ├── src/main/java/com/devpulse/
│   │   ├── alert/           # Alert rules, AlertEvaluator engine, alert lifecycle
│   │   ├── analytics/       # Uptime, error-rate, and P50/P95/P99 percentile series
│   │   ├── auth/            # JWT security, refresh token rotation, invitations
│   │   ├── check/           # CheckScheduler, HttpCheckExecutor, CheckResultBatchWriter
│   │   ├── common/          # RFC 9457 ProblemDetails, traceId filter, secret/URL maskers
│   │   ├── config/          # Security, CORS, Async, Scheduling, OpenAPI configs
│   │   ├── incident/        # Incident grouping, timeline events, recommendations
│   │   ├── metric/          # HourlyAggregationJob & RetentionJob
│   │   ├── monitor/         # Monitor CRUD, state machine, SSRF UrlValidator & IpAddressPolicy
│   │   ├── notification/    # In-app notifications & async EmailSender
│   │   ├── realtime/        # WebSocket/STOMP config, interceptor, session expiry reaper
│   │   ├── recommendation/  # Troubleshooting knowledge base
│   │   ├── settings/        # User preferences & system-wide limits
│   │   └── user/            # User management & RBAC
│   └── src/main/resources/
│       └── db/migration/    # Flyway SQL migrations (V1 to V7)
├── frontend/
│   └── src/app/
│       ├── core/            # Guards, single-flight auth/error interceptors, models, services
│       ├── features/        # Dashboard, Monitors, Analytics, Alerts, Incidents, Notifications, Settings
│       ├── layout/          # Main layout, translucent navbar, responsive sidebar
│       └── shared/          # ECharts wrapper, badges, modals, pagination, formatters
├── docker-compose.yml
└── docker-compose.override.yml
```

---

## Running Tests

* **Backend (Unit & Architecture Tests):**
  ```bash
  cd backend
  mvn test
  ```
* **Frontend (Vitest Suite):**
  ```bash
  cd frontend
  npm test
  ```
