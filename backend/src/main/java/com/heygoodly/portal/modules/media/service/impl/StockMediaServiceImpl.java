package com.heygoodly.portal.modules.media.service.impl;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.heygoodly.portal.common.constant.AppConstants;
import com.heygoodly.portal.common.exception.AppException;
import com.heygoodly.portal.common.exception.ErrorCode;
import com.heygoodly.portal.modules.media.dto.request.ImportPixabayImageRequest;
import com.heygoodly.portal.modules.media.dto.request.ImportStockImageRequest;
import com.heygoodly.portal.modules.media.dto.response.MediaItemResponse;
import com.heygoodly.portal.modules.media.dto.response.PixabaySearchResponse;
import com.heygoodly.portal.modules.media.dto.response.StockImageItemResponse;
import com.heygoodly.portal.modules.media.dto.response.StockSearchResponse;
import com.heygoodly.portal.modules.media.exception.DuplicateMediaException;
import com.heygoodly.portal.modules.media.service.MediaService;
import com.heygoodly.portal.modules.media.service.PixabayMediaService;
import com.heygoodly.portal.modules.media.service.StockMediaService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;
import org.springframework.web.multipart.MultipartFile;

import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.InetAddress;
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
import java.util.concurrent.locks.ReentrantLock;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class StockMediaServiceImpl implements StockMediaService {

    private static final long MAX_DOWNLOAD_BYTES = 10L * 1024 * 1024;

    private final PixabayMediaService pixabayMediaService;
    private final MediaService mediaService;
    private final ObjectMapper objectMapper;

    @Value("${app.unsplash.access-key:}")
    private String unsplashAccessKey;

    @Value("${app.unsplash.api-url:https://api.unsplash.com}")
    private String unsplashApiUrl;

    @Value("${app.openverse.api-url:https://api.openverse.org/v1/images/}")
    private String openverseApiUrl;

    @Value("${app.openverse.token-url:https://api.openverse.org/v1/auth_tokens/token/}")
    private String openverseTokenUrl;

    @Value("${app.openverse.client-id:}")
    private String openverseClientId;

    @Value("${app.openverse.client-secret:}")
    private String openverseClientSecret;

    private final ReentrantLock openverseTokenLock = new ReentrantLock();
    private volatile String cachedOpenverseToken;
    private volatile Instant cachedOpenverseTokenExpiresAt = Instant.EPOCH;

    private final HttpClient httpClient = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(10))
            .followRedirects(HttpClient.Redirect.NORMAL)
            .build();

    @Override
    public StockSearchResponse searchImages(String provider, String query, int page, int perPage, String orientation, String imageType) {
        String safeProvider = StringUtils.hasText(provider) ? provider.trim().toLowerCase(Locale.ROOT) : "pixabay";
        int safePage = Math.max(1, page);
        int safePerPage = Math.min(Math.max(3, perPage), 30);

        return switch (safeProvider) {
            case "pixabay" -> searchPixabay(query, safePage, safePerPage, orientation, imageType);
            case "unsplash" -> searchUnsplash(query, safePage, safePerPage, orientation);
            case "openverse" -> searchOpenverse(query, safePage, safePerPage, orientation);
            default -> throw new AppException(ErrorCode.BAD_REQUEST, "Unsupported stock media provider: " + safeProvider);
        };
    }

    @Override
    public MediaItemResponse importImage(ImportStockImageRequest request, Long currentUserId) {
        if (request == null || !StringUtils.hasText(request.getImageUrl())) {
            throw new AppException(ErrorCode.BAD_REQUEST, "Stock imageUrl is required.");
        }

        String safeProvider = StringUtils.hasText(request.getProvider())
                ? request.getProvider().trim().toLowerCase(Locale.ROOT)
                : "pixabay";

        if ("pixabay".equals(safeProvider)) {
            Long pixabayId = null;
            if (StringUtils.hasText(request.getExternalId())) {
                try {
                    pixabayId = Long.parseLong(request.getExternalId().trim());
                } catch (NumberFormatException ignored) {
                }
            }
            return pixabayMediaService.importImage(ImportPixabayImageRequest.builder()
                    .imageUrl(request.getImageUrl())
                    .pixabayId(pixabayId)
                    .fileName(request.getFileName())
                    .category(request.getCategory())
                    .tags(request.getTags())
                    .dimensions(request.getDimensions())
                    .forceUpload(request.isForceUpload())
                    .build(), currentUserId);
        }

        URI uri = validateDownloadUri(safeProvider, request.getImageUrl());

        // Best-effort Unsplash download tracking ping per Unsplash API guidelines
        if ("unsplash".equals(safeProvider) && StringUtils.hasText(request.getDownloadTrackUrl()) && StringUtils.hasText(unsplashAccessKey)) {
            pingUnsplashDownload(request.getDownloadTrackUrl());
        }

        byte[] imageBytes;
        String contentType;
        try {
            HttpRequest downloadReq = HttpRequest.newBuilder()
                    .uri(uri)
                    .timeout(Duration.ofSeconds(25))
                    .header("User-Agent", "HeyGoodly-MediaImporter/1.0")
                    .GET()
                    .build();
            HttpResponse<byte[]> downloadRes = httpClient.send(downloadReq, HttpResponse.BodyHandlers.ofByteArray());
            if (downloadRes.statusCode() != 200 || downloadRes.body() == null || downloadRes.body().length == 0) {
                throw new AppException(ErrorCode.FILE_UPLOAD_FAILED, "Could not download image from " + safeProvider + " (HTTP " + downloadRes.statusCode() + ").");
            }
            if (downloadRes.body().length > MAX_DOWNLOAD_BYTES) {
                throw new AppException(ErrorCode.BAD_REQUEST, "Downloaded image exceeds 10MB limit.");
            }
            imageBytes = downloadRes.body();
            contentType = downloadRes.headers().firstValue("Content-Type").orElse("image/jpeg");
            int semiIdx = contentType.indexOf(';');
            if (semiIdx > 0) {
                contentType = contentType.substring(0, semiIdx).trim();
            }
            if (!contentType.startsWith("image/")) {
                throw new AppException(ErrorCode.INVALID_FILE_TYPE, "Downloaded resource is not a valid image.");
            }
        } catch (AppException e) {
            throw e;
        } catch (Exception e) {
            log.error("Failed to download {} image {}: {}", safeProvider, request.getImageUrl(), e.getMessage(), e);
            throw new AppException(ErrorCode.FILE_UPLOAD_FAILED, "Failed to download image from " + safeProvider + ".");
        }

        String ext = resolveExtension(contentType, uri.getPath());
        String fileName = buildSafeFileName(safeProvider, request.getFileName(), request.getExternalId(), ext);
        String category = StringUtils.hasText(request.getCategory()) ? request.getCategory().trim() : AppConstants.DEFAULT_MEDIA_CATEGORY;

        List<String> tags = new ArrayList<>();
        if (request.getTags() != null) {
            request.getTags().stream()
                    .filter(StringUtils::hasText)
                    .map(t -> t.trim().replaceAll("^#+", "").toLowerCase(Locale.ROOT))
                    .filter(StringUtils::hasText)
                    .distinct()
                    .forEach(tags::add);
        }
        if (tags.isEmpty()) {
            tags.add(safeProvider);
            tags.add(category.toLowerCase(Locale.ROOT));
        }

        MultipartFile multipartFile = new ByteArrayMultipartFile("file", fileName, contentType, imageBytes);
        try {
            return mediaService.uploadMedia(multipartFile, category, tags, request.getDimensions(), currentUserId, request.isForceUpload());
        } catch (DuplicateMediaException ex) {
            log.info("{} image already exists in local library (mediaId={}), reusing existing asset.", safeProvider, ex.getExistingMedia().getId());
            return ex.getExistingMedia();
        }
    }

    private StockSearchResponse searchPixabay(String query, int page, int perPage, String orientation, String imageType) {
        PixabaySearchResponse res = pixabayMediaService.searchImages(query, page, perPage, orientation, imageType);
        List<StockImageItemResponse> hits = res.getHits().stream()
                .map(item -> StockImageItemResponse.builder()
                        .provider("pixabay")
                        .id(String.valueOf(item.getId()))
                        .title(item.getTags() != null && !item.getTags().isEmpty()
                                ? String.join(", ", item.getTags().subList(0, Math.min(3, item.getTags().size())))
                                : "Pixabay #" + item.getId())
                        .pageUrl(item.getPageUrl())
                        .tags(item.getTags())
                        .previewUrl(item.getPreviewUrl())
                        .regularUrl(item.getWebformatUrl())
                        .fullUrl(StringUtils.hasText(item.getLargeImageUrl()) ? item.getLargeImageUrl() : item.getWebformatUrl())
                        .width(item.getImageWidth())
                        .height(item.getImageHeight())
                        .author(item.getUser())
                        .license("Pixabay Free (Commercial OK)")
                        .build())
                .collect(Collectors.toList());

        return StockSearchResponse.builder()
                .provider("pixabay")
                .total(res.getTotalHits())
                .page(res.getPage())
                .perPage(res.getPerPage())
                .totalPages(res.getTotalPages())
                .hits(hits)
                .build();
    }

    private StockSearchResponse searchUnsplash(String query, int page, int perPage, String orientation) {
        if (!StringUtils.hasText(unsplashAccessKey)) {
            throw new AppException(ErrorCode.BAD_REQUEST, "Unsplash Access Key is not configured on the server.");
        }

        String baseUrl = unsplashApiUrl.endsWith("/") ? unsplashApiUrl.substring(0, unsplashApiUrl.length() - 1) : unsplashApiUrl;
        String safeQuery = query != null ? query.trim() : "";
        boolean hasQuery = StringUtils.hasText(safeQuery);

        StringBuilder url = new StringBuilder(baseUrl);
        if (hasQuery) {
            url.append("/search/photos?query=").append(URLEncoder.encode(safeQuery, StandardCharsets.UTF_8));
            url.append("&page=").append(page).append("&per_page=").append(perPage);
            if ("horizontal".equalsIgnoreCase(orientation)) {
                url.append("&orientation=landscape");
            } else if ("vertical".equalsIgnoreCase(orientation)) {
                url.append("&orientation=portrait");
            }
        } else {
            url.append("/photos?order_by=popular&page=").append(page).append("&per_page=").append(perPage);
        }

        try {
            HttpRequest req = HttpRequest.newBuilder()
                    .uri(URI.create(url.toString()))
                    .timeout(Duration.ofSeconds(15))
                    .header("Authorization", "Client-ID " + unsplashAccessKey.trim())
                    .header("Accept-Version", "v1")
                    .header("Accept", "application/json")
                    .GET()
                    .build();

            HttpResponse<String> res = httpClient.send(req, HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
            if (res.statusCode() != 200) {
                log.warn("Unsplash API returned HTTP {}: {}", res.statusCode(), res.body());
                throw new AppException(ErrorCode.INTERNAL_SERVER_ERROR, "Unsplash search failed (HTTP " + res.statusCode() + ").");
            }

            JsonNode root = objectMapper.readTree(res.body());
            JsonNode itemsNode = hasQuery ? root.path("results") : root;
            long total = hasQuery ? root.path("total").asLong(0) : 1000L;
            int totalPages = hasQuery ? Math.max(1, root.path("total_pages").asInt(1)) : 50;

            List<StockImageItemResponse> hits = new ArrayList<>();
            if (itemsNode.isArray()) {
                for (JsonNode node : itemsNode) {
                    String desc = node.path("alt_description").asText("");
                    if (!StringUtils.hasText(desc)) {
                        desc = node.path("description").asText("");
                    }
                    if (!StringUtils.hasText(desc)) {
                        desc = "Unsplash Photo";
                    }

                    List<String> tagList = new ArrayList<>();
                    JsonNode tagsNode = node.path("tags");
                    if (tagsNode.isArray()) {
                        for (JsonNode t : tagsNode) {
                            String title = t.path("title").asText("").trim().toLowerCase(Locale.ROOT);
                            if (StringUtils.hasText(title) && !tagList.contains(title)) {
                                tagList.add(title);
                            }
                        }
                    }
                    if (tagList.isEmpty() && hasQuery) {
                        for (String part : safeQuery.split("[\\s,]+")) {
                            String clean = part.trim().toLowerCase(Locale.ROOT);
                            if (clean.length() >= 2 && !tagList.contains(clean)) {
                                tagList.add(clean);
                            }
                        }
                    }

                    JsonNode urlsNode = node.path("urls");
                    String regularUrl = urlsNode.path("regular").asText("");
                    String smallUrl = urlsNode.path("small").asText(regularUrl);
                    String fullUrl = StringUtils.hasText(regularUrl) ? regularUrl : urlsNode.path("full").asText("");

                    hits.add(StockImageItemResponse.builder()
                            .provider("unsplash")
                            .id(node.path("id").asText(""))
                            .title(desc)
                            .pageUrl(node.path("links").path("html").asText(""))
                            .tags(tagList)
                            .previewUrl(smallUrl)
                            .regularUrl(regularUrl)
                            .fullUrl(fullUrl)
                            .downloadTrackUrl(node.path("links").path("download_location").asText(""))
                            .width(node.path("width").asInt(0))
                            .height(node.path("height").asInt(0))
                            .author(node.path("user").path("name").asText("Unsplash"))
                            .authorUrl(node.path("user").path("links").path("html").asText(""))
                            .license("Unsplash License")
                            .build());
                }
            }

            return StockSearchResponse.builder()
                    .provider("unsplash")
                    .total(total)
                    .page(page)
                    .perPage(perPage)
                    .totalPages(totalPages)
                    .hits(hits)
                    .build();
        } catch (AppException e) {
            throw e;
        } catch (Exception e) {
            log.error("Failed to search Unsplash images: {}", e.getMessage(), e);
            throw new AppException(ErrorCode.INTERNAL_SERVER_ERROR, "Failed to connect to Unsplash API.");
        }
    }

    private StockSearchResponse searchOpenverse(String query, int page, int perPage, String orientation) {
        String safeQuery = StringUtils.hasText(query) ? query.trim() : "lifestyle";
        StringBuilder url = new StringBuilder(openverseApiUrl);
        if (!openverseApiUrl.contains("?")) {
            url.append("?");
        } else if (!openverseApiUrl.endsWith("&") && !openverseApiUrl.endsWith("?")) {
            url.append("&");
        }
        url.append("q=").append(URLEncoder.encode(safeQuery, StandardCharsets.UTF_8));
        url.append("&license=cc0,pdm");
        url.append("&mature=false");
        url.append("&page=").append(page);
        url.append("&page_size=").append(Math.min(perPage, 20));
        if ("horizontal".equalsIgnoreCase(orientation)) {
            url.append("&aspect_ratio=wide");
        } else if ("vertical".equalsIgnoreCase(orientation)) {
            url.append("&aspect_ratio=tall");
        }

        try {
            HttpRequest.Builder reqBuilder = HttpRequest.newBuilder()
                    .uri(URI.create(url.toString()))
                    .timeout(Duration.ofSeconds(15))
                    .header("Accept", "application/json")
                    .header("User-Agent", "HeyGoodly-MediaSearch/1.0")
                    .GET();

            String bearerToken = getOpenverseAccessToken();
            if (StringUtils.hasText(bearerToken)) {
                reqBuilder.header("Authorization", "Bearer " + bearerToken);
            }

            HttpResponse<String> res = httpClient.send(reqBuilder.build(), HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
            if (res.statusCode() == 401 && StringUtils.hasText(bearerToken)) {
                cachedOpenverseToken = null;
                cachedOpenverseTokenExpiresAt = Instant.EPOCH;
                String refreshed = getOpenverseAccessToken();
                HttpRequest.Builder retryBuilder = HttpRequest.newBuilder()
                        .uri(URI.create(url.toString()))
                        .timeout(Duration.ofSeconds(15))
                        .header("Accept", "application/json")
                        .header("User-Agent", "HeyGoodly-MediaSearch/1.0")
                        .GET();
                if (StringUtils.hasText(refreshed)) {
                    retryBuilder.header("Authorization", "Bearer " + refreshed);
                }
                res = httpClient.send(retryBuilder.build(), HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
            }
            if (res.statusCode() != 200) {
                log.warn("Openverse API returned HTTP {}: {}", res.statusCode(), res.body());
                throw new AppException(ErrorCode.INTERNAL_SERVER_ERROR, "Openverse search failed (HTTP " + res.statusCode() + ").");
            }

            JsonNode root = objectMapper.readTree(res.body());
            long total = root.path("result_count").asLong(0);
            int totalPages = Math.max(1, root.path("page_count").asInt(1));

            List<StockImageItemResponse> hits = new ArrayList<>();
            JsonNode resultsNode = root.path("results");
            if (resultsNode.isArray()) {
                for (JsonNode node : resultsNode) {
                    String imgUrl = node.path("url").asText("");
                    if (!imgUrl.startsWith("https://")) {
                        continue;
                    }
                    String thumbUrl = node.path("thumbnail").asText(imgUrl);

                    List<String> tagList = new ArrayList<>();
                    JsonNode tagsNode = node.path("tags");
                    if (tagsNode.isArray()) {
                        for (JsonNode t : tagsNode) {
                            String name = t.path("name").asText("").trim().toLowerCase(Locale.ROOT);
                            if (StringUtils.hasText(name) && !tagList.contains(name)) {
                                tagList.add(name);
                            }
                            if (tagList.size() >= 6) break;
                        }
                    }

                    String licenseCode = node.path("license").asText("cc0").toUpperCase(Locale.ROOT);
                    hits.add(StockImageItemResponse.builder()
                            .provider("openverse")
                            .id(node.path("id").asText(""))
                            .title(StringUtils.hasText(node.path("title").asText("")) ? node.path("title").asText() : "Openverse Photo")
                            .pageUrl(node.path("foreign_landing_url").asText(""))
                            .tags(tagList)
                            .previewUrl(thumbUrl)
                            .regularUrl(thumbUrl)
                            .fullUrl(imgUrl)
                            .width(node.path("width").asInt(0))
                            .height(node.path("height").asInt(0))
                            .author(StringUtils.hasText(node.path("creator").asText("")) ? node.path("creator").asText() : "Openverse")
                            .authorUrl(node.path("creator_url").asText(""))
                            .license(licenseCode + " (Public Domain)")
                            .build());
                }
            }

            return StockSearchResponse.builder()
                    .provider("openverse")
                    .total(total)
                    .page(page)
                    .perPage(Math.min(perPage, 20))
                    .totalPages(totalPages)
                    .hits(hits)
                    .build();
        } catch (AppException e) {
            throw e;
        } catch (Exception e) {
            log.error("Failed to search Openverse images: {}", e.getMessage(), e);
            throw new AppException(ErrorCode.INTERNAL_SERVER_ERROR, "Failed to connect to Openverse API.");
        }
    }

    private String getOpenverseAccessToken() {
        if (!StringUtils.hasText(openverseClientId) || !StringUtils.hasText(openverseClientSecret)) {
            return null;
        }
        Instant now = Instant.now();
        if (StringUtils.hasText(cachedOpenverseToken) && now.isBefore(cachedOpenverseTokenExpiresAt.minusSeconds(60))) {
            return cachedOpenverseToken;
        }
        openverseTokenLock.lock();
        try {
            if (StringUtils.hasText(cachedOpenverseToken) && Instant.now().isBefore(cachedOpenverseTokenExpiresAt.minusSeconds(60))) {
                return cachedOpenverseToken;
            }
            String formBody = "grant_type=client_credentials"
                    + "&client_id=" + URLEncoder.encode(openverseClientId.trim(), StandardCharsets.UTF_8)
                    + "&client_secret=" + URLEncoder.encode(openverseClientSecret.trim(), StandardCharsets.UTF_8);
            HttpRequest tokenReq = HttpRequest.newBuilder()
                    .uri(URI.create(openverseTokenUrl))
                    .timeout(Duration.ofSeconds(10))
                    .header("Content-Type", "application/x-www-form-urlencoded")
                    .header("Accept", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(formBody, StandardCharsets.UTF_8))
                    .build();
            HttpResponse<String> tokenRes = httpClient.send(tokenReq, HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
            if (tokenRes.statusCode() == 200) {
                JsonNode node = objectMapper.readTree(tokenRes.body());
                String token = node.path("access_token").asText("");
                long expiresIn = node.path("expires_in").asLong(36000L);
                if (StringUtils.hasText(token)) {
                    cachedOpenverseToken = token;
                    cachedOpenverseTokenExpiresAt = Instant.now().plusSeconds(Math.max(120L, expiresIn));
                    log.info("Acquired Openverse OAuth2 Bearer token (expires in {}s)", expiresIn);
                    return token;
                }
            } else {
                log.warn("Failed to acquire Openverse OAuth2 token (HTTP {}): falling back to anonymous mode", tokenRes.statusCode());
            }
        } catch (Exception e) {
            log.warn("Openverse OAuth2 token request error: {} — falling back to anonymous mode", e.getMessage());
        } finally {
            openverseTokenLock.unlock();
        }
        return null;
    }

    private URI validateDownloadUri(String provider, String rawUrl) {
        URI uri;
        try {
            uri = URI.create(rawUrl.trim());
        } catch (Exception e) {
            throw new AppException(ErrorCode.BAD_REQUEST, "Invalid stock image URL.");
        }

        String scheme = uri.getScheme() != null ? uri.getScheme().toLowerCase(Locale.ROOT) : "";
        String host = uri.getHost() != null ? uri.getHost().toLowerCase(Locale.ROOT) : "";
        if (!"https".equals(scheme) || !StringUtils.hasText(host)) {
            throw new AppException(ErrorCode.BAD_REQUEST, "Only HTTPS image URLs are allowed.");
        }

        if ("unsplash".equals(provider)) {
            if (!(host.equals("images.unsplash.com") || host.equals("plus.unsplash.com") || host.endsWith(".unsplash.com"))) {
                throw new AppException(ErrorCode.BAD_REQUEST, "Only official Unsplash image URLs are allowed.");
            }
            return uri;
        }

        // Openverse / public CC0 hosts: block localhost & private/link-local IP ranges (SSRF protection)
        try {
            InetAddress[] addresses = InetAddress.getAllByName(host);
            for (InetAddress addr : addresses) {
                if (addr.isAnyLocalAddress()
                        || addr.isLoopbackAddress()
                        || addr.isSiteLocalAddress()
                        || addr.isLinkLocalAddress()
                        || addr.isMulticastAddress()) {
                    throw new AppException(ErrorCode.BAD_REQUEST, "Private or local network image URLs are blocked.");
                }
            }
        } catch (AppException e) {
            throw e;
        } catch (Exception e) {
            throw new AppException(ErrorCode.BAD_REQUEST, "Could not resolve image host.");
        }

        return uri;
    }

    private void pingUnsplashDownload(String downloadTrackUrl) {
        try {
            URI trackUri = URI.create(downloadTrackUrl.trim());
            String host = trackUri.getHost() != null ? trackUri.getHost().toLowerCase(Locale.ROOT) : "";
            if (!"https".equalsIgnoreCase(trackUri.getScheme()) || !(host.equals("api.unsplash.com") || host.endsWith(".unsplash.com"))) {
                return;
            }
            HttpRequest pingReq = HttpRequest.newBuilder()
                    .uri(trackUri)
                    .timeout(Duration.ofSeconds(5))
                    .header("Authorization", "Client-ID " + unsplashAccessKey.trim())
                    .GET()
                    .build();
            httpClient.sendAsync(pingReq, HttpResponse.BodyHandlers.discarding());
        } catch (Exception e) {
            log.debug("Unsplash download tracking ping skipped: {}", e.getMessage());
        }
    }

    private String resolveExtension(String contentType, String path) {
        String lowerMime = contentType.toLowerCase(Locale.ROOT);
        if (lowerMime.contains("png")) return "png";
        if (lowerMime.contains("webp")) return "webp";
        if (lowerMime.contains("gif")) return "gif";
        if (path != null) {
            String lowerPath = path.toLowerCase(Locale.ROOT);
            if (lowerPath.endsWith(".png")) return "png";
            if (lowerPath.endsWith(".webp")) return "webp";
        }
        return "jpg";
    }

    private String buildSafeFileName(String provider, String requestedName, String externalId, String ext) {
        String base = StringUtils.hasText(requestedName) ? requestedName.trim() : "";
        base = base.replaceAll("\\.[a-zA-Z0-9]+$", "")
                .replaceAll("[^a-zA-Z0-9-_]+", "-")
                .replaceAll("-{2,}", "-")
                .replaceAll("^-|-$", "")
                .toLowerCase(Locale.ROOT);
        if (base.length() > 42) {
            base = base.substring(0, 42);
        }
        String shortId = StringUtils.hasText(externalId)
                ? externalId.replaceAll("[^a-zA-Z0-9]", "").substring(0, Math.min(10, externalId.replaceAll("[^a-zA-Z0-9]", "").length()))
                : String.valueOf(System.currentTimeMillis());
        if (!StringUtils.hasText(base)) {
            return provider + "-" + shortId + "." + ext;
        }
        return provider + "-" + shortId + "-" + base + "." + ext;
    }

    private static final class ByteArrayMultipartFile implements MultipartFile {
        private final String name;
        private final String originalFilename;
        private final String contentType;
        private final byte[] content;

        private ByteArrayMultipartFile(String name, String originalFilename, String contentType, byte[] content) {
            this.name = name;
            this.originalFilename = originalFilename;
            this.contentType = contentType;
            this.content = content;
        }

        @Override public String getName() { return name; }
        @Override public String getOriginalFilename() { return originalFilename; }
        @Override public String getContentType() { return contentType; }
        @Override public boolean isEmpty() { return content.length == 0; }
        @Override public long getSize() { return content.length; }
        @Override public byte[] getBytes() { return content; }
        @Override public InputStream getInputStream() { return new ByteArrayInputStream(content); }
        @Override public void transferTo(File dest) throws IOException {
            try (FileOutputStream fos = new FileOutputStream(dest)) {
                fos.write(content);
            }
        }
    }
}
