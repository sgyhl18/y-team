# S16c-2: 调度分配逻辑 + 异常收紧

> **日期**: 2026-04-10 | **修订**: v1（从 S16c 拆出的高风险项）
> **类型**: Codex 独立执行（需人工 review）
> **评分**: 6/10（FollowupScheduler 是业务分配逻辑修正，不是简单去硬编码）
> **前置**: **S16c-1 已完成**（AuthService 已动态化，低风险 Service 已清理）
> **目标**: 消灭最后 2 处硬编码——FollowupScheduler 按签约医生分配 + CrossEndService 异常收紧

---

## 为什么拆出来单独做

这 2 处不是"把 `doc_main` 替换为变量"的机械操作，而是**行为语义变化**：

| 位置 | 原来行为 | 改后行为 | 为什么风险高 |
|---|---|---|---|
| `FollowupScheduler:45` | 所有自动生成的任务分给 `doc_main` | 按患者签约医生动态分配 | 需要签约关系查询链路，Scheduler 是后台 cron |
| `CrossEndService:142` | patientKey 找不到时静默用 `li_main` | 直接抛异常 | 从"脏但能跑"变成"明确失败"，前端需要处理错误 |

---

## 执行计划

### Step 1: FollowupScheduler — 按签约医生分配

**文件**: `backend/.../followup/FollowupScheduler.java`

#### 1.1 新增 Repository 方法

**文件**: `backend/.../admin/DoctorProfileRepository.java`

```java
Optional<DoctorProfile> findByName(String name);
```

> **⚠️ 风险点**：`findByName` 可能不唯一（两个医生同名）。
> 当前种子数据只有 1 个医生（张建国），暂无此风险。
> 但后续多医生时需改为 `findFirstByName` 或通过更精确的关联查询。

#### 1.2 注入依赖

```java
private final DoctorProfileRepository doctorProfileRepo;
private final HealthProfileRepository healthProfileRepo;
```

#### 1.3 替换硬编码

```java
// 原（line 45）
task.setDoctorKey("doc_main");

// 改为
String assignedDoctorKey = resolveDoctor(patientKey);
task.setDoctorKey(assignedDoctorKey);
```

#### 1.4 新增 helper

```java
/**
 * 按签约关系查找患者的责任医生。
 * 链路：health_profiles.doctorName → doctor_profiles.name → doctorKey
 * 找不到时 fallback 到 "doc_main"（Scheduler 不能因单个患者查不到而中断整批）
 */
private String resolveDoctor(String patientKey) {
    return healthProfileRepo.findByPersonaKey(patientKey)
        .map(HealthProfile::getDoctorName)
        .filter(name -> name != null && !name.isBlank())
        .flatMap(doctorProfileRepo::findByName)
        .map(DoctorProfile::getDoctorKey)
        .orElseGet(() -> {
            log.warn("[Scheduler] 患者 {} 无签约医生，fallback 到 doc_main", patientKey);
            return "doc_main";
        });
}
```

> **关键设计**：
> - fallback 保留 `"doc_main"` + log.warn（不抛异常）
> - Scheduler 是后台 cron，不能因一个患者而中断整批任务生成
> - warn 日志可以帮助发现缺失签约关系的患者

#### 1.5 做前确认

执行前需确认：
- [ ] `HealthProfile` 实体有 `doctorName` 字段（getter: `getDoctorName()`）
- [ ] 种子数据中 `health_profiles.doctor_name` 有值
- [ ] `DoctorProfile` 种子中 `name` 与 `health_profiles.doctor_name` 一致

如果 `doctorName` 字段不存在或为空，本步降级为：只改 log.warn，保留 `"doc_main"`：

```java
// 降级方案
task.setDoctorKey("doc_main");
log.info("[Scheduler] 任务分配给默认医生 doc_main（签约关系查询待接入）");
```

---

### Step 2: CrossEndService — patientKey fallback 收紧

**文件**: `backend/.../crossend/CrossEndService.java`

```java
// 原（line 142）
patientKey = (t != null) ? t.getPatientKey() : "li_main";

// 改为（log.warn + 明确错误码，不只是裸 throw）
if (t == null) {
    log.warn("dispatchMetricUpload: 任务 {} 不存在且请求未提供 patientKey", taskId);
    throw new IllegalArgumentException("无法确定 patientKey：请在请求中提供 patientKey 或确保任务 " + taskId + " 存在");
}
patientKey = t.getPatientKey();
if (patientKey == null || patientKey.isBlank()) {
    log.warn("dispatchMetricUpload: 任务 {} 的 patientKey 为空", taskId);
    throw new IllegalArgumentException("任务 " + taskId + " 的 patientKey 为空");
}
```

> **改进点**（采纳芹芹建议）：
> - 用 `IllegalArgumentException`（400）而非 `IllegalStateException`（500）——这是调用方参数问题
> - 先打 log.warn 再抛异常——便于排查
> - 同时检查 task 存在但 patientKey 为空的情况

---

## 验证

```bash
# 1. 编译
cd /Users/qq.huang/COPY-practice && mvn compile -pl shared-domain,backend -q

# 2. 启动 H2
mvn spring-boot:run -pl backend -Dspring-boot.run.profiles=h2 &
sleep 8

# 3. 验证 Scheduler 分配（种子中有 followup_rules + chronic_diseases）
# 手动触发：调用 /actuator 或等自动执行，查看日志
# 如果无法直接触发，检查 followup_tasks 表中新记录的 doctor_key 是否正确
TOKEN=$(curl -s http://localhost:8080/api/v1/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"phone":"13700137000","password":"doctor123"}' | python3 -c "import sys,json; print(json.load(sys.stdin)['data']['accessToken'])")

curl -s http://localhost:8080/api/v1/doctor/tasks/stats \
  -H "Authorization: Bearer $TOKEN" | python3 -c "
import sys,json; d=json.load(sys.stdin)['data']
print('total:', d.get('total'), 'completed:', d.get('completed'))
"

# 4. 验证 CrossEndService 异常收紧（故意传错 taskId）
curl -s -X POST http://localhost:8080/api/v1/doctor/crossend/tasks/99999/dispatch-upload \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"metricType":"blood_pressure"}' | python3 -c "
import sys,json; d=json.load(sys.stdin); print('code:', d.get('code'), 'msg:', d.get('message','')[:50])
"
# 预期：400 错误，不再静默用 li_main

# 5. 全端回归
cd /Users/qq.huang/COPY-practice/frontend && npx vite build --mode shanghai
```

---

## 文件改动清单

| # | 文件 | 改动 | 风险 |
|---|---|---|---|
| 1 | `DoctorProfileRepository.java` | 加 `findByName` | 低 |
| 2 | `followup/FollowupScheduler.java` | 注入 2 Repo + resolveDoctor + 替换硬编码 | **中-高** |
| 3 | `crossend/CrossEndService.java:142` | fallback → log.warn + throw | 中 |

---

## 不做

- 签约关系独立表（当前通过 health_profiles.doctorName → doctor_profiles.name 间接关联，足够用）
- `findByName` 改为精确的 doctorKey 关联（等有真正的 patient-doctor assignment 表再做）
- 前端对 CrossEndService 400 错误的 UI 处理（前端目前用 .catch fallback，不会白屏）
