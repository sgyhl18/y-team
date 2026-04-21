# S3: 医生端 P9 绩效统计 + P17 结算明细 MOCK_ONLY → HYBRID

## Context

S2（`bbed4d9f`）完成照护师端 P14+P15 MOCK→HYBRID，照护师端 MOCK 归零。
S3 镜像 S2 模式，目标是医生端"收益/绩效"业务线两页接入 HYBRID 接口。

> **定位说明**：本轮是"HYBRID 接口化"——建立真实数据模型 + API 端点 + 种子演示数据，
> **不是**"绩效/结算真实化完成"。未来真实化需要对接绩效/支付/质控聚合系统。

- **P9 PerformanceStats** (275行)：100% hardcoded —— 6条结算记录 + 4维质控评分(94/100) + 收益构成
- **P17 SettlementDetail** (309行)：100% hardcoded —— 4条结算记录详情（含质控Q分、履约取证、申诉流程）
- P9 点击结算记录 → 跳转 P17，两页共享 settlement 数据模型

**现有基础**：
- `GET /doctor/me` 已有（S2之前 Step C 做的），返回 profile + KPI 摘要
- `DoctorController` 在 `backend/src/main/java/com/hgi/healtharchive/domain/followup/DoctorController.java`
- `DoctorService` 已有 getStats/getTasks/getPatient 等方法
- 最新 migration: `V58__caregiver_profiles.sql`
- `frontend/doctor/api.ts` 已有 `getDoctorMe()` + `DoctorMeProfile` 接口

---

## 架构约束

1. **HYBRID 模式不变**：try API → catch console.warn('[HYBRID fallback] ...') → 保留原 hardcoded 数据
2. **不删任何 mock 数据**：hardcoded 数据保留在组件内作为 fallback
3. P17 的 `recordId` 参数来自 P9 列表点击传入，API 需返回 settlement id
4. 质控评分 4 维度是**固定业务模型**（签约服务规范/慢病随访/协同转诊/居民满意度），不是动态配置
5. 收益构成（签约服务费/随访工分/质控绩效奖励）是固定3项
6. **金额统一格式化**：全项目共用一个 `formatYuan(fen: number)` 函数（放在 `api.ts` 中 export），P9/P17 禁止各自手写分→元转换
7. **P17 旧 mock id 兼容为过渡代码**：本轮保留 s1/s2/s3/s4 旧 id 的 fallback，但标注 `// TODO(S4): remove legacy mock id compat`，下一轮收敛到纯数字 id

---

## Phase 1: 后端（不影响现有前端）

### S3-1a. 新建 doctor_settlements 表

**新建**：`backend/src/main/resources/db/migration/V59__doctor_settlements.sql`

```sql
CREATE TABLE doctor_settlements (
  id              BIGINT AUTO_INCREMENT PRIMARY KEY,
  doctor_key      VARCHAR(50)  NOT NULL,
  task_no         VARCHAR(50),          -- 任务编号 T20240225001
  settlement_type VARCHAR(30)  NOT NULL, -- 签约服务费/红级工单/黄级工单/蓝级批量/质控绩效奖励
  resident_desc   VARCHAR(100),          -- "王大爷 · 高血压" / "本月156人结算"
  amount          INT          NOT NULL DEFAULT 0, -- 金额（分）
  status          VARCHAR(20)  NOT NULL DEFAULT 'PENDING', -- SETTLED/PENDING/REVIEWING/REJECTED
  settled_date    DATE,
  completed_at    DATETIME,
  service_time    DATETIME,
  process_type    VARCHAR(50),           -- 电话核实+干预建议 / 图文沟通+任务下发
  q_score         INT,                   -- 质控评分 0-100
  q_grade         VARCHAR(5),            -- A/B/C/E
  audit_rate      VARCHAR(10),           -- 抽检率
  audit_result    VARCHAR(20),           -- 通过/待审核/退回
  audit_at        DATETIME,
  audit_by        VARCHAR(50),
  reject_reason   TEXT,
  evidence_gps    BOOLEAN NOT NULL DEFAULT FALSE,
  evidence_photo  INT     NOT NULL DEFAULT 0,
  evidence_audio  INT     NOT NULL DEFAULT 0,
  evidence_audio_issue BOOLEAN NOT NULL DEFAULT FALSE,
  period_month    VARCHAR(7) NOT NULL DEFAULT '2024-02',  -- YYYY-MM
  created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_doctor_settlements_key ON doctor_settlements(doctor_key, period_month);
```

### S3-1b. 新建 doctor_quality_scores 表

**新建**：在 V59 同一文件中追加

```sql
CREATE TABLE doctor_quality_scores (
  id              BIGINT AUTO_INCREMENT PRIMARY KEY,
  doctor_key      VARCHAR(50)  NOT NULL,
  period_month    VARCHAR(7)   NOT NULL,  -- YYYY-MM
  dimension       VARCHAR(30)  NOT NULL,  -- CONTRACT/CHRONIC/REFERRAL/SATISFACTION
  dimension_name  VARCHAR(50)  NOT NULL,  -- 签约服务规范/慢病随访管理/协同转诊服务/居民满意度与体验
  score           INT          NOT NULL,
  total           INT          NOT NULL,
  items_json      TEXT,                   -- JSON array of {name,value,target,ok,score,total}
  created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_doctor_quality_key ON doctor_quality_scores(doctor_key, period_month);
```

### S3-1c. DoctorSettlement 实体 + Repository

**新建**：`backend/src/main/java/com/hgi/healtharchive/domain/followup/DoctorSettlement.java`

```java
@Entity
@Table(name = "doctor_settlements")
@Getter @Setter @NoArgsConstructor
public class DoctorSettlement {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private String doctorKey;
    private String taskNo;
    private String settlementType;
    private String residentDesc;
    private Integer amount;       // 分
    private String status;        // SETTLED/PENDING/REVIEWING/REJECTED
    private LocalDate settledDate;
    private LocalDateTime completedAt;
    private LocalDateTime serviceTime;
    private String processType;
    private Integer qScore;
    private String qGrade;
    private String auditRate;
    private String auditResult;
    private LocalDateTime auditAt;
    private String auditBy;
    private String rejectReason;
    private Boolean evidenceGps;
    private Integer evidencePhoto;
    private Integer evidenceAudio;
    private Boolean evidenceAudioIssue;
    private String periodMonth;
}
```

**新建**：`backend/src/main/java/com/hgi/healtharchive/domain/followup/DoctorSettlementRepository.java`

```java
public interface DoctorSettlementRepository extends JpaRepository<DoctorSettlement, Long> {
    List<DoctorSettlement> findByDoctorKeyAndPeriodMonthOrderByCompletedAtDesc(String doctorKey, String periodMonth);
    Optional<DoctorSettlement> findByDoctorKeyAndId(String doctorKey, Long id);
}
```

### S3-1d. DoctorQualityScore 实体 + Repository

**新建**：`backend/src/main/java/com/hgi/healtharchive/domain/followup/DoctorQualityScore.java`

同理，含 `id, doctorKey, periodMonth, dimension, dimensionName, score, total, itemsJson`。

**新建**：`backend/src/main/java/com/hgi/healtharchive/domain/followup/DoctorQualityScoreRepository.java`

```java
public interface DoctorQualityScoreRepository extends JpaRepository<DoctorQualityScore, Long> {
    List<DoctorQualityScore> findByDoctorKeyAndPeriodMonthOrderByDimensionAsc(String doctorKey, String periodMonth);
}
```

### S3-1e. DoctorService 新增方法

在 `DoctorService.java` 中新增：

```java
/** P9 绩效统计 — 返回 settlements + quality + revenue summary */
public Map<String, Object> getPerformanceStats(String doctorKey, String month) {
    List<DoctorSettlement> settlements = settlementRepo
        .findByDoctorKeyAndPeriodMonthOrderByCompletedAtDesc(doctorKey, month);
    List<DoctorQualityScore> qualities = qualityRepo
        .findByDoctorKeyAndPeriodMonthOrderByDimensionAsc(doctorKey, month);

    // 计算已结算/待结算总额
    int settledTotal = settlements.stream()
        .filter(s -> "SETTLED".equals(s.getStatus()))
        .mapToInt(DoctorSettlement::getAmount).sum();
    int pendingTotal = settlements.stream()
        .filter(s -> !"SETTLED".equals(s.getStatus()) && !"REJECTED".equals(s.getStatus()))
        .mapToInt(DoctorSettlement::getAmount).sum();

    Map<String, Object> result = new LinkedHashMap<>();
    result.put("periodMonth", month);
    result.put("settledTotal", settledTotal);
    result.put("pendingTotal", pendingTotal);
    result.put("settlements", settlements.stream().map(this::mapSettlement).collect(Collectors.toList()));
    result.put("qualityDimensions", qualities.stream().map(this::mapQuality).collect(Collectors.toList()));
    return result;
}

/** P17 结算详情 */
public Map<String, Object> getSettlementDetail(String doctorKey, Long id) {
    DoctorSettlement s = settlementRepo.findByDoctorKeyAndId(doctorKey, id)
        .orElseThrow(() -> new RuntimeException("Settlement not found"));
    return mapSettlementDetail(s);
}
```

### S3-1f. DoctorController 新增端点

在 `DoctorController.java` 中新增：

```java
@GetMapping("/performance")
public ApiResponse<Map<String, Object>> getPerformance(
        @RequestParam(defaultValue = "2024-02") String month,
        Authentication auth) {
    return ApiResponse.ok(doctorService.getPerformanceStats(doctorKey(auth), month));
}

@GetMapping("/settlements/{id}")
public ApiResponse<Map<String, Object>> getSettlementDetail(
        @PathVariable Long id,
        Authentication auth) {
    return ApiResponse.ok(doctorService.getSettlementDetail(doctorKey(auth), id));
}
```

### S3-1g. data.sql 种子数据

在 `data.sql` 末尾追加（对应 P9 的 6 条 records + P17 的 4 条 RECORDS）。

> **⚠️ 种子数据性质说明**：以下数据为 HYBRID 演示种子，非真实结算/绩效来源。
> 未来真实化路径：结算数据来源于**支付清分系统**，质控评分来源于**绩效考核聚合服务**。
> 当对接真实系统后，这些种子应从 data.sql 移除。

```sql
-- === doctor_settlements (doc_main, 2024-02) ===
-- ⚠️ DEMO SEED: 未来真实来源 = 支付清分系统，非长期依赖 data.sql
INSERT INTO doctor_settlements (doctor_key, task_no, settlement_type, resident_desc, amount, status, settled_date, completed_at, service_time, process_type, q_score, q_grade, audit_rate, audit_result, audit_at, audit_by, reject_reason, evidence_gps, evidence_photo, evidence_audio, evidence_audio_issue, period_month) VALUES
('doc_main', NULL,              '签约服务费',    '本月156人结算',        280000, 'PENDING',   NULL,         '2024-02-28 00:00:00', NULL,                  NULL,                  NULL, NULL, NULL,  NULL,     NULL,                  NULL,       NULL, FALSE, 0, 0, FALSE, '2024-02'),
('doc_main', 'T20240225001',    '红级工单',      '王大爷 · 高血压',       5000,  'SETTLED',   '2024-02-28', '2024-02-25 15:12:00', '2024-02-25 14:30:00', '电话核实 + 干预建议',     92,  'A',  '2%',  '通过',   '2024-02-25 18:00:00', '质控组',    NULL, TRUE,  1, 1, FALSE, '2024-02'),
('doc_main', 'BATCH20240223001','蓝级批量',      '体检提醒 8人',          4000,  'SETTLED',   '2024-02-26', '2024-02-23 10:05:00', '2024-02-23 10:00:00', '批量推送提醒',            80,  'B',  '5%',  '通过',   '2024-02-23 20:00:00', '系统自动',  NULL, FALSE, 0, 0, FALSE, '2024-02'),
('doc_main', 'T20240224002',    '黄级工单',      '李阿姨 · 糖尿病',       2000,  'PENDING',   NULL,         '2024-02-24 16:40:00', '2024-02-24 15:00:00', '图文沟通 + 任务下发',     85,  'B',  '5%',  '待审核', NULL,                  NULL,       NULL, FALSE, 0, 1, FALSE, '2024-02'),
('doc_main', NULL,              '质控绩效奖励',  'A级结余分享',          208000, 'REVIEWING', NULL,         '2024-02-20 00:00:00', NULL,                  NULL,                  NULL, NULL, NULL,  NULL,     NULL,                  NULL,       NULL, FALSE, 0, 0, FALSE, '2024-02'),
('doc_main', 'T20240222003',    '红级工单',      '孙奶奶 · 血压异常',       0,  'REJECTED',  NULL,         '2024-02-22 14:20:00', '2024-02-22 13:00:00', '电话核实 + 干预建议',     52,  'E',  '100%','退回',   '2024-02-22 20:00:00', '质控组',    '履约取证录音不清晰，音频时长仅8分钟（要求≥10分钟），请重新上传后再提交。', TRUE, 1, 1, TRUE, '2024-02');

-- === doctor_quality_scores (doc_main, 2024-02) ===
-- ⚠️ DEMO SEED: 未来真实来源 = 绩效考核聚合服务，4维度为固定业务模型
INSERT INTO doctor_quality_scores (doctor_key, period_month, dimension, dimension_name, score, total, items_json) VALUES
('doc_main', '2024-02', 'CONTRACT',     '签约服务规范',       19, 20, '[{"name":"高危患者签约率","value":"92%","target":"≥70%","ok":true,"score":8,"total":8},{"name":"签约居民建档完成率","value":"94%","target":"≥90%","ok":true,"score":7,"total":7},{"name":"年度体检邀约完成率","value":"65%","target":"≥60%","ok":true,"score":4,"total":5}]'),
('doc_main', '2024-02', 'CHRONIC',      '慢病随访管理',       27, 30, '[{"name":"高血压季度随访完成率","value":"89%","target":"≥85%","ok":true,"score":10,"total":10},{"name":"糖尿病季度随访完成率","value":"88%","target":"≥85%","ok":true,"score":10,"total":10},{"name":"血压达标率","value":"58%","target":"≥50%","ok":true,"score":5,"total":5},{"name":"血糖达标率","value":"43%","target":"≥50%","ok":false,"score":2,"total":5}]'),
('doc_main', '2024-02', 'REFERRAL',     '协同转诊服务',       18, 20, '[{"name":"转诊3日内执行率","value":"92%","target":"≥90%","ok":true,"score":8,"total":8},{"name":"转诊后随访完成率","value":"75%","target":"≥80%","ok":false,"score":7,"total":9},{"name":"就医协助记录完成率","value":"68%","target":"≥60%","ok":true,"score":3,"total":3}]'),
('doc_main', '2024-02', 'SATISFACTION', '居民满意度与体验',    30, 30, '[{"name":"居民满意度评分","value":"4.8/5","target":"≥4.5","ok":true,"score":15,"total":15},{"name":"主动健康任务触达率","value":"72%","target":"≥70%","ok":true,"score":8,"total":8},{"name":"投诉按时结案率","value":"100%","target":"≥95%","ok":true,"score":7,"total":7}]');
```

**注意**：amount 用分而非元（`¥50 = 5000`），前端展示时 `÷ 100`。

---

## Phase 2: 前端 API 层

### S3-2a. `frontend/doctor/api.ts` 新增类型和函数

```typescript
// === P9 绩效统计 ===
export interface SettlementRecord {
  id: number;
  taskNo: string | null;
  settlementType: string;
  residentDesc: string;
  amount: number;          // 分
  status: string;          // SETTLED/PENDING/REVIEWING/REJECTED
  settledDate: string | null;
  completedAt: string | null;
  qScore: number | null;
  qGrade: string | null;
  rejectReason: string | null;
}

export interface QualityDimension {
  dimension: string;
  dimensionName: string;
  score: number;
  total: number;
  items: { name: string; value: string; target: string; ok: boolean; score: number; total: number }[];
}

export interface PerformanceStatsResponse {
  periodMonth: string;
  settledTotal: number;    // 分
  pendingTotal: number;    // 分
  settlements: SettlementRecord[];
  qualityDimensions: QualityDimension[];
}

export function getDoctorPerformance(month = '2024-02'): Promise<PerformanceStatsResponse> {
  return doctorRequest(`/doctor/performance?month=${month}`);
}

// === P17 结算详情 ===
export interface SettlementDetailResponse {
  id: number;
  taskNo: string;
  settlementType: string;
  residentDesc: string;
  amount: number;
  status: string;
  settledDate: string | null;
  completedAt: string;
  serviceTime: string | null;
  processType: string | null;
  qScore: number | null;
  qGrade: string | null;
  auditRate: string | null;
  auditResult: string | null;
  auditAt: string | null;
  auditBy: string | null;
  rejectReason: string | null;
  evidence: { gps: boolean; photo: number; audio: number; audioIssue: boolean };
}

export function getDoctorSettlement(id: number): Promise<SettlementDetailResponse> {
  return doctorRequest(`/doctor/settlements/${id}`);
}
```

---

## Phase 3: 前端页面 HYBRID 接入

### S3-3a. P9_PerformanceStats.tsx

HYBRID 模式改造（复用 P8 MeHome 模式）：

1. `import { getDoctorPerformance, type PerformanceStatsResponse } from '../api';`
2. `const [data, setData] = useState<PerformanceStatsResponse | null>(null);`
3. `useEffect` 调用 API，catch 时 `console.warn('[HYBRID fallback] P9 PerformanceStats using hardcoded values')`
4. **保留全部 hardcoded `records` 和 `qualityDimensions`** 作为 fallback
5. 渲染时：
   - 收益看板：`data?.settledTotal ? formatYuan(data.settledTotal) : '¥ 3,120'`
   - 结算记录列表：`data?.settlements ?? records`（注意 API 返回 amount 是分，需 `÷100` 格式化）
   - 质控评分：`data?.qualityDimensions ?? qualityDimensions`
6. 点击结算记录时：`onNavigate(PageId.SETTLEMENT_DETAIL, { recordId: record.id })` — 传真实 id

**金额格式化**（⚠️ 硬性要求：统一在 `api.ts` 中 export，P9/P17 禁止各自手写）：
```typescript
/** 分 → 元，全项目唯一金额格式化入口 */
export const formatYuan = (fen: number) => `¥ ${(fen / 100).toLocaleString()}`;
```

### S3-3b. P17_SettlementDetail.tsx

1. `import { getDoctorSettlement, type SettlementDetailResponse } from '../api';`
2. `const [detail, setDetail] = useState<SettlementDetailResponse | null>(null);`
3. `useEffect` 根据 `recordId`：
   - 如果 recordId 是数字（API id），调 `getDoctorSettlement(Number(recordId))`
   - 如果是旧 mock id（s1/s2/s3/s4），直接用 hardcoded RECORDS fallback
   - catch 时 fallback 到 `RECORDS[recordId ?? 's1']`
   - **⚠️ 旧 mock id 兼容代码加注释**：`// TODO(S4): remove legacy mock id compat, converge to numeric id only`
4. 渲染时用 `detail ?? RECORDS[recordId ?? 's1']` 的每个字段
5. **保留 RECORDS 对象**不删，作为 fallback
6. 金额字段统一调用 `import { formatYuan } from '../api'`，不在组件内手写 `÷100`

---

## 验证清单

### 编译验证
```bash
cd backend && mvn package -pl shared-domain,backend -DskipTests -q
cd frontend && npx vite build --mode shanghai
```

### API Smoke Test（后端启动后）
```bash
# P9 绩效统计
curl -s --noproxy '*' http://127.0.0.1:8080/api/v1/doctor/performance?month=2024-02 \
  -H "Authorization: Bearer test" | python3 -m json.tool | head -30

# P17 结算详情（id=2 = 红级工单王大爷）
curl -s --noproxy '*' http://127.0.0.1:8080/api/v1/doctor/settlements/2 \
  -H "Authorization: Bearer test" | python3 -m json.tool
```

### 预期结果
- `GET /doctor/performance` 返回 6 条 settlements + 4 个 qualityDimensions + settledTotal/pendingTotal
- `GET /doctor/settlements/2` 返回完整结算详情（含 evidence 对象）
- P9 页面用真实数据渲染收益明细和质控评分
- P17 页面用真实数据渲染结算详情
- 后端停掉时，两页 fallback 到 hardcoded 数据并打印 warn

---

## 文件清单（预计 8-10 个文件）

| 操作 | 文件 |
|------|------|
| 新建 | `backend/src/main/resources/db/migration/V59__doctor_settlements.sql` |
| 新建 | `backend/src/main/java/com/.../followup/DoctorSettlement.java` |
| 新建 | `backend/src/main/java/com/.../followup/DoctorSettlementRepository.java` |
| 新建 | `backend/src/main/java/com/.../followup/DoctorQualityScore.java` |
| 新建 | `backend/src/main/java/com/.../followup/DoctorQualityScoreRepository.java` |
| 修改 | `backend/src/main/java/com/.../followup/DoctorService.java` — 新增 2 方法 |
| 修改 | `backend/src/main/java/com/.../followup/DoctorController.java` — 新增 2 端点 |
| 修改 | `backend/src/main/resources/data.sql` — 追加种子 |
| 修改 | `frontend/doctor/api.ts` — 新增类型和函数 |
| 修改 | `frontend/doctor/pages/P9_PerformanceStats.tsx` — HYBRID 改造 |
| 修改 | `frontend/doctor/pages/P17_SettlementDetail.tsx` — HYBRID 改造 |
| 修改 | `Backlog/test-docs/HANDOFF.md` — 追加 S3 完成记录 |

---

## 风险提示

1. **data.sql 级联风险**：新 INSERT 如果有语法错误，后续行全部静默失败。必须 `curl` 验证 `/doctor/performance` 返回 6 条。
2. **H2 不执行 INSERT IGNORE**：用 `MERGE INTO` 或确保 id 不冲突（让 AUTO_INCREMENT 自动分配）。
3. **金额单位（最高风险）**：后端存分（int），前端展示元。P9/P17 的 hardcoded mock 用元，API 返回用分。**必须统一调用 `formatYuan()` 函数**，禁止在组件内各自手写 `÷100`。
4. **recordId 兼容（过渡代码）**：P17 的 recordId 可能是旧 mock id (s1/s2) 或新 API id (数字)，本轮必须两种都兜住。标注 `TODO(S4)` 待下轮收敛。

---

## 定位声明

本轮 S3 是 **HYBRID 接口化**——建立数据模型、API 端点、种子演示数据。
**不等于**绩效/结算真实化完成。未来真实化需要：
- 结算数据 ← 支付清分系统
- 质控评分 ← 绩效考核聚合服务
- 种子数据从 data.sql 移除

与 S1（E2E 验证）、S2（照护师档案 HYBRID）保持一致的过渡策略。
