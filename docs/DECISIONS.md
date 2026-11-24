# Architectural Decision Records (ADRs) - DevPulse

## ADR 001: Technology Stack Baseline & Tooling Versions
- **Status:** Accepted
- **Context:** DevPulse is an automated API & application monitoring platform requiring robust concurrency, high performance, strict SSRF security, real-time live updates, and an enterprise-grade UI.
- **Decision:**
  - **Backend:** Java 21, Spring Boot 3.5.3 (modular monolith), Spring Web, Spring Security, Spring Data JPA (Hibernate 6), Spring Validation, Spring WebSocket (STOMP), Spring Mail, Apache HttpClient 5 via Spring `RestClient`, Flyway, PostgreSQL 16+, Springdoc OpenAPI, Actuator + Micrometer, Maven.
  - **Frontend:** Angular 21 (standalone components, Signals, control flow `@if`/`@for`/`@switch`, OnPush), TypeScript strict, Tailwind CSS + Flowbite, Apache ECharts, `@stomp/rx-stomp` / `@stomp/stompjs`, `date-fns`.
  - **Infrastructure:** Docker Compose (PostgreSQL, Spring Boot backend, Angular on Nginx, Mailpit SMTP in dev).
- **Consequences:** Clean separation of concerns, zero mock data, rock-solid typing, and reproducible containerized builds.

## ADR 002: Realtime Architecture with STOMP over WebSocket & REST Source-of-Truth
- **Status:** Accepted
- **Context:** Live dashboard updates must reflect check outcomes, state changes, alerts, and incidents without requiring page reloads, while maintaining strict multi-tenant isolation.
- **Decision:**
  - WebSocket with STOMP broker; `/ws` endpoint with Bearer JWT auth on `CONNECT`.
  - Private per-user queues `/user/queue/*` (`monitors`, `alerts`, `incidents`, `notifications`). Topic broadcasts are rejected to eliminate cross-tenant data leaks.
  - PostgreSQL is the sole authoritative source of truth. STOMP events are dispatched post-commit (`@TransactionalEventListener(phase = AFTER_COMMIT)`). On reconnection, clients resynchronize with REST.
- **Consequences:** Fast responsive UI, resilient against dropped sockets, guaranteed zero cross-user leakage.

## ADR 003: No AI Features in Scope
- **Status:** Accepted
- **Context:** The Master Prompt explicitly forbids AI features, LLM integrations, and anomaly detection services (section 4, rule 5; section 5).
- **Decision:** No Gemini API or other AI/LLM integration is included in DevPulse. Incident root cause analysis and recommendations rely exclusively on deterministic cause-mapping rules and the predefined recommendation catalogue.
- **Consequences:** Eliminates external AI dependencies, API keys, network egress requirements, and non-deterministic behavior.

## ADR 004: Soft Deletion and Ownership Isolation
- **Status:** Accepted
- **Context:** Users own monitors, alerts, and incidents. Historical incidents and metrics must be preserved for post-mortems even if a monitor is deleted.
- **Decision:**
  - Monitors utilize soft deletion (`deleted_at IS NOT NULL`, `enabled=false`).
  - Strict ownership validation: user B accessing user A's resource yields HTTP 404 (preventing resource enumeration).
  - Admin role has read-only cross-user view (`scope=all`), but cannot alter or delete another user's monitors or incidents.
- **Consequences:** Prevents accidental data destruction and ensures absolute multi-tenant confidentiality.
