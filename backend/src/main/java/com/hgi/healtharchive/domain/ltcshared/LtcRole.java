package com.hgi.healtharchive.domain.ltcshared;

/**
 * 天津 LTC 系统 6 角色定义。
 * 与 Spring Security 的 ROLE_ 前缀规约对齐。
 */
public enum LtcRole {
    /** 长护专员。 */
    ROLE_LTC_SPECIALIST("长护专员"),
    /** 管理岗。 */
    ROLE_LTC_SUPERVISOR("管理岗"),
    /** 系统管理员。 */
    ROLE_LTC_SYS_ADMIN("管理员"),
    /** 评估机构。 */
    ROLE_LTC_ASSESS_ORG("评估机构"),
    /** 服务机构。 */
    ROLE_LTC_CARE_ORG("服务机构"),
    /** 评估人员。 */
    ROLE_LTC_ASSESSOR("评估人员");

    /** 角色中文显示名。 */
    private final String displayName;

    LtcRole(String displayName) {
        this.displayName = displayName;
    }

    public String displayName() {
        return displayName;
    }

    /** Spring Security 角色值（带 ROLE_ 前缀）。 */
    public String authority() {
        return name();
    }

    /** 判断角色是否为机构角色。 */
    public boolean isInstitutionRole() {
        return this == ROLE_LTC_ASSESS_ORG || this == ROLE_LTC_CARE_ORG;
    }

    /** 判断角色是否为全局角色。 */
    public boolean isGlobalRole() {
        return this == ROLE_LTC_SPECIALIST || this == ROLE_LTC_SUPERVISOR || this == ROLE_LTC_SYS_ADMIN;
    }
}
