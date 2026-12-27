package com.heygoodly.portal.modules.auth.security;

import com.heygoodly.portal.common.exception.AppException;
import jakarta.enterprise.context.ApplicationScoped;

import java.time.Instant;
import java.util.concurrent.ConcurrentHashMap;

/**
 * In-memory per-account brute-force & credential-stuffing guard.
 * Defends against distributed proxy/botnet/AI login attacks that rotate IPs to bypass Nginx IP limits.
 */
@ApplicationScoped
public class LoginBruteForceGuard {

    private static final int MAX_ATTEMPTS = 15;
    private static final long WINDOW_SECONDS = 15 * 60L; // 15 minutes
    private static final int MAX_TRACKED_KEYS = 10_000;

    private record AttemptState(int failures, Instant windowStart, Instant lockedUntil) {}

    private final ConcurrentHashMap<String, AttemptState> attempts = new ConcurrentHashMap<>();

    public void checkNotLocked(String rawKey) {
        String key = normalize(rawKey);
        if (key == null) return;
        AttemptState st = attempts.get(key);
        if (st == null) return;
        Instant now = Instant.now();
        if (st.lockedUntil() != null && now.isBefore(st.lockedUntil())) {
            long remainingSec = Math.max(1, st.lockedUntil().getEpochSecond() - now.getEpochSecond());
            long remainingMin = (remainingSec + 59) / 60;
            throw AppException.tooManyRequests(
                    "Too many failed authentication attempts. Please try again in " + remainingMin + " minute(s)."
            );
        }
        if (now.isAfter(st.windowStart().plusSeconds(WINDOW_SECONDS))) {
            attempts.remove(key, st);
        }
    }

    public void recordFailure(String rawKey) {
        String key = normalize(rawKey);
        if (key == null) return;
        Instant now = Instant.now();
        if (attempts.size() >= MAX_TRACKED_KEYS) {
            attempts.entrySet().removeIf(e -> now.isAfter(e.getValue().windowStart().plusSeconds(WINDOW_SECONDS)));
        }
        attempts.compute(key, (k, existing) -> {
            if (existing == null || now.isAfter(existing.windowStart().plusSeconds(WINDOW_SECONDS))) {
                return new AttemptState(1, now, null);
            }
            int next = existing.failures() + 1;
            Instant lock = next >= MAX_ATTEMPTS ? now.plusSeconds(WINDOW_SECONDS) : existing.lockedUntil();
            return new AttemptState(next, existing.windowStart(), lock);
        });
    }

    public void reset(String rawKey) {
        String key = normalize(rawKey);
        if (key != null) {
            attempts.remove(key);
        }
    }

    private static String normalize(String rawKey) {
        if (rawKey == null || rawKey.isBlank()) return null;
        return rawKey.trim().toLowerCase();
    }
}
