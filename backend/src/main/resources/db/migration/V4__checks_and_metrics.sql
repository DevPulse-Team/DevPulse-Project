-- DevPulse Migration V4: Check Results and Metric Aggregations

CREATE SEQUENCE check_results_seq START WITH 1 INCREMENT BY 50;

CREATE TABLE check_results (
  id             BIGINT PRIMARY KEY,
  monitor_id     UUID        NOT NULL REFERENCES monitors(id) ON DELETE CASCADE,
  checked_at     TIMESTAMPTZ NOT NULL,
  status         VARCHAR(10) NOT NULL CHECK (status IN ('UP','DEGRADED','DOWN')),
  http_status    INT,
  latency_ms     INT CHECK (latency_ms >= 0),
  error_type     VARCHAR(30),
  error_message  VARCHAR(200),
  redirect_count SMALLINT NOT NULL DEFAULT 0
);

CREATE INDEX idx_check_results_monitor_time ON check_results (monitor_id, checked_at DESC);
CREATE INDEX idx_check_results_time         ON check_results (checked_at);

CREATE TABLE metric_aggregations (
  id              BIGSERIAL PRIMARY KEY,
  monitor_id      UUID        NOT NULL REFERENCES monitors(id) ON DELETE CASCADE,
  bucket_start    TIMESTAMPTZ NOT NULL,
  total_checks    INT NOT NULL,
  up_checks       INT NOT NULL,
  degraded_checks INT NOT NULL,
  down_checks     INT NOT NULL,
  avg_latency_ms  NUMERIC(10,2),
  min_latency_ms  INT,
  max_latency_ms  INT,
  p50_latency_ms  NUMERIC(10,2),
  p95_latency_ms  NUMERIC(10,2),
  p99_latency_ms  NUMERIC(10,2),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_metric_agg UNIQUE (monitor_id, bucket_start)
);
