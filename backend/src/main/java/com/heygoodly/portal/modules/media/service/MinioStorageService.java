package com.heygoodly.portal.modules.media.service;

import com.heygoodly.portal.common.exception.AppException;
import jakarta.enterprise.context.ApplicationScoped;
import org.eclipse.microprofile.config.inject.ConfigProperty;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Duration;
import java.time.ZoneOffset;
import java.time.ZonedDateTime;
import java.time.format.DateTimeFormatter;
import java.util.HexFormat;

/**
 * Pure Java S3 AWS Signature V4 client for MinIO — zero external dependencies, 100% GraalVM Native safe.
 */
@ApplicationScoped
public class MinioStorageService {

    private static final String REGION = "us-east-1";
    private static final String SERVICE = "s3";
    private static final DateTimeFormatter AMZ_DATE_FMT = DateTimeFormatter.ofPattern("yyyyMMdd'T'HHmmss'Z'");
    private static final DateTimeFormatter DATE_STAMP_FMT = DateTimeFormatter.ofPattern("yyyyMMdd");

    @ConfigProperty(name = "app.minio.endpoint", defaultValue = "http://127.0.0.1:9000") String endpoint;
    @ConfigProperty(name = "app.minio.public-url", defaultValue = "/media") String publicUrl;
    @ConfigProperty(name = "app.minio.access-key", defaultValue = "minioadmin") String accessKey;
    @ConfigProperty(name = "app.minio.secret-key", defaultValue = "minioadmin") String secretKey;
    @ConfigProperty(name = "app.minio.bucket-name", defaultValue = "heygoodly-media") String bucketName;

    private final HttpClient httpClient = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(10))
            .build();

    public String getBucketName() {
        return bucketName;
    }

    public String uploadBytes(String objectKey, byte[] data, String contentType) {
        try {
            String mime = contentType != null ? contentType : "application/octet-stream";
            String payloadHash = sha256Hex(data);
            HttpResponse<String> resp = sendSigned("PUT", "/" + bucketName + "/" + objectKey, data, mime, payloadHash);
            if (resp.statusCode() >= 400) {
                throw AppException.badRequest("MinIO PUT failed (HTTP " + resp.statusCode() + "): " + resp.body());
            }
            String base = publicUrl.endsWith("/") ? publicUrl.substring(0, publicUrl.length() - 1) : publicUrl;
            return base + "/" + bucketName + "/" + objectKey;
        } catch (AppException ex) {
            throw ex;
        } catch (Exception ex) {
            throw AppException.badRequest("Failed to upload object to MinIO: " + ex.getMessage());
        }
    }

    public void deleteObject(String objectKey) {
        if (objectKey == null || objectKey.isBlank()) return;
        try {
            sendSigned("DELETE", "/" + bucketName + "/" + objectKey, new byte[0], null, sha256Hex(new byte[0]));
        } catch (Exception ignored) {
            // Best-effort cleanup
        }
    }

    private HttpResponse<String> sendSigned(String method, String canonicalUri, byte[] body, String contentType, String payloadHash) throws Exception {
        URI base = URI.create(endpoint.endsWith("/") ? endpoint.substring(0, endpoint.length() - 1) : endpoint);
        String host = base.getPort() > 0 ? base.getHost() + ":" + base.getPort() : base.getHost();
        ZonedDateTime now = ZonedDateTime.now(ZoneOffset.UTC);
        String amzDate = AMZ_DATE_FMT.format(now);
        String dateStamp = DATE_STAMP_FMT.format(now);

        String canonicalHeaders = "host:" + host + "\nx-amz-content-sha256:" + payloadHash + "\nx-amz-date:" + amzDate + "\n";
        String signedHeaders = "host;x-amz-content-sha256;x-amz-date";
        String canonicalRequest = method + "\n" + canonicalUri + "\n\n" + canonicalHeaders + "\n" + signedHeaders + "\n" + payloadHash;

        String credentialScope = dateStamp + "/" + REGION + "/" + SERVICE + "/aws4_request";
        String stringToSign = "AWS4-HMAC-SHA256\n" + amzDate + "\n" + credentialScope + "\n" + sha256Hex(canonicalRequest.getBytes(StandardCharsets.UTF_8));
        byte[] signingKey = getSignatureKey(secretKey, dateStamp, REGION, SERVICE);
        String signature = HexFormat.of().formatHex(hmacSha256(signingKey, stringToSign));
        String authorization = "AWS4-HMAC-SHA256 Credential=" + accessKey + "/" + credentialScope
                + ", SignedHeaders=" + signedHeaders + ", Signature=" + signature;

        HttpRequest.Builder req = HttpRequest.newBuilder()
                .uri(URI.create(base.toString() + canonicalUri))
                .timeout(Duration.ofSeconds(20))
                .header("x-amz-content-sha256", payloadHash)
                .header("x-amz-date", amzDate)
                .header("Authorization", authorization);

        if (contentType != null) req.header("Content-Type", contentType);
        if ("PUT".equals(method)) req.PUT(HttpRequest.BodyPublishers.ofByteArray(body));
        else if ("DELETE".equals(method)) req.DELETE();
        else req.GET();

        return httpClient.send(req.build(), HttpResponse.BodyHandlers.ofString());
    }

    private byte[] getSignatureKey(String key, String dateStamp, String region, String service) throws Exception {
        byte[] kDate = hmacSha256(("AWS4" + key).getBytes(StandardCharsets.UTF_8), dateStamp);
        byte[] kRegion = hmacSha256(kDate, region);
        byte[] kService = hmacSha256(kRegion, service);
        return hmacSha256(kService, "aws4_request");
    }

    private byte[] hmacSha256(byte[] key, String data) throws Exception {
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(key, "HmacSHA256"));
        return mac.doFinal(data.getBytes(StandardCharsets.UTF_8));
    }

    private String sha256Hex(byte[] data) throws Exception {
        return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(data));
    }
}
