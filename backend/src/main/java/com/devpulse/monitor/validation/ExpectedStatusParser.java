package com.devpulse.monitor.validation;

import java.util.ArrayList;
import java.util.List;
import java.util.regex.Pattern;

/**
 * Validates and matches expected HTTP status codes and ranges.
 * E.g. "200-299,301,302"
 */
public final class ExpectedStatusParser {

    private static final Pattern PATTERN = Pattern.compile("^\\d{3}(-\\d{3})?(,\\d{3}(-\\d{3})?)*$");

    private ExpectedStatusParser() {}

    /**
     * Validates whether a status code pattern string is syntactically valid and in 100-599.
     */
    public static boolean isValidPattern(String pattern) {
        if (pattern == null || pattern.isBlank()) {
            return false;
        }
        if (!PATTERN.matcher(pattern.trim()).matches()) {
            return false;
        }

        String[] parts = pattern.trim().split(",");
        for (String part : parts) {
            if (part.contains("-")) {
                String[] range = part.split("-");
                if (range.length != 2) return false;
                try {
                    int start = Integer.parseInt(range[0]);
                    int end = Integer.parseInt(range[1]);
                    if (start < 100 || end > 599 || start > end) {
                        return false;
                    }
                } catch (NumberFormatException e) {
                    return false;
                }
            } else {
                try {
                    int code = Integer.parseInt(part);
                    if (code < 100 || code > 599) {
                        return false;
                    }
                } catch (NumberFormatException e) {
                    return false;
                }
            }
        }
        return true;
    }

    /**
     * Checks if a given HTTP status code matches the expected pattern.
     */
    public static boolean matches(int statusCode, String pattern) {
        if (pattern == null || pattern.isBlank()) {
            return statusCode >= 200 && statusCode < 300;
        }

        String[] parts = pattern.trim().split(",");
        for (String part : parts) {
            if (part.contains("-")) {
                String[] range = part.split("-");
                int start = Integer.parseInt(range[0].trim());
                int end = Integer.parseInt(range[1].trim());
                if (statusCode >= start && statusCode <= end) {
                    return true;
                }
            } else {
                int expected = Integer.parseInt(part.trim());
                if (statusCode == expected) {
                    return true;
                }
            }
        }
        return false;
    }
}
