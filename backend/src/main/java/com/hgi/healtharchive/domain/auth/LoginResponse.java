package com.hgi.healtharchive.domain.auth;

import lombok.AllArgsConstructor;
import lombok.Data;

@Data
@AllArgsConstructor
public class LoginResponse {
    /** JWT 访问令牌。 */
    private String accessToken;
    /** 令牌类型，固定 Bearer。 */
    private String tokenType = "Bearer";
    /** 用户唯一标识（对应 users.user_key）。 */
    private String personaKey;
    /** 用户姓名。 */
    private String name;
    /** Spring Security 角色值。 */
    private String role;
    /** 机构类型：ASSESS_ORG / CARE_ORG / null。 */
    private String orgType;
    /** 机构标识（如 ASSESS-120-001）/ null。 */
    private String orgKey;

    public LoginResponse(String accessToken, String personaKey, String name, String role) {
        this(accessToken, "Bearer", personaKey, name, role, null, null);
    }

    public LoginResponse(String accessToken, String personaKey, String name, String role,
                         String orgType, String orgKey) {
        this(accessToken, "Bearer", personaKey, name, role, orgType, orgKey);
    }
}
