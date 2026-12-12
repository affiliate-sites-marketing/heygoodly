package com.heygoodly.portal.modules.auth.security;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import org.eclipse.microprofile.config.inject.ConfigProperty;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Pure-Java HS256 JWT service (zero ServiceLoader / reflection) — 100% GraalVM Native safe
 * and byte-for-byte compatible with existing HS256 JWT_SECRET tokens.
 */
@ApplicationScoped
public class JwtService {

    private static final Base64.Encoder B64_URL_ENC = Base64.getUrlEncoder().withoutPadding();
    private static final Base64.Decoder B64_URL_DEC = Base64.getUrlDecoder();
    private static final String HEADER_B64 = B64_URL_ENC.encodeToString("{\"alg\":\"HS256\",\"typ\":\"JWT\"}".getBytes(StandardCharsets.UTF_8));

    @ConfigProperty(name = "app.jwt.secret")
    String secret;

    @ConfigProperty(name = "app.jwt.access-expiration-ms", defaultValue = "86400000")
    long accessExpirationMs;

    @ConfigProperty(name = "app.jwt.refresh-expiration-ms", defaultValue = "604800000")
    long refreshExpirationMs;

    private final ObjectMapper objectMapper;

    @Inject
    public JwtService(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
    }

    public String generateAccessToken(Long userId, String email, String roleSlug, boolean superAdmin, List<String> permissions) {
        long nowSec = System.currentTimeMillis() / 1000L;
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("sub", String.valueOf(userId));
        payload.put("sid", java.util.UUID.randomUUID().toString());
        payload.put("email", email);
        payload.put("role", roleSlug);
        payload.put("superAdmin", superAdmin);
        payload.put("type", "access");
        payload.put("permissions", permissions != null ? permissions : List.of());
        payload.put("iat", nowSec);
        payload.put("exp", nowSec + (accessExpirationMs / 1000L));
        return sign(payload);
    }

    public String generateRefreshToken(Long userId) {
        long nowSec = System.currentTimeMillis() / 1000L;
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("sub", String.valueOf(userId));
        payload.put("type", "refresh");
        payload.put("iat", nowSec);
        payload.put("exp", nowSec + (refreshExpirationMs / 1000L));
        return sign(payload);
    }

    public String generateTemp2FaToken(Long userId) {
        long nowSec = System.currentTimeMillis() / 1000L;
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("sub", String.valueOf(userId));
        payload.put("type", "temp_2fa");
        payload.put("iat", nowSec);
        payload.put("exp", nowSec + 300L);
        return sign(payload);
    }

    public Map<String, Object> parseToken(String token) {
        if (token == null || token.isBlank()) {
            throw new IllegalArgumentException("Empty token");
        }
        String[] parts = token.split("\\.");
        if (parts.length != 3) {
            throw new IllegalArgumentException("Malformed JWT");
        }
        String signingInput = parts[0] + "." + parts[1];
        byte[] expectedSig = hmacSha256(signingInput);
        byte[] actualSig = B64_URL_DEC.decode(parts[2]);
        if (!MessageDigest.isEqual(expectedSig, actualSig)) {
            throw new SecurityException("Invalid JWT signature");
        }
        try {
            byte[] jsonBytes = B64_URL_DEC.decode(parts[1]);
            Map<String, Object> claims = objectMapper.readValue(jsonBytes, new TypeReference<>() {});
            Object expObj = claims.get("exp");
            if (expObj instanceof Number n) {
                long nowSec = System.currentTimeMillis() / 1000L;
                if (nowSec > n.longValue()) {
                    throw new SecurityException("JWT expired");
                }
            }
            return claims;
        } catch (RuntimeException re) {
            throw re;
        } catch (Exception e) {
            throw new IllegalArgumentException("Failed to decode JWT payload", e);
        }
    }

    private String sign(Map<String, Object> payload) {
        try {
            String payloadB64 = B64_URL_ENC.encodeToString(objectMapper.writeValueAsBytes(payload));
            String signingInput = HEADER_B64 + "." + payloadB64;
            String sigB64 = B64_URL_ENC.encodeToString(hmacSha256(signingInput));
            return signingInput + "." + sigB64;
        } catch (Exception e) {
            throw new IllegalStateException("Failed to sign JWT", e);
        }
    }

    private byte[] hmacSha256(String data) {
        try {
            byte[] keyBytes;
            try {
                keyBytes = Base64.getDecoder().decode(secret);
            } catch (Exception ignored) {
                keyBytes = secret.getBytes(StandardCharsets.UTF_8);
            }
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(keyBytes, "HmacSHA256"));
            return mac.doFinal(data.getBytes(StandardCharsets.UTF_8));
        } catch (Exception e) {
            throw new IllegalStateException("HMAC-SHA256 failed", e);
        }
    }
}
