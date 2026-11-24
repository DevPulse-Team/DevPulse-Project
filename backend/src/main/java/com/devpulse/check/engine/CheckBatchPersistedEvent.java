package com.devpulse.check.engine;

import java.util.Collections;
import java.util.List;

public record CheckBatchPersistedEvent(
        List<CheckOutcome> outcomes,
        List<MonitorStatusChange> statusChanges
) {
    public CheckBatchPersistedEvent(List<CheckOutcome> outcomes) {
        this(outcomes, Collections.emptyList());
    }
}
