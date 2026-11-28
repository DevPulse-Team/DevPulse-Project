package com.devpulse.monitor.validation;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

/**
 * Aborts startup when private SSRF targets are enabled in the prod profile, whatever the property source
 * (YAML, environment variable or command line). Private targets are a dev/test-only convenience.
 */
@Component
@Profile("prod")
public class PrivateTargetsProdGuard {

    public PrivateTargetsProdGuard(@Value("${devpulse.security.ssrf.allow-private-targets:false}") boolean allowPrivateTargets) {
        if (allowPrivateTargets) {
            throw new IllegalStateException("devpulse.security.ssrf.allow-private-targets must not be enabled in the prod profile");
        }
    }
}
