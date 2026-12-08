package com.heygoodly.portal.modules.media.service.impl;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.heygoodly.portal.common.constant.AppConstants;
import com.heygoodly.portal.common.exception.AppException;
import com.heygoodly.portal.common.exception.ErrorCode;
import com.heygoodly.portal.modules.media.dto.request.ImportPixabayImageRequest;
import com.heygoodly.portal.modules.media.dto.response.MediaItemResponse;
import com.heygoodly.portal.modules.media.dto.response.PixabayImageItemResponse;
import com.heygoodly.portal.modules.media.dto.response.PixabaySearchResponse;
import com.heygoodly.portal.modules.media.exception.DuplicateMediaException;
import com.heygoodly.portal.modules.media.service.MediaService;
import com.heygoodly.portal.modules.media.service.PixabayMediaService;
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
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class PixabayMediaServiceImpl implements PixabayMediaService {

    private static final long MAX_DOWNLOAD_BYTES = 10L * 1024 * 1024;
    private static final Set<String> ALLOWED_ORIENTATIONS = Set.of("all", "horizontal", "vertical");
    private static final Set<String> ALLOWED_IMAGE_TYPES = Set.of("all", "photo", "illustration", "vector");

    private final MediaService mediaService;
    private final ObjectMapper objectMapper;

    @Value("${app.pixabay.api-key:}")
    private String apiKey;

    @Value("${app.pixabay.api-url:https://pixabay.com/api/}")
    private String apiUrl;

    private final HttpClient httpClient = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(10))
            .followRedirects(HttpClient.Redirect.NORMAL)
            .build();

    @Override
    public PixabaySearchResponse searchImages(String query, int page, int perPage, String orientation, String imageType) {
        if (!StringUtils.hasText(apiKey)) {
            throw new AppException(ErrorCode.BAD_REQUEST, "Pixabay API key is not configured on the server.");
        }

        int safePage = Math.max(1, page);
        int safePerPage = Math.min(Math.max(3, perPage), 40);
        String safeOrientation = (orientation != null && ALLOWED_ORIENTATIONS.contains(orientation.toLowerCase(Locale.ROOT)))
                ? orientation.toLowerCase(Locale.ROOT)
                : "all";
        String safeImageType = (imageType != null && ALLOWED_IMAGE_TYPES.contains(imageType.toLowerCase(Locale.ROOT)))
                ? imageType.toLowerCase(Locale.ROOT)
                : "photo";
        String safeQuery = query != null ? query.trim() : "";

        StringBuilder urlBuilder = new StringBuilder(apiUrl);
        if (!apiUrl.contains("?")) {
            urlBuilder.append("?");
        } else if (!apiUrl.endsWith("&") && !apiUrl.endsWith("?")) {
            urlBuilder.append("&");
        }
        urlBuilder.append("key=").append(URLEncoder.encode(apiKey.trim(), StandardCharsets.UTF_8));
        if (StringUtils.hasText(safeQuery)) {
            urlBuilder.append("&q=").append(URLEncoder.encode(safeQuery, StandardCharsets.UTF_8));
        }
        urlBuilder.append("&image_type=").append(safeImageType);
        urlBuilder.append("&orientation=").append(safeOrientation);
        urlBuilder.append("&safesearch=true");
        urlBuilder.append("&page=").append(safePage);
        urlBuilder.append("&per_page=").append(safePerPage);

        try {
            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create(urlBuilder.toString()))
                    .timeout(Duration.ofSeconds(15))
                    .header("Accept", "application/json")
                    .GET()
                    .build();

            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
            if (response.statusCode() != 200) {
                log.warn("Pixabay API returned HTTP {}: {}", response.statusCode(), response.body());
                throw new AppException(ErrorCode.INTERNAL_SERVER_ERROR, "Pixabay search failed (HTTP " + response.statusCode() + ").");
            }

            JsonNode root = objectMapper.readTree(response.body());
            long total = root.path("total").asLong(0);
            long totalHits = root.path("totalHits").asLong(0);

            List<PixabayImageItemResponse> hits = new ArrayList<>();
            JsonNode hitsNode = root.path("hits");
            if (hitsNode.isArray()) {
                for (JsonNode hit : hitsNode) {
                    String rawTags = hit.path("tags").asText("");
                    List<String> tagList = Arrays.stream(rawTags.split(","))
                            .map(String::trim)
                            .filter(StringUtils::hasText)
                            .distinct()
                            .collect(Collectors.toList());

                    hits.add(PixabayImageItemResponse.builder()
                            .id(hit.path("id").asLong())
                            .pageUrl(hit.path("pageURL").asText(""))
                            .type(hit.path("type").asText("photo"))
                            .tags(tagList)
                            .previewUrl(hit.path("previewURL").asText(""))
                            .webformatUrl(hit.path("webformatURL").asText(""))
                            .largeImageUrl(hit.path("largeImageURL").asText(""))
                            .imageWidth(hit.path("imageWidth").asInt(0))
                            .imageHeight(hit.path("imageHeight").asInt(0))
                            .imageSize(hit.path("imageSize").asLong(0))
                            .views(hit.path("views").asLong(0))
                            .downloads(hit.path("downloads").asLong(0))
                            .likes(hit.path("likes").asLong(0))
                            .user(hit.path("user").asText(""))
                            .userImageUrl(hit.path("userImageURL").asText(""))
                            .build());
                }
            }

            int totalPages = (int) Math.max(1, Math.ceil((double) totalHits / safePerPage));
            return PixabaySearchResponse.builder()
                    .total(total)
                    .totalHits(totalHits)
                    .page(safePage)
                    .perPage(safePerPage)
                    .totalPages(totalPages)
                    .hits(hits)
                    .build();
        } catch (AppException e) {
            throw e;
        } catch (Exception e) {
            log.error("Failed to search Pixabay images: {}", e.getMessage(), e);
            throw new AppException(ErrorCode.INTERNAL_SERVER_ERROR, "Failed to connect to Pixabay API.");
        }
    }

    @Override
    public MediaItemResponse importImage(ImportPixabayImageRequest request, Long currentUserId) {
        if (request == null || !StringUtils.hasText(request.getImageUrl())) {
            throw new AppException(ErrorCode.BAD_REQUEST, "Pixabay imageUrl is required.");
        }

        URI uri;
        try {
            uri = URI.create(request.getImageUrl().trim());
        } catch (Exception e) {
            throw new AppException(ErrorCode.BAD_REQUEST, "Invalid Pixabay image URL.");
        }

        String scheme = uri.getScheme() != null ? uri.getScheme().toLowerCase(Locale.ROOT) : "";
        String host = uri.getHost() != null ? uri.getHost().toLowerCase(Locale.ROOT) : "";
        if (!"https".equals(scheme) || !(host.equals("pixabay.com") || host.endsWith(".pixabay.com"))) {
            throw new AppException(ErrorCode.BAD_REQUEST, "Only official Pixabay image URLs are allowed.");
        }

        byte[] imageBytes;
        String contentType;
        try {
            HttpRequest downloadReq = HttpRequest.newBuilder()
                    .uri(uri)
                    .timeout(Duration.ofSeconds(20))
                    .header("User-Agent", "HeyGoodly-MediaImporter/1.0")
                    .GET()
                    .build();
            HttpResponse<byte[]> downloadRes = httpClient.send(downloadReq, HttpResponse.BodyHandlers.ofByteArray());
            if (downloadRes.statusCode() != 200 || downloadRes.body() == null || downloadRes.body().length == 0) {
                throw new AppException(ErrorCode.FILE_UPLOAD_FAILED, "Could not download image from Pixabay (HTTP " + downloadRes.statusCode() + ").");
            }
            if (downloadRes.body().length > MAX_DOWNLOAD_BYTES) {
                throw new AppException(ErrorCode.BAD_REQUEST, "Downloaded Pixabay image exceeds 10MB limit.");
            }
            imageBytes = downloadRes.body();
            contentType = downloadRes.headers().firstValue("Content-Type").orElse("image/jpeg");
            int semiIdx = contentType.indexOf(';');
            if (semiIdx > 0) {
                contentType = contentType.substring(0, semiIdx).trim();
            }
            if (!contentType.startsWith("image/")) {
                throw new AppException(ErrorCode.INVALID_FILE_TYPE, "Downloaded Pixabay resource is not a valid image.");
            }
        } catch (AppException e) {
            throw e;
        } catch (Exception e) {
            log.error("Failed to download Pixabay image {}: {}", request.getImageUrl(), e.getMessage(), e);
            throw new AppException(ErrorCode.FILE_UPLOAD_FAILED, "Failed to download image from Pixabay.");
        }

        String ext = resolveExtension(contentType, uri.getPath());
        String fileName = buildSafeFileName(request.getFileName(), request.getPixabayId(), ext);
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
            tags.add("pixabay");
            tags.add(category.toLowerCase(Locale.ROOT));
        }

        MultipartFile multipartFile = new ByteArrayMultipartFile("file", fileName, contentType, imageBytes);
        try {
            return mediaService.uploadMedia(multipartFile, category, tags, request.getDimensions(), currentUserId, request.isForceUpload());
        } catch (DuplicateMediaException ex) {
            log.info("Pixabay image already exists in local library (mediaId={}), reusing existing asset.", ex.getExistingMedia().getId());
            return ex.getExistingMedia();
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

    private String buildSafeFileName(String requestedName, Long pixabayId, String ext) {
        String base = StringUtils.hasText(requestedName) ? requestedName.trim() : "";
        base = base.replaceAll("\\.[a-zA-Z0-9]+$", "")
                .replaceAll("[^a-zA-Z0-9-_]+", "-")
                .replaceAll("-{2,}", "-")
                .replaceAll("^-|-$", "")
                .toLowerCase(Locale.ROOT);
        if (base.length() > 48) {
            base = base.substring(0, 48);
        }
        if (!StringUtils.hasText(base)) {
            base = pixabayId != null ? "pixabay-" + pixabayId : "pixabay-" + System.currentTimeMillis();
        } else if (pixabayId != null && !base.contains(String.valueOf(pixabayId))) {
            base = "pixabay-" + pixabayId + "-" + base;
        }
        return base + "." + ext;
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
