-- DevPulse Migration V7: Notifications

CREATE TABLE notifications (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type         VARCHAR(25) NOT NULL CHECK (type IN ('ALERT_CREATED','INCIDENT_CREATED','INCIDENT_RESOLVED','MONITOR_RECOVERED')),
  severity     VARCHAR(8) CHECK (severity IN ('WARNING','CRITICAL')),
  title        VARCHAR(200) NOT NULL,
  message      VARCHAR(500),
  monitor_id   UUID REFERENCES monitors(id)  ON DELETE SET NULL,
  alert_id     UUID REFERENCES alerts(id)    ON DELETE SET NULL,
  incident_id  UUID REFERENCES incidents(id) ON DELETE SET NULL,
  in_app       BOOLEAN NOT NULL,
  email_status VARCHAR(14) NOT NULL DEFAULT 'NOT_REQUESTED' CHECK (email_status IN ('NOT_REQUESTED','PENDING','SENT','FAILED')),
  read_at      TIMESTAMPTZ,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_notifications_user_created ON notifications (user_id, created_at DESC) WHERE in_app;
CREATE INDEX idx_notifications_user_unread  ON notifications (user_id) WHERE in_app AND read_at IS NULL;
