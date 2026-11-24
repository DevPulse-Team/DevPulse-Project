-- DevPulse Migration V5: Recommendations Catalogue
CREATE TABLE recommendations (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code       VARCHAR(40)   NOT NULL UNIQUE,
  cause      VARCHAR(25)   NOT NULL CHECK (cause IN ('HTTP_500','HTTP_503','TIMEOUT','HIGH_LATENCY','CONNECTION_ERROR','HIGH_ERROR_RATE')),
  category   VARCHAR(20)   NOT NULL CHECK (category IN ('SERVER_ERROR','DEPENDENCY','PERFORMANCE','NETWORK')),
  title      VARCHAR(150)  NOT NULL,
  body       VARCHAR(2000) NOT NULL,
  enabled    BOOLEAN       NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ   NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ   NOT NULL DEFAULT now()
);

CREATE INDEX idx_recommendations_cause ON recommendations (cause) WHERE enabled;

-- Predefined Seed Recommendations
INSERT INTO recommendations (code, cause, category, title, body) VALUES
  ('REC_HTTP_500', 'HTTP_500', 'SERVER_ERROR',
   'Check internal server errors and application logs',
   'The monitored service returned an HTTP 500 status. Inspect backend logs, unhandled runtime exceptions, and recent service deployments.'),

  ('REC_HTTP_503', 'HTTP_503', 'DEPENDENCY',
   'Check the availability of dependencies',
   'The monitored service returned an HTTP 503 or bad gateway status. Inspect upstream databases, message queues, and external microservice dependencies.'),

  ('REC_TIMEOUT', 'TIMEOUT', 'PERFORMANCE',
   'Examine service performance and load',
   'Connection or read requests exceeded the configured timeout threshold. Review traffic spikes, slow worker threads, and resource starvation.'),

  ('REC_HIGH_LATENCY', 'HIGH_LATENCY', 'PERFORMANCE',
   'Analyze slow queries and available resources',
   'Response times have degraded past acceptable thresholds. Examine slow database queries, lack of indexing, CPU throttling, or memory pressure.'),

  ('REC_CONNECTION_ERR', 'CONNECTION_ERROR', 'NETWORK',
   'Check the network, DNS and service configuration',
   'The verification engine was unable to establish a TCP/TLS connection. Verify DNS records, firewall rules, TLS certificates, and host reachability.');
