package com.heygoodly.portal.common.http;

import java.net.http.HttpClient;
import java.time.Duration;

/**
 * Shared singleton HttpClient holder to avoid spawning 15+ separate SelectorManager threads,
 * SSLContexts, and connection pools inside a memory-constrained Quarkus Native container (-Xmx96m).
 *
 * Uses double-checked volatile lazy initialization inside methods (zero static initializer /
 * Holder <clinit>) so GraalVM Native Image never instantiates HttpClient at build time.
 */
public final class SharedHttpClient {

    private static volatile HttpClient defaultInstance;
    private static volatile HttpClient redirectInstance;

    private SharedHttpClient() {
    }

    public static HttpClient defaultClient() {
        HttpClient client = defaultInstance;
        if (client == null) {
            synchronized (SharedHttpClient.class) {
                client = defaultInstance;
                if (client == null) {
                    client = HttpClient.newBuilder()
                            .connectTimeout(Duration.ofSeconds(12))
                            .build();
                    defaultInstance = client;
                }
            }
        }
        return client;
    }

    public static HttpClient redirectClient() {
        HttpClient client = redirectInstance;
        if (client == null) {
            synchronized (SharedHttpClient.class) {
                client = redirectInstance;
                if (client == null) {
                    client = HttpClient.newBuilder()
                            .connectTimeout(Duration.ofSeconds(12))
                            .followRedirects(HttpClient.Redirect.NORMAL)
                            .build();
                    redirectInstance = client;
                }
            }
        }
        return client;
    }
}
