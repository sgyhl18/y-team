-- V130__ltc_institution_base.sql
-- 天津专属：机构注册基础表（Phase 1 种子依赖，Phase 3 完整 CRUD）

CREATE TABLE ltc_institution (
    id              BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    org_key         VARCHAR(64)  NOT NULL UNIQUE COMMENT '机构标识（如 ASSESS-120-001）',
    org_type        VARCHAR(20)  NOT NULL COMMENT '机构类型：ASSESS_ORG / CARE_ORG',
    source_type     VARCHAR(10)  NOT NULL DEFAULT 'INTERNAL' COMMENT '数据来源：INTERNAL（用我方系统）/ EXTERNAL（CSB拉取）',
    name            VARCHAR(200) NOT NULL COMMENT '机构全称',
    address         VARCHAR(500) DEFAULT NULL COMMENT '机构地址',
    contact_phone   VARCHAR(20) DEFAULT NULL COMMENT '联系电话',
    license_no      VARCHAR(64) DEFAULT NULL COMMENT '经营许可证号',
    status          VARCHAR(20)  NOT NULL DEFAULT 'ACTIVE' COMMENT '状态：ACTIVE / INACTIVE',
    created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
