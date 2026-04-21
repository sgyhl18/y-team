# S7B: P14 批量推送向导 → HYBRID

> **前置依赖**：S7A 完成后执行。S7A 提供了 data.sql 团队种子 + GET /doctor/team 端点。

## Context

S7A 完成后，医生端仅剩 P14 BatchBlue 一页 MOCK_ONLY。
S7B 目标：**P14 BatchBlue MOCK_ONLY → HYBRID**，医生端 MOCK 清零。

| 页面 | 功能 | 难度 | 策略 |
|---|---|---|---|
| P14 BatchBlue | 批量通知推送向导（5步：人群→规则→居民→渠道→发送） | 高 | Step 1/3/5 接 API，Step 2/4 保持前端配置 |

完成后 MOCK_ONLY: 4 → 3（仅剩 3 管理端页面），**医生端 23 页全部 HYBRID 化**。

### HYBRID 接入范围（严格限定）

| Step | 内容 | HYBRID | 说明 |
|---|---|---|---|
| Step 1 人群选择 | 人群标签 + 各标签人数 | **接 API** | GET /doctor/residents → 前端按 populationCategory 计数 |
| Step 2 规则选择 | 28条规则 + 模板 | **保持前端** | 纯配置数据，745行 RULES 数组不动 |
| Step 3 居民筛选 | 按标签过滤居民列表 | **接 API** | 同 Step 1 数据源，前端过滤 |
| Step 4 渠道选择 | APP/WX/SMS | **保持前端** | 纯 UI 选项 |
| Step 5 发送 | 批量推送 | **接 API** | POST /doctor/batch-notify 创建 followup_tasks |

---

## 架构约束

1. **HYBRID 模式不变**：try API → catch console.warn('[HYBRID fallback] ...') → 保留原 hardcoded 数据
2. **不删任何 mock 数据**：ALL_RESIDENTS (15人) + POP_TAGS + RULES (28条) 全部保留
3. **零新表**：批量推送 = 批量创建 followup_tasks（push_to_patient=true），复用现有表
4. **populationCategory → TagCode 映射是过渡方案**：标注 `// TRANSITIONAL: 后端应返回 tagCodes[]`

---

## Phase 1: 后端 — POST /doctor/batch-notify

### S7B-1a. DoctorService 新增批量推送方法

**修改**：`backend/src/main/java/com/hgi/healtharchive/domain/followup/DoctorService.java`

> 批量推送本质上是按选定居民创建多条 followup_tasks（push_to_patient=true）。
> demo 阶段不做真实短信/微信发送，只创建任务记录。

新增方法：

```java
/** P14: 批量创建推送通知任务 */
public Map<String, Object> batchNotify(String doctorKey, Map<String, Object> request) {
    @SuppressWarnings("unchecked")
    List<String> residentKeys = (List<String>) request.getOrDefault("residentKeys", List.of());
    String ruleId = (String) request.getOrDefault("ruleId", "");
    String ruleName = (String) request.getOrDefault("ruleName", "");
    String channel = (String) request.getOrDefault("channel", "APP");
    String templateContent = (String) request.getOrDefault("templateContent", "");
    
    int created = 0;
    for (String key : residentKeys) {
        FollowupTask task = new FollowupTask();
        task.setDoctorKey(doctorKey);
        task.setPatientKey(key);
        task.setTaskType("蓝");            // 批量蓝推送
        task.setDiseaseName(ruleName);
        task.setTemplateName(ruleId + " " + ruleName);
        task.setReason("批量推送 [" + channel + "] " + templateContent.substring(0, Math.min(100, templateContent.length())));
        task.setPushToPatient(true);
        task.setStatus("pending");
        task.setVisitType("push");          // push 类型
        task.setTriggerSource("batch_blue");
        task.setDueDate(LocalDate.now().plusDays(7));
        task.setCreatedAt(LocalDateTime.now());
        followupTaskRepository.save(task);
        created++;
    }
    
    Map<String, Object> result = new LinkedHashMap<>();
    result.put("created", created);
    result.put("channel", channel);
    result.put("ruleId", ruleId);
    return result;
}
```

### S7B-1b. DoctorController 新增端点

**修改**：`backend/src/main/java/com/hgi/healtharchive/domain/followup/DoctorController.java`

新增：

```java
@PostMapping("/batch-notify")
public ApiResponse<Map<String, Object>> batchNotify(
        @RequestBody Map<String, Object> request,
        Authentication auth) {
    return ApiResponse.ok(doctorService.batchNotify(doctorKey(auth), request));
}
```

---

## Phase 2: 前端 API 层

### S7B-2a. `frontend/doctor/api.ts` 新增批量推送 + 居民列表 API

```typescript
// === P14 批量推送 ===
export interface BatchNotifyRequest {
  residentKeys: string[];
  ruleId: string;
  ruleName: string;
  channel: string;       // APP / SMS / WX
  templateContent: string;
}

export interface BatchNotifyResult {
  created: number;
  channel: string;
  ruleId: string;
}

export const postBatchNotify = (request: BatchNotifyRequest): Promise<BatchNotifyResult> =>
  req<BatchNotifyResult>('/doctor/batch-notify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(request),
  });

// === P14 居民列表 ===
// 先检查 doctor/api.ts 是否已有 getDoctorResidents
// 如已存在则不重复定义；如不存在则新增：
export interface ResidentSummary {
  personaKey: string;
  name: string;
  age: number;
  gender: string;
  populationCategory: string;
  riskColor: string;    // 红/黄/蓝
}

export const getDoctorResidents = (): Promise<ResidentSummary[]> =>
  req<ResidentSummary[]>('/doctor/residents');
```

---

## Phase 3: P14_BatchBlue.tsx — HYBRID 改造

### S7B-3a. Import + State

```typescript
import { getDoctorResidents, postBatchNotify, type ResidentSummary } from '../api';
```

新增 state：

```typescript
const [apiResidents, setApiResidents] = useState<ResidentSummary[] | null>(null);
```

新增 useEffect：

```typescript
useEffect(() => {
  getDoctorResidents()
    .then(data => {
      if (data.length > 0) setApiResidents(data);
    })
    .catch(() => {
      console.warn('[HYBRID fallback] P14 BatchBlue using hardcoded residents');
    });
}, []);
```

### S7B-3b. populationCategory → TagCode 映射

```typescript
// TRANSITIONAL: 后端应返回 tagCodes[] 而非中文 populationCategory
// 当前映射基于 data.sql 中 V36 种子的 populationCategory 值
// 如果后端文案变更，此映射需同步更新
function categoryToTags(cat: string): TagCode[] {
  if (!cat) return ['GEN'];
  const tags: TagCode[] = [];
  if (cat.includes('高血压')) tags.push('HTN');
  if (cat.includes('糖尿病')) tags.push('DM2');
  if (cat.includes('慢阻肺')) tags.push('COPD');
  if (cat.includes('精神')) tags.push('SMI');
  if (cat.includes('结核')) tags.push('TB');
  if (cat.includes('孕产')) tags.push('MAT');
  if (cat.includes('儿童') || cat.includes('0-6')) tags.push('CHD06');
  if (cat.includes('残疾')) tags.push('DIS');
  if (cat.includes('长护')) tags.push('ELD65');
  // 65岁以上但无特定疾病标签 → ELD65
  // "风险" 开头但无具体疾病 → 保持已匹配的 tags
  if (tags.length === 0) return ['GEN'];
  return tags;
}
```

### S7B-3c. API 居民 → 组件 Resident 格式

```typescript
const displayResidents: Resident[] = apiResidents
  ? apiResidents.map(r => ({
      id: r.personaKey,
      name: r.name,
      age: r.age ?? 0,
      gender: (r.gender === '男' ? '男' : '女') as '男' | '女',
      tags: categoryToTags(r.populationCategory),
      lastFollowup: '',  // API 暂无此字段
      risk: (r.riskColor === '红' ? '高' : r.riskColor === '黄' ? '中' : '低') as '高' | '中' | '低',
      phone: '',  // API 不返回脱敏手机号
    }))
  : ALL_RESIDENTS;
```

### S7B-3d. Step 1 人群标签人数动态化

```typescript
const dynamicPopTags: PopTag[] = POP_TAGS.map(tag => ({
  ...tag,
  count: apiResidents
    ? displayResidents.filter(r => r.tags.includes(tag.code)).length
    : tag.count,
}));
```

将 Step1 组件的 `POP_TAGS` 改为 `dynamicPopTags`。

### S7B-3e. Step 3 居民列表改用 displayResidents

将 Step3 中对 `ALL_RESIDENTS` 的引用改为 `displayResidents`。

### S7B-3f. Step 5 发送调用真实 API

替换原来的 `setTimeout(1800)` 模拟发送：

```typescript
const handleSend = async () => {
  setSending(true);
  try {
    const result = await postBatchNotify({
      residentKeys: finalList.map(r => r.id),
      ruleId: selectedRule?.id ?? '',
      ruleName: selectedRule?.name ?? '',
      channel: selectedChannels[0] ?? 'APP',
      templateContent: selectedRule?.templatePreview ?? '',
    });
    console.log('[HYBRID] Batch notify created:', result.created);
  } catch (e) {
    console.warn('[HYBRID fallback] P14 BatchBlue send simulated');
  }
  // 无论成功失败都显示"发送成功"UI（demo 体验优先）
  setTimeout(() => {
    setSending(false);
    setStep(5);
  }, 1800);
};
```

### S7B-3g. 不改动的部分

- **28条 RULES + templatePreview**：前端配置数据，不动
- **Step 2 规则选择逻辑**：人群→规则过滤保留前端
- **Step 4 渠道选择**：APP/WX/SMS 纯 UI
- **PrivacyLevel / TriggerType / GROUP_NAMES**：配置常量，不动
- **HighlightedTemplate / PrivacyBadge / Stepper**：UI 组件，不动

---

## 验证清单

### 编译验证
```bash
cd /Users/qq.huang/COPY-practice && mvn compile -pl shared-domain,backend -q
cd frontend && npx vite build --mode shanghai
```

### API Smoke Test
```bash
# P14 居民列表（复用已有端点）
curl -s --noproxy '*' http://127.0.0.1:8080/api/v1/doctor/residents \
  -H "Authorization: Bearer test" | python3 -m json.tool | head -30
# 预期：返回居民列表含 populationCategory 字段

# P14 批量推送（模拟发送 2 人）
curl -s --noproxy '*' http://127.0.0.1:8080/api/v1/doctor/batch-notify \
  -H "Authorization: Bearer test" \
  -H "Content-Type: application/json" \
  -d '{"residentKeys":["li_father","li_mother"],"ruleId":"C1","ruleName":"高血压季度随访提醒","channel":"APP","templateContent":"测试推送内容"}' \
  | python3 -m json.tool
# 预期：{"created": 2, "channel": "APP", "ruleId": "C1"}

# 确认批量推送创建了 followup_tasks（通过 P21 notifications 查看）
curl -s --noproxy '*' http://127.0.0.1:8080/api/v1/doctor/notifications \
  -H "Authorization: Bearer test" | python3 -m json.tool
# 预期：列表中新增 trigger_source 含 "batch_blue" 的记录
```

### 功能验证（浏览器）
1. 医生端 → P14 批量推送 → Step 1 人群标签人数来自真实居民（如有真实居民数据）
2. Step 2 规则选择正常工作（前端逻辑不变）
3. Step 3 居民列表来自 API（如有真实居民数据）
4. Step 4 渠道选择正常（前端不变）
5. Step 5 点击发送 → 调用 API → 显示发送成功
6. 后端停掉 → fallback 到 mock 的 15 个居民 + 模拟发送 → 不白屏

---

## 文件清单（预计 4 个文件）

| 操作 | 文件 |
|------|------|
| 修改 | `backend/src/main/java/com/.../followup/DoctorService.java` — +batchNotify() |
| 修改 | `backend/src/main/java/com/.../followup/DoctorController.java` — +POST /batch-notify |
| 修改 | `frontend/doctor/api.ts` — +BatchNotifyRequest/Result + ResidentSummary 类型 + 2 函数 |
| 修改 | `frontend/doctor/pages/P14_BatchBlue.tsx` — HYBRID（Step 1/3/5） |

---

## 风险提示

1. **populationCategory → TagCode 映射不完全**（中风险）：data.sql 中的 populationCategory 值可能与 `categoryToTags()` 不完全匹配。未匹配的居民回退到 'GEN'（全人群）。标注为 `// TRANSITIONAL`，后续后端应直接返回 `tagCodes[]`。
2. **GET /doctor/residents 可能返回空**（低风险）：如无 teamName 匹配或居民数为 0，fallback 到 mock 15 人。
3. **批量推送为 demo 级别**（预期内）：不做真实短信/微信发送，只创建 followup_tasks。发送成功 UI 始终显示——demo 合理妥协。
4. **P14 745 行代码改动面大**（中风险）：只改 Step 1/3/5 的数据源 + handleSend，不碰 Step 2/4/UI 组件/配置常量。Codex 执行时需注意不要误改规则过滤逻辑。
5. **postBatchNotify 需要 POST + body**（低风险）：确认 doctor/api.ts 的 `req()` 支持 POST 方法。检查现有 `req()` 函数签名——如果只支持 GET，需要扩展或用 fetch 直接调用。

---

## 定位声明

- **P14 批量推送**：HYBRID 功能接入。Step 1/3 居民列表来自 API + 前端标签映射，Step 5 发送创建 followup_tasks，Step 2/4 保持前端配置数据。

完成后**医生端 23 页全部 HYBRID 化**。
