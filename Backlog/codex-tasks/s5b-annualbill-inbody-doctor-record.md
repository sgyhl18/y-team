# S5B: 年度账单 + InBody + 医生代录指标 → HYBRID

## Context

S5A（`434b36fc`）完成消息模块 + 步数 HYBRID。
S5B 目标：**3 个模块，解锁 2 页 MOCK_ONLY → HYBRID + 1 个新功能**。

| 模块 | 解锁页面 | 端 | 说明 |
|---|---|---|---|
| 年度账单 | AnnualBillPage | 参保人 | V61 扩展字段 + 种子 |
| InBody | InbodyPage | 参保人 | V62 独立 inbody_results 表 |
| 医生代录指标 | P11 IndicatorTrends | 医生 | 苏州卫健委需求，复用现有 POST /health/{key}/vitals |

完成后 MOCK_ONLY: 11 → 9，API 打通率 93% → 94%。

> **定位说明**：年度账单/InBody 是"HYBRID 接口化"——建立数据模型 + API 端点 + 种子。
> 医生代录是苏州卫健委实际演示反馈的新功能（家庭医生帮不会操作的老人录入血压血糖）。

---

## 架构约束

1. **HYBRID 模式不变**：try API → catch console.warn('[HYBRID fallback] ...') → 保留原 hardcoded 数据
2. **不删任何 mock 数据**：hardcoded 数据保留在组件内作为 fallback
3. **年度账单金额单位**：现有 mock 用元（非分），API 也返回元保持一致，**不用 formatYuan**
4. **InBody 用独立 inbody_results 表**：一行 = 一次完整检测（6 项指标），保持"同次检测整体性"
5. **医生代录复用现有 API**：`POST /health/{key}/vitals` 已存在，后端零改动，source 标记 `"医生代录"`

---

## Phase 1: 后端 — 年度账单扩展（V61）

### S5B-1a. 扩展 annual_insurance_stats 表

**新建**：`backend/src/main/resources/db/migration/V61__annual_bill_fields.sql`

```sql
-- 年度账单明细字段扩展
-- ⚠️ DEMO SEED: 未来真实来源 = 医保结算系统(pool/account) + 中银保信(commercial)
ALTER TABLE annual_insurance_stats ADD COLUMN pool_paid INT DEFAULT 0;
ALTER TABLE annual_insurance_stats ADD COLUMN account_paid INT DEFAULT 0;
ALTER TABLE annual_insurance_stats ADD COLUMN commercial_paid INT DEFAULT 0;
ALTER TABLE annual_insurance_stats ADD COLUMN cash_paid INT DEFAULT 0;
```

**注意**：不在 migration 中 UPDATE 种子数据，所有种子写在 data.sql（H2 环境 ALTER + UPDATE 同文件可能有时序问题）。

### S5B-1b. AnnualInsuranceStat 实体扩展

**修改**：`shared-domain/src/main/java/com/hgi/healtharchive/domain/hgi/AnnualInsuranceStat.java`

在现有字段后新增 4 个：

```java
@Column(name = "pool_paid")
private Integer poolPaid;        // 统筹基金支付（元）

@Column(name = "account_paid")
private Integer accountPaid;     // 个人账户支付（元）

@Column(name = "commercial_paid")
private Integer commercialPaid;  // 商保支付（元）— ⚠️ 未来来源：中银保信

@Column(name = "cash_paid")
private Integer cashPaid;        // 个人现金支付（元）
```

### S5B-1c. AnnualInsuranceStatRepository 新增查询

**修改**：`shared-domain/src/main/java/com/hgi/healtharchive/domain/hgi/AnnualInsuranceStatRepository.java`

新增：

```java
Optional<AnnualInsuranceStat> findByPersonaKeyAndStatYear(String personaKey, Integer statYear);
```

### S5B-1d. HealthService 新增年度账单方法

**修改**：`backend/src/main/java/com/hgi/healtharchive/domain/health/HealthService.java`

新增方法：

```java
/** 年度账单 — 返回金额单位：元 */
public Map<String, Object> getAnnualBill(String personaKey, Integer year) {
    AnnualInsuranceStat stat = annualStatRepo
        .findByPersonaKeyAndStatYear(personaKey, year)
        .orElse(null);
    if (stat == null) {
        // 回退到最新年份
        stat = annualStatRepo.findTopByPersonaKeyOrderByStatYearDesc(personaKey)
            .orElseThrow(() -> new RuntimeException("Annual stat not found for: " + personaKey));
    }
    Map<String, Object> result = new LinkedHashMap<>();
    int total = safeInt(stat.getOpTotalCost()) + safeInt(stat.getIpTotalCost());
    result.put("year", stat.getStatYear());
    result.put("totalCost", total);
    result.put("poolPaid", safeInt(stat.getPoolPaid()));
    result.put("accountPaid", safeInt(stat.getAccountPaid()));
    result.put("commercialPaid", safeInt(stat.getCommercialPaid()));
    result.put("cashPaid", safeInt(stat.getCashPaid()));
    result.put("visits", safeInt(stat.getOpVisits()));
    result.put("admissions", safeInt(stat.getAdmissions()));
    return result;
}

private int safeInt(Integer v) { return v != null ? v : 0; }
```

**注意**：HealthService 已注入 `annualStatRepo`（在现有依赖列表中），无需额外注入。

### S5B-1e. HealthController 新增端点

**修改**：`backend/src/main/java/com/hgi/healtharchive/domain/health/HealthController.java`

新增：

```java
@GetMapping("/{key}/annual-bill")
public ApiResponse<Map<String, Object>> annualBill(
        @PathVariable String key,
        @RequestParam(defaultValue = "2025") Integer year) {
    return ApiResponse.ok(healthService.getAnnualBill(key, year));
}
```

### S5B-1f. 年度账单种子数据

在 `data.sql` 中更新 annual_insurance_stats 的 INSERT 语句，补上 4 个新字段。

**方案**：找到现有 5 条 annual_insurance_stats INSERT，在每条末尾追加 pool_paid, account_paid, commercial_paid, cash_paid 值。

**种子值（单位：元，与前端 mock 对齐）**：

| persona | year | poolPaid | accountPaid | commercialPaid | cashPaid |
|---|---|---|---|---|---|
| li_main | 2025 | 7800 | 2100 | 1200 | 1300 |
| li_father | 2025 | 52000 | 5200 | 3500 | 25700 |
| li_mother | 2025 | 13900 | 3200 | 2800 | 2900 |
| li_wife | 2025 | 2100 | 1100 | 4200 | 0 |
| li_child | 2025 | 2800 | 0 | 0 | 2800 |

**注意**：
- 现有种子的 stat_year 可能是 2025，与 mock 的 2024 不同。前端切换年份时 API 可能返回 2025 数据
- 如果现有 INSERT 没有 pool_paid 等列，需要修改 INSERT 语句加上这 4 列
- 不需要第二年数据（MONTHLY_MOCK 保持 hardcoded，API 不返回月度明细）

---

## Phase 2: 后端 — InBody 模块（V62）

### S5B-2a. 新建 inbody_results 表

**新建**：`backend/src/main/resources/db/migration/V62__inbody_results.sql`

```sql
-- InBody 体成分检测结果（一行 = 一次完整检测）
-- ⚠️ DEMO SEED: 未来真实来源 = InBody 设备网关接口
CREATE TABLE inbody_results (
  id            BIGINT AUTO_INCREMENT PRIMARY KEY,
  persona_key   VARCHAR(50) NOT NULL,
  measured_at   DATETIME    NOT NULL,
  weight        DECIMAL(5,1) NOT NULL,     -- 体重 kg
  bmi           DECIMAL(4,1) NOT NULL,     -- BMI
  body_fat      DECIMAL(4,1) NOT NULL,     -- 体脂率 %
  muscle_mass   DECIMAL(5,1) NOT NULL,     -- 骨骼肌 kg
  visceral_fat  INT          NOT NULL,     -- 内脏脂肪等级
  bmr           INT          NOT NULL,     -- 基础代谢 kcal
  device        VARCHAR(50) DEFAULT 'InBody570',
  created_at    DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_inbody_persona ON inbody_results(persona_key, measured_at DESC);
```

### S5B-2b. InbodyResult 实体 + Repository

**新建**：`shared-domain/src/main/java/com/hgi/healtharchive/domain/health/InbodyResult.java`

```java
@Entity
@Table(name = "inbody_results")
@Getter @Setter @NoArgsConstructor
public class InbodyResult {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "persona_key", length = 50, nullable = false)
    private String personaKey;

    private LocalDateTime measuredAt;

    private BigDecimal weight;       // kg
    private BigDecimal bmi;
    private BigDecimal bodyFat;      // %
    private BigDecimal muscleMass;   // kg
    private Integer visceralFat;     // 等级
    private Integer bmr;             // kcal
    private String device;
    private LocalDateTime createdAt;
}
```

**新建**：`shared-domain/src/main/java/com/hgi/healtharchive/domain/health/InbodyResultRepository.java`

```java
public interface InbodyResultRepository extends JpaRepository<InbodyResult, Long> {
    List<InbodyResult> findByPersonaKeyOrderByMeasuredAtDesc(String personaKey);
}
```

### S5B-2c. HealthService 新增 InBody 方法

**修改**：`backend/src/main/java/com/hgi/healtharchive/domain/health/HealthService.java`

注入 `InbodyResultRepository`，新增方法：

```java
/** InBody 体成分检测列表 */
public List<Map<String, Object>> getInbodyResults(String personaKey) {
    return inbodyResultRepo.findByPersonaKeyOrderByMeasuredAtDesc(personaKey)
        .stream().map(r -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("date", r.getMeasuredAt().toLocalDate().toString());
            m.put("weight", r.getWeight());
            m.put("bmi", r.getBmi());
            m.put("bodyFat", r.getBodyFat());
            m.put("muscleMass", r.getMuscleMass());
            m.put("visceral", r.getVisceralFat());
            m.put("bmr", r.getBmr());
            return m;
        }).collect(Collectors.toList());
}
```

### S5B-2d. HealthController 新增端点

**修改**：`backend/src/main/java/com/hgi/healtharchive/domain/health/HealthController.java`

```java
@GetMapping("/{key}/inbody")
public ApiResponse<List<Map<String, Object>>> inbodyResults(@PathVariable String key) {
    return ApiResponse.ok(healthService.getInbodyResults(key));
}
```

### S5B-2e. InBody 种子数据

在 `data.sql` 末尾追加：

```sql
-- === InBody 体成分检测 ===
-- ⚠️ DEMO SEED: 未来真实来源 = InBody 设备网关接口
-- li_main 两次检测（对比趋势）
INSERT INTO inbody_results (persona_key, measured_at, weight, bmi, body_fat, muscle_mass, visceral_fat, bmr, device) VALUES
('li_main', '2025-01-15 10:00:00', 75.2, 24.8, 22.1, 54.3, 10, 1820, 'InBody570'),
('li_main', '2024-10-10 10:00:00', 76.8, 25.3, 23.5, 53.7, 11, 1810, 'InBody570'),
-- li_mother 一次检测
('li_mother', '2025-01-20 10:00:00', 62.5, 25.1, 32.4, 38.6, 9, 1340, 'InBody570'),
-- li_wife 两次检测
('li_wife', '2025-01-08 10:00:00', 55.0, 21.2, 25.3, 36.8, 5, 1290, 'InBody570'),
('li_wife', '2024-10-01 10:00:00', 55.8, 21.5, 26.0, 36.5, 5, 1280, 'InBody570'),
-- li_child 一次检测
('li_child', '2025-01-05 10:00:00', 34.2, 16.8, 18.2, 25.6, 3, 1120, 'InBody570');
-- li_father: 无 InBody 数据 → 触发空状态页面
```

---

## Phase 3: 前端 API 层

### S5B-3a. `frontend/api.ts` 新增年度账单 + InBody 类型

```typescript
// === 年度账单 ===
export interface AnnualBillResponse {
  year: number;
  totalCost: number;     // 元（非分）
  poolPaid: number;      // 统筹基金（元）
  accountPaid: number;   // 个人账户（元）
  commercialPaid: number; // 商保（元）— ⚠️ 未来来源：中银保信
  cashPaid: number;      // 个人现金（元）
  visits: number;
  admissions: number;
}

export const getAnnualBill = (key: string, year?: number): Promise<AnnualBillResponse> =>
  request<AnnualBillResponse>(`/health/${key}/annual-bill${year ? `?year=${year}` : ''}`);

// === InBody ===
export interface InbodyResultResponse {
  date: string;
  weight: number;
  bmi: number;
  bodyFat: number;
  muscleMass: number;
  visceral: number;
  bmr: number;
}

export const getInbodyResults = (key: string): Promise<InbodyResultResponse[]> =>
  request<InbodyResultResponse[]>(`/health/${key}/inbody`);
```

---

## Phase 4: 前端页面 HYBRID 接入

### S5B-4a. AnnualBillPage.tsx — HYBRID 改造

1. `import { getAnnualBill, type AnnualBillResponse } from '../../api';`
2. 新增 state：`const [apiData, setApiData] = useState<AnnualBillResponse | null>(null);`
3. useEffect 调 `getAnnualBill(persona, selectedYear)` → catch 时 fallback
4. 渲染逻辑：`const cur = apiData ?? ANNUAL_DATA[persona]?.[yearIdx]`
5. **金额单位不变**：API 返回元，mock 也是元，`fmt` 函数（`¥${n.toLocaleString()}`）通用
6. **月度明细 MONTHLY_MOCK 保持 hardcoded**：API 不返回月度明细，月度分布仍走前端随机生成
7. **年份选择器**：尝试从 API 拿到数据后，如果只有一年数据，年份选择器只显示 API 返回的年份 + mock 的其他年份作为 fallback
8. **注意**：mock 有 2024+2023 两年，API 种子只有 2025 一年。建议 API 返回 2025，mock 保留 2024+2023。页面先试 API 的 `selectedYear`，catch 后 fallback 到 mock

**简化方案**：
```typescript
useEffect(() => {
  getAnnualBill(persona)
    .then(setApiData)
    .catch(() => {
      console.warn('[HYBRID fallback] AnnualBillPage using hardcoded values');
      setApiData(null);
    });
}, [persona]);
```

render 中合并：API 数据（如果有）作为首选年份数据，mock 数据作为其他年份 + fallback。

### S5B-4b. InbodyPage.tsx — HYBRID 改造

1. `import { getInbodyResults, type InbodyResultResponse } from '../../api';`
2. 新增 state：`const [apiResults, setApiResults] = useState<InbodyResult[] | null>(null);`
3. useEffect 调 `getInbodyResults(persona)`
4. 映射 API response 到 InbodyResult：字段名 1:1 对应（date/weight/bmi/bodyFat/muscleMass/visceral/bmr）
5. `const results = apiResults ?? MOCK_RESULTS[persona] ?? [];`
6. li_father API 返回空数组 → 触发空状态（与 mock 行为一致）
7. 保留 MOCK_RESULTS 作为 fallback

```typescript
useEffect(() => {
  getInbodyResults(persona)
    .then(data => {
      if (data.length > 0) {
        setApiResults(data.map(d => ({
          date: d.date,
          weight: d.weight,
          bmi: d.bmi,
          bodyFat: d.bodyFat,
          muscleMass: d.muscleMass,
          visceral: d.visceral,
          bmr: d.bmr,
        })));
      }
    })
    .catch(() => {
      console.warn('[HYBRID fallback] InbodyPage using hardcoded values');
    });
}, [persona]);
```

### S5B-4c. P11_IndicatorTrends.tsx — 医生代录指标功能

**需求来源**：苏州卫健委演示反馈——家庭医生帮不会自己操作的老人录入血压血糖。

**改动**：

1. 在页面顶部 tab 区域右侧添加"代录"按钮（替换或并列现有的日期显示）
2. 点击弹出底部抽屉表单：
   - 指标类型：自动跟随当前 tab（blood_pressure / blood_glucose）
   - 血压：SBP + DBP 输入框
   - 血糖：数值 + 检测类型（空腹/餐后2小时/睡前/随机）
   - 来源：固定 `"医生代录"`
   - 时间：默认当前时间，可修改
3. 提交调 `recordVital(personaKey, { metricType, value1, value2, unit, source: '医生代录', measuredAt })`
   - **import 来源**：从 `../../api` import `recordVital`（参保人端 api.ts，因端点在 `/health/` 前缀下，不在 `/doctor/`）
   - 或在 `frontend/doctor/api.ts` 中 re-export。推荐后者以保持 import 整洁
4. 提交成功后：
   - 关闭抽屉
   - 刷新 vitals 列表（重新触发 useEffect）
   - 显示简短 toast "录入成功"
5. 输入验证（复用参保人端规则）：
   - SBP: 60-260, DBP: 40-180
   - BG: 1-35 mmol/L
6. heart_rate tab 暂不支持代录（隐藏按钮）

**doctor/api.ts re-export**：
```typescript
// Re-export recordVital for doctor-side proxy recording
export { recordVital } from '../../api';
```

**注意**：后端零改动。`POST /health/{key}/vitals` 已存在，已触发 care gap 自动关闭 + 任务自动完成。

---

## 验证清单

### 编译验证
```bash
cd backend && mvn compile -pl shared-domain,backend -q
cd frontend && npx vite build --mode shanghai
```

### API Smoke Test
```bash
# 年度账单
curl -s --noproxy '*' http://127.0.0.1:8080/api/v1/health/li_father/annual-bill?year=2025 \
  -H "Authorization: Bearer test" | python3 -m json.tool

# 年度账单 — li_mother（有商保）
curl -s --noproxy '*' http://127.0.0.1:8080/api/v1/health/li_mother/annual-bill?year=2025 \
  -H "Authorization: Bearer test" | python3 -m json.tool

# InBody — li_main（2次检测）
curl -s --noproxy '*' http://127.0.0.1:8080/api/v1/health/li_main/inbody \
  -H "Authorization: Bearer test" | python3 -m json.tool

# InBody — li_father（空）
curl -s --noproxy '*' http://127.0.0.1:8080/api/v1/health/li_father/inbody \
  -H "Authorization: Bearer test" | python3 -m json.tool
# 预期：空数组 []

# 医生代录血压（复用现有端点）
curl -s --noproxy '*' http://127.0.0.1:8080/api/v1/health/li_father/vitals \
  -H "Authorization: Bearer test" -H "Content-Type: application/json" \
  -d '{"metricType":"blood_pressure","value1":158,"value2":95,"unit":"mmHg","source":"医生代录"}' \
  | python3 -m json.tool
```

### 功能验证（浏览器）
1. 参保人端 → 年度账单 → 选择不同年份 → 数据正确展示
2. 参保人端 → InBody 页 → li_main 显示 2 次检测对比
3. 参保人端 → InBody 页 → 切换到李大爷 → 空状态页面
4. 医生端 → 居民档案 → 指标趋势 → 血压 tab → 点"代录" → 录入 → 趋势图刷新
5. 医生端 → 指标趋势 → 血糖 tab → 代录 → 选空腹 → 录入成功
6. 后端停掉 → 年度账单/InBody fallback 到 mock → 医生代录按钮点击后报错但不白屏

### 预期结果
- `GET /health/li_father/annual-bill` 返回含 poolPaid/accountPaid/commercialPaid/cashPaid
- `GET /health/li_main/inbody` 返回 2 条检测记录
- `GET /health/li_father/inbody` 返回 `[]`
- `POST /health/li_father/vitals` source="医生代录" 正常写入
- 3 个前端页面用真实数据渲染
- 后端停掉时 fallback 正常

---

## 文件清单（预计 14-16 个文件）

| 操作 | 文件 |
|------|------|
| 新建 | `backend/src/main/resources/db/migration/V61__annual_bill_fields.sql` |
| 新建 | `backend/src/main/resources/db/migration/V62__inbody_results.sql` |
| 新建 | `shared-domain/src/main/java/com/.../health/InbodyResult.java` |
| 新建 | `shared-domain/src/main/java/com/.../health/InbodyResultRepository.java` |
| 修改 | `shared-domain/src/main/java/com/.../hgi/AnnualInsuranceStat.java` — +4 字段 |
| 修改 | `shared-domain/src/main/java/com/.../hgi/AnnualInsuranceStatRepository.java` — +findByPersonaKeyAndStatYear |
| 修改 | `backend/src/main/java/com/.../health/HealthService.java` — +getAnnualBill() +getInbodyResults() +注入 InbodyResultRepository |
| 修改 | `backend/src/main/java/com/.../health/HealthController.java` — +GET /annual-bill +GET /inbody |
| 修改 | `backend/src/main/resources/data.sql` — annual_insurance_stats 补 4 列值 + InBody 种子 |
| 修改 | `frontend/api.ts` — 新增 AnnualBillResponse/InbodyResultResponse 类型 + 函数 |
| 修改 | `frontend/doctor/api.ts` — re-export recordVital |
| 修改 | `frontend/components/subpages/AnnualBillPage.tsx` — HYBRID |
| 修改 | `frontend/components/subpages/InbodyPage.tsx` — HYBRID |
| 修改 | `frontend/doctor/pages/P11_IndicatorTrends.tsx` — 代录表单 |

---

## 风险提示

1. **data.sql 级联风险**（高风险）：修改现有 annual_insurance_stats INSERT 语句加列时，任何语法错误后续行全丢。必须 curl 验证。
2. **年度账单金额单位**：mock 用元，API 也必须返回元。不要用 formatYuan（那是"分→元"转换函数）。
3. **InBody 独立表 vs vital_measurements**：InBody 用独立表 `inbody_results`，不走 `vital_measurements`。这是刻意设计——一次检测产生一行完整记录，而非 6 行零散 vital。
4. **年度账单年份不匹配**：种子是 2025 年，mock 是 2024+2023。前端需处理：API 返回的年份可能不在 mock 的年份列表中。
5. **医生代录跨端 import**：P11 需要调 `/health/{key}/vitals`，这个端点属于参保人 api.ts 的 `request()` base URL。在 doctor/api.ts 中 re-export 或用绝对路径调。推荐 re-export。
6. **P11 代录后 care gap 关闭**：医生帮患者录入血压后，后端会自动关闭对应 care gap + 完成任务。这是预期行为，但医生端 UI 不会实时反映（需要刷新任务列表）。

---

## 定位声明

- **年度账单**：HYBRID 接口化。真实数据源 = 医保结算系统 + 中银保信商保接口（未来）
- **InBody**：HYBRID 接口化。真实数据源 = InBody 设备网关（未来）
- **医生代录**：真实功能。复用现有 `POST /health/{key}/vitals`，苏州卫健委演示需求

与 S1–S5A 保持一致的 HYBRID 过渡策略。
