package com.devpulse.monitor.validation;

import com.devpulse.common.exception.BusinessRuleException;
import com.devpulse.common.exception.ErrorCode;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.net.InetAddress;
import java.net.URI;
import java.net.UnknownHostException;
import java.util.Arrays;
import java.util.HashSet;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

@Component
public class UrlValidator {

    private static final Logger log = LoggerFactory.getLogger(UrlValidator.class);

    private static final Pattern CONTROL_CHARS = Pattern.compile("[\\x00-\\x1F\\x7F\\s]");
    private static final Pattern CANONICAL_IPV4 = Pattern.compile("^((25[0-5]|(2[0-4]|1\\d|[1-9]|)\\d)\\.){3}(25[0-5]|(2[0-4]|1\\d|[1-9]|)\\d)$");

    private static final Set<String> FORBIDDEN_SUFFIXES = Set.of(
            ".local", ".localhost", ".internal", ".lan", ".home", ".corp"
    );

    private final IpAddressPolicy ipAddressPolicy;
    private final Set<Integer> allowedPorts;
    private final boolean allowPrivateTargets;

    public UrlValidator(
            IpAddressPolicy ipAddressPolicy,
            @Value("${devpulse.security.ssrf.allowed-ports:80,443,8080,8443}") String allowedPortsConfig,
            @Value("${devpulse.security.ssrf.allow-private-targets:false}") boolean allowPrivateTargets
    ) {
        this.ipAddressPolicy = ipAddressPolicy;
        this.allowedPorts = Arrays.stream(allowedPortsConfig.split(","))
                .map(String::trim)
                .filter(s -> !s.isEmpty())
                .map(Integer::parseInt)
                .collect(Collectors.toSet());
        this.allowPrivateTargets = allowPrivateTargets;
    }

    /**
     * Validates a target URL against SSRF vulnerabilities.
     * Throws BusinessRuleException(URL_NOT_ALLOWED) if invalid or unsafe.
     *
     * @param urlString Target URL to validate
     * @return Normalized, validated URI
     */
    public URI validate(String urlString) {
        if (urlString == null || urlString.isBlank()) {
            throw new BusinessRuleException(ErrorCode.URL_NOT_ALLOWED, "URL cannot be empty");
        }

        if (urlString.length() > 2048) {
            throw new BusinessRuleException(ErrorCode.URL_NOT_ALLOWED, "URL exceeds maximum length of 2048 characters");
        }

        if (CONTROL_CHARS.matcher(urlString).find()) {
            throw new BusinessRuleException(ErrorCode.URL_NOT_ALLOWED, "URL contains whitespace or control characters");
        }

        URI uri;
        try {
            uri = URI.create(urlString);
        } catch (IllegalArgumentException e) {
            throw new BusinessRuleException(ErrorCode.URL_NOT_ALLOWED, "URL is not well-formed");
        }

        String scheme = uri.getScheme();
        if (scheme == null || (!scheme.equalsIgnoreCase("http") && !scheme.equalsIgnoreCase("https"))) {
            throw new BusinessRuleException(ErrorCode.URL_NOT_ALLOWED, "Only http and https schemes are permitted");
        }

        if (uri.getUserInfo() != null) {
            throw new BusinessRuleException(ErrorCode.URL_NOT_ALLOWED, "URL user credentials (userinfo) are not permitted");
        }

        String host = uri.getHost();
        if (host == null || host.isBlank()) {
            throw new BusinessRuleException(ErrorCode.URL_NOT_ALLOWED, "URL host is missing or invalid");
        }
        host = host.toLowerCase(Locale.ROOT);

        // Port validation
        int port = uri.getPort();
        if (port == -1) {
            port = scheme.equalsIgnoreCase("https") ? 443 : 80;
        }
        if (!allowedPorts.contains(port)) {
            throw new BusinessRuleException(ErrorCode.URL_NOT_ALLOWED, "Target port " + port + " is not permitted");
        }

        if (allowPrivateTargets) {
            // Local dev/test bypass permitted only if flag set
            return uri;
        }

        // Reject localhost and forbidden TLD suffixes
        if (host.equals("localhost") || host.endsWith(".localhost")) {
            throw new BusinessRuleException(ErrorCode.URL_NOT_ALLOWED, "Target not allowed");
        }

        for (String suffix : FORBIDDEN_SUFFIXES) {
            if (host.endsWith(suffix)) {
                throw new BusinessRuleException(ErrorCode.URL_NOT_ALLOWED, "Target not allowed");
            }
        }

        // Single label host check (must contain at least one dot unless IPv6)
        if (!host.contains(".") && !host.contains(":")) {
            throw new BusinessRuleException(ErrorCode.URL_NOT_ALLOWED, "Target not allowed");
        }

        // Reject numeric IP literals with octal/hex/decimal forms (e.g., 0x7f.1, 2130706433)
        if (isNonCanonicalNumericHost(host)) {
            throw new BusinessRuleException(ErrorCode.URL_NOT_ALLOWED, "Target not allowed");
        }

        // DNS resolution check: resolve all A and AAAA addresses
        InetAddress[] addresses;
        try {
            addresses = InetAddress.getAllByName(host);
        } catch (UnknownHostException e) {
            throw new BusinessRuleException(ErrorCode.URL_NOT_ALLOWED, "Target hostname could not be resolved");
        }

        if (addresses == null || addresses.length == 0) {
            throw new BusinessRuleException(ErrorCode.URL_NOT_ALLOWED, "Target host did not resolve to any addresses");
        }

        for (InetAddress address : addresses) {
            if (!ipAddressPolicy.isPublicRoutableAddress(address)) {
                log.warn("Blocked SSRF attempt to non-public address for target host");
                throw new BusinessRuleException(ErrorCode.URL_NOT_ALLOWED, "Target not allowed");
            }
        }

        return uri;
    }

    private boolean isNonCanonicalNumericHost(String host) {
        // Strip square brackets if IPv6 literal
        if (host.startsWith("[") && host.endsWith("]")) {
            return false;
        }

        // If purely digits, it's a decimal IP representation like 2130706433
        if (host.matches("^\\d+$")) {
            return true;
        }

        // If it looks like dot-separated numbers, check if it's canonical dotted decimal
        if (host.matches("^[0-9a-fA-FxX.]+$")) {
            // If it has hex (0x) or octal (leading 0 on parts), or fewer than 4 parts
            String[] parts = host.split("\\.");
            if (parts.length != 4) {
                return true;
            }
            return !CANONICAL_IPV4.matcher(host).matches();
        }

        return false;
    }

    public boolean isSafe(String urlString) {
        try {
            validate(urlString);
            return true;
        } catch (Exception e) {
            return false;
        }
    }
}
