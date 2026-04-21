# S50-L3-3 · D-11 任务协作活动日志(@提及 / 评论 / 附件)

> **决策依据**: `brainstorm-decisions.md` D-11 + 原则 P2
> **执行人**: Codex

---

## 1. 背景

D-11 最终决策:
- **@提及 + 评论区 + 附件** 三要素
- **暂不做权限级联**(MVP 范围)
- **操作日志 append-only**
- 字段: `(id, task_id, user_id, action, at, note, attachment_urls)`

---

## 2. 数据库设计

### 2.1 Migration V101

```sql
CREATE TABLE task_activity_log (
    id              BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    task_id         BIGINT NOT NULL,
    user_id         VARCHAR(64) NOT NULL,
    user_name       VARCHAR(64) NOT NULL,   -- 冗余存储,避免跨表查询
    user_role       VARCHAR(16) NOT NULL,   -- doctor / pharmacist / caregiver / resident / senior
    action_type     VARCHAR(32) NOT NULL,   -- COMMENT | MENTION | ATTACHMENT | STATUS_CHANGE
    note            TEXT NULL,              -- 评论内容 / 提及说明
    mention_users   JSON NULL,              -- ["user_a", "user_b"] 被提及的用户
    attachment_urls JSON NULL,              -- [{"name": "photo.jpg", "url": "...", "size": 102400}]
    created_at      DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),

    CONSTRAINT fk_tal_task FOREIGN KEY (task_id) REFERENCES tasks(id),
    INDEX idx_tal_task_created (task_id, created_at)
);
```

### 2.2 Seed

```sql
INSERT INTO task_activity_log
  (task_id, user_id, user_name, user_role, action_type, note, mention_users, attachment_urls, created_at)
VALUES
  -- 张医生评论
  (101, 'zhang_doctor', '张建国', 'doctor', 'COMMENT',
   '血压持续偏高,建议调整用药方案', NULL, NULL, '2026-04-01 09:15:00'),

  -- @提及上级
  (101, 'zhang_doctor', '张建国', 'doctor', 'MENTION',
   '@李主任 能否会诊一下?',
   JSON_ARRAY('li_senior_doctor'), NULL, '2026-04-01 09:20:00'),

  -- 附件上传
  (101, 'zhang_doctor', '张建国', 'doctor', 'ATTACHMENT',
   '最新血压监测记录',
   NULL,
   JSON_ARRAY(JSON_OBJECT('name', 'bp_record_20260401.pdf', 'url', '/uploads/mock/bp_record.pdf', 'size', 204800)),
   '2026-04-01 09:30:00'),

  -- 上级医师回复
  (101, 'li_senior_doctor', '李主任', 'senior', 'COMMENT',
   '已看,建议增加氨氯地平剂量到 10mg qd', NULL, NULL, '2026-04-01 14:10:00');
```

---

## 3. Entity

```java
@Entity
@Table(name = "task_activity_log")
@Getter @NoArgsConstructor @AllArgsConstructor @Builder
public class TaskActivityLog {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private Long taskId;
    private String userId;
    private String userName;
    private String userRole;
    private String actionType;  // COMMENT | MENTION | ATTACHMENT | STATUS_CHANGE

    @Column(columnDefinition = "TEXT")
    private String note;

    @Column(columnDefinition = "JSON")
    @Convert(converter = StringListJsonConverter.class)
    private List<String> mentionUsers;

    @Column(columnDefinition = "JSON")
    @Convert(converter = AttachmentListJsonConverter.class)
    private List<Attachment> attachmentUrls;

    private LocalDateTime createdAt;

    @PrePersist void prePersist() { if (createdAt == null) createdAt = LocalDateTime.now(); }

    @Getter @Setter @NoArgsConstructor @AllArgsConstructor
    public static class Attachment {
        private String name;
        private String url;
        private Long size;
    }
}
```

---

## 4. Service & Controller

```java
@Service
@RequiredArgsConstructor
public class TaskActivityService {
    private final TaskActivityLogRepository repo;

    @Transactional
    public TaskActivityLog addActivity(TaskActivityRequest req, UserDetails operator) {
        // append-only: 只 INSERT,绝不 UPDATE
        return repo.save(TaskActivityLog.builder()
            .taskId(req.getTaskId())
            .userId(operator.getUsername())
            .userName(getCurrentUserName(operator))
            .userRole(getCurrentUserRole(operator))
            .actionType(req.getActionType())
            .note(req.getNote())
            .mentionUsers(req.getMentionUsers())
            .attachmentUrls(req.getAttachmentUrls())
            .build());
    }

    public List<TaskActivityLog> getActivities(Long taskId) {
        return repo.findByTaskIdOrderByCreatedAtAsc(taskId);
    }
}

// Controller
@PostMapping("/tasks/{taskId}/activities")
public TaskActivityLog add(@PathVariable Long taskId, @RequestBody TaskActivityRequest req, ...) {...}

@GetMapping("/tasks/{taskId}/activities")
public List<TaskActivityLog> list(@PathVariable Long taskId) {...}
```

---

## 5. 前端对接

- `doctor/pages/P3_TaskDetail.tsx` 增加"协作"Tab 页
- 展示活动时间线(按 `created_at` 升序)
- 底部输入框: 文本 + 附件上传 + @提及(自动补全)
- 提交 → `POST /tasks/{taskId}/activities`
- 每 30 秒轮询或 websocket 订阅更新

---

## 6. 权限(非关键)

- 任何与该任务关联的用户(owner / mentioned / team member)均可查看
- 所有角色均可评论,但**不能删除已有评论**(append-only)
- 文件上传: 先走 `/uploads` 单独接口(已有),返回 URL 再附加到 activity

---

## 7. 验收

- [ ] Seed 加载后 task 101 有 4 条活动
- [ ] POST 新评论 → 返回 201,GET list 立即可见
- [ ] 尝试 UPDATE 或 DELETE → 服务层直接抛 UnsupportedOperationException
- [ ] 前端时间线展示正常,附件可点击下载

## 8. 工作量: 4h
