# S51-W3-5 · M-15 预约任务子类型 + M-26 服务签到 QR Token

> **决策依据**: `brainstorm-decisions.md` 第四部分 M-15 + M-26
> **规则文档**: `frontend/rules/07-pathway-tasks.md`（PathwayCode / taskType 枚举）
> **执行人**: Codex
> **范围**: 后端 3 处 + 前端 2 处

> ⚠️ **Codex 执行前必须先阅读**：
> - `07-pathway-tasks.md` — PathwayCode / taskType 枚举完整列表，确认 APPOINTMENT 是否已存在，不得自行添加不在文档中的枚举值

> ⚠️ **M-26 设计红线**：兜底路径是图片/手工上传进入**人工审核队列**，**禁止 OCR 自动入库**。FDA 对 OCR 作为医疗设备软件有 510(k) 要求；误判会导致错误治疗决策。此条是被明确修正的原始错误，不得回退。

---

## 1. 大白话背景

**M-15 现状问题**：健康路径任务中缺少"预约"子类型——预约体检、预约复诊都被归入通用 task，没有来源字段（是用户自约还是医生代约还是系统推荐），前端也无法针对预约类任务显示专用操作。

**M-15 修复目标**：`pathway_tasks` 表增加 `source_type` 字段（self | doctor_proxy | system_recommend），任务 type `APPOINTMENT` 如已存在则复用，如不存在则按 `07-pathway-tasks.md` 的允许值添加。前端预约类任务显示来源标签。

**M-26 现状问题**：服务签到只有"手动确认"按钮，没有物理签到凭证——照护师可以不到场就点完成，无法防止打卡造假。

**M-26 修复目标**：管理端/服务端生成 QR token（有效期 1 小时），照护师到现场扫码完成签到。扫码失败的兜底是上传现场照片，照片进入人工审核队列（不自动入库）。

---

## 2. 后端改动

### 2.1 预约任务子类型（M-15）

**Flyway Migration（版本号连续递增）**：

```sql
-- 为 pathway_tasks 增加 source_type 字段
ALTER TABLE pathway_tasks
  ADD COLUMN source_type VARCHAR(30) NULL
  COMMENT 'APPOINTMENT 类任务的来源: self | doctor_proxy | system_recommend';
```

**服务层扩展**：

```java
// PathwayTaskService.java — 创建预约任务时传入 source_type
public PathwayTask createAppointmentTask(
    String personaKey,
    String taskCode,
    String scheduledAt,
    String sourceType   // "self" | "doctor_proxy" | "system_recommend"
) {
    // Codex: taskCode 必须是 07-pathway-tasks.md 中允许的值
    // APPOINTMENT 是否已存在请先 grep 代码库和规则文档
    PathwayTask task = new PathwayTask();
    task.setPersonaKey(personaKey);
    task.setTaskType("APPOINTMENT");   // 读 07-pathway-tasks.md 确认实际字段名和枚举值
    task.setSourceType(sourceType);
    task.setScheduledAt(LocalDateTime.parse(scheduledAt));
    return taskRepository.save(task);
}
```

**预约任务 API 端点**：

```java
// GET /health/{personaKey}/disease-pathway 已有 milestones + steps 列表
// 在 HealthService.toDiseasePathway() 中补充 sourceType 字段输出
stepDto.put("sourceType", step.getSourceType());  // 可为 null
```

### 2.2 QR Token 签到（M-26）

**Flyway Migration（版本号连续递增）**：

```sql
-- QR token 表
CREATE TABLE service_checkin_tokens (
    id          VARCHAR(36) PRIMARY KEY,
    visit_id    VARCHAR(36) NOT NULL,
    token       VARCHAR(64) NOT NULL UNIQUE,
    created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    expires_at  DATETIME NOT NULL,           -- = created_at + 1 小时
    used_at     DATETIME NULL,              -- NULL = 未使用；有值 = 已签到
    INDEX idx_checkin_tokens_visit (visit_id),
    INDEX idx_checkin_tokens_token (token)
);

-- 手工上传审核队列
CREATE TABLE service_checkin_reviews (
    id          VARCHAR(36) PRIMARY KEY,
    visit_id    VARCHAR(36) NOT NULL,
    caregiver_id VARCHAR(36) NOT NULL,
    photo_url   VARCHAR(500) NOT NULL,
    status      VARCHAR(20) NOT NULL DEFAULT 'PENDING_REVIEW',
                -- 'PENDING_REVIEW' | 'APPROVED' | 'REJECTED'
    submitted_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    reviewed_at DATETIME NULL,
    reviewer_id VARCHAR(36) NULL,
    INDEX idx_checkin_reviews_visit (visit_id),
    INDEX idx_checkin_reviews_status (status)
);
```

**生成 QR Token**：

```java
// POST /admin/visits/{visitId}/checkin-token
// 由管理端或服务端在服务开始前生成
@PostMapping("/admin/visits/{visitId}/checkin-token")
public ApiResponse<Map<String, String>> generateCheckinToken(@PathVariable String visitId) {
    // 仅 ASSIGNED 或 READY_TO_SERVICE 状态可生成 token
    // 已完成 / 已取消 / 已签到的服务单不得再生成（防止事后伪造）
    VisitRecord visit = visitRecordRepository.findById(visitId).orElseThrow();
    if (!Set.of("ASSIGNED", "READY_TO_SERVICE").contains(visit.getStatus())) {
        throw new ValidationException(
            "服务单状态（" + visit.getStatus() + "）不允许生成签到码，仅限 ASSIGNED / READY_TO_SERVICE"
        );
    }

    // 一个 visitId 最多 1 个有效 token（旧 token 自动失效）
    tokenRepository.invalidateExistingTokens(visitId);

    String token = UUID.randomUUID().toString().replace("-", "");
    LocalDateTime now = LocalDateTime.now();

    serviceCheckinTokenRepository.save(ServiceCheckinToken.builder()
        .id(UUID.randomUUID().toString())
        .visitId(visitId)
        .token(token)
        .createdAt(now)
        .expiresAt(now.plusHours(1))
        .build()
    );

    return ApiResponse.ok(Map.of("token", token, "expiresAt", now.plusHours(1).toString()));
}
```

**照护师扫码签到**：

```java
// POST /caregiver/visits/{visitId}/checkin-qr
// body: { "token": "..." }
@PostMapping("/caregiver/visits/{visitId}/checkin-qr")
public ApiResponse<Void> checkinWithQr(
    @PathVariable String visitId,
    @RequestBody @Valid QrCheckinRequest req,
    HttpServletRequest httpReq
) {
    String caregiverId = jwtUtils.extractUserId(httpReq);

    ServiceCheckinToken token = tokenRepository.findByToken(req.getToken())
        .orElseThrow(() -> new ValidationException("无效的签到码"));

    // 校验：token 属于该 visitId
    if (!token.getVisitId().equals(visitId)) {
        throw new ValidationException("签到码与服务单不匹配");
    }

    // 校验：token 未过期
    if (token.getExpiresAt().isBefore(LocalDateTime.now())) {
        throw new ValidationException("签到码已过期（有效期 1 小时）");
    }

    // 校验：token 一次性使用，使用后即永久失效（不存在"24小时后可再用"的窗口）
    if (token.getUsedAt() != null) {
        throw new ValidationException("签到码已使用，一次性有效不可重用");
    }

    // 标记 token 已使用
    token.setUsedAt(LocalDateTime.now());
    tokenRepository.save(token);

    // 更新 visit_record 为已签到
    visitRecordRepository.markCheckedIn(visitId, caregiverId, LocalDateTime.now());

    return ApiResponse.ok(null);
}
```

**照片上传（兜底路径 — 进入人工审核，不自动入库）**：

```java
// POST /caregiver/visits/{visitId}/checkin-photo
// 接收 multipart/form-data 照片，存入对象存储，进入人工审核队列
@PostMapping("/caregiver/visits/{visitId}/checkin-photo")
public ApiResponse<Void> submitCheckinPhoto(
    @PathVariable String visitId,
    @RequestParam("photo") MultipartFile photo,
    HttpServletRequest httpReq
) {
    String caregiverId = jwtUtils.extractUserId(httpReq);

    // 上传到对象存储（Codex 使用现有 FileStorageService）
    String photoUrl = fileStorageService.upload(photo, "checkin/" + visitId);

    // 进入人工审核队列（不自动确认签到）
    checkinReviewRepository.save(ServiceCheckinReview.builder()
        .id(UUID.randomUUID().toString())
        .visitId(visitId)
        .caregiverId(caregiverId)
        .photoUrl(photoUrl)
        .status("PENDING_REVIEW")
        .submittedAt(LocalDateTime.now())
        .build()
    );

    return ApiResponse.ok(null);
    // 注意：此时 visit_record 状态未改变，等人工审核通过后再标记签到
}
```

**管理端审核接口**：

```java
// PATCH /admin/checkin-reviews/{reviewId}
// body: { "status": "APPROVED" | "REJECTED", "reviewNote": "..." }
@PatchMapping("/admin/checkin-reviews/{reviewId}")
public ApiResponse<Void> reviewCheckin(
    @PathVariable String reviewId,
    @RequestBody ReviewDecisionRequest req,
    HttpServletRequest httpReq
) {
    String reviewerId = jwtUtils.extractUserId(httpReq);
    ServiceCheckinReview review = checkinReviewRepository.findById(reviewId).orElseThrow();
    review.setStatus(req.getStatus());
    review.setReviewedAt(LocalDateTime.now());
    review.setReviewerId(reviewerId);
    checkinReviewRepository.save(review);

    if ("APPROVED".equals(req.getStatus())) {
        // 审核通过 → 标记签到，同时记录签到方式和审核溯源
        // checkin_method = PHOTO_REVIEW（区别于 QR_SCAN，用于 KPI 统计和抗骗审计）
        // checkin_review_id = reviewId（反查照片和审核记录）
        visitRecordRepository.markCheckedIn(
            review.getVisitId(),
            review.getCaregiverId(),
            LocalDateTime.now(),
            "PHOTO_REVIEW",  // checkin_method
            reviewId         // checkin_review_id
        );
    }
    return ApiResponse.ok(null);
}
```

---

## 3. 前端改动

### 3.1 照护师端签到 UI（M-26）

在服务详情页增加签到模块：

```tsx
const [checkinMode, setCheckinMode] = useState<'idle' | 'qr' | 'photo'>('idle');
const [qrInput, setQrInput] = useState('');
const [submitState, setSubmitState] = useState<'idle' | 'submitting' | 'done'>('idle');

{/* 签到入口 */}
<div className="p-3 bg-white/5 rounded-xl mt-3">
  <p className="text-xs font-black text-white mb-2">服务签到</p>
  <div className="flex gap-2">
    <button
      onClick={() => setCheckinMode('qr')}
      className="flex-1 py-2 bg-blue-500/20 text-blue-300 text-xs rounded-lg font-bold"
    >
      扫码签到
    </button>
    <button
      onClick={() => setCheckinMode('photo')}
      className="flex-1 py-2 bg-slate-500/20 text-slate-300 text-xs rounded-lg"
    >
      上传照片（无法扫码时）
    </button>
  </div>

  {/* 扫码输入（移动端实际为调用摄像头扫描 QR，此处用输入框模拟） */}
  {checkinMode === 'qr' && (
    <div className="mt-2">
      <input
        type="text"
        placeholder="输入或扫描签到码"
        value={qrInput}
        onChange={e => setQrInput(e.target.value)}
        className="w-full text-xs bg-white/5 text-white rounded-lg px-3 py-2 border border-white/10"
      />
      <button
        onClick={async () => {
          setSubmitState('submitting');
          try {
            await checkinWithQr(visitId, qrInput);
            setSubmitState('done');
          } catch (e: any) {
            alert(e.message ?? '签到失败');
            setSubmitState('idle');
          }
        }}
        disabled={!qrInput || submitState !== 'idle'}
        className="mt-2 w-full py-2 bg-blue-500 text-white font-bold text-xs rounded-lg disabled:opacity-40"
      >
        {submitState === 'submitting' ? '签到中...' : submitState === 'done' ? '签到成功 ✓' : '确认签到'}
      </button>
    </div>
  )}

  {/* 照片上传（兜底路径） */}
  {checkinMode === 'photo' && (
    <div className="mt-2 p-2 bg-amber-500/10 border border-amber-500/20 rounded-lg">
      <p className="text-[9px] text-amber-300 font-bold mb-1">
        ⚠️ 照片将进入人工审核，确认后才完成签到
      </p>
      <input
        type="file"
        accept="image/*"
        capture="environment"
        onChange={e => e.target.files?.[0] && submitCheckinPhoto(visitId, e.target.files[0])}
        className="text-[10px] text-slate-300 w-full"
      />
    </div>
  )}
</div>
```

### 3.2 预约任务来源标签（M-15）

在健康路径任务卡片中，APPOINTMENT 类任务显示来源标签：

```tsx
const SOURCE_LABELS: Record<string, string> = {
  self:             '用户自约',
  doctor_proxy:     '医生代约',
  system_recommend: '系统推荐',
};

{task.taskType === 'APPOINTMENT' && task.sourceType && (
  <span className="text-[7px] bg-purple-500/20 text-purple-300 px-1.5 py-0.5 rounded font-bold ml-1">
    {SOURCE_LABELS[task.sourceType] ?? task.sourceType}
  </span>
)}
```

---

## 4. api.ts 扩展

```typescript
// M-26 QR 签到
export const checkinWithQr = (visitId: string, token: string): Promise<void> =>
  request<void>(`/caregiver/visits/${visitId}/checkin-qr`, {
    method: 'POST',
    body: JSON.stringify({ token }),
  });

export const submitCheckinPhoto = (visitId: string, photo: File): Promise<void> => {
  const form = new FormData();
  form.append('photo', photo);
  return request<void>(`/caregiver/visits/${visitId}/checkin-photo`, {
    method: 'POST',
    body: form,
    // 注意：使用 FormData 时不设 Content-Type，让浏览器自动设置 boundary
  });
};

// M-15 预约任务（pathway task 已有接口，仅增加 sourceType 字段到 DiseasePathwayMilestoneStep）
// 在现有 DiseasePathwayMilestoneStep 接口补充
export interface DiseasePathwayMilestoneStep {
  // ... 现有字段 ...
  sourceType?: 'self' | 'doctor_proxy' | 'system_recommend' | null;  // M-15 新增
}
```

---

## 5. 验收

- [ ] `service_checkin_tokens` 和 `service_checkin_reviews` 表存在
- [ ] token 有效期为 1 小时；token **一次性使用**，使用后即永久失效（再次使用返回 400）
- [ ] token 生成接口：非 `ASSIGNED / READY_TO_SERVICE` 状态返回 400（已完成/已取消/已签到的服务单不得生成）
- [ ] 二维码扫码签到成功后，`visit_records` 签到状态更新
- [ ] 照片上传进入 `service_checkin_reviews`（status=PENDING_REVIEW），**不自动更新** `visit_records` 签到状态
- [ ] 管理端审核通过（APPROVED）后，`visit_records` 才更新签到状态，且 `checkin_method = PHOTO_REVIEW`、`checkin_review_id` 同步写入
- [ ] 照片上传 UI 显示"照片将进入人工审核"说明（不让照护师误以为立即完成）
- [ ] `pathway_tasks.source_type` 列存在
- [ ] APPOINTMENT 类任务卡片显示来源标签（用户自约/医生代约/系统推荐）
- [ ] APPOINTMENT taskType 值与 `07-pathway-tasks.md` 枚举一致

## 6. 工作量: 5h
