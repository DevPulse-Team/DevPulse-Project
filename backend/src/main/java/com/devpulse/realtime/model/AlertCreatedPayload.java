package com.devpulse.realtime.model;

import com.devpulse.alert.model.AlertRuleType;
import com.devpulse.alert.model.Severity;

import java.time.Instant;
import java.util.UUID;

public record AlertCreatedPayload(
        UUID alertId,
        UUID monitorId,
        String monitorName,
        AlertRuleType ruleType,
        Severity severity,
        String title,
        Instant firstTriggeredAt,
        UUID incidentId
) {}
