# DevPulse

DevPulse watches your HTTP/HTTPS endpoints from outside your network. It records availability, latency percentiles (P50/P95/P99) and error rate, raises deduplicated alerts, opens incidents with a timeline and suggested next steps, notifies you in the app and by email, and pushes live updates over WebSocket/STOMP.

- **Backend:** Java 21, Spring Boot 3.5, Spring Security (JWT + rotating refresh cookie), Spring Data JPA, PostgreSQL 16, Flyway, Apache HttpClient 5, STOMP, Micrometer, Springdoc OpenAPI.
- **Frontend:** Angular 21 (standalone, Signals, OnPush), Tailwind CSS v4, Apache ECharts (tree-shaken), `@stomp/rx-stomp`, Vitest.
- **Infrastructure:** Docker Compose (PostgreSQL, backend, nginx), Mailpit for development email, GitHub Actions, Dependabot.

Design decisions are recorded in [docs/DECISIONS.md](docs/DECISIONS.md); current status and known gaps in [docs/PROGRESS.md](docs/PROGRESS.md).

## Run with Docker Compose

```bash
cp .env.example .env        # then replace every "change-me" value
docker compose up -d --build
```

| What | Where |
|---|---|
| App | http://localhost |
| API through nginx | http://localhost/api/v1 |
| Swagger UI (dev profile) | http://localhost:8080/swagger-ui.html |
| Mailpit (dev) | http://localhost:8025 |

Sign in with `DEVPULSE_ADMIN_EMAIL` / `DEVPULSE_ADMIN_PASSWORD` from your `.env`. The administrator is created only when the database has no users; everyone else joins by invitation (Settings → Users and roles).

`docker compose up` also applies `docker-compose.override.yml` (development: dev profile, PostgreSQL on 127.0.0.1:5432, backend on 127.0.0.1:8080, Mailpit). For a production-shaped stack where only nginx is published:

```bash
docker compose -f docker-compose.yml up -d --build
```

The prod profile refuses to start without `DEVPULSE_JWT_SECRET` (32+ bytes), without bootstrap credentials on an empty database, or with private SSRF targets enabled. Actuator health and Prometheus metrics are on the management port 8081, which is never published.

## Local development

Requirements: JDK 21, Maven 3.9+, PostgreSQL 16, Node.js 22+.

Create the database once:

```sql
-- The dev and test profiles default to this local-only password; override with SPRING_DATASOURCE_PASSWORD.
CREATE ROLE devpulse LOGIN PASSWORD 'devpulse_secure_password_dev';
CREATE DATABASE devpulse OWNER devpulse;
CREATE DATABASE devpulse_test OWNER devpulse;  -- used by the test suite
```

Backend (reads the same variables as Compose; in a POSIX shell `set -a; . ../.env; set +a` loads them):

```bash
cd backend
mvn -B verify                                       # 104 tests
mvn spring-boot:run -Dspring-boot.run.profiles=dev  # http://localhost:8080
```

In the dev profile, a missing `DEVPULSE_JWT_SECRET` falls back to a random key that changes on every restart, and missing admin variables skip the bootstrap with a warning. Set `DEVPULSE_ALLOW_PRIVATE_TARGETS=true` to monitor services on your own network.

Frontend:

```bash
cd frontend
npm ci
npm start                       # http://localhost:4200, proxies /api and /ws to :8080
npx ng test --watch=false       # 28 tests
npm run build                   # production build in dist/frontend/browser
```

## Continuous integration

`.github/workflows/ci.yml` runs three jobs:

1. **backend:** `mvn -B verify` against a PostgreSQL service container.
2. **frontend:** `npm ci`, unit tests, production build, and a report-only `npm audit`.
3. **docker:** builds the production-shaped stack, waits for every healthcheck (`--wait`), then checks through nginx that the app loads, the API answers 401 without a token, and the CSP header is present.
