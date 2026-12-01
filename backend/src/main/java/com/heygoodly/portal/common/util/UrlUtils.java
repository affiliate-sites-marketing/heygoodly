package com.heygoodly.portal.common.util;

import lombok.extern.slf4j.Slf4j;

import java.net.URI;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

@Slf4j
public final class UrlUtils {

    private UrlUtils() {}

    /**
     * Normalizes an external or relative redirect URL so missing schemes default to https://
     * and raw spaces/CRLF characters never break HTTP Location headers.
     */
    public static String normalizeExternalUrl(String rawUrl) {
        if (rawUrl == null || rawUrl.isBlank()) {
            return "";
        }
        String trimmed = rawUrl.trim().replaceAll("[\\r\\n]", "").replace(" ", "%20");
        if (!trimmed.startsWith("/")
                && !trimmed.regionMatches(true, 0, "http://", 0, 7)
                && !trimmed.regionMatches(true, 0, "https://", 0, 8)) {
            return "https://" + trimmed;
        }
        return trimmed;
    }

    private static String encodeRfc3986Param(String value) {
        return URLEncoder.encode(value, StandardCharsets.UTF_8).replace("+", "%20");
    }

    /**
     * Appends query parameters to a given base URL cleanly with RFC 3986 percent-encoding.
     * Preserves existing percent-encoded query parameters in baseUrl without double-encoding,
     * and strips empty/blank values.
     *
     * @param baseUrl the target URL string
     * @param queryParams map of query parameter key -> string array values
     * @return the combined URL with encoded query string
     */
    public static String appendQueryParams(String baseUrl, Map<String, String[]> queryParams) {
        String normalizedBase = normalizeExternalUrl(baseUrl);
        if (normalizedBase.isEmpty()) {
            return "";
        }
        if (queryParams == null || queryParams.isEmpty()) {
            return normalizedBase;
        }

        try {
            int hashIdx = normalizedBase.indexOf('#');
            String withoutFragment = hashIdx >= 0 ? normalizedBase.substring(0, hashIdx) : normalizedBase;
            String fragment = hashIdx >= 0 ? normalizedBase.substring(hashIdx) : "";

            List<String> encodedPairs = new ArrayList<>();
            queryParams.forEach((key, values) -> {
                if (key != null && !key.isBlank() && values != null) {
                    String encodedKey = encodeRfc3986Param(key.trim());
                    for (String val : values) {
                        if (val != null && !val.isBlank()) {
                            encodedPairs.add(encodedKey + "=" + encodeRfc3986Param(val.trim()));
                        }
                    }
                }
            });

            if (encodedPairs.isEmpty()) {
                return normalizedBase;
            }

            String separator;
            if (!withoutFragment.contains("?")) {
                separator = "?";
            } else if (withoutFragment.endsWith("?") || withoutFragment.endsWith("&")) {
                separator = "";
            } else {
                separator = "&";
            }

            return withoutFragment + separator + String.join("&", encodedPairs) + fragment;
        } catch (Exception e) {
            log.warn("Failed to append query params to base URL [{}]: {}", baseUrl, e.getMessage());
            return normalizedBase;
        }
    }

    /**
     * Validates whether a given URL string is a valid absolute HTTP or HTTPS URL.
     */
    public static boolean isValidHttpUrl(String url) {
        if (url == null || url.isBlank()) {
            return false;
        }
        try {
            URI uri = URI.create(url.trim().replace(" ", "%20"));
            String scheme = uri.getScheme();
            return "http".equalsIgnoreCase(scheme) || "https".equalsIgnoreCase(scheme);
        } catch (Exception e) {
            return false;
        }
    }
}

