package com.hgi.healtharchive.domain.ltcshared;

import java.io.InputStream;
import java.time.Duration;
import java.time.Instant;

/**
 * 对象存储抽象（视频录制 + 档案附件共用）。
 * Mock: 本地磁盘；Real: MinIO / 阿里 OSS。
 */
public interface ObjectStorageGateway {

    /** 上传文件（流式，不加载到内存）。 */
    String upload(String bucket, String objectKey, InputStream content, long size);

    /** 下载文件（流式）。 */
    InputStream download(String bucket, String objectKey);

    /** 生成带签名的临时访问 URL（视频回放用，浏览器直接播放）。 */
    String generatePresignedUrl(String bucket, String objectKey, Duration ttl);

    /** 删除文件。 */
    void delete(String bucket, String objectKey);

    /** 获取文件元数据。 */
    ObjectMetadata getMetadata(String bucket, String objectKey);

    /**
     * 对象存储元数据。
     */
    class ObjectMetadata {
        /** 文件大小（字节）。 */
        private long size;
        /** MIME 类型。 */
        private String contentType;
        /** 最后修改时间。 */
        private Instant lastModified;
        /** ETag 校验值。 */
        private String etag;

        public ObjectMetadata() {
        }

        public ObjectMetadata(long size, String contentType, Instant lastModified, String etag) {
            this.size = size;
            this.contentType = contentType;
            this.lastModified = lastModified;
            this.etag = etag;
        }

        public long getSize() {
            return size;
        }

        public void setSize(long size) {
            this.size = size;
        }

        public String getContentType() {
            return contentType;
        }

        public void setContentType(String contentType) {
            this.contentType = contentType;
        }

        public Instant getLastModified() {
            return lastModified;
        }

        public void setLastModified(Instant lastModified) {
            this.lastModified = lastModified;
        }

        public String getEtag() {
            return etag;
        }

        public void setEtag(String etag) {
            this.etag = etag;
        }
    }
}
