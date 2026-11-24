# DevPulse Architecture Overview

```mermaid
flowchart LR
  subgraph Browser
    NG[Angular SPA<br/>REST + STOMP]
  end
  subgraph Nginx
    PX[Static files + reverse proxy<br/>/api, /ws]
  end
  subgraph Backend[Spring Boot - modular monolith]
    API[REST controllers]
    WS[STOMP /ws]
    SCH[Scheduler @Scheduled]
    EX[Bounded check executor]
    Q[(BlockingQueue)]
    BW[Batch writer]
    AL[Alert / Incident / Recommendation engines]
    NT[Notification + Email]
    PUB[Realtime publisher]
  end
  DB[(PostgreSQL)]
  T[(Monitored HTTP targets)]
  SMTP[(SMTP - Mailpit)]

  NG --> PX --> API
  NG <--> PX <--> WS
  SCH -->|claim due monitors| DB
  SCH --> EX -->|HTTP checks, SSRF guarded| T
  EX --> Q --> BW -->|batch insert + state| DB
  BW -. after commit events .-> AL --> DB
  AL -. events .-> NT --> SMTP
  AL -. events .-> PUB --> WS
  BW -. events .-> PUB
  API --> DB
```

## System Modules
- **`auth`**: Stateless JWT authentication, rotating refresh tokens (HttpOnly cookies), invitation onboarding, account lockout.
- **`user`**: User profiles, roles (`ADMIN`, `USER`), password management, user invitations.
- **`settings`**: User settings (general, monitoring, recommendations, notifications) and system operational settings.
- **`monitor`**: Monitor CRUD, safe URL validation, scheduling defaults, pause/resume, soft deletion.
- **`check`**: Automatic execution engine, SSRF protection (`UrlValidator`, `IpAddressPolicy`, guarded DNS), bounded thread pool, `CheckResultQueue` + batch persistence, status classification.
- **`metric`**: Hourly aggregation rollups (`metric_aggregations`), retention purge jobs.
- **`analytics`**: Availability %, P50/P95/P99 latency percentiles, error rate, time-bucketed series, slowest monitors ranking.
- **`alert`**: 3 standard rules (`CONSECUTIVE_FAILURES`, `HIGH_LATENCY_P95`, `HIGH_ERROR_RATE`), deduplication, cooldown policy, lifecycle state machine.
- **`incident`**: Incident creation from critical alerts, incident timeline, cause mapping, resolution cascade, similar incident matching.
- **`recommendation`**: Predefined actionable remediation catalogue linked to incident causes.
- **`notification`**: In-app notifications and asynchronous email alerts.
- **`realtime`**: STOMP over WebSocket with user queue isolation (`/user/queue/*`), token lifecycle management, post-commit publishing.
