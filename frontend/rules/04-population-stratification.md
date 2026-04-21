# 人群分层与受众标签库规范（五轨架构 v2）

**前端接口**：`frontend/admin/api.ts → AudienceTag / IdentificationRules / MOCK_AUDIENCE_TAGS`
**管理页面**：`frontend/admin/pages/AudienceTagsPage.tsx`
**后端端点**：`GET/POST/DELETE /admin/audience-tags`
**后端服务**：`StratificationService.java` → `POST /api/v1/hgi/{key}/stratify`
**DB 迁移**：V11（受众标签表）+ V12（标签识别规则）+ V42（tag_track 列）
**Harness**：`Backlog/stratification_harness.py` — 30人×5轨道 exact match

> ⚠️ 新建/修改标签时，必须遵守本文档的层级代码、命名规范和 tag_track 赋值。

---

## 一、五轨并行架构

人群分层采用五轨并行架构，每个参保人同时产出 5 条独立结果：

```
┌──────────────────────────────────────────────────────────┐
│ Track 1: mainLayer (L0~L5)  ← 互斥仲裁，最高优先级胜出  │
│ Track 2: audienceTags        ← 受众标签（child / 65P）   │
│ Track 3: diseaseProgramTags  ← 专病项目（V01~V07 等）    │
│ Track 4: episodeFlags        ← 急性事件（C02~C06 等）    │
│ Track 5: specialAccessFlags  ← 特殊通道（S_rare_disease） │
└──────────────────────────────────────────────────────────┘
```

### 主层级（Track 1）— 互斥仲裁

```
L0 → 低风险健康人    （无慢病 ICD，无住院，无长期用药）
L1 → 亚健康/高风险   （家族史/指标临界/生活方式风险）
L2 → 慢病稳定        （慢病确诊 + PDC≥80% + 近6月无住院）
L3 → 慢病控制差      （慢病确诊 + PDC<80% 或 急诊≥2/住院≥1）
L4 → 重大疾病        （CVD/肿瘤/终末肾病/急性心梗）
L5 → 康复/长护       （术后康复 + ADL<60 或 LTC eligible）
```

**层级优先级（LAYER_PRIORITY）**：
```
L0(0) < L1(1) < L2(2) < L3(3) < L5(4) < L4(5)
```

- **L4 > L5**：急性治疗优先于康复（同时有 L4+L5 条件 → mainLayer = L4）
- **S 不参与主层级仲裁**：S_rare_disease 归入 special_access 轨道
- **特殊保护**：special_access 非空但无 main_layer 命中时，mainLayer 回退到 L1（不回 L0）

### API 响应格式

```json
{
  "personaKey": "bf01_li",
  "mainLayer": "L4",
  "mainLayerDetail": [
    {"value": "L3_chronic_unstable", "label": "慢病控制差", "layerCode": "L3"},
    {"value": "L4_major_disease", "label": "重大疾病", "layerCode": "L4"},
    {"value": "L5_rehab_ltc", "label": "康复/长护", "layerCode": "L5"}
  ],
  "audienceTags": [{"value": "DEM_SCREEN_65P", ...}],
  "diseaseProgramTags": [{"value": "V03_hypertension_dm_complex", ...}],
  "episodeFlags": [{"value": "V05_stroke_rehab", ...}],
  "specialAccessFlags": [],
  "finalLayer": "L4",
  "matchedTags": [...]
}
```

> `finalLayer` 和 `matchedTags` 为向后兼容字段（`@JsonProperty` 注解），等价于 `mainLayer` 和全轨道合并。

---

## 二、tag_track 列（V42 迁移）

每个 audience_tag 必须指定 `tag_track` 列，无 DEFAULT 值：

| tag_track | 说明 | CHECK 约束 |
|---|---|---|
| `main_layer` | 主层级标签（L0~L5） | ✅ |
| `audience` | 受众标签 | ✅ |
| `disease_program` | 专病项目标签 | ✅ |
| `episode` | 急性事件标记 | ✅ |
| `special_access` | 特殊通道标记 | ✅ |

Java 枚举：`TagTrack.java`（5 个值，`@Enumerated(EnumType.STRING)`）

**禁止行为**：
- ❌ 新增标签不指定 tag_track（INSERT 会报 NOT NULL 错误）
- ❌ 把 disease_program 标签放入 main_layer（会影响层级仲裁）

---

## 三、标签命名规范（value 字段）

| 前缀/系列 | tag_track | 示例 |
|---|---|---|
| `L0_`~`L5_` | main_layer | `L0_healthy`, `L2_chronic_stable`, `L4_major_disease` |
| `child`, `DEM_SCREEN_65P` | audience | 年龄段受众 |
| `V01`~`V07` | disease_program | `V01_hypertension`, `V02_diabetes`, `V06_af`, `V07_heart_failure` |
| `K01`~`K03` | disease_program | `K01_ckd_early`, `K02_ckd_dialysis_prep`, `K03_dialysis` |
| `R01`~`R02` | disease_program | `R01_copd`, `R02_severe_asthma` |
| `I01`~`I02` | disease_program | `I01_ra`, `I02_ibd` |
| `N02`~`N04` | disease_program | `N02_fall_risk`, `N03_dementia_risk`, `N04_ltc_threshold` |
| `C02`~`C06` | episode | `C02_cancer_diagnosis`, `C03_cancer_surgery`, `C06_palliative` |
| `V04`, `V05`, `N01` | episode | `V04_post_mi`, `V05_stroke_rehab`, `N01_fracture_rehab` |
| `S_` | special_access | `S_rare_disease` |

---

## 四、识别规则逻辑类型（logic 枚举）

| logic 值 | 含义 | 匹配条件 | 典型标签 |
|---|---|---|---|
| `ICD_AND_PDC` | ICD + 用药依从 + **近6月无住院** | hasIcd ∧ PDC≥阈值 ∧ !hasRecentInpatient | L2, V01, V02, V06, I01 |
| `ICD_AND_VISIT_PATTERN` | ICD + 就诊频次 | hasIcd ∧ (ER≥2 ∨ inpt≥1 ∨ PDC<80%) | L3, V03 |
| `ICD_ONLY` | 仅 ICD 诊断码 | hasIcd | L4, K02, K03 |
| `ICD_AND_ADL` | ICD + 功能评估 | hasIcd ∧ (isLtcEligible ∨ hasRecentInpatient) | L5 |
| `ICD_AND_PROCEDURE` | ICD + 手术/住院记录 | hasIcd ∧ inpt>0 | C03, V04, V05, N01 |
| `ICD_AND_DRUG` | ICD + 药品记录 | hasIcd ∧ hasMedication | C04 |
| `ICD_AND_SYMPTOM_PATTERN` | ICD + 附加 ICD | hasMainIcd ∧ hasAdditionalIcd | C06 |
| `ICD_AND_ASSESSMENT` | ICD + 评估量表 | hasIcd ∧ totalVisits>0 | N03 |
| `ICD_OR_LAB` | ICD 或 检验异常 | hasIcd（lab 暂不可用） | L1_high_risk |
| `ICD_AND_LAB` | ICD + 检验异常 | 保守=false（lab 暂不可用） | C05 |
| `ASSESSMENT_ONLY` | 量表评估 + ICD | hasIcd ∧ isLtcEligible | N04, disability |
| `AGE_RANGE` | 纯年龄范围 | age∈[min,max] | child, DEM_SCREEN_65P |
| `COMPOSITE` | 排除法复合规则 | 无排除ICD ∧ !isChronic ∧ inpt=0 ∧ visits<6 | L0_healthy |

---

## 五、33 个标签五轨速查

### Track 1: main_layer（6 个，互斥仲裁）

| value | label | layerCode | logic |
|---|---|---|---|
| `L0_healthy` | 低风险健康人 | L0 | COMPOSITE |
| `L1_high_risk` | 亚健康/高风险 | L1 | ICD_OR_LAB |
| `L2_chronic_stable` | 慢病稳定期 | L2 | ICD_AND_PDC |
| `L3_chronic_unstable` | 慢病控制差 | L3 | ICD_AND_VISIT_PATTERN |
| `L4_major_disease` | 重大疾病 | L4 | ICD_ONLY |
| `L5_rehab_ltc` | 康复/长护风险 | L5 | ICD_AND_ADL |

> L2 ICD 列表：E10-E14, I10-I15, E78, I20-I25, I48, I50, I63-I64, J44-J46, K50, K51, M05, M06, N18.1-N18.3
> L3 ICD 列表：I10-I15, E10-E14, E78, I20-I25, I48, I50, I63-I64, J44-J46, K50, K51, M05, M06, N18
> L0 排除 ICD：E10-E14, I10-I15, I20-I25, I48, I50, I63-I64, C00-C97, N18, J44-J46, 罕见病 ICD, G30, K50-K51, M05-M06

### Track 2: audience（2 个）

| value | label | logic |
|---|---|---|
| `child` | 儿童（0~17岁） | AGE_RANGE |
| `DEM_SCREEN_65P` | 65+年度认知筛查 | AGE_RANGE |

### Track 3: disease_program（17 个）

| value | label | layerCode | logic |
|---|---|---|---|
| `V01_hypertension` | 高血压稳定 | L2 | ICD_AND_PDC |
| `V02_diabetes` | 糖尿病稳定 | L2 | ICD_AND_PDC |
| `V06_af` | 房颤/抗凝管理 | L2 | ICD_AND_PDC |
| `I01_ra` | 类风湿稳定 | L2 | ICD_AND_PDC |
| `C05_cancer_remission` | 肿瘤缓解随访 | L2 | ICD_AND_LAB |
| `V03_hypertension_dm_complex` | 三高控制差 | L3 | ICD_AND_VISIT_PATTERN |
| `V07_heart_failure` | 心衰管理 | L3 | ICD_AND_VISIT_PATTERN |
| `R01_copd` | COPD 管理 | L3 | ICD_AND_VISIT_PATTERN |
| `R02_severe_asthma` | 重度哮喘 | L3 | ICD_AND_VISIT_PATTERN |
| `I02_ibd` | IBD 管理 | L3 | ICD_AND_VISIT_PATTERN |
| `K01_ckd_early` | CKD 早期 | L3 | ICD_AND_PDC |
| `K02_ckd_dialysis_prep` | CKD 透析准备 | L4 | ICD_ONLY |
| `K03_dialysis` | 维持透析 | L4 | ICD_ONLY |
| `N02_fall_risk` | 跌倒高危 | L5 | ICD_AND_ASSESSMENT |
| `N03_dementia_risk` | 认知障碍风险 | L5 | ICD_AND_ASSESSMENT |
| `N04_ltc_threshold` | 长护评估阈值 | L5 | ASSESSMENT_ONLY |
| `disability` | 失能/残障 | L5 | ASSESSMENT_ONLY |

### Track 4: episode（7 个）

| value | label | layerCode | logic |
|---|---|---|---|
| `C02_cancer_diagnosis` | 肿瘤首诊 | L4 | ICD_ONLY |
| `C03_cancer_surgery` | 肿瘤手术 | L4 | ICD_AND_PROCEDURE |
| `C04_cancer_advanced` | 晚期肿瘤治疗 | L4 | ICD_AND_DRUG |
| `C06_palliative` | 姑息治疗 | L4 | ICD_AND_SYMPTOM_PATTERN |
| `V04_post_mi` | 心梗/PCI术后 | L4 | ICD_AND_PROCEDURE |
| `V05_stroke_rehab` | 卒中康复 | L5 | ICD_AND_PROCEDURE |
| `N01_fracture_rehab` | 骨折术后康复 | L5 | ICD_AND_PROCEDURE |

> Phase 2 将为 episode 标签加入时间窗口约束（如 V04: 90天、V05: 180天）

### Track 5: special_access（1 个）

| value | label | layerCode | logic |
|---|---|---|---|
| `S_rare_disease` | 罕见病 | S | ICD_ONLY |

> S 保留 legacy `layerCode='S'`，不参与 mainLayer 仲裁

---

## 六、IdentificationRules 数据结构

```typescript
interface IdentificationRules {
  logic: string;
  icdCodes?: string[];           // ICD-10 码（如 ['I10','I11']）
  additionalIcdCodes?: string[]; // 附加 ICD（ICD_AND_SYMPTOM_PATTERN 用）
  pdcThreshold?: number;         // 用药依从阈值 %（如 80；0=反向匹配 PDC<80%）
  ageMin?: number;
  ageMax?: number;
  visitRule?: string;            // 就诊规则文字描述
  exclusions?: string;           // 排除条件（COMPOSITE 用）
  note?: string;
}
```

---

## 七、与其他规则的关系

| 规则系统 | 依赖关系 |
|---|---|
| 险种受众规则（05） | conditionsJson.tags 引用本文档标签的 value |
| 服务推荐规则（15） | mainLayer 参与场景+层级双重过滤 |
| 健康路径任务（07） | mainLayer 决定任务可见性 |
| CARE GAP 引擎（08） | diseaseCategory 与 V01/V02 等 disease_program 标签对应 |
| 长护险规则（11~14） | N04/disability + isLtcEligible 联动 |
