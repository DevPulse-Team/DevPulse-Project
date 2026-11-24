# DevPulse — Intelligent API & Application Monitoring Platform

DevPulse is a high-availability automated monitoring platform that observes HTTP/HTTPS applications and APIs from the outside. It tracks latency (P50/P95/P99), evaluates availability, detects outages with hysteresis, raises deduplicated alerts, drives structured incident workflows, provides actionable recommendations, and delivers live real-time updates via WebSocket/STOMP.

## Tech Stack
- **Backend:** Java 21, Spring Boot 3.5.3, Spring Security, Spring Data JPA, PostgreSQL 16, Flyway, Apache HttpClient 5, STOMP/WebSocket, Micrometer, Springdoc OpenAPI.
- **Frontend:** Angular 21, Standalone Components, Signals, Flowbite + Tailwind CSS v4, Apache ECharts, `@stomp/rx-stomp`, Vitest.

## Repository Architecture & Conformance
- **Zero Mock Data:** Authentic backend-backed domain workflows, real PostgreSQL persistence, and graceful empty states.
- **Private Multi-Tenancy:** Strict user isolation; cross-tenant resource queries return HTTP 404 (ResourceNotFoundException).
- **In-Memory JWT Tokens:** Access tokens are kept strictly in-memory (never in `localStorage` or `sessionStorage`); refresh tokens rotate in secure HttpOnly cookies.
- **SSRF Protection:** Built-in IPv4/IPv6 private/loopback/cloud-metadata CIDR validator with manual HTTP redirect hop verification.
- **WebSocket / STOMP Real Time:** Native WebSocket (`/ws`) per-user private queues (`/queue/monitors`, `/queue/alerts`, `/queue/incidents`, `/queue/notifications`) with post-commit transaction synchronization and 60s soft refresh fallback.

---

## Quick Start (Docker Compose)
1. Clone the repository and navigate to the project directory:
   ```bash
   cd DevPulse
   ```
2. Copy the environment template:
   ```bash
   cp .env.example .env
   ```
3. Start the application stack:
   ```bash
   docker compose up --build -d
   ```
4. Access the applications:
   - **Frontend SaaS UI:** [http://localhost](http://localhost)
   - **Backend API Docs (Swagger UI):** [http://localhost:8080/swagger-ui.html](http://localhost:8080/swagger-ui.html)
   - **Actuator Health Endpoint:** [http://localhost:8080/actuator/health](http://localhost:8080/actuator/health)
   - **Mailpit Web UI (Dev Mail):** [http://localhost:8025](http://localhost:8025)

5. Default Bootstrap Credentials:
   - **Email:** `admin@devpulse.io`
   - **Password:** `AdminPassword123!`

---

## Local Development Setup

### Backend (Java 21 / Spring Boot)
Requirements: Java 21+, Maven 3.9+, PostgreSQL 16
```bash
cd backend
mvn clean compile
mvn test
mvn spring-boot:run
```

### Frontend (Angular 21 / Tailwind CSS)
Requirements: Node.js 22+, npm 10+
```bash
cd frontend
npm ci
npx ng test --watch=false
npm run build
npm start
```
The frontend dev server runs at [http://localhost:4200](http://localhost:4200) proxying `/api` and `/ws` to `localhost:8080`.

---

## Continuous Integration & Quality Gates
- **GitHub Actions (`.github/workflows/ci.yml`):**
  - **Backend Pipeline:** JDK 21 build, Flyway migrations against PostgreSQL service container, Testcontainers test suite.
  - **Frontend Pipeline:** Node 22 build, unit test execution in headless Vitest (`25/25` passing), and production AOT compilation.
  - **Docker Smoke Check:** `docker compose build`, container startup, and `/actuator/health` probe.
- **Dependabot (`.github/dependabot.yml`):** Automated weekly dependency audit across Maven, npm, Docker, and GitHub Actions.
