package com.heygoodly.portal.common.http;

import com.heygoodly.portal.common.exception.AppException;
import jakarta.ws.rs.core.Response;

import java.net.InetAddress;
import java.net.URI;
import java.util.Locale;

/**
 * Centralized SSRF protection: validates http/https scheme, blocks internal hostnames,
 * and resolves DNS to reject loopback, link-local, site-local, CGNAT, and private IPv4/IPv6 ranges.
 */
public final class SafeUrlValidator {

    private SafeUrlValidator() {
    }

    public static URI assertPublicHttpUrl(String rawUrl) {
        if (rawUrl == null || rawUrl.isBlank()) {
            throw new AppException(Response.Status.BAD_REQUEST, "URL_REQUIRED", "URL is required");
        }
        String trimmed = rawUrl.trim();
        URI uri;
        try {
            uri = URI.create(trimmed);
        } catch (Exception e) {
            throw new AppException(Response.Status.BAD_REQUEST, "INVALID_URL", "Malformed URL");
        }
        String scheme = uri.getScheme() != null ? uri.getScheme().toLowerCase(Locale.ROOT) : "";
        if (!"http".equals(scheme) && !"https".equals(scheme)) {
            throw new AppException(Response.Status.BAD_REQUEST, "INVALID_URL", "Only http/https URLs are allowed");
        }
        String host = uri.getHost() != null ? uri.getHost().toLowerCase(Locale.ROOT) : "";
        if (host.isBlank() || isBlockedHostName(host)) {
            throw new AppException(Response.Status.BAD_REQUEST, "SSRF_BLOCKED", "Private or internal host URLs are not allowed");
        }
        try {
            InetAddress[] addresses = InetAddress.getAllByName(host);
            if (addresses == null || addresses.length == 0) {
                throw new AppException(Response.Status.BAD_REQUEST, "SSRF_BLOCKED", "Host could not be resolved");
            }
            for (InetAddress addr : addresses) {
                if (isPrivateOrReserved(addr)) {
                    throw new AppException(Response.Status.BAD_REQUEST, "SSRF_BLOCKED", "Private or internal IP addresses are not allowed");
                }
            }
        } catch (AppException e) {
            throw e;
        } catch (Exception e) {
            throw new AppException(Response.Status.BAD_REQUEST, "SSRF_BLOCKED", "Unable to resolve host safely");
        }
        return uri;
    }

    private static boolean isBlockedHostName(String host) {
        return host.equals("localhost")
                || host.equals("::1")
                || host.equals("0.0.0.0")
                || host.endsWith(".local")
                || host.endsWith(".internal")
                || host.endsWith(".localhost")
                || host.startsWith("shared-")
                || host.startsWith("core-hub")
                || host.startsWith("heygoodly-")
                || host.startsWith("heyworthly-")
                || host.startsWith("sagemelo-")
                || host.startsWith("meripick-");
    }

    private static boolean isPrivateOrReserved(InetAddress addr) {
        if (addr.isAnyLocalAddress()
                || addr.isLoopbackAddress()
                || addr.isLinkLocalAddress()
                || addr.isSiteLocalAddress()
                || addr.isMulticastAddress()) {
            return true;
        }
        byte[] b = addr.getAddress();
        if (b.length == 4) {
            int b0 = b[0] & 0xFF;
            int b1 = b[1] & 0xFF;
            // 0.0.0.0/8, 100.64.0.0/10 (CGNAT), 169.254.0.0/16 (cloud metadata), 172.16.0.0/12
            if (b0 == 0) return true;
            if (b0 == 100 && b1 >= 64 && b1 <= 127) return true;
            if (b0 == 169 && b1 == 254) return true;
            if (b0 == 172 && b1 >= 16 && b1 <= 31) return true;
        } else if (b.length == 16) {
            int b0 = b[0] & 0xFF;
            // fc00::/7 (Unique Local IPv6)
            if ((b0 & 0xFE) == 0xFC) return true;
        }
        return false;
    }
}
