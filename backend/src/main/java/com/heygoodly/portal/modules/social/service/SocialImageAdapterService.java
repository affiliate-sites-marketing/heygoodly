package com.heygoodly.portal.modules.social.service;

import com.heygoodly.portal.modules.media.service.MinioStorageService;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import org.eclipse.microprofile.config.inject.ConfigProperty;
import org.jboss.logging.Logger;

import javax.imageio.IIOImage;
import javax.imageio.ImageIO;
import javax.imageio.ImageWriteParam;
import javax.imageio.ImageWriter;
import javax.imageio.stream.MemoryCacheImageOutputStream;
import java.awt.Color;
import java.awt.Font;
import java.awt.FontMetrics;
import java.awt.GradientPaint;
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
import java.util.ArrayList;
import java.util.Iterator;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

/**
 * Zero-credit Social Media Image Adapter:
 * - Facebook / Instagram / Threads: converts to JPEG 4:5 (1080x1350) with soft-padded frame (avoids IG/TikTok .webp rejection).
 * - TikTok Photo Mode: renders vertical 9:16 (1080x1920) Social Card (ambient dark gradient + centered image + headline).
 * - Uploads adapted JPEGs to MinIO under postiz-media/{platform}/...jpg; gracefully falls back to original URL on any error.
 */
@ApplicationScoped
public class SocialImageAdapterService {

    private static final Logger LOG = Logger.getLogger(SocialImageAdapterService.class);

    private final MinioStorageService minioStorage;
    private final HttpClient httpClient;
    private final int maxMediaPerPost;
    private final String quoteCardFooter;

    @Inject
    public SocialImageAdapterService(
            MinioStorageService minioStorage,
            @ConfigProperty(name = "app.social.max-media-per-post", defaultValue = "10") int maxMediaPerPost,
            @ConfigProperty(name = "app.social.quote-card-footer", defaultValue = "LINK IN FIRST COMMENT / BIO") String quoteCardFooter
    ) {
        this.minioStorage = minioStorage;
        this.maxMediaPerPost = Math.max(1, maxMediaPerPost);
        this.quoteCardFooter = quoteCardFooter;
        this.httpClient = HttpClient.newBuilder()
                .followRedirects(HttpClient.Redirect.NORMAL)
                .connectTimeout(Duration.ofSeconds(10))
                .build();
    }

    public boolean requiresMedia(String platform) {
        if (platform == null) return false;
        String p = platform.toLowerCase(Locale.ROOT);
        return p.contains("instagram") || p.contains("pinterest") || p.contains("tiktok");
    }

    public List<String> adaptMediaForPlatform(String platform, List<String> sourceUrls, String headline) {
        String normPlatform = platform != null ? platform.toLowerCase(Locale.ROOT) : "facebook";
        if (sourceUrls == null || sourceUrls.isEmpty()) {
            if (requiresMedia(normPlatform)) {
                String generated = generateTextCardForPlatform(normPlatform, headline);
                return generated != null ? List.of(generated) : List.of();
            }
            return List.of();
        }
        boolean isTikTok = normPlatform.contains("tiktok");
        int targetW = 1080;
        int targetH = isTikTok ? 1920 : 1350;

        List<String> adapted = new ArrayList<>();
        int maxImages = Math.min(sourceUrls.size(), maxMediaPerPost);
        for (int i = 0; i < maxImages; i++) {
            String srcUrl = sourceUrls.get(i);
            if (srcUrl == null || srcUrl.isBlank()) continue;
            try {
                String adaptedUrl = convertAndUpload(srcUrl, normPlatform, targetW, targetH, isTikTok, i == 0 ? headline : null);
                adapted.add(adaptedUrl != null ? adaptedUrl : srcUrl);
            } catch (Throwable ex) {
                LOG.debugf("SocialImageAdapter fallback to original URL (%s): %s", srcUrl, ex.getMessage());
                adapted.add(srcUrl);
            }
        }
        if (adapted.isEmpty() && requiresMedia(normPlatform)) {
            String generated = generateTextCardForPlatform(normPlatform, headline);
            if (generated != null) adapted.add(generated);
        }
        return adapted;
    }

    /**
     * Zero-credit branded Quote Card generator (1080x1350 for IG/Pinterest, 1080x1920 for TikTok)
     * so media-required platforms never fail with "Should have at least one media".
     */
    public String generateTextCardForPlatform(String platform, String headline) {
        try {
            String normPlatform = platform != null ? platform.toLowerCase(Locale.ROOT) : "instagram";
            boolean isTikTok = normPlatform.contains("tiktok");
            int targetW = 1080;
            int targetH = isTikTok ? 1920 : 1350;

            BufferedImage canvas = new BufferedImage(targetW, targetH, BufferedImage.TYPE_INT_RGB);
            Graphics2D g = canvas.createGraphics();
            try {
                g.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON);
                g.setRenderingHint(RenderingHints.KEY_TEXT_ANTIALIASING, RenderingHints.VALUE_TEXT_ANTIALIAS_ON);

                // Modern deep indigo-to-slate gradient background
                g.setPaint(new GradientPaint(0, 0, new Color(30, 27, 75), targetW, targetH, new Color(15, 23, 42)));
                g.fillRect(0, 0, targetW, targetH);

                // Subtle framed card border
                g.setColor(new Color(99, 102, 241, 90));
                g.drawRoundRect(64, 64, targetW - 128, targetH - 128, 40, 40);

                // Top accent pill bar
                g.setColor(new Color(16, 185, 129));
                g.fillRoundRect((targetW - 140) / 2, targetH / 2 - 260, 140, 10, 10, 10);

                String text = (headline != null && !headline.isBlank())
                        ? headline.replaceAll("\\s+", " ").trim()
                        : "Verified Review & Top Deals";
                if (text.length() > 140) text = text.substring(0, 137) + "...";

                drawWrappedQuote(g, text, targetW, targetH / 2 - 140);

                // Footer label
                g.setColor(new Color(148, 163, 184));
                g.setFont(new Font(Font.SANS_SERIF, Font.BOLD, 28));
                String footer = (quoteCardFooter != null && !quoteCardFooter.isBlank()) ? quoteCardFooter : "LINK IN FIRST COMMENT / BIO";
                FontMetrics fm = g.getFontMetrics();
                g.drawString(footer, (targetW - fm.stringWidth(footer)) / 2, targetH - 140);
            } finally {
                g.dispose();
            }

            byte[] jpegBytes = encodeJpeg(canvas, 0.90f);
            String key = "postiz-media/cards/" + normPlatform + "-" + UUID.randomUUID().toString().replace("-", "").substring(0, 16) + ".jpg";
            return minioStorage.uploadBytes(key, jpegBytes, "image/jpeg");
        } catch (Throwable ex) {
            LOG.warnf("Failed to auto-generate quote card: %s", ex.getMessage());
            return null;
        }
    }

    private void drawWrappedQuote(Graphics2D g, String text, int canvasW, int startY) {
        g.setColor(Color.WHITE);
        g.setFont(new Font(Font.SANS_SERIF, Font.BOLD, 56));
        FontMetrics fm = g.getFontMetrics();
        int maxLineW = canvasW - 180;
        String[] words = text.split("\\s+");
        List<String> lines = new ArrayList<>();
        StringBuilder cur = new StringBuilder();
        for (String w : words) {
            String candidate = cur.isEmpty() ? w : cur + " " + w;
            if (fm.stringWidth(candidate) > maxLineW && !cur.isEmpty()) {
                lines.add(cur.toString());
                cur = new StringBuilder(w);
                if (lines.size() == 5) break;
            } else {
                cur = new StringBuilder(candidate);
            }
        }
        if (!cur.isEmpty() && lines.size() < 5) {
            lines.add(cur.toString());
        }
        int y = startY;
        for (String line : lines) {
            int x = (canvasW - fm.stringWidth(line)) / 2;
            g.drawString(line, x, y);
            y += fm.getHeight() + 14;
        }
    }

    private String convertAndUpload(String srcUrl, String platform, int targetW, int targetH, boolean isTikTok, String headline) throws Exception {
        if (!srcUrl.startsWith("http://") && !srcUrl.startsWith("https://")) {
            return srcUrl;
        }
        HttpRequest req = HttpRequest.newBuilder()
                .uri(URI.create(srcUrl))
                .timeout(Duration.ofSeconds(12))
                .header("User-Agent", "Portal-SocialImageAdapter/1.0")
                .GET()
                .build();
        HttpResponse<byte[]> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofByteArray());
        if (resp.statusCode() < 200 || resp.statusCode() >= 300 || resp.body() == null || resp.body().length == 0) {
            return srcUrl;
        }
        BufferedImage srcImg = ImageIO.read(new ByteArrayInputStream(resp.body()));
        if (srcImg == null || srcImg.getWidth() <= 0 || srcImg.getHeight() <= 0) {
            return srcUrl;
        }

        BufferedImage canvas = new BufferedImage(targetW, targetH, BufferedImage.TYPE_INT_RGB);
        Graphics2D g = canvas.createGraphics();
        try {
            g.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BICUBIC);
            g.setRenderingHint(RenderingHints.KEY_RENDERING, RenderingHints.VALUE_RENDER_QUALITY);
            g.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON);
            g.setRenderingHint(RenderingHints.KEY_TEXT_ANTIALIASING, RenderingHints.VALUE_TEXT_ANTIALIAS_ON);

            // Soft backdrop gradient
            Color topBg = isTikTok ? new Color(15, 23, 42) : new Color(248, 250, 252);
            Color botBg = isTikTok ? new Color(30, 41, 59) : new Color(241, 245, 249);
            g.setPaint(new GradientPaint(0, 0, topBg, 0, targetH, botBg));
            g.fillRect(0, 0, targetW, targetH);

            // Fit source image cleanly without clipping product
            int padX = isTikTok ? 60 : 40;
            int maxW = targetW - padX * 2;
            int maxH = isTikTok ? (int) (targetH * 0.56) : (targetH - 80);
            double scale = Math.min((double) maxW / srcImg.getWidth(), (double) maxH / srcImg.getHeight());
            int drawW = Math.max(1, (int) Math.round(srcImg.getWidth() * scale));
            int drawH = Math.max(1, (int) Math.round(srcImg.getHeight() * scale));
            int drawX = (targetW - drawW) / 2;
            int drawY = isTikTok ? (int) (targetH * 0.22) + (maxH - drawH) / 2 : (targetH - drawH) / 2;

            g.drawImage(srcImg, drawX, drawY, drawW, drawH, null);

            // TikTok 9:16 Social Card headline overlay
            if (isTikTok && headline != null && !headline.isBlank()) {
                drawWrappedHeadline(g, headline.trim(), targetW, 130);
            }
        } finally {
            g.dispose();
        }

        byte[] jpegBytes = encodeJpeg(canvas, 0.88f);
        String key = "postiz-media/" + platform + "/" + UUID.randomUUID().toString().replace("-", "").substring(0, 16) + ".jpg";
        return minioStorage.uploadBytes(key, jpegBytes, "image/jpeg");
    }

    private void drawWrappedHeadline(Graphics2D g, String raw, int canvasW, int startY) {
        String text = raw.length() > 90 ? raw.substring(0, 87) + "..." : raw;
        g.setColor(Color.WHITE);
        g.setFont(new Font(Font.SANS_SERIF, Font.BOLD, 48));
        FontMetrics fm = g.getFontMetrics();
        int maxLineW = canvasW - 140;
        String[] words = text.split("\\s+");
        List<String> lines = new ArrayList<>();
        StringBuilder cur = new StringBuilder();
        for (String w : words) {
            String candidate = cur.isEmpty() ? w : cur + " " + w;
            if (fm.stringWidth(candidate) > maxLineW && !cur.isEmpty()) {
                lines.add(cur.toString());
                cur = new StringBuilder(w);
                if (lines.size() == 3) break;
            } else {
                cur = new StringBuilder(candidate);
            }
        }
        if (!cur.isEmpty() && lines.size() < 3) {
            lines.add(cur.toString());
        }
        int y = startY;
        for (String line : lines) {
            int x = (canvasW - fm.stringWidth(line)) / 2;
            g.drawString(line, x, y);
            y += fm.getHeight() + 8;
        }
    }

    private byte[] encodeJpeg(BufferedImage img, float quality) throws Exception {
        ByteArrayOutputStream baos = new ByteArrayOutputStream();
        Iterator<ImageWriter> writers = ImageIO.getImageWritersByFormatName("jpeg");
        if (!writers.hasNext()) {
            ImageIO.write(img, "jpg", baos);
            return baos.toByteArray();
        }
        ImageWriter writer = writers.next();
        try (MemoryCacheImageOutputStream out = new MemoryCacheImageOutputStream(baos)) {
            writer.setOutput(out);
            ImageWriteParam param = writer.getDefaultWriteParam();
            if (param.canWriteCompressed()) {
                param.setCompressionMode(ImageWriteParam.MODE_EXPLICIT);
                param.setCompressionQuality(quality);
            }
            writer.write(null, new IIOImage(img, null, null), param);
        } finally {
            writer.dispose();
        }
        return baos.toByteArray();
    }
}
