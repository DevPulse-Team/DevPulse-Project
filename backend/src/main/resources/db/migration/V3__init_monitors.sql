-- DevPulse Migration V3: Monitors
CREATE TABLE monitors (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id              UUID          NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  name                  VARCHAR(120)  NOT NULL,
  url                   VARCHAR(2048) NOT NULL,
  http_method           VARCHAR(4)    NOT NULL DEFAULT 'GET' CHECK (http_method IN ('GET','HEAD')),
  expected_status_codes VARCHAR(100)  NOT NULL DEFAULT '200-299',
  expected_keyword      VARCHAR(255),
  follow_redirects      BOOLEAN       NOT NULL DEFAULT TRUE,
  interval_seconds      INT           NOT NULL CHECK (interval_seconds BETWEEN 10 AND 86400),
  timeout_ms            INT           NOT NULL CHECK (timeout_ms BETWEEN 1000 AND 30000),
  failure_threshold     INT           NOT NULL CHECK (failure_threshold BETWEEN 1 AND 10),
  latency_threshold_ms  INT           NOT NULL CHECK (latency_threshold_ms BETWEEN 100 AND 60000),
  enabled               BOOLEAN       NOT NULL DEFAULT TRUE,
  status                VARCHAR(10)   NOT NULL DEFAULT 'UNKNOWN' CHECK (status IN ('UP','DOWN','DEGRADED','UNKNOWN')),
  status_changed_at     TIMESTAMPTZ,
  consecutive_failures  INT           NOT NULL DEFAULT 0,
  last_checked_at       TIMESTAMPTZ,
  last_latency_ms       INT,
  last_http_status      INT,
  last_error_type       VARCHAR(30),
  next_check_at         TIMESTAMPTZ,
  deleted_at            TIMESTAMPTZ,
  version               BIGINT        NOT NULL DEFAULT 0,
  created_at            TIMESTAMPTZ   NOT NULL DEFAULT now(),
  updated_at            TIMESTAMPTZ   NOT NULL DEFAULT now(),
  CONSTRAINT ck_monitors_timeout_lt_interval CHECK (timeout_ms < interval_seconds * 1000)
);

CREATE INDEX idx_monitors_owner ON monitors (owner_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_monitors_due   ON monitors (next_check_at) WHERE enabled AND deleted_at IS NULL;
CREATE UNIQUE INDEX uq_monitors_owner_name ON monitors (owner_id, lower(name)) WHERE deleted_at IS NULL;
