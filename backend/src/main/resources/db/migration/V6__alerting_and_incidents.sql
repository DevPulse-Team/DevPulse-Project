-- DevPulse Migration V6: Alerting and Incidents

CREATE TABLE alert_rules (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  monitor_id       UUID NOT NULL REFERENCES monitors(id) ON DELETE CASCADE,
  rule_type        VARCHAR(25) NOT NULL CHECK (rule_type IN ('CONSECUTIVE_FAILURES','HIGH_LATENCY_P95','HIGH_ERROR_RATE')),
  threshold_value  NUMERIC(10,2),
  window_minutes   INT CHECK (window_minutes BETWEEN 1 AND 1440),
  min_samples      INT CHECK (min_samples BETWEEN 1 AND 1000),
  severity         VARCHAR(8) NOT NULL CHECK (severity IN ('WARNING','CRITICAL')),
  cooldown_seconds INT NOT NULL DEFAULT 900 CHECK (cooldown_seconds BETWEEN 0 AND 86400),
  enabled          BOOLEAN NOT NULL DEFAULT TRUE,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_alert_rules_monitor_type UNIQUE (monitor_id, rule_type),
  CONSTRAINT ck_alert_rules_shape CHECK (
    (rule_type = 'CONSECUTIVE_FAILURES' AND threshold_value IS NULL)
 OR (rule_type <> 'CONSECUTIVE_FAILURES' AND threshold_value IS NOT NULL AND window_minutes IS NOT NULL AND min_samples IS NOT NULL))
);

CREATE TABLE incidents (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  monitor_id      UUID NOT NULL REFERENCES monitors(id) ON DELETE CASCADE,
  title           VARCHAR(200) NOT NULL,
  description     VARCHAR(1000),
  severity        VARCHAR(8)  NOT NULL CHECK (severity IN ('WARNING','CRITICAL')),
  status          VARCHAR(12) NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN','ACKNOWLEDGED','RESOLVED')),
  cause           VARCHAR(25) NOT NULL CHECK (cause IN ('HTTP_500','HTTP_503','HTTP_ERROR','TIMEOUT','CONNECTION_ERROR','KEYWORD_MISSING','BLOCKED_TARGET','HIGH_LATENCY','HIGH_ERROR_RATE')),
  started_at      TIMESTAMPTZ NOT NULL,
  acknowledged_at TIMESTAMPTZ,
  acknowledged_by UUID REFERENCES users(id) ON DELETE SET NULL,
  resolved_at     TIMESTAMPTZ,
  resolved_by     UUID REFERENCES users(id) ON DELETE SET NULL,
  resolution_type VARCHAR(6) CHECK (resolution_type IN ('AUTO','MANUAL')),
  version         BIGINT NOT NULL DEFAULT 0,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT ck_incidents_resolved CHECK (status <> 'RESOLVED' OR (resolved_at IS NOT NULL AND resolution_type IS NOT NULL))
);

CREATE UNIQUE INDEX uq_incidents_one_unresolved_per_monitor ON incidents (monitor_id) WHERE status <> 'RESOLVED';
CREATE INDEX idx_incidents_monitor_started ON incidents (monitor_id, started_at DESC);
CREATE INDEX idx_incidents_status_started  ON incidents (status, started_at DESC);

CREATE TABLE alerts (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  monitor_id       UUID NOT NULL REFERENCES monitors(id) ON DELETE CASCADE,
  rule_id          UUID REFERENCES alert_rules(id) ON DELETE SET NULL,
  rule_type        VARCHAR(25) NOT NULL,
  incident_id      UUID REFERENCES incidents(id) ON DELETE SET NULL,
  severity         VARCHAR(8)  NOT NULL CHECK (severity IN ('WARNING','CRITICAL')),
  status           VARCHAR(12) NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN','ACKNOWLEDGED','RESOLVED')),
  title            VARCHAR(200) NOT NULL,
  message          VARCHAR(500),
  metric_value     NUMERIC(10,2),
  threshold_value  NUMERIC(10,2),
  occurrences      INT NOT NULL DEFAULT 1,
  first_triggered_at TIMESTAMPTZ NOT NULL,
  last_triggered_at  TIMESTAMPTZ NOT NULL,
  acknowledged_at  TIMESTAMPTZ,
  acknowledged_by  UUID REFERENCES users(id) ON DELETE SET NULL,
  resolved_at      TIMESTAMPTZ,
  resolved_by      UUID REFERENCES users(id) ON DELETE SET NULL,
  resolution_type  VARCHAR(6) CHECK (resolution_type IN ('AUTO','MANUAL')),
  version          BIGINT NOT NULL DEFAULT 0,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT ck_alerts_resolved CHECK (status <> 'RESOLVED' OR (resolved_at IS NOT NULL AND resolution_type IS NOT NULL))
);

CREATE UNIQUE INDEX uq_alerts_one_unresolved_per_rule ON alerts (rule_id) WHERE status <> 'RESOLVED' AND rule_id IS NOT NULL;
CREATE INDEX idx_alerts_monitor_status   ON alerts (monitor_id, status);
CREATE INDEX idx_alerts_status_triggered ON alerts (status, first_triggered_at DESC);
CREATE INDEX idx_alerts_incident         ON alerts (incident_id);
CREATE INDEX idx_alerts_rule_resolved    ON alerts (rule_id, resolved_at DESC);

CREATE TABLE incident_events (
  id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  incident_id UUID NOT NULL REFERENCES incidents(id) ON DELETE CASCADE,
  event_type  VARCHAR(30) NOT NULL CHECK (event_type IN ('CREATED','ALERT_ATTACHED','ACKNOWLEDGED','RESOLVED','RECOMMENDATION_ATTACHED')),
  actor_id    UUID REFERENCES users(id) ON DELETE SET NULL,
  message     VARCHAR(500),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_incident_events_incident ON incident_events (incident_id, created_at);

CREATE TABLE incident_recommendations (
  incident_id       UUID NOT NULL REFERENCES incidents(id) ON DELETE CASCADE,
  recommendation_id UUID NOT NULL REFERENCES recommendations(id) ON DELETE RESTRICT,
  attached_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (incident_id, recommendation_id)
);
