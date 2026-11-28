package com.devpulse.common.util;

import java.util.regex.Pattern;

public final class SecretMasker {

    /** key[:=]value pairs; an optional auth scheme (Bearer/Basic) is consumed together with the credential. */
    private static final Pattern SECRET_PATTERN = Pattern.compile(
            "(?i)(password|token|secret|authorization|cookie)\\s*[:=]\\s*([\"']?)((?:bearer|basic)\\s+)?([^\"'\\s,;&]+)(\\2)"
    );

    /** Free-standing credentials such as "Bearer eyJ..." outside a key/value pair. */
    private static final Pattern BEARER_PATTERN = Pattern.compile("(?i)\\b(bearer|basic)\\s+[A-Za-z0-9._~+/=-]+");

    private SecretMasker() {}

    public static String mask(String input) {
        if (input == null || input.isBlank()) {
            return input;
        }
        String masked = SECRET_PATTERN.matcher(input).replaceAll("$1=[MASKED]");
        return BEARER_PATTERN.matcher(masked).replaceAll("$1 [MASKED]");
    }
}
