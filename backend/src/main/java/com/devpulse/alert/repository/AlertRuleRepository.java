package com.devpulse.alert.repository;

import com.devpulse.alert.model.AlertRule;
import com.devpulse.alert.model.AlertRuleType;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface AlertRuleRepository extends JpaRepository<AlertRule, UUID> {

    List<AlertRule> findByMonitorId(UUID monitorId);

    Optional<AlertRule> findByMonitorIdAndRuleType(UUID monitorId, AlertRuleType ruleType);

    Optional<AlertRule> findByIdAndMonitorId(UUID id, UUID monitorId);
}
