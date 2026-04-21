-- 天津 LTC 扩展：用户表增加机构类型和机构标识，支持机构级数据隔离
-- org_type: ASSESS_ORG（评估机构）/ CARE_ORG（服务机构）/ null（非机构角色）
-- org_key: 具体机构标识（如 ASSESS-120-001）/ null（非机构角色）

ALTER TABLE users ADD COLUMN org_type VARCHAR(20) DEFAULT NULL AFTER user_type;
ALTER TABLE users ADD COLUMN org_key VARCHAR(64) DEFAULT NULL AFTER org_type;

CREATE INDEX idx_users_org ON users (org_type, org_key);
