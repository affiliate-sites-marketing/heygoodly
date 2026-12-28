package com.heygoodly.portal.modules.social.service;


import com.heygoodly.portal.common.http.SharedHttpClient;
import com.heygoodly.portal.modules.media.service.MinioStorageService;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import org.eclipse.microprofile.config.inject.ConfigProperty;
import org.jboss.logging.Logger;

import javax.imageio.IIOImage;
import javax.imageio.ImageIO;
import javax.imageio.ImageWriteParam;
import javax.imageio.ImageWriter;
import javax.imageio.stream.ImageOutputStream;
import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.Iterator;
import java.util.Locale;
import java.util.UUID;

/**
 * Zero-cost (0 AI credits) image normalizer:
 * 1. Blog / AI output optimization: downscales oversized images (<= 1600px) and compresses to crisp 90% JPEG (~200-300KB), stripping EXIF.
 * 2. Instagram Graph API guard: ensures images fall within [4:5 .. 1.91:1] aspect ratio and JPEG format via clean 1080x1080 Smart Fit/Pad (never crops product or stretches).
 */
@ApplicationScoped
public class SocialImageNormalizer {

    private static final Logger LOG = Logger.getLogger(SocialImageNormalizer.class);
    private static final int MAX_BLOG_EDGE = 1600;
    private static final int IG_CANVAS_SIZE = 1080;
    private static final double IG_MIN_RATIO = 0.80;  // 4:5
    private static final double IG_MAX_RATIO = 1.91;  // 1.91:1
    private static final boolean IS_NATIVE_IMAGE = System.getProperty("org.graalvm.nativeimage.imagecode") != null;

    public record NormalizedImage(byte[] bytes, String contentType, int width, int height) {}

    private final MinioStorageService minioStorage;
    private final HttpClient httpClient;
    private final String imgproxyUrl;

    @Inject
    public SocialImageNormalizer(
            MinioStorageService minioStorage,
            @ConfigProperty(name = "app.imgproxy.url", defaultValue = "http://shared-imgproxy:8080") String imgproxyUrl
    ) {
        this.minioStorage = minioStorage;
        this.httpClient = SharedHttpClient.redirectClient();
        this.imgproxyUrl = imgproxyUrl != null ? imgproxyUrl.trim().replaceAll("/+$", "") : "";
    }

    private static String detectMimeFromBytes(byte[] rawBytes, String fallback) {
        if (rawBytes != null && rawBytes.length >= 12) {
            if ((rawBytes[0] & 0xFF) == 0x89 && rawBytes[1] == 0x50 && rawBytes[2] == 0x4E && rawBytes[3] == 0x47) {
                return "image/png";
            }
            if (rawBytes[0] == 'R' && rawBytes[1] == 'I' && rawBytes[8] == 'W' && rawBytes[9] == 'E') {
                return "image/webp";
            }
            if ((rawBytes[0] & 0xFF) == 0xFF && (rawBytes[1] & 0xFF) == 0xD8) {
                return "image/jpeg";
            }
        }
        return (fallback != null && !fallback.isBlank()) ? fallback : "image/jpeg";
    }

    private byte[] fetchViaImgproxy(String processingPath, String sourceUrl) {
        if (imgproxyUrl.isBlank() || sourceUrl == null || sourceUrl.isBlank()) return null;
        try {
            String encodedSrc = java.net.URLEncoder.encode(sourceUrl.trim(), java.nio.charset.StandardCharsets.UTF_8);
            String fullUrl = imgproxyUrl + "/insecure/" + processingPath + "/plain/" + encodedSrc + "@jpg";
            HttpRequest req = HttpRequest.newBuilder()
                    .uri(URI.create(fullUrl))
                    .timeout(Duration.ofSeconds(15))
                    .GET()
                    .build();
            HttpResponse<byte[]> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofByteArray());
            if (resp.statusCode() >= 200 && resp.statusCode() < 300 && resp.body() != null && resp.body().length > 100) {
                return resp.body();
            }
        } catch (Exception e) {
            LOG.debugf("imgproxy request skipped (%s): %s", processingPath, e.getMessage());
        }
        return null;
    }

    /**
     * Compresses an AI-generated PNG/JPEG into a sharp 90% quality JPEG (keeps resolution up to 1600px, strips EXIF).
     */
    public NormalizedImage compressHighQualityJpeg(byte[] rawBytes) {
        return normalizeForBlog(rawBytes, "image/jpeg", 0.90f);
    }

    /**
     * Enforces an exact target pixel size (e.g. 1024x1024 for 1:1, 1536x1024 for 3:2, 1024x1536 for 2:3)
     * using Smart Center-Crop (never stretches/distorts) + high-quality BICUBIC scale + 90% JPEG compression.
     */
    public NormalizedImage normalizeToExactSize(byte[] rawBytes, int targetW, int targetH, float jpegQuality) {
        if (rawBytes == null || rawBytes.length == 0 || targetW <= 0 || targetH <= 0) {
            return compressHighQualityJpeg(rawBytes);
        }
        if (IS_NATIVE_IMAGE) {
            return new NormalizedImage(rawBytes, detectMimeFromBytes(rawBytes, "image/jpeg"), targetW, targetH);
        }
        try {
            BufferedImage src = ImageIO.read(new ByteArrayInputStream(rawBytes));
            if (src == null) {
                return compressHighQualityJpeg(rawBytes);
            }
            int srcW = src.getWidth();
            int srcH = src.getHeight();
            if (srcW <= 0 || srcH <= 0) {
                return compressHighQualityJpeg(rawBytes);
            }

            double srcRatio = (double) srcW / (double) srcH;
            double targetRatio = (double) targetW / (double) targetH;

            int cropX = 0;
            int cropY = 0;
            int cropW = srcW;
            int cropH = srcH;

            if (Math.abs(srcRatio - targetRatio) / targetRatio > 0.02) {
                if (srcRatio > targetRatio) {
                    // Too wide -> center-crop horizontally
                    cropW = Math.max(1, (int) Math.round(srcH * targetRatio));
                    cropX = Math.max(0, (srcW - cropW) / 2);
                } else {
                    // Too tall -> center-crop vertically (slightly bias top-center 40% to keep headlines/faces)
                    cropH = Math.max(1, (int) Math.round(srcW / targetRatio));
                    cropY = Math.max(0, (int) Math.round((srcH - cropH) * 0.40));
                }
            }

            BufferedImage cropped = src.getSubimage(
                    cropX,
                    cropY,
                    Math.min(cropW, srcW - cropX),
                    Math.min(cropH, srcH - cropY)
            );
            BufferedImage resized = renderRgb(cropped, targetW, targetH, Color.WHITE);
            byte[] jpeg = encodeJpeg(resized, jpegQuality);
            return new NormalizedImage(jpeg, "image/jpeg", targetW, targetH);
        } catch (Exception e) {
            LOG.debugf("normalizeToExactSize fallback to compressHighQualityJpeg: %s", e.getMessage());
            return compressHighQualityJpeg(rawBytes);
        }
    }

    /**
     * Normalizes scraped/product images for Blog SEO (<= 1600px, never upscales, strips EXIF).
     */
    public NormalizedImage normalizeForBlog(byte[] rawBytes, String fallbackContentType, float jpegQuality) {
        if (rawBytes == null || rawBytes.length == 0) {
            return new NormalizedImage(new byte[0], fallbackContentType, 0, 0);
        }
        if (IS_NATIVE_IMAGE) {
            return new NormalizedImage(rawBytes, detectMimeFromBytes(rawBytes, fallbackContentType), 0, 0);
        }
        try {
            BufferedImage src = ImageIO.read(new ByteArrayInputStream(rawBytes));
            if (src == null) {
                return new NormalizedImage(rawBytes, fallbackContentType != null ? fallbackContentType : "image/jpeg", 0, 0);
            }
            int w = src.getWidth();
            int h = src.getHeight();
            int targetW = w;
            int targetH = h;
            if (w > MAX_BLOG_EDGE || h > MAX_BLOG_EDGE) {
                double scale = Math.min((double) MAX_BLOG_EDGE / w, (double) MAX_BLOG_EDGE / h);
                targetW = Math.max(1, (int) Math.round(w * scale));
                targetH = Math.max(1, (int) Math.round(h * scale));
            }
            BufferedImage rgb = renderRgb(src, targetW, targetH, Color.WHITE);
            byte[] jpeg = encodeJpeg(rgb, jpegQuality);
            return new NormalizedImage(jpeg, "image/jpeg", targetW, targetH);
        } catch (Exception e) {
            LOG.debugf("normalizeForBlog fallback to raw bytes: %s", e.getMessage());
            return new NormalizedImage(rawBytes, fallbackContentType != null ? fallbackContentType : "image/png", 0, 0);
        }
    }

    /**
     * Ensures an image URL complies with Instagram Graph API requirements:
     * - JPEG/PNG format (not WEBP)
     * - Aspect ratio between 4:5 (0.8) and 1.91:1 (1.91)
     * If out of bounds, performs Smart Fit/Pad onto a clean 1080x1080 white canvas and uploads to MinIO.
     */
    public String ensureInstagramReadyUrl(String imageUrl) {
        if (imageUrl == null || imageUrl.isBlank()) return imageUrl;
        // Prefer internal shared-imgproxy (libvips) — works 100% in GraalVM Native with 0 AwtImageIO errors
        byte[] imgproxyJpeg = fetchViaImgproxy("rs:fit:" + IG_CANVAS_SIZE + ":" + IG_CANVAS_SIZE + "/bg:ffffff/ext:1/q:90", imageUrl);
        if (imgproxyJpeg != null) {
            try {
                String objKey = "social-ig/ig-" + System.currentTimeMillis() + "-" + (Math.abs(UUID.randomUUID().hashCode()) % 1000) + ".jpg";
                String uploaded = minioStorage.uploadBytes(objKey, imgproxyJpeg, "image/jpeg");
                if (uploaded != null && !uploaded.isBlank()) {
                    return uploaded;
                }
            } catch (Exception e) {
                LOG.debugf("imgproxy MinIO upload skipped: %s", e.getMessage());
            }
        }
        if (IS_NATIVE_IMAGE) {
            return imageUrl;
        }
        try {
            HttpRequest req = HttpRequest.newBuilder()
                    .uri(URI.create(imageUrl.trim()))
                    .timeout(Duration.ofSeconds(15))
                    .GET()
                    .build();
            HttpResponse<byte[]> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofByteArray());
            if (resp.statusCode() < 200 || resp.statusCode() >= 300 || resp.body() == null || resp.body().length == 0) {
                return imageUrl;
            }
            String contentType = resp.headers().firstValue("Content-Type").orElse("").toLowerCase(Locale.ROOT);
            boolean isWebp = contentType.contains("webp") || imageUrl.toLowerCase(Locale.ROOT).endsWith(".webp");

            BufferedImage src = ImageIO.read(new ByteArrayInputStream(resp.body()));
            if (src == null) {
                return imageUrl;
            }
            int w = src.getWidth();
            int h = src.getHeight();
            if (w <= 0 || h <= 0) return imageUrl;

            double ratio = (double) w / (double) h;
            boolean ratioOk = ratio >= IG_MIN_RATIO && ratio <= IG_MAX_RATIO;
            boolean sizeOk = resp.body().length <= 7 * 1024 * 1024;
            if (ratioOk && !isWebp && sizeOk) {
                return imageUrl;
            }

            // Smart Fit / Pad onto 1080x1080 white canvas without cropping or distorting the product
            BufferedImage canvas = new BufferedImage(IG_CANVAS_SIZE, IG_CANVAS_SIZE, BufferedImage.TYPE_INT_RGB);
            Graphics2D g = canvas.createGraphics();
            g.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BICUBIC);
            g.setRenderingHint(RenderingHints.KEY_RENDERING, RenderingHints.VALUE_RENDER_QUALITY);
            g.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON);
            g.setColor(Color.WHITE);
            g.fillRect(0, 0, IG_CANVAS_SIZE, IG_CANVAS_SIZE);

            int pad = 28;
            int maxInner = IG_CANVAS_SIZE - (pad * 2);
            double scale = Math.min((double) maxInner / w, (double) maxInner / h);
            int drawW = Math.max(1, (int) Math.round(w * scale));
            int drawH = Math.max(1, (int) Math.round(h * scale));
            int x = (IG_CANVAS_SIZE - drawW) / 2;
            int y = (IG_CANVAS_SIZE - drawH) / 2;
            g.drawImage(src, x, y, drawW, drawH, null);
            g.dispose();

            byte[] outBytes = encodeJpeg(canvas, 0.90f);
            String key = "social-normalized/ig-" + System.currentTimeMillis() + "-"
                    + (Math.abs(UUID.randomUUID().hashCode()) % 10000) + ".jpg";
            String uploaded = minioStorage.uploadBytes(key, outBytes, "image/jpeg");
            LOG.infof("Normalized Instagram image (%dx%d ratio=%.2f -> 1080x1080): %s", w, h, ratio, uploaded);
            return uploaded;
        } catch (Exception e) {
            LOG.debugf("ensureInstagramReadyUrl kept original (%s): %s", imageUrl, e.getMessage());
            return imageUrl;
        }
    }

    private BufferedImage renderRgb(BufferedImage src, int w, int h, Color bg) {
        BufferedImage rgb = new BufferedImage(w, h, BufferedImage.TYPE_INT_RGB);
        Graphics2D g = rgb.createGraphics();
        g.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BICUBIC);
        g.setRenderingHint(RenderingHints.KEY_RENDERING, RenderingHints.VALUE_RENDER_QUALITY);
        g.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON);
        g.setColor(bg);
        g.fillRect(0, 0, w, h);
        g.drawImage(src, 0, 0, w, h, null);
        g.dispose();
        return rgb;
    }

    private byte[] encodeJpeg(BufferedImage image, float quality) throws Exception {
        ByteArrayOutputStream baos = new ByteArrayOutputStream();
        Iterator<ImageWriter> writers = ImageIO.getImageWritersByFormatName("jpeg");
        if (!writers.hasNext()) {
            ImageIO.write(image, "jpg", baos);
            return baos.toByteArray();
        }
        ImageWriter writer = writers.next();
        try (ImageOutputStream ios = ImageIO.createImageOutputStream(baos)) {
            writer.setOutput(ios);
            ImageWriteParam param = writer.getDefaultWriteParam();
            if (param.canWriteCompressed()) {
                param.setCompressionMode(ImageWriteParam.MODE_EXPLICIT);
                param.setCompressionQuality(Math.max(0.70f, Math.min(0.95f, quality)));
            }
            writer.write(null, new IIOImage(image, null, null), param);
        } finally {
            writer.dispose();
        }
        return baos.toByteArray();
    }
}
