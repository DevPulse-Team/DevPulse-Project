package com.devpulse.incident.service;

import com.devpulse.alert.dto.AlertDto;
import com.devpulse.alert.model.Alert;
import com.devpulse.alert.model.AlertStatus;
import com.devpulse.alert.model.Severity;
import com.devpulse.alert.repository.AlertRepository;
import com.devpulse.auth.model.User;
import com.devpulse.auth.model.UserRole;
import com.devpulse.auth.repository.UserRepository;
import com.devpulse.auth.security.UserPrincipal;
import com.devpulse.common.response.PageResponse;
import com.devpulse.common.exception.BusinessRuleException;
import com.devpulse.common.exception.ErrorCode;
import com.devpulse.common.exception.ResourceNotFoundException;
import com.devpulse.incident.dto.IncidentDetailDto;
import com.devpulse.incident.dto.IncidentDto;
import com.devpulse.incident.dto.IncidentEventDto;
import com.devpulse.incident.model.Incident;
import com.devpulse.incident.model.IncidentCause;
import com.devpulse.incident.model.IncidentEvent;
import com.devpulse.incident.model.IncidentEventType;
import com.devpulse.incident.model.IncidentStatus;
import com.devpulse.incident.model.ResolutionType;
import com.devpulse.incident.repository.IncidentEventRepository;
import com.devpulse.incident.repository.IncidentRecommendationRepository;
import com.devpulse.incident.repository.IncidentRepository;
import com.devpulse.recommendation.dto.RecommendationDto;
import com.devpulse.realtime.model.AlertUpdatedPayload;
import com.devpulse.realtime.model.IncidentResolvedPayload;
import com.devpulse.realtime.model.IncidentUpdatedPayload;
import com.devpulse.realtime.model.RealtimeEvent;
import com.devpulse.realtime.model.RealtimeEventType;
import com.devpulse.realtime.publisher.RealtimePublisher;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Service
@Transactional
public class IncidentService {

    private final IncidentRepository incidentRepository;
    private final IncidentEventRepository incidentEventRepository;
    private final IncidentRecommendationRepository incidentRecommendationRepository;
    private final AlertRepository alertRepository;
    private final UserRepository userRepository;
    private final RealtimePublisher realtimePublisher;

    public IncidentService(IncidentRepository incidentRepository,
                           IncidentEventRepository incidentEventRepository,
                           IncidentRecommendationRepository incidentRecommendationRepository,
                           AlertRepository alertRepository,
                           UserRepository userRepository,
                           RealtimePublisher realtimePublisher) {
        this.incidentRepository = incidentRepository;
        this.incidentEventRepository = incidentEventRepository;
        this.incidentRecommendationRepository = incidentRecommendationRepository;
        this.alertRepository = alertRepository;
        this.userRepository = userRepository;
        this.realtimePublisher = realtimePublisher;
    }

    @Transactional(readOnly = true)
    public PageResponse<IncidentDto> listIncidents(List<IncidentStatus> statuses, Severity severity,
                                                   UUID monitorId, IncidentCause cause, Instant from, Instant to,
                                                   Pageable pageable, UserPrincipal currentUser, String scope) {
        boolean isAdmin = "all".equalsIgnoreCase(scope) && currentUser.getRole() == UserRole.ADMIN;
        List<IncidentStatus> filterStatuses = (statuses != null && !statuses.isEmpty()) ? statuses : null;

        Page<Incident> page = incidentRepository.findFiltered(isAdmin, currentUser.getId(), filterStatuses,
                severity, monitorId, cause, from, to, pageable);
        return PageResponse.from(page.map(IncidentDto::from));
    }

    @Transactional(readOnly = true)
    public IncidentDetailDto getIncident(UUID id, UserPrincipal currentUser) {
        boolean isAdmin = currentUser.getRole() == UserRole.ADMIN;
        Incident incident = incidentRepository.findByIdAndOwner(id, currentUser.getId(), isAdmin)
                .orElseThrow(() -> new ResourceNotFoundException("Incident not found"));

        return buildIncidentDetail(incident);
    }

    public IncidentDetailDto acknowledgeIncident(UUID id, UserPrincipal currentUser) {
        // Mutations are owner-only: ADMIN read access never extends to modifying another user's incident.
        Incident incident = incidentRepository.findByIdAndOwner(id, currentUser.getId(), false)
                .orElseThrow(() -> new ResourceNotFoundException("Incident not found"));

        if (incident.getStatus() != IncidentStatus.OPEN) {
            throw new BusinessRuleException(ErrorCode.INVALID_STATE_TRANSITION,
                    "Only OPEN incidents can be acknowledged");
        }

        User user = userRepository.getReferenceById(currentUser.getId());
        incident.setStatus(IncidentStatus.ACKNOWLEDGED);
        incident.setAcknowledgedAt(Instant.now());
        incident.setAcknowledgedBy(user);
        incident.setUpdatedAt(Instant.now());

        Incident saved = incidentRepository.save(incident);

        IncidentEvent event = new IncidentEvent(saved, IncidentEventType.ACKNOWLEDGED, user,
                "Incident acknowledged by " + user.getDisplayName());
        incidentEventRepository.save(event);

        realtimePublisher.publishIncidentEvent(
                saved.getMonitor().getOwner().getId(),
                RealtimeEvent.of(RealtimeEventType.INCIDENT_UPDATED, new IncidentUpdatedPayload(
                        saved.getId(),
                        saved.getMonitor().getId(),
                        saved.getStatus(),
                        saved.getAcknowledgedAt()
                ))
        );

        return buildIncidentDetail(saved);
    }

    public IncidentDetailDto resolveIncident(UUID id, UserPrincipal currentUser) {
        // Mutations are owner-only: ADMIN read access never extends to modifying another user's incident.
        Incident incident = incidentRepository.findByIdAndOwner(id, currentUser.getId(), false)
                .orElseThrow(() -> new ResourceNotFoundException("Incident not found"));

        if (incident.getStatus() == IncidentStatus.RESOLVED) {
            throw new BusinessRuleException(ErrorCode.INVALID_STATE_TRANSITION,
                    "Incident is already resolved");
        }

        User user = userRepository.getReferenceById(currentUser.getId());
        Instant now = Instant.now();
        incident.setStatus(IncidentStatus.RESOLVED);
        incident.setResolvedAt(now);
        incident.setResolvedBy(user);
        incident.setResolutionType(ResolutionType.MANUAL);
        incident.setUpdatedAt(now);

        Incident saved = incidentRepository.save(incident);

        // Resolve unresolved alerts linked to this incident
        List<Alert> linkedAlerts = alertRepository.findByIncidentId(id);
        for (Alert alert : linkedAlerts) {
            if (alert.getStatus() != AlertStatus.RESOLVED) {
                alert.setStatus(AlertStatus.RESOLVED);
                alert.setResolvedAt(now);
                alert.setResolvedBy(user);
                alert.setResolutionType(ResolutionType.MANUAL);
                alert.setUpdatedAt(now);
                alertRepository.save(alert);

                realtimePublisher.publishAlertEvent(
                        saved.getMonitor().getOwner().getId(),
                        RealtimeEvent.of(RealtimeEventType.ALERT_UPDATED, new AlertUpdatedPayload(
                                alert.getId(),
                                saved.getMonitor().getId(),
                                alert.getStatus(),
                                alert.getAcknowledgedAt(),
                                alert.getResolvedAt(),
                                alert.getResolutionType()
                        ))
                );
            }
        }

        IncidentEvent event = new IncidentEvent(saved, IncidentEventType.RESOLVED, user,
                "Incident manually resolved by " + user.getDisplayName());
        incidentEventRepository.save(event);

        long durationSeconds = saved.getStartedAt() != null ? Duration.between(saved.getStartedAt(), now).getSeconds() : 0L;
        realtimePublisher.publishIncidentEvent(
                saved.getMonitor().getOwner().getId(),
                RealtimeEvent.of(RealtimeEventType.INCIDENT_RESOLVED, new IncidentResolvedPayload(
                        saved.getId(),
                        saved.getMonitor().getId(),
                        saved.getMonitor().getName(),
                        now,
                        ResolutionType.MANUAL,
                        durationSeconds
                ))
        );

        return buildIncidentDetail(saved);
    }

    @Transactional(readOnly = true)
    public long countActiveForMonitors(java.util.Collection<UUID> monitorIds) {
        return monitorIds.isEmpty() ? 0 : incidentRepository.countUnresolvedByMonitorIds(monitorIds);
    }

    @Transactional(readOnly = true)
    public List<IncidentDto> getSimilarIncidents(UUID id, int limit, UserPrincipal currentUser) {
        boolean isAdmin = currentUser.getRole() == UserRole.ADMIN;
        Incident incident = incidentRepository.findByIdAndOwner(id, currentUser.getId(), isAdmin)
                .orElseThrow(() -> new ResourceNotFoundException("Incident not found"));

        int maxLimit = Math.max(1, Math.min(limit, 50));
        return incidentRepository.findSimilar(incident.getMonitor().getOwner().getId(), incident.getCause(),
                        incident.getId(), PageRequest.of(0, maxLimit))
                .stream()
                .map(IncidentDto::from)
                .toList();
    }

    private IncidentDetailDto buildIncidentDetail(Incident incident) {
        List<AlertDto> alerts = alertRepository.findByIncidentId(incident.getId()).stream()
                .map(AlertDto::from)
                .toList();

        List<RecommendationDto> recommendations = incidentRecommendationRepository.findByIncidentIdWithRecommendation(incident.getId()).stream()
                .map(ir -> RecommendationDto.from(ir.getRecommendation()))
                .toList();

        List<IncidentEventDto> timeline = incidentEventRepository.findByIncidentIdOrderByCreatedAtAsc(incident.getId()).stream()
                .map(IncidentEventDto::from)
                .toList();

        Long duration = null;
        if (incident.getStartedAt() != null) {
            Instant end = incident.getResolvedAt() != null ? incident.getResolvedAt() : Instant.now();
            duration = Duration.between(incident.getStartedAt(), end).getSeconds();
        }

        return new IncidentDetailDto(
                incident.getId(),
                incident.getMonitor().getId(),
                incident.getMonitor().getName(),
                incident.getTitle(),
                incident.getDescription(),
                incident.getSeverity(),
                incident.getStatus(),
                incident.getCause(),
                incident.getStartedAt(),
                incident.getAcknowledgedAt(),
                incident.getAcknowledgedBy() != null ? incident.getAcknowledgedBy().getId() : null,
                incident.getResolvedAt(),
                incident.getResolutionType(),
                duration,
                alerts,
                recommendations,
                timeline
        );
    }
}
