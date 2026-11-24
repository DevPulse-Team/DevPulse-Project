package com.devpulse.incident;

import com.devpulse.alert.model.Alert;
import com.devpulse.alert.model.AlertRuleType;
import com.devpulse.alert.model.AlertStatus;
import com.devpulse.alert.model.Severity;
import com.devpulse.alert.repository.AlertRepository;
import com.devpulse.auth.model.User;
import com.devpulse.auth.model.UserRole;
import com.devpulse.auth.repository.UserRepository;
import com.devpulse.auth.security.UserPrincipal;
import com.devpulse.common.exception.BusinessRuleException;
import com.devpulse.common.exception.ResourceNotFoundException;
import com.devpulse.incident.dto.IncidentDetailDto;
import com.devpulse.incident.dto.IncidentDto;
import com.devpulse.incident.model.Incident;
import com.devpulse.incident.model.IncidentCause;
import com.devpulse.incident.model.IncidentStatus;
import com.devpulse.incident.repository.IncidentEventRepository;
import com.devpulse.incident.repository.IncidentRecommendationRepository;
import com.devpulse.incident.repository.IncidentRepository;
import com.devpulse.incident.service.IncidentService;
import com.devpulse.monitor.model.Monitor;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.Collections;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class IncidentServiceTest {

    @Mock
    private IncidentRepository incidentRepository;

    @Mock
    private IncidentEventRepository incidentEventRepository;

    @Mock
    private IncidentRecommendationRepository incidentRecommendationRepository;

    @Mock
    private AlertRepository alertRepository;

    @Mock
    private UserRepository userRepository;

    @Mock
    private com.devpulse.realtime.publisher.RealtimePublisher realtimePublisher;

    private IncidentService incidentService;

    private User owner;
    private UserPrincipal ownerPrincipal;
    private Monitor monitor;
    private Incident incident;

    @BeforeEach
    void setUp() {
        incidentService = new IncidentService(incidentRepository, incidentEventRepository,
                incidentRecommendationRepository, alertRepository, userRepository, realtimePublisher);

        owner = new User();
        owner.setId(UUID.randomUUID());
        owner.setEmail("owner@devpulse.io");
        owner.setDisplayName("Owner");
        owner.setRole(UserRole.USER);

        ownerPrincipal = new UserPrincipal(owner.getId(), owner.getEmail(), owner.getRole(), 1L, true);

        monitor = new Monitor();
        monitor.setId(UUID.randomUUID());
        monitor.setName("Database Monitor");
        monitor.setOwner(owner);

        incident = new Incident(monitor, "Service outage on Database Monitor",
                "HTTP 500 server error", Severity.CRITICAL, IncidentCause.HTTP_500, Instant.now());
        incident.setId(UUID.randomUUID());
    }

    @Test
    void listIncidents_returnsPage() {
        when(incidentRepository.findFiltered(eq(false), eq(owner.getId()), isNull(), isNull(), isNull(), isNull(), isNull(), isNull(), any()))
                .thenReturn(new PageImpl<>(List.of(incident)));

        var page = incidentService.listIncidents(null, null, null, null, null, null, PageRequest.of(0, 20), ownerPrincipal, null);

        assertNotNull(page);
        assertEquals(1, page.items().size());
        assertEquals(incident.getTitle(), page.items().get(0).title());
    }

    @Test
    void getIncident_ownerCanAccess() {
        when(incidentRepository.findByIdAndOwner(incident.getId(), owner.getId(), false))
                .thenReturn(Optional.of(incident));
        when(alertRepository.findByIncidentId(incident.getId())).thenReturn(Collections.emptyList());
        when(incidentRecommendationRepository.findByIncidentIdWithRecommendation(incident.getId())).thenReturn(Collections.emptyList());
        when(incidentEventRepository.findByIncidentIdOrderByCreatedAtAsc(incident.getId())).thenReturn(Collections.emptyList());

        IncidentDetailDto detail = incidentService.getIncident(incident.getId(), ownerPrincipal);

        assertNotNull(detail);
        assertEquals(incident.getId(), detail.id());
        assertEquals(IncidentCause.HTTP_500, detail.cause());
    }

    @Test
    void acknowledgeIncident_openToAcknowledged() {
        when(incidentRepository.findByIdAndOwner(incident.getId(), owner.getId(), false))
                .thenReturn(Optional.of(incident));
        when(userRepository.getReferenceById(owner.getId())).thenReturn(owner);
        when(incidentRepository.save(any(Incident.class))).thenAnswer(inv -> inv.getArgument(0));
        when(alertRepository.findByIncidentId(incident.getId())).thenReturn(Collections.emptyList());
        when(incidentRecommendationRepository.findByIncidentIdWithRecommendation(incident.getId())).thenReturn(Collections.emptyList());
        when(incidentEventRepository.findByIncidentIdOrderByCreatedAtAsc(incident.getId())).thenReturn(Collections.emptyList());

        IncidentDetailDto result = incidentService.acknowledgeIncident(incident.getId(), ownerPrincipal);

        assertEquals(IncidentStatus.ACKNOWLEDGED, result.status());
        assertNotNull(result.acknowledgedAt());
    }

    @Test
    void resolveIncident_resolvesIncidentAndLinkedAlerts() {
        Alert alert = new Alert(monitor, null, AlertRuleType.CONSECUTIVE_FAILURES, Severity.CRITICAL,
                "Alert", "desc", BigDecimal.ONE, BigDecimal.ONE, Instant.now());
        alert.setId(UUID.randomUUID());
        alert.setStatus(AlertStatus.OPEN);

        when(incidentRepository.findByIdAndOwner(incident.getId(), owner.getId(), false))
                .thenReturn(Optional.of(incident));
        when(userRepository.getReferenceById(owner.getId())).thenReturn(owner);
        when(incidentRepository.save(any(Incident.class))).thenAnswer(inv -> inv.getArgument(0));
        when(alertRepository.findByIncidentId(incident.getId())).thenReturn(List.of(alert));
        when(incidentRecommendationRepository.findByIncidentIdWithRecommendation(incident.getId())).thenReturn(Collections.emptyList());
        when(incidentEventRepository.findByIncidentIdOrderByCreatedAtAsc(incident.getId())).thenReturn(Collections.emptyList());

        IncidentDetailDto result = incidentService.resolveIncident(incident.getId(), ownerPrincipal);

        assertEquals(IncidentStatus.RESOLVED, result.status());
        assertNotNull(result.resolvedAt());
        assertEquals(AlertStatus.RESOLVED, alert.getStatus());
        verify(alertRepository).save(alert);
    }
}
