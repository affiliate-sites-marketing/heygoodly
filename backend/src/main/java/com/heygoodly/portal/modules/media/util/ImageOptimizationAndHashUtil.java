package com.heygoodly.portal.modules.media.util;

import lombok.extern.slf4j.Slf4j;
import net.coobird.thumbnailator.Thumbnails;
import org.springframework.web.multipart.MultipartFile;

import javax.imageio.ImageIO;
import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.security.MessageDigest;
import java.util.Locale;

/**
 * Visually-lossless raster image optimizer (<= 1600px, quality 0.85 JPEG / lossless PNG)
 * and 3-layer deduplication fingerprint helper (SHA-256 + 64-bit perceptual dHash).
 */
@Slf4j
public final class ImageOptimizationAndHashUtil {

    public static final int MAX_DIMENSION_PX = 1600;
    public static final int PHASH_DUPLICATE_THRESHOLD = 5;
    private static final double JPEG_QUALITY = 0.85d;

    private ImageOptimizationAndHashUtil() {
    }

    public record ImageFingerprint(String sha256, String phash, String detectedDimensions) {
    }

    public static ImageFingerprint computeFingerprint(byte[] bytes) {
        String sha256 = sha256Hex(bytes);
        String phash = null;
        String dimensions = null;
        try {
            BufferedImage img = ImageIO.read(new ByteArrayInputStream(bytes));
            if (img != null && img.getWidth() > 0 && img.getHeight() > 0) {
                dimensions = img.getWidth() + "x" + img.getHeight();
                phash = computeDHash64(img);
            }
        } catch (Exception e) {
            log.debug("Could not decode image for pHash (non-raster or unsupported format): {}", e.getMessage());
        }
        return new ImageFingerprint(sha256, phash, dimensions);
    }

    public static String sha256Hex(byte[] bytes) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] digest = md.digest(bytes);
            StringBuilder sb = new StringBuilder(digest.length * 2);
            for (byte b : digest) {
                sb.append(String.format("%02x", b));
            }
            return sb.toString();
        } catch (Exception e) {
            throw new IllegalStateException("SHA-256 algorithm unavailable", e);
        }
    }

    /**
     * 64-bit grayscale difference hash (9x8 -> 64 horizontal gradient bits -> 16-char hex).
     * Resilient to recompression, resizing, and minor brightness/format changes.
     */
    public static String computeDHash64(BufferedImage src) {
        BufferedImage gray = new BufferedImage(9, 8, BufferedImage.TYPE_BYTE_GRAY);
        Graphics2D g = gray.createGraphics();
        try {
            g.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BILINEAR);
            g.drawImage(src, 0, 0, 9, 8, null);
        } finally {
            g.dispose();
        }

        long hash = 0L;
        int bit = 0;
        for (int y = 0; y < 8; y++) {
            for (int x = 0; x < 8; x++) {
                int left = gray.getRaster().getSample(x, y, 0);
                int right = gray.getRaster().getSample(x + 1, y, 0);
                if (left > right) {
                    hash |= (1L << bit);
                }
                bit++;
            }
        }
        return String.format("%016x", hash);
    }

    public static int hammingDistance(String hexA, String hexB) {
        if (hexA == null || hexB == null || hexA.length() != 16 || hexB.length() != 16) {
            return Integer.MAX_VALUE;
        }
        try {
            long a = Long.parseUnsignedLong(hexA, 16);
            long b = Long.parseUnsignedLong(hexB, 16);
            return Long.bitCount(a ^ b);
        } catch (NumberFormatException e) {
            return Integer.MAX_VALUE;
        }
    }

    /**
     * Visually-lossless optimization for oversized JPEG/PNG (> 1600px) using Thumbnailator.
     * Skips WebP, SVG, GIF, and already-compact images so quality is never degraded.
     */
    public static MultipartFile optimizeIfNeeded(MultipartFile original, byte[] rawBytes) {
        String filename = original.getOriginalFilename() != null ? original.getOriginalFilename() : "upload.jpg";
        String lowerName = filename.toLowerCase(Locale.ROOT);
        String contentType = original.getContentType() != null ? original.getContentType().toLowerCase(Locale.ROOT) : "";

        // Never re-compress WebP, SVG, GIF, or ICO
        if (lowerName.endsWith(".webp") || lowerName.endsWith(".svg") || lowerName.endsWith(".gif") || lowerName.endsWith(".ico")
                || contentType.contains("webp") || contentType.contains("svg") || contentType.contains("gif")) {
            return new InMemoryMultipartFile(original.getName(), filename, original.getContentType(), rawBytes);
        }

        try {
            BufferedImage img = ImageIO.read(new ByteArrayInputStream(rawBytes));
            if (img == null) {
                return new InMemoryMultipartFile(original.getName(), filename, original.getContentType(), rawBytes);
            }

            boolean needsResize = img.getWidth() > MAX_DIMENSION_PX || img.getHeight() > MAX_DIMENSION_PX;
            boolean isJpeg = lowerName.endsWith(".jpg") || lowerName.endsWith(".jpeg") || contentType.contains("jpeg");
            boolean isLargeJpeg = isJpeg && rawBytes.length > 350_000;

            if (!needsResize && !isLargeJpeg) {
                return new InMemoryMultipartFile(original.getName(), filename, original.getContentType(), rawBytes);
            }

            boolean hasAlpha = img.getColorModel().hasAlpha();
            String outputFormat = hasAlpha ? "png" : "jpg";
            String outMime = hasAlpha ? "image/png" : "image/jpeg";

            ByteArrayOutputStream out = new ByteArrayOutputStream();
            var builder = Thumbnails.of(img);
            if (needsResize) {
                builder.size(MAX_DIMENSION_PX, MAX_DIMENSION_PX).keepAspectRatio(true);
            } else {
                builder.scale(1.0d);
            }
            builder.outputFormat(outputFormat);
            if (!hasAlpha) {
                builder.outputQuality(JPEG_QUALITY);
            }
            builder.toOutputStream(out);

            byte[] optimizedBytes = out.toByteArray();
            if (optimizedBytes.length > 0 && optimizedBytes.length < rawBytes.length) {
                log.info("Optimized image '{}': {} KB -> {} KB ({}x{}, format={})",
                        filename, rawBytes.length / 1024, optimizedBytes.length / 1024,
                        img.getWidth(), img.getHeight(), outputFormat);
                return new InMemoryMultipartFile(original.getName(), filename, outMime, optimizedBytes);
            }
        } catch (Exception e) {
            log.debug("Image optimization skipped for '{}': {}", filename, e.getMessage());
        }

        return new InMemoryMultipartFile(original.getName(), filename, original.getContentType(), rawBytes);
    }

    private static final class InMemoryMultipartFile implements MultipartFile {
        private final String name;
        private final String originalFilename;
        private final String contentType;
        private final byte[] content;

        private InMemoryMultipartFile(String name, String originalFilename, String contentType, byte[] content) {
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
