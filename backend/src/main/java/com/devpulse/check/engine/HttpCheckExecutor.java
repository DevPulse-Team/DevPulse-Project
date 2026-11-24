package com.devpulse.check.engine;

import com.devpulse.check.model.CheckStatus;
import com.devpulse.check.model.ErrorType;
import com.devpulse.common.exception.BusinessRuleException;
import com.devpulse.monitor.model.HttpMethod;
import com.devpulse.monitor.model.Monitor;
import com.devpulse.monitor.validation.ExpectedStatusParser;
import com.devpulse.monitor.validation.UrlValidator;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import javax.net.ssl.SSLException;
import java.io.InputStream;
import java.net.*;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.net.http.HttpTimeoutException;
import java.time.Duration;
import java.time.Instant;

@Component
public class HttpCheckExecutor {

    private static final Logger log = LoggerFactory.getLogger(HttpCheckExecutor.class);
    private static final String USER_AGENT = "DevPulse-Monitor/1.0";
    private static final int MAX_KEYWORD_BODY_BYTES = 1024 * 1024; // 1 MiB
    private static final int MAX_DISCARD_BODY_BYTES = 64 * 1024;   // 64 KiB

    private final UrlValidator urlValidator;
    private final int maxRedirects;
    private final HttpClient httpClient;

    public HttpCheckExecutor(
            UrlValidator urlValidator,
            @Value("${devpulse.monitoring.max-redirects:5}") int maxRedirects
    ) {
        this.urlValidator = urlValidator;
        this.maxRedirects = maxRedirects;
        // Shared HttpClient with redirects disabled (we follow manually with SSRF checks on every hop)
        this.httpClient = HttpClient.newBuilder()
                .followRedirects(HttpClient.Redirect.NEVER)
                .connectTimeout(Duration.ofSeconds(5))
                .version(HttpClient.Version.HTTP_1_1)
                .build();
    }

    public CheckOutcome execute(Monitor monitor) {
        Instant startTime = Instant.now();
        long nanoStart = System.nanoTime();

        String currentUrl = monitor.getUrl();
        int redirectCount = 0;
        long totalDeadlineMs = monitor.getTimeoutMs();

        try {
            while (true) {
                // Validate URL (and re-validate on every redirect hop against SSRF)
                URI currentUri;
                try {
                    currentUri = urlValidator.validate(currentUrl);
                } catch (BusinessRuleException e) {
                    return new CheckOutcome(
                            monitor.getId(),
                            startTime,
                            CheckStatus.DOWN,
                            null,
                            null,
                            ErrorType.BLOCKED_TARGET,
                            "Target not allowed",
                            redirectCount
                    );
                }

                long elapsedMs = (System.nanoTime() - nanoStart) / 1_000_000;
                long remainingBudgetMs = totalDeadlineMs - elapsedMs;
                if (remainingBudgetMs <= 0) {
                    return new CheckOutcome(
                            monitor.getId(),
                            startTime,
                            CheckStatus.DOWN,
                            null,
                            null,
                            ErrorType.TIMEOUT,
                            "Check timed out after " + totalDeadlineMs + " ms",
                            redirectCount
                    );
                }

                HttpRequest.Builder reqBuilder = HttpRequest.newBuilder(currentUri)
                        .timeout(Duration.ofMillis(remainingBudgetMs))
                        .header("User-Agent", USER_AGENT);

                if (monitor.getHttpMethod() == HttpMethod.HEAD) {
                    reqBuilder.method("HEAD", HttpRequest.BodyPublishers.noBody());
                } else {
                    reqBuilder.GET();
                }

                HttpResponse<InputStream> response;
                try {
                    response = httpClient.send(reqBuilder.build(), HttpResponse.BodyHandlers.ofInputStream());
                } catch (HttpTimeoutException e) {
                    return new CheckOutcome(
                            monitor.getId(),
                            startTime,
                            CheckStatus.DOWN,
                            null,
                            null,
                            ErrorType.TIMEOUT,
                            "Connection timed out after " + totalDeadlineMs + " ms",
                            redirectCount
                    );
                } catch (ConnectException e) {
                    return new CheckOutcome(
                            monitor.getId(),
                            startTime,
                            CheckStatus.DOWN,
                            null,
                            null,
                            ErrorType.CONNECTION_REFUSED,
                            "Connection refused",
                            redirectCount
                    );
                } catch (UnknownHostException e) {
                    return new CheckOutcome(
                            monitor.getId(),
                            startTime,
                            CheckStatus.DOWN,
                            null,
                            null,
                            ErrorType.DNS_FAILURE,
                            "DNS resolution failure",
                            redirectCount
                    );
                } catch (SSLException e) {
                    return new CheckOutcome(
                            monitor.getId(),
                            startTime,
                            CheckStatus.DOWN,
                            null,
                            null,
                            ErrorType.SSL_ERROR,
                            "SSL/TLS handshake failed",
                            redirectCount
                    );
                } catch (Exception e) {
                    return new CheckOutcome(
                            monitor.getId(),
                            startTime,
                            CheckStatus.DOWN,
                            null,
                            null,
                            ErrorType.NETWORK_ERROR,
                            "Network error occurred",
                            redirectCount
                    );
                }

                int httpStatus = response.statusCode();

                // Handle Redirects
                if (monitor.isFollowRedirects() && isRedirectStatus(httpStatus)) {
                    redirectCount++;
                    if (redirectCount > maxRedirects) {
                        return new CheckOutcome(
                                monitor.getId(),
                                startTime,
                                CheckStatus.DOWN,
                                httpStatus,
                                (int) ((System.nanoTime() - nanoStart) / 1_000_000),
                                ErrorType.TOO_MANY_REDIRECTS,
                                "Exceeded maximum redirects (" + maxRedirects + ")",
                                redirectCount
                        );
                    }

                    String location = response.headers().firstValue("Location").orElse(null);
                    if (location == null || location.isBlank()) {
                        return new CheckOutcome(
                                monitor.getId(),
                                startTime,
                                CheckStatus.DOWN,
                                httpStatus,
                                (int) ((System.nanoTime() - nanoStart) / 1_000_000),
                                ErrorType.UNEXPECTED_STATUS,
                                "Redirect location missing",
                                redirectCount
                        );
                    }

                    // Resolve relative redirect against current URI
                    try {
                        currentUrl = currentUri.resolve(location).toString();
                    } catch (Exception e) {
                        return new CheckOutcome(
                                monitor.getId(),
                                startTime,
                                CheckStatus.DOWN,
                                httpStatus,
                                (int) ((System.nanoTime() - nanoStart) / 1_000_000),
                                ErrorType.NETWORK_ERROR,
                                "Malformed redirect location URI",
                                redirectCount
                        );
                    }

                    // Consume and discard body of 3xx response before redirecting
                    try (InputStream is = response.body()) {
                        is.readNBytes(1024);
                    } catch (Exception ignored) {}

                    continue; // Next hop
                }

                // Terminal response reached: read body boundedly
                String body = readBoundedBody(response.body(), monitor.getExpectedKeyword() != null);
                long latencyNano = System.nanoTime() - nanoStart;
                int latencyMs = (int) (latencyNano / 1_000_000);

                // Check status code against expected codes
                if (!ExpectedStatusParser.matches(httpStatus, monitor.getExpectedStatusCodes())) {
                    return new CheckOutcome(
                            monitor.getId(),
                            startTime,
                            CheckStatus.DOWN,
                            httpStatus,
                            latencyMs,
                            ErrorType.UNEXPECTED_STATUS,
                            "Unexpected HTTP status " + httpStatus,
                            redirectCount
                    );
                }

                // Check expected keyword if configured
                if (monitor.getExpectedKeyword() != null && !monitor.getExpectedKeyword().isBlank()) {
                    if (body == null || !body.contains(monitor.getExpectedKeyword())) {
                        return new CheckOutcome(
                                monitor.getId(),
                                startTime,
                                CheckStatus.DOWN,
                                httpStatus,
                                latencyMs,
                                ErrorType.KEYWORD_MISSING,
                                "Expected keyword not found in response",
                                redirectCount
                        );
                    }
                }

                // Classify: UP vs DEGRADED based on latencyThresholdMs
                CheckStatus checkStatus = (latencyMs > monitor.getLatencyThresholdMs())
                        ? CheckStatus.DEGRADED
                        : CheckStatus.UP;

                return new CheckOutcome(
                        monitor.getId(),
                        startTime,
                        checkStatus,
                        httpStatus,
                        latencyMs,
                        null,
                        null,
                        redirectCount
                );
            }
        } catch (Exception e) {
            log.warn("Unexpected check exception for monitor {}: {}", monitor.getId(), e.getMessage());
            return new CheckOutcome(
                    monitor.getId(),
                    startTime,
                    CheckStatus.DOWN,
                    null,
                    null,
                    ErrorType.NETWORK_ERROR,
                    "Internal check execution failure",
                    redirectCount
            );
        }
    }

    private boolean isRedirectStatus(int status) {
        return status == 301 || status == 302 || status == 303 || status == 307 || status == 308;
    }

    private String readBoundedBody(InputStream is, boolean searchKeyword) {
        if (is == null) return null;
        try (is) {
            int maxBytes = searchKeyword ? MAX_KEYWORD_BODY_BYTES : MAX_DISCARD_BODY_BYTES;
            byte[] bytes = is.readNBytes(maxBytes);
            if (searchKeyword) {
                return new String(bytes, java.nio.charset.StandardCharsets.UTF_8);
            }
            return null;
        } catch (Exception e) {
            return null;
        }
    }
}
