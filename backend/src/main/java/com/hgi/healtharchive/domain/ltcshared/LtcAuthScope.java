package com.hgi.healtharchive.domain.ltcshared;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.server.ResponseStatusException;

import java.util.Map;

/**
 * 从 Spring Security Authentication 中提取天津 LTC 认证上下文。
 */
public class LtcAuthScope {

    /** 用户标识（对应 users.user_key）。 */
    private final String userKey;
    /** Spring Security 角色值（如 ROLE_LTC_SPECIALIST）。 */
    private final String role;
    /** 机构类型：ASSESS_ORG / CARE_ORG / null。 */
    private final String orgType;
    /** 机构标识（如 ASSESS-120-001）/ null。 */
    private final String orgKey;

    private LtcAuthScope(String userKey, String role, String orgType, String orgKey) {
        this.userKey = userKey;
        this.role = role;
        this.orgType = orgType;
        this.orgKey = orgKey;
    }

    /**
     * 从 Authentication 中提取 LTC 上下文。
     */
    public static LtcAuthScope from(Authentication auth) {
        if (auth == null || !auth.isAuthenticated()) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "未认证");
        }

        String role = auth.getAuthorities().stream()
                .findFirst()
                .map(Object::toString)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN, "无角色"));

        String userKey = "";
        String orgType = null;
        String orgKey = null;
        if (auth.getDetails() instanceof Map<?, ?> details) {
            Object userKeyValue = details.get("userKey");
            if (userKeyValue instanceof String value && !value.isBlank()) {
                userKey = value;
            }
            Object orgTypeValue = details.get("orgType");
            if (orgTypeValue instanceof String value && !value.isBlank()) {
                orgType = value;
            }
            Object orgKeyValue = details.get("orgKey");
            if (orgKeyValue instanceof String value && !value.isBlank()) {
                orgKey = value;
            }
        }

        return new LtcAuthScope(userKey, role, orgType, orgKey);
    }

    public String getUserKey() {
        return userKey;
    }

    public String getRole() {
        return role;
    }

    public String getOrgType() {
        return orgType;
    }

    public String getOrgKey() {
        return orgKey;
    }

    /** 是否为机构角色。 */
    public boolean isInstitutionUser() {
        return orgType != null;
    }

    /** 要求 orgKey 不为空。 */
    public void requireOrgKey() {
        if (orgKey == null || orgKey.isBlank()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "机构角色缺少 orgKey，请联系管理员");
        }
    }

    /** 要求全局角色。 */
    public void requireGlobalRole() {
        try {
            LtcRole current = LtcRole.valueOf(role);
            if (!current.isGlobalRole()) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "此操作仅限专员/管理岗/管理员");
            }
        } catch (IllegalArgumentException e) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "非 LTC 角色无权访问此资源");
        }
    }

    /** 要求指定角色之一。 */
    public void requireRole(LtcRole... roles) {
        try {
            LtcRole current = LtcRole.valueOf(role);
            for (LtcRole candidate : roles) {
                if (current == candidate) {
                    return;
                }
            }
        } catch (IllegalArgumentException ignored) {
            // handled below
        }
        throw new ResponseStatusException(HttpStatus.FORBIDDEN, "角色权限不足");
    }

    /** 判断是否具有指定角色。 */
    public boolean hasRole(LtcRole role) {
        try {
            return LtcRole.valueOf(this.role) == role;
        } catch (IllegalArgumentException e) {
            return false;
        }
    }
}
