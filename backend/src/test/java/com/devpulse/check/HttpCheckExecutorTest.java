package com.devpulse.check;

import com.devpulse.auth.model.User;
import com.devpulse.check.engine.CheckOutcome;
import com.devpulse.check.engine.HttpCheckExecutor;
import com.devpulse.check.model.CheckStatus;
import com.devpulse.check.model.ErrorType;
import com.devpulse.common.exception.BusinessRuleException;
import com.devpulse.common.exception.ErrorCode;
import com.devpulse.monitor.model.HttpMethod;
import com.devpulse.monitor.model.Monitor;
import com.devpulse.monitor.validation.UrlValidator;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.net.URI;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class HttpCheckExecutorTest {

    @Mock
    private UrlValidator urlValidator;

    private HttpCheckExecutor executor;
    private Monitor monitor;

    @BeforeEach
    void setUp() {
        executor = new HttpCheckExecutor(urlValidator, 5);

        User owner = new User();
        owner.setId(UUID.randomUUID());

        monitor = new Monitor(owner, "Mock Target", "http://127.0.0.1:8080");
        monitor.setId(UUID.randomUUID());
        monitor.setHttpMethod(HttpMethod.GET);
        monitor.setExpectedStatusCodes("200-299");
        monitor.setTimeoutMs(5000);
        monitor.setIntervalSeconds(60);
        monitor.setLatencyThresholdMs(1000);
    }

    @Test
    void shouldReturnBlockedTargetWhenUrlValidatorRejects() {
        when(urlValidator.validate(monitor.getUrl())).thenThrow(
                new BusinessRuleException(ErrorCode.URL_NOT_ALLOWED, "Target not allowed")
        );

        CheckOutcome outcome = executor.execute(monitor);

        assertNotNull(outcome);
        assertEquals(CheckStatus.DOWN, outcome.status());
        assertEquals(ErrorType.BLOCKED_TARGET, outcome.errorType());
        assertEquals("Target not allowed", outcome.errorMessage());
        assertNull(outcome.httpStatus());
    }

    @Test
    void shouldReturnConnectionRefusedOrNetworkErrorWhenUnreachable() {
        when(urlValidator.validate("https://192.0.2.1:8443")).thenReturn(
                URI.create("https://192.0.2.1:8443")
        );
        monitor.setUrl("https://192.0.2.1:8443");
        monitor.setTimeoutMs(1000);

        CheckOutcome outcome = executor.execute(monitor);

        assertNotNull(outcome);
        assertEquals(CheckStatus.DOWN, outcome.status());
        assertTrue(
                outcome.errorType() == ErrorType.CONNECTION_REFUSED ||
                outcome.errorType() == ErrorType.TIMEOUT ||
                outcome.errorType() == ErrorType.NETWORK_ERROR
        );
    }
}
