# 本周焦点卡片重设计 + 90天挑战独立卡片 实现计划

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** 重设计 OverviewTabV2 的"本周焦点"卡片，展示全部任务（按规则显示健康积分/健康权益），同时把90天挑战提取为独立卡片并加入每日打卡格。

**Architecture:**
- 后端：新建 Flyway V31 migration，在 `profile_tasks` 加4个字段，更新各 persona seed 数据（按 rules/07-pathway-tasks.md 对齐）
- 前端 api.ts：`TaskData` 接口替换 `hgiBoost` → `taskType / frequency / unlockPoints / unlockBenefit`
- 前端 OverviewTabV2.tsx：新增 taskType 映射表、重写本周焦点区块、提取90天挑战为独立卡片

**Tech Stack:** Java 17 + Spring Boot 3 + Flyway + TypeScript + React + Tailwind CSS

---

## Task 1：后端 — DB Migration V31

**Files:**
- Create: `backend/src/main/resources/db/migration/V31__profile_tasks_pathway_fields.sql`
- Modify: `backend/src/main/java/com/hgi/healtharchive/domain/task/ProfileTask.java`

### Step 1：创建迁移文件

规则依据：`frontend/rules/07-pathway-tasks.md`（12条任务数据，禁止自行新增 taskType 枚举）

```sql
-- V31: 为 profile_tasks 添加健康路径任务字段，替代虚构的 hgi_boost
-- 对齐 frontend/rules/07-pathway-tasks.md

ALTER TABLE profile_tasks
  ADD COLUMN task_type     VARCHAR(20)  NULL COMMENT 'MONITORING/ASSESSMENT/SCREENING/LAB/FOLLOWUP/EDUCATION/EXERCISE',
  ADD COLUMN frequency     VARCHAR(20)  NULL COMMENT '每天/每季度/每半年/每年',
  ADD COLUMN unlock_points INT          NOT NULL DEFAULT 0 COMMENT '完成得健康积分，0=无积分',
  ADD COLUMN unlock_benefit VARCHAR(50) NOT NULL DEFAULT '' COMMENT '完成解锁健康权益描述，如体检补贴¥100';

-- ── li_main（健康人群L1，HEALTHY_BASE路径）──────────────────────────────
-- 清理旧的 hgi_boost 任务，补充规范字段
UPDATE profile_tasks
SET task_type='SCREENING', frequency='每年', unlock_points=0, unlock_benefit='体检补贴¥300',
    title='年度健康体检', description='上传或预约年度体检，AI自动识别异常指标并生成复查建议清单',
    priority='normal', action_label='去预约'
WHERE persona_key='li_main' AND action_type='upload_report' AND completed=false;

UPDATE profile_tasks
SET task_type='EXERCISE', frequency='每天', unlock_points=1, unlock_benefit='',
    title='健康积分打卡（步数）', description='每天步行达标即得1健康积分，连续达标计入90天挑战',
    priority='normal', action_label='查看步数'
WHERE persona_key='li_main' AND action_type='exercise' AND completed=false;

UPDATE profile_tasks
SET task_type='MONITORING', frequency='每季度', unlock_points=50, unlock_benefit='',
    title='季度血压自测上报', description='连续7天晨晚各测一次血压，结果纳入家庭医生随访依据',
    priority='high', action_label='去记录'
WHERE persona_key='li_main' AND action_type='blood_pressure' AND completed=false;

-- ── li_father（R3, HTN+脑卒中, L3, HTN_STANDARD路径）─────────────────────
-- 先清除旧数据
DELETE FROM profile_tasks WHERE persona_key='li_father' AND source_type='system' AND completed=false;

INSERT INTO profile_tasks
  (persona_key, title, description, task_type, frequency, unlock_points, unlock_benefit, priority, action_type, action_label, completed, source_type)
VALUES
  ('li_father','季度血压自测上报','连续7天晨晚各测一次血压，结果上报家医','MONITORING','每季度',50,'','high','blood_pressure','去记录',false,'system'),
  ('li_father','降压药依从性评估','评估近3个月降压药使用情况，获取用药补贴','ASSESSMENT','每季度',0,'用药补贴¥20','high','assessment','去评估',false,'system'),
  ('li_father','年度心血管风险评估','专科筛查，评估心血管风险等级','SCREENING','每年',0,'体检补贴¥100','normal','screening','去预约',false,'system'),
  ('li_father','半年肾功能检测','检测肾功能指标，预防高血压肾病并发症','LAB','每半年',0,'检测补贴¥50','normal','lab','去预约',true,'system');

-- ── li_mother（R2, DM+HTN, L3, COMBO_HTN_DM路径）────────────────────────
DELETE FROM profile_tasks WHERE persona_key='li_mother' AND source_type='system' AND completed=false;

INSERT INTO profile_tasks
  (persona_key, title, description, task_type, frequency, unlock_points, unlock_benefit, priority, action_type, action_label, completed, source_type)
VALUES
  ('li_mother','综合慢病季度随访','内分泌+心内科联合随访，获取挂号协助','FOLLOWUP','每季度',60,'','high','followup','去预约',false,'system'),
  ('li_mother','季度HbA1c检测','血糖控制效果检测，预防并发症','LAB','每季度',0,'检测补贴¥50','high','lab','去预约',false,'system'),
  ('li_mother','糖尿病饮食管理课程','在线学习糖尿病饮食管理，获取健康积分','EDUCATION','每半年',20,'','normal','education','去学习',true,'system'),
  ('li_mother','年度综合慢病评估','年度全面评估，识别并发症风险','ASSESSMENT','每年',0,'体检补贴¥200','normal','assessment','去评估',false,'system');

-- ── li_wife（R0, 健康人群L0, HEALTHY_BASE路径）──────────────────────────
DELETE FROM profile_tasks WHERE persona_key='li_wife' AND source_type='system' AND completed=false;

INSERT INTO profile_tasks
  (persona_key, title, description, task_type, frequency, unlock_points, unlock_benefit, priority, action_type, action_label, completed, source_type)
VALUES
  ('li_wife','年度健康体检','预约或上传年度体检报告，AI自动提取异常指标','SCREENING','每年',0,'体检补贴¥300','high','screening','去预约',false,'system'),
  ('li_wife','健康积分打卡（步数）','每天步行达标即得1健康积分','EXERCISE','每天',1,'','normal','exercise','查看步数',false,'system');

-- ── li_child（R0, 儿童L0, HEALTHY_BASE路径）─────────────────────────────
DELETE FROM profile_tasks WHERE persona_key='li_child' AND source_type='system' AND completed=false;

INSERT INTO profile_tasks
  (persona_key, title, description, task_type, frequency, unlock_points, unlock_benefit, priority, action_type, action_label, completed, source_type)
VALUES
  ('li_child','年度健康体检','儿童年度体检，关注视力与口腔发育','SCREENING','每年',0,'体检补贴¥300','high','screening','去预约',false,'system'),
  ('li_child','健康积分打卡（步数）','每天运动达标即得1健康积分','EXERCISE','每天',1,'','normal','exercise','查看步数',false,'system');
```

### Step 2：更新 ProfileTask.java 实体

在 `ProfileTask.java` 中，在 `hgiBoost` 字段后追加（不删除 `hgiBoost`，保持兼容）：

```java
@Column(name = "task_type", length = 20)
private String taskType;  // MONITORING/ASSESSMENT/SCREENING/LAB/FOLLOWUP/EDUCATION/EXERCISE

@Column(length = 20)
private String frequency; // 每天/每季度/每半年/每年

@Column(name = "unlock_points")
private Integer unlockPoints = 0;  // 完成得健康积分

@Column(name = "unlock_benefit", length = 50)
private String unlockBenefit = ""; // 完成解锁健康权益描述
```

### Step 3：确认 TaskService 返回新字段

读 `backend/src/main/java/com/hgi/healtharchive/domain/task/TaskService.java`，
确认 task → DTO 映射时包含新字段。若 TaskService 直接返回 entity（无 DTO 转换），则无需改动。

### Step 4：重启后端验证

```bash
cd /Users/qq.huang/GRYBY/backend
~/LAB/apache-maven-3.9.9/bin/mvn spring-boot:run -q 2>&1 | tail -5
```

预期：无 Flyway 错误，端口 8080 启动成功。

---

## Task 2：前端 — 更新 TaskData 接口

**Files:**
- Modify: `frontend/api.ts`（TaskData 接口，约第 556–566 行）

### Step 1：替换 TaskData 接口

找到并替换：

```typescript
// 修改前
export interface TaskData {
  id: number;
  personaKey: string;
  title: string;
  description: string;
  hgiBoost: number;
  priority: string;
  actionType: string;
  actionLabel: string;
  completed: boolean;
}
```

替换为：

```typescript
// 修改后（规则依据：frontend/rules/07-pathway-tasks.md）
export interface TaskData {
  id: number;
  personaKey: string;
  title: string;
  description: string;
  taskType: string;       // MONITORING/ASSESSMENT/SCREENING/LAB/FOLLOWUP/EDUCATION/EXERCISE
  frequency: string;      // 每天/每季度/每半年/每年
  unlockPoints: number;   // 完成得健康积分（0=无积分，显示 unlockBenefit）
  unlockBenefit: string;  // 完成解锁健康权益描述（unlockPoints=0 时展示）
  priority: string;       // high / normal
  actionType: string;
  actionLabel: string;
  completed: boolean;
}
```

### Step 2：检查 TaskData 引用，确认无 hgiBoost 残留

```bash
cd /Users/qq.huang/GRYBY/frontend && grep -rn "hgiBoost" --include="*.tsx" --include="*.ts" .
```

预期：只剩后端 Java 文件（前端全部清除），若还有，逐一替换。

### Step 3：类型检查

```bash
cd /Users/qq.huang/GRYBY/frontend && npx tsc --noEmit 2>&1 | grep -v "node_modules" | head -20
```

预期：无新增错误（有可能有 OverviewTabV2 报错因为 focusTask.hgiBoost，Task 3 会修复）。

---

## Task 3：前端 — 重设计 OverviewTabV2.tsx

**Files:**
- Modify: `frontend/components/OverviewTabV2.tsx`

先读文件第 1–10 行确认 imports，第 140–480 行确认现有结构。

### Step 1：在文件顶部 imports 下方添加 taskType 映射表

在 `const peerData` 之前插入：

```typescript
// ── taskType 中文映射（枚举值禁止修改，只做 UI 层显示转换）────────────────
// 规则依据：frontend/rules/07-pathway-tasks.md 第三节
const TASK_TYPE_LABEL: Record<string, string> = {
  MONITORING: '指标监测',
  ASSESSMENT: '健康评估',
  SCREENING:  '筛查',
  LAB:        '检验检查',
  FOLLOWUP:   '随访复诊',
  EDUCATION:  '健康宣教',
  EXERCISE:   '运动打卡',
};

const TASK_TYPE_COLOR: Record<string, { border: string; bg: string; btn: string; text: string }> = {
  MONITORING: { border: 'border-l-red-400',    bg: 'bg-red-50',    btn: 'bg-red-500 active:bg-red-600',     text: 'text-red-700'    },
  LAB:        { border: 'border-l-blue-400',   bg: 'bg-blue-50',   btn: 'bg-blue-500 active:bg-blue-600',   text: 'text-blue-700'   },
  FOLLOWUP:   { border: 'border-l-violet-400', bg: 'bg-violet-50', btn: 'bg-violet-500 active:bg-violet-600', text: 'text-violet-700' },
  SCREENING:  { border: 'border-l-teal-400',   bg: 'bg-teal-50',   btn: 'bg-teal-500 active:bg-teal-600',   text: 'text-teal-700'   },
  ASSESSMENT: { border: 'border-l-amber-400',  bg: 'bg-amber-50',  btn: 'bg-amber-500 active:bg-amber-600', text: 'text-amber-700'  },
  EDUCATION:  { border: 'border-l-indigo-400', bg: 'bg-indigo-50', btn: 'bg-indigo-500 active:bg-indigo-600', text: 'text-indigo-700' },
  EXERCISE:   { border: 'border-l-emerald-400',bg: 'bg-emerald-50',btn: 'bg-emerald-500 active:bg-emerald-600', text: 'text-emerald-700' },
};

const DEFAULT_TASK_COLOR = { border: 'border-l-gray-300', bg: 'bg-gray-50', btn: 'bg-gray-500 active:bg-gray-600', text: 'text-gray-600' };
```

### Step 2：替换"本周焦点 + 90天挑战"区块

找到整个 `{/* ── C: 本周焦点（任务 + 挑战合并） */}` 大块（约第 406–475 行），
**完整替换**为以下内容：

```tsx
        {/* ── C: 本周焦点 ────────────────────────────────────────────────── */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4">
          {/* 标题行 */}
          <div className="flex items-center justify-between mb-3">
            <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest">本周焦点</span>
            {activeTasks.length > 0 && (
              <span className="text-[10px] font-bold text-gray-500">
                {(apiTasks ?? []).filter(t => completedIds.has(t.id) || t.completed).length}
                &nbsp;/&nbsp;{(apiTasks ?? []).length} 已完成
              </span>
            )}
          </div>

          {/* 进度条 */}
          {(apiTasks ?? []).length > 0 && (
            <div className="flex items-center gap-2 mb-4">
              <div className="flex-1 h-1.5 bg-gray-100 rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-purple-500 transition-all duration-500"
                  style={{
                    width: `${Math.round(
                      ((apiTasks ?? []).filter(t => completedIds.has(t.id) || t.completed).length /
                        Math.max((apiTasks ?? []).length, 1)) * 100
                    )}%`
                  }}
                />
              </div>
            </div>
          )}

          {activeTasks.length > 0 ? (
            /* ── 有未完成任务 ── */
            <div className="space-y-2.5">
              {activeTasks.map((task, i) => {
                const color = TASK_TYPE_COLOR[task.taskType] ?? DEFAULT_TASK_COLOR;
                const isTop = i === 0 && task.priority === 'high';
                return (
                  <div
                    key={task.id}
                    className={`rounded-xl border-l-4 ${color.border} ${color.bg} p-3`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        {isTop && (
                          <span className="inline-block text-[8px] font-black bg-orange-500 text-white px-1.5 py-0.5 rounded mb-1">
                            ⚡ 今日优先
                          </span>
                        )}
                        <p className="text-[13px] font-black text-gray-900 leading-snug">{task.title}</p>
                        <p className="text-[10px] text-gray-500 mt-0.5">
                          {TASK_TYPE_LABEL[task.taskType] ?? task.taskType}
                          {task.frequency ? ` · ${task.frequency}` : ''}
                        </p>
                      </div>
                      {/* 激励标签 */}
                      <div className="shrink-0 text-right">
                        {task.unlockPoints > 0 ? (
                          <span className="text-[10px] font-black text-purple-600 bg-purple-50 px-1.5 py-0.5 rounded-full">
                            +{task.unlockPoints} 健康积分
                          </span>
                        ) : task.unlockBenefit ? (
                          <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded-full">
                            健康权益：{task.unlockBenefit}
                          </span>
                        ) : null}
                      </div>
                    </div>
                    {/* 行动按钮 */}
                    <div className="mt-2.5 flex justify-end">
                      <button
                        onClick={() => handleTaskAction(task)}
                        className={`px-3 py-1.5 text-white text-[11px] font-black rounded-lg ${color.btn} transition-colors`}
                      >
                        {task.actionLabel}
                      </button>
                    </div>
                  </div>
                );
              })}

              {/* 已完成任务（压缩行） */}
              {(apiTasks ?? []).filter(t => completedIds.has(t.id) || t.completed).map(task => (
                <div key={task.id} className="flex items-center gap-2 px-2 py-1.5 bg-gray-50 rounded-xl">
                  <div className="w-4 h-4 rounded-full bg-emerald-100 flex items-center justify-center shrink-0">
                    <span className="text-[9px] text-emerald-600 font-black">✓</span>
                  </div>
                  <span className="text-[11px] text-gray-400 flex-1 line-through">{task.title}</span>
                  <span className="text-[9px] text-gray-400 shrink-0">
                    {task.unlockPoints > 0 ? `+${task.unlockPoints}健康积分` : task.unlockBenefit || '已完成'}
                  </span>
                </div>
              ))}
            </div>
          ) : (apiTasks ?? []).length > 0 ? (
            /* ── 全部完成状态 ── */
            <div>
              {/* 成就回顾 */}
              <div className="bg-gradient-to-br from-emerald-50 to-teal-50 rounded-xl p-3.5 mb-3 border border-emerald-100">
                <div className="flex items-center gap-1.5 mb-2.5">
                  <span className="text-base">🎉</span>
                  <span className="text-xs font-black text-emerald-700">本周任务全部完成！</span>
                </div>
                <div className="space-y-1.5">
                  {(apiTasks ?? []).map(task => (
                    <div key={task.id} className="flex items-center gap-2">
                      <span className="text-[10px] text-emerald-500 font-black shrink-0">✓</span>
                      <span className="text-[11px] text-gray-700 flex-1">{task.title}</span>
                      <span className="text-[10px] font-bold text-emerald-600 shrink-0">
                        {task.unlockPoints > 0
                          ? `+${task.unlockPoints}健康积分`
                          : task.unlockBenefit
                          ? `健康权益：${task.unlockBenefit}`
                          : ''}
                      </span>
                    </div>
                  ))}
                </div>
                {/* 汇总 */}
                {(() => {
                  const totalPts = (apiTasks ?? []).reduce((s, t) => s + (t.unlockPoints ?? 0), 0);
                  const benefits = (apiTasks ?? []).filter(t => !t.unlockPoints && t.unlockBenefit).map(t => t.unlockBenefit);
                  return (
                    <div className="flex items-center gap-2 mt-2.5 pt-2 border-t border-emerald-100">
                      {totalPts > 0 && (
                        <span className="text-[10px] font-black text-purple-600 bg-purple-50 px-2 py-0.5 rounded-full">
                          +{totalPts} 健康积分
                        </span>
                      )}
                      {benefits.length > 0 && (
                        <span className="text-[10px] font-black text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">
                          {benefits.length} 项健康权益
                        </span>
                      )}
                    </div>
                  );
                })()}
              </div>
              {/* 下周预计 */}
              <div>
                <p className="text-[10px] font-black text-gray-400 mb-1.5">下周预计任务</p>
                <div className="space-y-1">
                  {(apiTasks ?? []).slice(0, 2).map(task => (
                    <div key={task.id} className="flex items-center gap-2 text-[11px] text-gray-500">
                      <span className="text-gray-300">·</span>
                      <span>{task.title}</span>
                      <span className="text-gray-400">（{TASK_TYPE_LABEL[task.taskType] ?? task.taskType}）</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            /* ── 加载中或无任务 ── */
            <div className="text-center py-4">
              <p className="text-xs text-gray-400">暂无本周任务</p>
            </div>
          )}
        </div>

        {/* ── D: 90天健康达标挑战（独立卡片）────────────────────────────── */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4">
          <div className="flex items-center justify-between mb-1">
            <div className="flex items-center gap-1.5">
              <Flame className="w-4 h-4 text-amber-500" />
              <span className="text-[10px] font-black text-gray-700 uppercase tracking-widest">90天健康达标挑战</span>
            </div>
            <span className="text-[9px] font-black text-amber-600 bg-amber-50 px-2 py-0.5 rounded-full">
              第 {challenge.day} 天
            </span>
          </div>

          {/* 说明文字 */}
          <p className="text-[10px] text-gray-400 mb-3">每天完成至少1项健康任务即可达标</p>

          {/* 总进度条 */}
          <div className="flex items-center gap-2 mb-3">
            <div className="flex-1 h-2 bg-gray-100 rounded-full overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-amber-400 to-orange-500 transition-all duration-500"
                style={{ width: `${challengePct}%` }}
              />
            </div>
            <span className="text-[10px] font-black text-amber-600 shrink-0">{challengePct}%</span>
          </div>

          {/* 本月打卡格 */}
          {(() => {
            const today = new Date();
            const year = today.getFullYear();
            const month = today.getMonth();
            const todayDate = today.getDate();
            // 本月第一天是周几（0=周日，调整为周一起）
            const firstDay = new Date(year, month, 1).getDay();
            const startOffset = (firstDay === 0 ? 6 : firstDay - 1);
            const daysInMonth = new Date(year, month + 1, 0).getDate();
            // 已达标天数 = challenge.day（累计，从月初算）
            const completedDays = Math.min(challenge.day, todayDate);
            const cells: (number | null)[] = [
              ...Array(startOffset).fill(null),
              ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
            ];
            return (
              <div>
                <p className="text-[9px] text-gray-400 mb-1.5">本月打卡</p>
                {/* 周头 */}
                <div className="grid grid-cols-7 gap-0.5 mb-1">
                  {['一','二','三','四','五','六','日'].map(d => (
                    <div key={d} className="text-center text-[8px] text-gray-400 font-bold">{d}</div>
                  ))}
                </div>
                {/* 日期格 */}
                <div className="grid grid-cols-7 gap-0.5">
                  {cells.map((day, i) => {
                    if (!day) return <div key={i} />;
                    const isToday = day === todayDate;
                    const isDone = day < todayDate && day <= completedDays;
                    const isFuture = day > todayDate;
                    return (
                      <div
                        key={i}
                        className={`aspect-square flex items-center justify-center rounded-full text-[9px] font-bold
                          ${isToday ? 'bg-orange-400 text-white ring-2 ring-orange-200' :
                            isDone ? 'bg-emerald-400 text-white' :
                            isFuture ? 'bg-gray-100 text-gray-300' :
                            'bg-gray-200 text-gray-400'}`}
                      >
                        {isDone ? '✓' : day}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })()}

          {/* 解锁提示 */}
          <p className="text-[9px] text-gray-400 mt-3">
            {challenge.total - challenge.day > 0
              ? `再坚持 ${challenge.total - challenge.day} 天 → 解锁「${challenge.unlockLabel}」`
              : `🎉 已达标，解锁「${challenge.unlockLabel}」`}
          </p>
        </div>
```

### Step 3：删除 focusTask 相关残留变量（第 151–153 行）

找到并删除这两行（`focusTask` 在新设计中不再使用）：

```typescript
  // 最高优先级任务（取第一条 high，否则取第一条）
  const focusTask = activeTasks.find(t => t.priority === 'high') ?? activeTasks[0] ?? null;
```

注意：`activeTasks` 变量本身要保留（新 UI 用到）。

### Step 4：类型检查

```bash
cd /Users/qq.huang/GRYBY/frontend && npx tsc --noEmit 2>&1 | grep -v "node_modules" | head -30
```

预期：无新增错误（`hgiBoost` 相关报错应消失）。

---

## 改动范围总结

| 文件 | 改动 |
|---|---|
| `backend/db/migration/V31__profile_tasks_pathway_fields.sql` | 新建：加4字段+更新5 persona seed数据 |
| `backend/domain/task/ProfileTask.java` | 新增4个字段（保留hgiBoost兼容） |
| `frontend/api.ts` | TaskData接口：删hgiBoost，加4字段 |
| `frontend/components/OverviewTabV2.tsx` | 替换本周焦点+90天挑战区块，加映射表 |

**不改动：** taskType英文枚举值、challengeData结构、今日提醒、其他Tab
