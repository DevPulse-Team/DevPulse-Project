-- =========================================================================
-- DevPulse Flyway Migration: V2__init_settings.sql
-- =========================================================================

CREATE TABLE user_settings (
  user_id                      UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  theme                        VARCHAR(5)  NOT NULL DEFAULT 'LIGHT' CHECK (theme IN ('LIGHT','DARK')),
  timezone                     VARCHAR(64) NOT NULL DEFAULT 'UTC',
  default_interval_seconds     INT NOT NULL DEFAULT 60    CHECK (default_interval_seconds BETWEEN 10 AND 86400),
  request_timeout_ms           INT NOT NULL DEFAULT 10000 CHECK (request_timeout_ms BETWEEN 1000 AND 30000),
  failure_threshold            INT NOT NULL DEFAULT 3     CHECK (failure_threshold BETWEEN 1 AND 10),
  latency_threshold_ms         INT NOT NULL DEFAULT 1000  CHECK (latency_threshold_ms BETWEEN 100 AND 60000),
  automatic_monitoring_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  recommendations_enabled      BOOLEAN NOT NULL DEFAULT TRUE,
  recommendation_categories    JSONB   NOT NULL DEFAULT '["SERVER_ERROR","DEPENDENCY","PERFORMANCE","NETWORK"]',
  email_notifications          BOOLEAN NOT NULL DEFAULT FALSE,
  in_app_notifications         BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at                   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE system_settings (
  key        VARCHAR(100) PRIMARY KEY,
  value      VARCHAR(255) NOT NULL,
  updated_at TIMESTAMPTZ  NOT NULL DEFAULT now(),
  updated_by UUID REFERENCES users(id) ON DELETE SET NULL
);

INSERT INTO system_settings (key, value) VALUES
  ('monitoring.min_interval_seconds', '30'),
  ('retention.check_results_days',    '30'),
  ('retention.aggregates_days',       '365'),
  ('retention.closed_incidents_days', '365'),
  ('retention.notifications_days',    '90');
