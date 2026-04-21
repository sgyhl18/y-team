package com.hgi.healtharchive.domain.ltcshared;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.time.Instant;

/**
 * Mock 对象存储：写本地磁盘 target/ltc-storage/。
 * generatePresignedUrl 返回 mock URL（实际不可下载，仅占位）。
 */
@Component
@ConditionalOnProperty(
        name = "ltc.gateway.object-storage.mode",
        havingValue = "mock",
        matchIfMissing = true
)
public class MockObjectStorageGateway implements ObjectStorageGateway {

    /** 日志记录器。 */
    private static final Logger log = LoggerFactory.getLogger(MockObjectStorageGateway.class);
    /** Mock 存储根目录。 */
    private static final Path STORAGE_ROOT = Path.of("target/ltc-storage");

    @Override
    public String upload(String bucket, String objectKey, InputStream content, long size) {
        try {
            Path target = STORAGE_ROOT.resolve(bucket).resolve(objectKey);
            Files.createDirectories(target.getParent());
            try (OutputStream os = Files.newOutputStream(target)) {
                content.transferTo(os);
            }
            log.info("[MockObjectStorage] uploaded {}/{} ({} bytes)", bucket, objectKey, size);
            return objectKey;
        } catch (IOException e) {
            throw new UncheckedIOException("Mock upload failed", e);
        }
    }

    @Override
    public InputStream download(String bucket, String objectKey) {
        try {
            Path target = STORAGE_ROOT.resolve(bucket).resolve(objectKey);
            return Files.newInputStream(target);
        } catch (IOException e) {
            throw new UncheckedIOException("Mock download failed", e);
        }
    }

    @Override
    public String generatePresignedUrl(String bucket, String objectKey, Duration ttl) {
        String url = "http://localhost:8080/mock-storage/" + bucket + "/" + objectKey
                + "?expires=" + Instant.now().plus(ttl).getEpochSecond();
        log.info("[MockObjectStorage] presigned URL: {}", url);
        return url;
    }

    @Override
    public void delete(String bucket, String objectKey) {
        try {
            Path target = STORAGE_ROOT.resolve(bucket).resolve(objectKey);
            Files.deleteIfExists(target);
            log.info("[MockObjectStorage] deleted {}/{}", bucket, objectKey);
        } catch (IOException e) {
            log.warn("[MockObjectStorage] delete failed: {}/{}", bucket, objectKey, e);
        }
    }

    @Override
    public ObjectMetadata getMetadata(String bucket, String objectKey) {
        try {
            Path target = STORAGE_ROOT.resolve(bucket).resolve(objectKey);
            if (!Files.exists(target)) {
                return null;
            }
            return new ObjectMetadata(
                    Files.size(target),
                    Files.probeContentType(target),
                    Files.getLastModifiedTime(target).toInstant(),
                    "mock-etag-" + objectKey.hashCode()
            );
        } catch (IOException e) {
            return null;
        }
    }
}
