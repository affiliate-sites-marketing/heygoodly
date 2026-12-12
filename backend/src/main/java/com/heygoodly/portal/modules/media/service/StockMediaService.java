package com.heygoodly.portal.modules.media.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.heygoodly.portal.common.exception.AppException;
import com.heygoodly.portal.modules.media.dto.MediaDtos.ImportStockImageRequest;
import com.heygoodly.portal.modules.media.dto.MediaDtos.MediaItemResponse;
import com.heygoodly.portal.modules.media.dto.MediaDtos.StockImageItemResponse;
import com.heygoodly.portal.modules.media.dto.MediaDtos.StockSearchResponse;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import org.eclipse.microprofile.config.inject.ConfigProperty;

import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.concurrent.locks.ReentrantLock;

@ApplicationScoped
public class StockMediaService {

    @ConfigProperty(name = "app.pixabay.api-key") Optional<String> pixabayApiKey;
    @ConfigProperty(name = "app.pixabay.api-url", defaultValue = "https://pixabay.com/api/") String pixabayApiUrl;
    @ConfigProperty(name = "app.unsplash.access-key") Optional<String> unsplashAccessKey;
    @ConfigProperty(name = "app.unsplash.api-url", defaultValue = "https://api.unsplash.com") String unsplashApiUrl;
    @ConfigProperty(name = "app.openverse.api-url", defaultValue = "https://api.openverse.org/v1/images/") String openverseApiUrl;
    @ConfigProperty(name = "app.openverse.token-url", defaultValue = "https://api.openverse.org/v1/auth_tokens/token/") String openverseTokenUrl;
    @ConfigProperty(name = "app.openverse.client-id") Optional<String> openverseClientId;
    @ConfigProperty(name = "app.openverse.client-secret") Optional<String> openverseClientSecret;

    private final ObjectMapper objectMapper;
    private final MediaService mediaService;
    private final HttpClient httpClient = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(10))
            .followRedirects(HttpClient.Redirect.NORMAL)
            .build();

    private final ReentrantLock openverseLock = new ReentrantLock();
    private volatile String cachedOpenverseToken;
    private volatile Instant openverseTokenExpiresAt = Instant.EPOCH;

    @Inject
    public StockMediaService(ObjectMapper objectMapper, MediaService mediaService) {
        this.objectMapper = objectMapper;
        this.mediaService = mediaService;
    }

    public StockSearchResponse search(String provider, String query, int page, int perPage) {
        String p = (provider == null || provider.isBlank()) ? "unsplash" : provider.trim().toLowerCase(Locale.ROOT);
        String q = (query == null || query.isBlank()) ? "technology" : query.trim();
        int safePage = Math.max(1, page);
        int safePerPage = Math.max(1, Math.min(30, perPage));

        return switch (p) {
            case "pixabay" -> searchPixabay(q, safePage, safePerPage);
            case "openverse" -> searchOpenverse(q, safePage, safePerPage);
            default -> searchUnsplash(q, safePage, safePerPage);
        };
    }

    public MediaItemResponse importImage(ImportStockImageRequest req, Long uploadedBy) {
        if (req == null || req.imageUrl() == null || req.imageUrl().isBlank()) {
            throw AppException.badRequest("imageUrl is required.");
        }
        try {
            HttpRequest downloadReq = HttpRequest.newBuilder()
                    .uri(URI.create(req.imageUrl().trim()))
                    .timeout(Duration.ofSeconds(20))
                    .header("User-Agent", "Portal-MediaImporter/1.0")
                    .GET().build();
            HttpResponse<byte[]> resp = httpClient.send(downloadReq, HttpResponse.BodyHandlers.ofByteArray());
            if (resp.statusCode() >= 400) {
                throw AppException.badRequest("Failed to download stock image (HTTP " + resp.statusCode() + ")");
            }
            String contentType = resp.headers().firstValue("Content-Type").orElse("image/jpeg");
            String name = (req.title() != null && !req.title().isBlank()) ? req.title().trim() : "stock-image.jpg";
            return mediaService.uploadBytes(
                    resp.body(), name, contentType, req.category(), req.tags(),
                    uploadedBy, Boolean.TRUE.equals(req.forceUpload())
            );
        } catch (AppException ex) {
            throw ex;
        } catch (Exception ex) {
            throw AppException.badRequest("Stock image import failed: " + ex.getMessage());
        }
    }

    private StockSearchResponse searchUnsplash(String q, int page, int perPage) {
        String key = unsplashAccessKey.orElse("").trim();
        if (key.isEmpty()) throw AppException.badRequest("UNSPLASH_ACCESS_KEY is not configured.");
        String url = unsplashApiUrl + "/search/photos?query=" + enc(q) + "&page=" + page + "&per_page=" + perPage;
        JsonNode root = getJson(url, "Client-ID " + key);
        long total = root.path("total").asLong(0);
        List<StockImageItemResponse> hits = new ArrayList<>();
        for (JsonNode n : root.path("results")) {
            hits.add(new StockImageItemResponse(
                    n.path("id").asText(), "unsplash",
                    n.path("urls").path("small").asText(),
                    n.path("urls").path("regular").asText(),
                    n.path("width").asInt(0), n.path("height").asInt(0),
                    n.path("user").path("name").asText(),
                    n.path("user").path("links").path("html").asText(),
                    n.path("links").path("html").asText(),
                    "Unsplash License",
                    n.path("alt_description").asText("")
            ));
        }
        return new StockSearchResponse("unsplash", q, page, perPage, total, hits);
    }

    private StockSearchResponse searchPixabay(String q, int page, int perPage) {
        String key = pixabayApiKey.orElse("").trim();
        if (key.isEmpty()) throw AppException.badRequest("PIXABAY_API_KEY is not configured.");
        String url = pixabayApiUrl + "?key=" + enc(key) + "&q=" + enc(q) + "&image_type=photo&safesearch=true&page=" + page + "&per_page=" + Math.max(3, perPage);
        JsonNode root = getJson(url, null);
        long total = root.path("totalHits").asLong(0);
        List<StockImageItemResponse> hits = new ArrayList<>();
        for (JsonNode n : root.path("hits")) {
            hits.add(new StockImageItemResponse(
                    n.path("id").asText(), "pixabay",
                    n.path("webformatURL").asText(),
                    n.path("largeImageURL").asText(),
                    n.path("imageWidth").asInt(0), n.path("imageHeight").asInt(0),
                    n.path("user").asText(),
                    "https://pixabay.com/users/" + n.path("user").asText() + "-" + n.path("user_id").asText() + "/",
                    n.path("pageURL").asText(),
                    "Pixabay License",
                    n.path("tags").asText("")
            ));
        }
        return new StockSearchResponse("pixabay", q, page, perPage, total, hits);
    }

    private StockSearchResponse searchOpenverse(String q, int page, int perPage) {
        String bearer = resolveOpenverseBearerToken();
        String url = openverseApiUrl + "?q=" + enc(q) + "&page=" + page + "&page_size=" + perPage;
        JsonNode root = getJson(url, bearer != null ? "Bearer " + bearer : null);
        long total = root.path("result_count").asLong(0);
        List<StockImageItemResponse> hits = new ArrayList<>();
        for (JsonNode n : root.path("results")) {
            hits.add(new StockImageItemResponse(
                    n.path("id").asText(), "openverse",
                    n.path("thumbnail").asText(n.path("url").asText()),
                    n.path("url").asText(),
                    n.path("width").asInt(0), n.path("height").asInt(0),
                    n.path("creator").asText("Openverse Creator"),
                    n.path("creator_url").asText(""),
                    n.path("foreign_landing_url").asText(""),
                    n.path("license").asText("CC"),
                    n.path("title").asText("")
            ));
        }
        return new StockSearchResponse("openverse", q, page, perPage, total, hits);
    }

    private String resolveOpenverseBearerToken() {
        String cid = openverseClientId.orElse("").trim();
        String csec = openverseClientSecret.orElse("").trim();
        if (cid.isEmpty() || csec.isEmpty()) return null;
        if (cachedOpenverseToken != null && Instant.now().isBefore(openverseTokenExpiresAt)) {
            return cachedOpenverseToken;
        }
        openverseLock.lock();
        try {
            if (cachedOpenverseToken != null && Instant.now().isBefore(openverseTokenExpiresAt)) {
                return cachedOpenverseToken;
            }
            String form = "client_id=" + enc(cid) + "&client_secret=" + enc(csec) + "&grant_type=client_credentials";
            HttpRequest req = HttpRequest.newBuilder()
                    .uri(URI.create(openverseTokenUrl))
                    .timeout(Duration.ofSeconds(10))
                    .header("Content-Type", "application/x-www-form-urlencoded")
                    .header("User-Agent", "Portal-MediaSearch/1.0")
                    .POST(HttpRequest.BodyPublishers.ofString(form))
                    .build();
            HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
            if (resp.statusCode() < 300) {
                JsonNode node = objectMapper.readTree(resp.body());
                String token = node.path("access_token").asText("");
                long expiresIn = node.path("expires_in").asLong(3600);
                if (!token.isEmpty()) {
                    cachedOpenverseToken = token;
                    openverseTokenExpiresAt = Instant.now().plusSeconds(Math.max(60, expiresIn - 120));
                    return cachedOpenverseToken;
                }
            }
        } catch (Exception ignored) {
            // Fall back to anonymous Openverse rate limit
        } finally {
            openverseLock.unlock();
        }
        return null;
    }

    private JsonNode getJson(String url, String authHeader) {
        try {
            HttpRequest.Builder builder = HttpRequest.newBuilder()
                    .uri(URI.create(url))
                    .timeout(Duration.ofSeconds(12))
                    .header("User-Agent", "Portal-MediaSearch/1.0")
                    .GET();
            if (authHeader != null) builder.header("Authorization", authHeader);
            HttpResponse<String> resp = httpClient.send(builder.build(), HttpResponse.BodyHandlers.ofString());
            if (resp.statusCode() >= 400) {
                throw AppException.badRequest("Stock API error (HTTP " + resp.statusCode() + ")");
            }
            return objectMapper.readTree(resp.body());
        } catch (AppException ex) {
            throw ex;
        } catch (Exception ex) {
            throw AppException.badRequest("Stock API request failed: " + ex.getMessage());
        }
    }

    private String enc(String s) {
        return URLEncoder.encode(s, StandardCharsets.UTF_8);
    }
}
