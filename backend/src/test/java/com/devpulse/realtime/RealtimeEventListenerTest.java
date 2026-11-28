package com.devpulse.realtime;

import com.devpulse.auth.model.User;
import com.devpulse.auth.model.UserRole;
import com.devpulse.check.engine.CheckBatchPersistedEvent;
import com.devpulse.check.engine.CheckOutcome;
import com.devpulse.check.model.CheckStatus;
import com.devpulse.monitor.model.Monitor;
import com.devpulse.monitor.repository.MonitorRepository;
import com.devpulse.realtime.model.RealtimeEvent;
import com.devpulse.realtime.model.RealtimeEventType;
import com.devpulse.realtime.publisher.RealtimeEventListener;
import com.devpulse.realtime.publisher.RealtimePublisher;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anySet;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * CheckBatchPersistedEvent is raised from an afterCommit callback. Its realtime fan-out must send immediately:
 * deferring to another after-commit synchronization at that point would silently drop every METRIC_UPDATED.
 */
@ExtendWith(MockitoExtension.class)
class RealtimeEventListenerTest {

    @Mock private RealtimePublisher publisher;
    @Mock private MonitorRepository monitorRepository;

    @Test
    void metricUpdatedIsSentImmediatelyToTheMonitorOwner() {
        User owner = new User("owner@devpulse.test", "Owner", "hash", UserRole.USER);
        owner.setId(UUID.randomUUID());
        Monitor monitor = new Monitor(owner, "API", "https://api.example.com");
        monitor.setId(UUID.randomUUID());
        when(monitorRepository.findAllById(anySet())).thenReturn(List.of(monitor));

        CheckOutcome outcome = new CheckOutcome(monitor.getId(), Instant.parse("2026-11-28T10:00:00Z"), CheckStatus.UP, 200, 120, null, null, 0);
        new RealtimeEventListener(publisher, monitorRepository).onCheckBatchPersisted(new CheckBatchPersistedEvent(List.of(outcome)));

        @SuppressWarnings("unchecked")
        ArgumentCaptor<RealtimeEvent<?>> event = ArgumentCaptor.forClass(RealtimeEvent.class);
        verify(publisher).sendMonitorEventNow(org.mockito.ArgumentMatchers.eq(owner.getId()), event.capture());
        assertThat(event.getValue().type()).isEqualTo(RealtimeEventType.METRIC_UPDATED);
    }
}
