package com.devpulse.check.engine;

import java.util.List;

public record CheckBatchPersistedEvent(
        List<CheckOutcome> outcomes
) {}
