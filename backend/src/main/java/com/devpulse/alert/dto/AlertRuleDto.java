package com.devpulse.alert.dto;

import com.devpulse.alert.model.AlertRule;
import com.devpulse.alert.model.AlertRuleType;
import com.devpulse.alert.model.Severity;

import java.math.BigDecimal;
import java.util.UUID;

public record AlertRuleDto(
        UUID id,
        UUID monitorId,
        AlertRuleType ruleType,
        BigDecimal thresholdValue,
        Integer windowMinutes,
        Integer minSamples,
        Severity severity,
        int cooldownSeconds,
        boolean enabled
) {
    public static AlertRuleDto from(AlertRule rule) {
        return new AlertRuleDto(
                rule.getId(),
                rule.getMonitor().getId(),
                rule.getRuleType(),
                rule.getThresholdValue(),
                rule.getWindowMinutes(),
                rule.getMinSamples(),
                rule.getSeverity(),
                rule.getCooldownSeconds(),
                rule.isEnabled()
        );
    }
}
