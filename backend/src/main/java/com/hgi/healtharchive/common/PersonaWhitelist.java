package com.hgi.healtharchive.common;

import java.util.Set;

/**
 * 11 人核心 persona 白名单(SEED 统一迁移 · 2026-04-20)。
 *
 * <p>仅这 11 人参与 E2E 演示主线与 admin 的参保人档案/家医服务/转诊中心等
 * 模块的完整数据展示;其他 persona(yiyang 社区 100 + bf04/bf05 共 16 +
 * 医生/照护师等)作"匿名背景样本",admin 抽屉点进去显示占位、姓名保持
 * 合规脱敏。
 *
 * <p>主要用途:
 * <ul>
 *   <li>AdminEnrolleesService.maskName 对白名单命中返回真名,让运营看清楚
 *       是哪个双关名熟脸(李健/王双控/四病赵 等)</li>
 *   <li>未来可扩展到其他 Service 的 PII 脱敏决策点</li>
 * </ul>
 */
public final class PersonaWhitelist {

    public static final Set<String> PROTAGONISTS = Set.of(
            "li_main", "li_wife", "li_child", "li_father", "li_mother",
            "bf01_zhou", "bf01_wu", "bf01_zhao",
            "liu_h3", "chen_lipid", "zhao_ascvd"
    );

    private PersonaWhitelist() {}

    public static boolean isProtagonist(String personaKey) {
        return personaKey != null && PROTAGONISTS.contains(personaKey);
    }
}
