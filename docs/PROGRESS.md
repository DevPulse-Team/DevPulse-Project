# DevPulse: progress and repair log

Last updated: 2026-11-28

## 1. Where things stand

| Area | State | Evidence (2026-11-28, Windows 10, JDK 21.0.13, Node 24.11, PostgreSQL 16 local) |
|---|---|---|
| Backend compile | Fixed | `mvn -B verify` → BUILD SUCCESS, jar packaged |
| Backend tests | 104 / 104 pass | `mvn -B verify` (includes a Spring context load against real PostgreSQL with Flyway + Hibernate `validate`) |
| Backend runtime | Runs | `mvn spring-boot:run` (dev profile): Flyway V1–V7 applied, bootstrap admin created, scheduler checking real endpoints |
| REST smoke test | Pass | login/refresh/`users/me`, monitor create (201), duplicate name (409), SSRF target (422 `URL_NOT_ALLOWED`), unauthenticated (401 problem+json), analytics, alerts, incidents, notifications, recommendations, users, invitations, system settings: all 200 |
| Realtime | Works | Browser receives `METRIC_UPDATED`; monitor header refreshes without reload |
| Frontend build | Pass | `ng build` (production) with no errors; ECharts chunk 1.14 MB → 581 kB after tree-shaking |
| Frontend tests | 28 / 28 pass | `ng test --watch=false` (Vitest) |
| Strict CSP | Pass | Production build served with the nginx CSP header: login, dashboard, charts and WebSocket work with no CSP violations |
| Docker Compose / CI docker job | Not run here | Docker is not installed on this machine; files reviewed and corrected (see §3), but not executed |
| Testcontainers / WireMock suites from Part B §19 | Not present | The existing tests are unit tests plus one context-load test against a local PostgreSQL |

## 2. Execution errors that were reported, and their root causes

All 53 compilation errors came from four mismatches between code written in different generation passes:

| Error | Root cause | Fix |
|---|---|---|
| `cannot find symbol: class CurrentUser` (40×) | Controllers used an annotation that was never created | Added `auth/security/CurrentUser` (meta-annotation over `@AuthenticationPrincipal(errorOnInvalidType = true)`), as listed in Part B §11 |
| `package com.devpulse.common.dto does not exist` | `PageResponse` lives in `common.response` | Corrected imports (4 main files, 1 test) |
| `ErrorCode.LIMIT_EXCEEDED` / `VALIDATION_ERROR` missing | Names differ from the §14 catalogue | Use `MONITOR_LIMIT_REACHED` / `VALIDATION_FAILED` |
| Test sources (≈40 errors once main compiled) | Tests targeted APIs that do not exist (`UserPrincipal(UUID,…)`, `PageResponse.items()`, `findByIdAndOwner` on monitors, `SystemSettingsRepository`, …) | Rewrote the calls against the real APIs; `AuthorizationMatrixTest` rewritten |

## 3. Defects found while making it run (not in the reported log)

Backend
- **App could not start:** Hibernate schema validation failed (`redirect_count` SMALLINT, `token_hash` CHAR(64), `recommendation_categories` JSONB). Mapped the entities to the migrations, which are the source of truth.
- **Bootstrap admin crashed startup:** `UserSettings` assigned its `@MapsId` id manually, so Spring Data merged instead of persisting (optimistic-lock exception). Same bug affected invitation registration.
- **Monitor list, analytics and check history returned 500:** PostgreSQL could not type null query parameters (`lower(bytea)`, `could not determine data type of parameter`). Typed casts added.
- **Live monitor events never reached clients:** published from inside an `afterCommit` callback (ADR 007).
- **Email notifications were never sent:** implemented (ADR 008).
- **Security:** ADMIN could acknowledge/resolve other users' alerts and incidents and edit their alert rules (forbidden by §14/§18), fixed and covered by tests. Hard-coded JWT secret and admin password defaults removed; weak JWT keys were zero-padded instead of rejected. `SecretMasker` leaked bearer tokens (`authorization: Bearer <jwt>`). Spring's default user logged a generated password at startup. Dev profile forced `allow-private-targets=true` (ADR 009).
- **Contract gaps:** unauthenticated requests got 403 instead of 401; `@SafeUrl` rejections returned 400 instead of 422 `URL_NOT_ALLOWED`; `httpMethod` was required although optional in §14; no optimistic locking on monitor updates (ADR 006); `uptime24hPct` always null; `activeIncidents` hard-coded to 0; empty buckets reported as 100% availability / 0% errors; invite links pointed to `/accept-invitation` instead of `/register`; health reported DOWN whenever no SMTP server was running; no page-size cap.

Frontend
- `tailwind.config.js` is ignored by Tailwind v4: every `primary-*` class rendered nothing and `dark:` followed the OS instead of the toggle.
- Toasts were only mounted inside the authenticated layout (sign-up confirmation never showed); 401s raised a toast before the silent refresh; requests queued behind a failed refresh hung forever.
- `proxy.conf.json` was not wired into `ng serve`, so the dev server could not reach the API.
- Delete dialogs bound a non-existent `(closeModal)` output; clickable `div`s were not keyboard-operable; fabricated values ("Normal Operations" badge, "Engine Online", `'100%'` fallbacks); saving recommendations overwrote the user's categories; unused "Phase 3" placeholder component.

Infrastructure
- Compose backend healthcheck targeted port 8080 while actuator runs on 8081, so the frontend (which waits for a healthy backend) would never start; CI polled the same wrong port.
- No `frontend/.dockerignore`: the host's `node_modules` would overwrite the image's.
- Angular inlined critical CSS with an `onload` handler that the CSP blocks.
- Compose published PostgreSQL and the backend in the production file and carried fallback secrets.

## 4. Frontend redesign

See ADR 005. Every page was rebuilt on a shared token system and component classes (`panel`, `btn`, `input`, `data-table`, `tabs`), with loading skeletons, error states with retry and trace id, empty states that point to the next action, pagination, keyboard-operable dialogs (focus trap, Esc, focus return), an off-canvas navigation drawer below `lg`, live-row highlighting and reduced-motion support. New: `/incidents/:id` deep links, `/register`, 403/404 pages, admin system-limit settings, recommendation category toggles, inline alert-rule editing, per-monitor charts, notification day grouping, navbar notification preview and global monitor search (`?q=`).

## 5. Remaining work

- Run `docker compose up` and the CI `docker` job on a machine with Docker (not possible here).
- Part B §19 test suites that need Testcontainers/WireMock (integration tests per endpoint, SSRF redirect/DNS-rebinding tests with WireMock) are not written yet.
- Invitation emails (§14 "email sent if SMTP configured") are not sent; the link is shown to the admin once.
- Sort-field whitelisting on list endpoints (§14) is not enforced.
- Alert detail page (`/alerts/:id`) and ADMIN `scope=all` toggles in the UI are not built.
- Prometheus/Grafana stack: intentionally absent; Part B §5 lists it as an extension (Micrometer metrics are exposed on the management port).
