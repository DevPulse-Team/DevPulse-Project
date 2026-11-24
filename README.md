# DevPulse — Intelligent API & Application Monitoring Platform

DevPulse is an enterprise-grade automated monitoring platform that observes HTTP/HTTPS applications and APIs from the outside. It tracks latency (P50/P95/P99), evaluates availability, detects outages with hysteresis, raises deduplicated alerts, drives structured incident workflows, provides actionable recommendations, and delivers live real-time updates via WebSocket/STOMP.

## Tech Stack
- **Backend:** Java 21, Spring Boot 3.5.3, Spring Security, Spring Data JPA, PostgreSQL 16, Flyway, Apache HttpClient 5, STOMP/WebSocket, Micrometer, Springdoc OpenAPI.
- **Frontend:** Angular 21, Standalone Components, Signals, Flowbite + Tailwind CSS, Apache ECharts, `@stomp/rx-stomp`.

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
   docker compose up --build
   ```
4. Access the applications:
   - **Frontend Dashboard:** [http://localhost](http://localhost)
   - **Backend API Docs (Swagger):** [http://localhost:8080/swagger-ui.html](http://localhost:8080/swagger-ui.html)
   - **Actuator Health:** [http://localhost:8080/actuator/health](http://localhost:8080/actuator/health)
   - **Mailpit Web UI (Dev):** [http://localhost:8025](http://localhost:8025)

## Development Setup

### Backend
Requirements: Java 21+, Maven 3.9+
```bash
cd backend
mvn clean compile
mvn test
mvn spring-boot:run
```

### Frontend
Requirements: Node.js 20+, npm 10+
```bash
cd frontend
npm install
npm start
```
Frontend dev server runs at [http://localhost:4200](http://localhost:4200) proxying `/api` and `/ws` to `localhost:8080`.
