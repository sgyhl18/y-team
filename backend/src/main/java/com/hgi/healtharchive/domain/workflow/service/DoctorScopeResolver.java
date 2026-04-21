package com.hgi.healtharchive.domain.workflow.service;

import com.hgi.healtharchive.domain.profile.HealthProfile;
import com.hgi.healtharchive.domain.profile.HealthProfileRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Map;

/**
 * S4 权限范围工具 · 从 JWT 拿 doctorKey + 查 doctor 管理范围。
 *
 * 范围定义沿用现有惯例:{@code health_profiles.doctor_key} 字段关联。
 * 与 {@code DoctorService.getCareGaps / getTasks} 的过滤方式保持一致,
 * 不新造 "workflow 专属权限源"(芹芹 S4 拍板收紧项 5)。
 */
@Service
@RequiredArgsConstructor
public class DoctorScopeResolver {

    private final HealthProfileRepository healthProfileRepository;

    /**
     * 通用 userKey 抽取(admin/doctor Controller 都可用)。
     * 缺失则 401。
     */
    public String userKey(Authentication auth) {
        if (auth != null && auth.getDetails() instanceof Map<?, ?> details) {
            Object key = details.get("userKey");
            if (key instanceof String userKey && !userKey.isBlank()) {
                return userKey;
            }
        }
        throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Unable to resolve user key");
    }

    /** 语义别名:doctor Controller 专用(等价 {@link #userKey(Authentication)})。 */
    public String doctorKey(Authentication auth) {
        return userKey(auth);
    }

    /** 该医生管理范围内所有 personaKey。 */
    public List<String> personaKeysOf(String doctorKey) {
        return healthProfileRepository.findByDoctorKey(doctorKey).stream()
                .map(HealthProfile::getPersonaKey)
                .toList();
    }

    /**
     * 校验 doctorKey 是否有权操作 personaKey;无权则 403。
     * 用于 detail / 写操作端点,list 端点直接用 {@link #personaKeysOf(String)}  做 WHERE 过滤。
     */
    public void requireAccessible(String doctorKey, String personaKey) {
        if (!personaKeysOf(doctorKey).contains(personaKey)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "doctor " + doctorKey + " has no access to " + personaKey);
        }
    }
}
