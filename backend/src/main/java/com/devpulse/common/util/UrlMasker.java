package com.devpulse.common.util;

import java.net.URI;

public final class UrlMasker {

    private UrlMasker() {}

    public static String mask(String urlString) {
        if (urlString == null || urlString.isBlank()) {
            return urlString;
        }
        try {
            URI uri = URI.create(urlString.trim());
            StringBuilder sb = new StringBuilder();
            if (uri.getScheme() != null) {
                sb.append(uri.getScheme()).append("://");
            }
            if (uri.getHost() != null) {
                sb.append(uri.getHost());
            }
            if (uri.getPort() != -1) {
                sb.append(":").append(uri.getPort());
            }
            if (uri.getPath() != null) {
                sb.append(uri.getPath());
            }
            if (uri.getQuery() != null) {
                sb.append("?[MASKED]");
            }
            if (uri.getFragment() != null) {
                sb.append("#[MASKED]");
            }
            return sb.toString();
        } catch (Exception e) {
            int queryIdx = urlString.indexOf('?');
            if (queryIdx != -1) {
                return urlString.substring(0, queryIdx) + "?[MASKED]";
            }
            return urlString;
        }
    }
}
