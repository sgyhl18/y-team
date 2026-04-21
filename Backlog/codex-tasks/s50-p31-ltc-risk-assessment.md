# S50-L3-4 · P-31 长护风险评估(6 维度积分 + 硬触发 + 版本留痕)

> **决策依据**: `brainstorm-decisions.md` P-31 + 原则 P1 + P2
> **规则文档**: `frontend/rules/11-ltc-risk-plan.md` 第六节
> **执行人**: Codex

---

## 1. 背景

P-31 决策:
1. **后端评分 + 后端选模板 + 版本留痕**
2. 6 维度评分 + 硬触发条件
3. 前端**只读展示**,不允许编辑(P1 唯一真相)
4. 每次重做生成新 version,旧 version 保留(P2 只增审计)

---

## 2. 数据库设计

### 2.1 Migration V102

```sql
-- P-31: 长护风险评估(版本留痕,不可删除)
CREATE TABLE ltc_risk_assessments (
    id                  BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    persona_key         VARCHAR(64) NOT NULL,
    assessment_version  INT NOT NULL,            -- 版本号,从 1 开始

    -- 6 维度积分(依据 11-ltc-risk-plan.md)
    fall_score          INT NOT NULL,             -- 跌倒风险 0-20
    asp_score           INT NOT NULL,             -- 误吸风险 0-20
    pu_score            INT NOT NULL,             -- 压疮风险 0-20
    clinical_score      INT NOT NULL,             -- 临床复杂度 0-20
    tube_score          INT NOT NULL,             -- 管路依赖 0-10
    social_score        INT NOT NULL,             -- 社会支持 0-10

    -- 5 条硬触发条件(依据 11-ltc-risk-plan.md:22-32)
    ht1_recent_fall          BOOLEAN NOT NULL,    -- 近 30 天跌倒史
    ht2_heavy_care           BOOLEAN NOT NULL,    -- 需要 2 人以上搬移
    ht3_feeding_tube         BOOLEAN NOT NULL,    -- 鼻饲/胃造瘘
    ht4_cognitive_severe     BOOLEAN NOT NULL,    -- 中重度认知障碍
    ht5_aggressive_behavior  BOOLEAN NOT NULL,    -- 攻击/躁动行为

    -- 计算结果
    risk_color          VARCHAR(8) NOT NULL,      -- RED | YELLOW | BLUE
    base_template_code  VARCHAR(32) NOT NULL,     -- L2_BASIC | L3_STANDARD | L4_ENHANCED 等
    addon_rules         JSON NULL,                -- ['tube_care', 'cognitive_intervention', 'pu_care']

    assessed_by         VARCHAR(64) NOT NULL,     -- 评估发起人
    assessed_at         DATETIME(6) NOT NULL,
    is_current          BOOLEAN NOT NULL DEFAULT TRUE,    -- 当前版本标记,新版本写入时旧版本置 FALSE

    INDEX idx_lra_persona_current (persona_key, is_current),
    INDEX idx_lra_persona_version (persona_key, assessment_version)
);
```

### 2.2 Seed

```sql
-- P-31 seed: 李大爷(R3) 一份评估 + 一份历史版本
INSERT INTO ltc_risk_assessments
  (persona_key, assessment_version, fall_score, asp_score, pu_score, clinical_score, tube_score, social_score,
   ht1_recent_fall, ht2_heavy_care, ht3_feeding_tube, ht4_cognitive_severe, ht5_aggressive_behavior,
   risk_color, base_template_code, addon_rules, assessed_by, assessed_at, is_current)
VALUES
  -- 李大爷 v1 (3 个月前)
  ('li_father', 1, 12, 8, 10, 14, 4, 6,
   FALSE, TRUE, FALSE, FALSE, FALSE,
   'YELLOW', 'L3_STANDARD', JSON_ARRAY('pu_care'), 'zhang_doctor', '2026-01-15 10:00:00', FALSE),

  -- 李大爷 v2 (近期,恶化)
  ('li_father', 2, 16, 12, 14, 16, 4, 8,
   TRUE, TRUE, FALSE, FALSE, FALSE,
   'RED', 'L4_ENHANCED', JSON_ARRAY('pu_care', 'fall_prevention'), 'zhang_doctor', '2026-04-05 10:00:00', TRUE),

  -- 王大妈 v1 (当前)
  ('li_mother', 1, 6, 4, 4, 10, 0, 4,
   FALSE, FALSE, FALSE, FALSE, FALSE,
   'BLUE', 'L2_BASIC', NULL, 'zhang_doctor', '2026-03-20 14:00:00', TRUE);
```

---

## 3. Entity

```java
@Entity
@Table(name = "ltc_risk_assessments")
@Getter @NoArgsConstructor @AllArgsConstructor @Builder
public class LtcRiskAssessment {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private String personaKey;
    private Integer assessmentVersion;
    private Integer fallScore, aspScore, puScore, clinicalScore, tubeScore, socialScore;
    private Boolean ht1RecentFall, ht2HeavyCare, ht3FeedingTube, ht4CognitiveSevere, ht5AggressiveBehavior;
    private String riskColor;         // RED / YELLOW / BLUE
    private String baseTemplateCode;
    @Column(columnDefinition = "JSON")
    @Convert(converter = StringListJsonConverter.class)
    private List<String> addonRules;
    private String assessedBy;
    private LocalDateTime assessedAt;
    private Boolean isCurrent;
}
```

---

## 4. Service: LtcRiskCalculator

```java
@Service
@RequiredArgsConstructor
public class LtcRiskCalculator {

    /**
     * P-31 决策: 6 维度积分 + 5 条硬触发
     * 规则来源: 11-ltc-risk-plan.md 第六节
     */
    public LtcRiskAssessment computeAndSave(LtcAssessmentRequest req) {
        // 1. 硬触发优先: 命中任一硬触发立即 RED
        boolean anyHardTrigger = req.isHt1() || req.isHt2() || req.isHt3() || req.isHt4() || req.isHt5();

        // 2. 6 维度积分求和
        int totalScore = req.getFallScore() + req.getAspScore() + req.getPuScore()
                       + req.getClinicalScore() + req.getTubeScore() + req.getSocialScore();

        // 3. 三色分级
        String riskColor;
        String baseTemplate;
        if (anyHardTrigger || totalScore >= 60) {
            riskColor = "RED";
            baseTemplate = "L4_ENHANCED";
        } else if (totalScore >= 30) {
            riskColor = "YELLOW";
            baseTemplate = "L3_STANDARD";
        } else {
            riskColor = "BLUE";
            baseTemplate = "L2_BASIC";
        }

        // 4. Addon 规则推断
        List<String> addons = new ArrayList<>();
        if (req.getPuScore() >= 10) addons.add("pu_care");
        if (req.isHt3()) addons.add("tube_care");
        if (req.isHt4()) addons.add("cognitive_intervention");
        if (req.isHt1() || req.getFallScore() >= 15) addons.add("fall_prevention");

        // 5. 版本留痕: 旧版本 is_current=FALSE,新版本 is_current=TRUE
        assessmentRepo.markOldVersionsAsNotCurrent(req.getPersonaKey());
        int newVersion = assessmentRepo.findMaxVersion(req.getPersonaKey()).orElse(0) + 1;

        return assessmentRepo.save(LtcRiskAssessment.builder()
            .personaKey(req.getPersonaKey())
            .assessmentVersion(newVersion)
            .fallScore(req.getFallScore())
            // ... 其余字段
            .riskColor(riskColor)
            .baseTemplateCode(baseTemplate)
            .addonRules(addons)
            .isCurrent(true)
            .build());
    }
}
```

---

## 5. Controller

```java
@GetMapping("/admin/ltc/risk-assessment/{personaKey}")
public LtcRiskAssessment getCurrent(@PathVariable String personaKey) {
    return assessmentRepo.findByPersonaKeyAndIsCurrentTrue(personaKey)
        .orElseThrow(() -> new NotFoundException("未找到评估"));
}

@GetMapping("/admin/ltc/risk-assessment/{personaKey}/history")
public List<LtcRiskAssessment> getHistory(@PathVariable String personaKey) {
    return assessmentRepo.findByPersonaKeyOrderByAssessmentVersionDesc(personaKey);
}

@PostMapping("/admin/ltc/risk-assessment")
public LtcRiskAssessment create(@RequestBody LtcAssessmentRequest req) {
    return calculator.computeAndSave(req);
}
```

---

## 6. 前端对接

- `admin/pages/LtcPlanTemplatesPage.tsx` 增加"风险评估面板"tab
- 展示 6 维度条形图 + 5 硬触发 checkbox(只读)
- 展示当前 `risk_color` + `base_template_code` + `addon_rules`
- 历史版本列表(`GET /history`)
- 编辑按钮仅用于**创建新版本**(不能修改已有版本)

---

## 7. 验收

- [ ] V102 migration 成功
- [ ] Seed 加载后 li_father 有 2 个 version, is_current=TRUE 只有 v2
- [ ] POST /assessment 生成 version=3, v2.is_current=FALSE
- [ ] 尝试 PUT /assessment/{id} → 404 或 405(此接口不存在)
- [ ] 前端只读面板正常展示 6 维度 + 硬触发

## 8. 工作量: 8h
