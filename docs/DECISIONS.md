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

## ADR 005: Visual identity "instrument panel" (deviates from Part B §17 tokens)
- **Status:** Accepted (2026-11-28, requested by the project owner)
- **Context:** The owner asked for a distinctive, production-grade look instead of the generic Flowbite admin template, while keeping Tailwind, ECharts, the page blueprints and every API contract.
- **Decision:**
  - Tokens live in `frontend/src/styles.css` (`@theme static`; Tailwind v4 does not read `tailwind.config.js`, which was removed). Graphite neutrals, one cobalt action colour (`primary-*`), and signal colours reserved for status (UP green, DEGRADED amber, DOWN red).
  - Typography: the platform system UI font (SF Pro / Segoe UI Variable) with size-specific tracking and tabular figures. No web font is fetched, which keeps the nginx CSP strict (`font-src 'self'`). This replaces the §17 "Inter" token.
  - Depth from hairlines; shadows only on floating layers (menus, dialogs, sheets, toasts). Translucent top bar over scrolling content.
  - Signature elements: a plain-language status headline on the dashboard and a 60-check pulse strip on monitor details, both driven by real data.
  - Dark mode is class-driven (`@custom-variant dark`), applied before first paint by `public/theme-init.js` (an external file, because `script-src 'self'` forbids inline scripts), and synced with `PUT /settings/me/general`.
  - Flowbite's JS package is not used; interactive pieces are small standalone Angular components (modal, dropdown, drawer, sheet) as §17 allows.
- **Consequences:** Same structure and behaviour as the specification, with a coherent identity. Status is never shown by colour alone (text + glyph).

## ADR 006: Optimistic locking on monitor updates
- **Status:** Accepted
- **Context:** §14 requires `PUT /monitors/{id}` to be a full replacement including `version`; the implementation ignored it.
- **Decision:** `MonitorResponse` exposes `version`; `UpdateMonitorRequest.version` is required; a mismatch returns 409 `OPTIMISTIC_LOCK_CONFLICT`, and `ObjectOptimisticLockingFailureException` is mapped to the same problem response.

## ADR 007: Realtime fan-out of check results sends immediately
- **Status:** Accepted
- **Context:** `CheckBatchPersistedEvent` is published from an `afterCommit` callback. Registering another after-commit synchronization from there never runs (Spring has already snapshotted the list), so `METRIC_UPDATED` / `MONITOR_STATUS_CHANGED` were silently dropped.
- **Decision:** `RealtimeEventListener` uses `RealtimePublisher.sendMonitorEventNow`. Publishers called inside a live transaction (alerts, incidents, notifications) keep deferring to after-commit.

## ADR 008: Email notifications via an after-commit async listener
- **Status:** Accepted
- **Decision:** `NotificationService` raises `NotificationEmailRequestedEvent`; `EmailSender` handles it `@TransactionalEventListener(AFTER_COMMIT)` + `@Async("mailExecutor")` in its own transaction, moving `email_status` PENDING → SENT/FAILED. Plain-text bodies, URL query masked, no retry (MVP).

## ADR 009: No hard-coded credentials; private SSRF targets are opt-in
- **Status:** Accepted
- **Decision:** No default JWT secret or admin credentials anywhere (YAML, Compose, code). In `dev`, a missing JWT secret produces an ephemeral random key (warning); in `prod`, startup fails. Bootstrap admin is skipped with a warning in `dev` and aborts startup in `prod` when unset. `allow-private-targets` defaults to `false` in every profile, is opt-in through `DEVPULSE_ALLOW_PRIVATE_TARGETS`, and `PrivateTargetsProdGuard` aborts startup if it is enabled in `prod`.
