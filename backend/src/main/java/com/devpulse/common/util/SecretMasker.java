package com.devpulse.common.util;

import java.util.regex.Pattern;

public final class SecretMasker {

    private static final Pattern SECRET_PATTERN = Pattern.compile(
            "(?i)(password|token|secret|authorization|bearer|cookie)\\s*[:=]\\s*([\"']?)([^\"'\\s,;&]+)(\\2)"
    );

    private SecretMasker() {}

    public static String mask(String input) {
        if (input == null || input.isBlank()) {
            return input;
        }
        return SECRET_PATTERN.matcher(input).replaceAll("$1=[MASKED]");
    }
}
