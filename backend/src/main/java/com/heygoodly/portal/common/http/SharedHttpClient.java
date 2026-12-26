package com.heygoodly.portal.common.http;

import java.net.http.HttpClient;
import java.time.Duration;

/**
 * Shared singleton HttpClient holder to avoid spawning 15+ separate SelectorManager threads,
 * SSLContexts, and connection pools inside a memory-constrained Quarkus Native container (-Xmx96m).
 * Lazy initialization via holder class guarantees GraalVM Native runtime initialization safety.
 */
public final class SharedHttpClient {

    private SharedHttpClient() {
    }

    private static final class DefaultHolder {
        static final HttpClient INSTANCE = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(12))
                .build();
    }

    private static final class RedirectHolder {
        static final HttpClient INSTANCE = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(12))
                .followRedirects(HttpClient.Redirect.NORMAL)
                .build();
    }

    public static HttpClient defaultClient() {
        return DefaultHolder.INSTANCE;
    }

    public static HttpClient redirectClient() {
        return RedirectHolder.INSTANCE;
    }
}
