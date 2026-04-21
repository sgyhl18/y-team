# S51-W1-3 · P-08 照护/保障个性化文案 12 宫格矩阵 JSON 化

> **决策依据**: `brainstorm-decisions.md` P-08
> **规则文档**: `frontend/rules/03-hgi-r-score.md`（rTier 定义）
> **执行人**: Codex
> **范围**: 前端 JSON 配置 + OverviewTabV2 接入 + 后端 OverviewResponse 增加 recentIncidents 字段

---

## 1. 大白话背景

**现状问题**：首页 H/P 标签（"照护待优化" "保障稳妥"）的文案是通过 `if-else` 硬编码在 OverviewTabV2.tsx 里的。当前逻辑是 H 分独立映射 + P 分独立映射，而 **P-08 决策要求的是 H×P 交叉的 12 宫格**（H 4档 × P 3档）——不同 H/P 组合对应不同的文案组合。

同时，对于 R3 高风险或近 30 天有住院/急诊事件的用户，**必须强制使用守势文案**（不允许出现"稳妥""安心"等乐观词）。当前 `hasRecentCriticalIncident()` 是 hardcoded `return false`，需要接后端真实数据。

**修复目标**：
1. 创建 `frontend/config/healthcare-messaging.json`，12 个格子每格有独立 H/P 标签。
2. OverviewTabV2.tsx 改从 JSON 配置读取文案，不再 if-else 硬编码。
3. 后端 `GET /overview/{key}` 返回结构化 `recentIncidents: [{type, occurredAt}]`，前端 `hasRecentCriticalIncident()` 改为读这个字段。

---

## 2. JSON 配置文件

**新建 `frontend/config/healthcare-messaging.json`**:

```json
{
  "_comment": "P-08 brainstorm-decisions.md — H4×P3 = 12 宫格文案矩阵",
  "_thresholds": {
    "h": [60, 75, 85],
    "p": [60, 80]
  },
  "_buckets": {
    "h": "H0(<60) H1(60-74) H2(75-84) H3(85+)",
    "p": "P0(<60) P1(60-79) P2(80+)"
  },
  "matrix": {
    "H0_P0": { "hLabel": "照护待提升", "pLabel": "保障薄弱",    "desc": "健康和保障均需重点关注，建议优先完成健康任务" },
    "H0_P1": { "hLabel": "照护待提升", "pLabel": "保障待加强",  "desc": "照护状态需改善，保障基础已有一定覆盖" },
    "H0_P2": { "hLabel": "照护待提升", "pLabel": "保障稳妥",    "desc": "保障配置良好，重点关注照护状态改善" },
    "H1_P0": { "hLabel": "照护待优化", "pLabel": "保障薄弱",    "desc": "照护已有进展，建议同步补充保障覆盖" },
    "H1_P1": { "hLabel": "照护待优化", "pLabel": "保障待加强",  "desc": "整体处于改善通道，坚持任务可继续提升" },
    "H1_P2": { "hLabel": "照护待优化", "pLabel": "保障稳妥",    "desc": "保障状态良好，持续完成健康任务可突破" },
    "H2_P0": { "hLabel": "照护到位",   "pLabel": "保障薄弱",    "desc": "健康状态良好，建议重点补充保障缺口" },
    "H2_P1": { "hLabel": "照护到位",   "pLabel": "保障待加强",  "desc": "健康管理较好，保障稍待完善" },
    "H2_P2": { "hLabel": "照护到位",   "pLabel": "保障稳妥",    "desc": "健康保障整体良好，继续保持当前节奏" },
    "H3_P0": { "hLabel": "照护优良",   "pLabel": "保障薄弱",    "desc": "健康管理达到优良，建议立即补充保障缺口" },
    "H3_P1": { "hLabel": "照护优良",   "pLabel": "保障待加强",  "desc": "健康优良，保障仍有提升空间" },
    "H3_P2": { "hLabel": "照护优良",   "pLabel": "保障稳妥",    "desc": "健康保障双优，继续保持优良状态" }
  },
  "override": {
    "_comment": "R3 或近 30 天严重事件时强制覆盖，禁止乐观词。覆盖后任何格子的原 pLabel 均不得外露",
    "hLabel": "照护需关注",
    "pLabel": "保障需关注",
    "desc": "近期需重点随访，请按医生建议保持健康管理"
  }
}
```

**H 档划分**:
- H0: h < 60
- H1: 60 ≤ h < 75
- H2: 75 ≤ h < 85
- H3: h ≥ 85

**P 档划分**:
- P0: p < 60
- P1: 60 ≤ p < 80
- P2: p ≥ 80

---

## 3. 后端改动

### `GET /overview/{personaKey}` 增加结构化 `recentIncidents`

```java
// OverviewResponse 新增:
// 返回近 30 天内的严重事件列表，带事件类型和发生时间
// 前端当前只用 length > 0 判断是否守势，但结构化数据便于后续扩展说明文案
private List<RecentIncident> recentIncidents;  // 无数据时返回 []，不返回 null

public record RecentIncident(
    String type,       // INCIDENT_HOSPITAL_ADMIT / INCIDENT_ER_VISIT / VITAL_CRITICAL_ALERT
    String occurredAt  // ISO 8601
) {}
```

```java
// OverviewService.java 查询逻辑:
LocalDateTime thirtyDaysAgo = LocalDateTime.now().minusDays(30);
List<RecentIncident> incidents = eventLogRepository
    .findByPersonaKeyAndTypeInAndAfter(
        personaKey,
        List.of("INCIDENT_HOSPITAL_ADMIT", "INCIDENT_ER_VISIT", "VITAL_CRITICAL_ALERT"),
        thirtyDaysAgo
    )
    .stream()
    .map(e -> new RecentIncident(e.getEventType(), e.getOccurredAt().toString()))
    .toList();
response.setRecentIncidents(incidents);  // 无数据时 .toList() 返回空列表，不为 null
```

---

## 4. 前端改动

### 4.1 `frontend/api.ts`

```typescript
// OverviewData 新增（与 W1-1、W1-5 同步）
export interface RecentIncident {
  type: string;       // 事件类型
  occurredAt: string; // ISO 8601
}

export interface OverviewData {
  hScore: number;
  pScore: number;
  total: number;
  label: string;
  tasks: TaskData[];
  populationLayer?: string;              // W1-1
  recentIncidents?: RecentIncident[];    // W1-3（结构化，前端只用 .length > 0）
  computedAt?: string;                   // W1-5
}
```

### 4.2 `frontend/components/OverviewTabV2.tsx`

**步骤 1**：import JSON 配置
```typescript
import messagingConfig from '../../config/healthcare-messaging.json';
```

**步骤 2**：替换 `hasRecentCriticalIncident()` 函数
```typescript
// 删除旧的 mock function（hardcoded return false）
// 改为读 apiScores.recentIncidents（后端返回）
const hasRecentCriticalIncident = (incidents?: RecentIncident[]): boolean =>
  (incidents ?? []).length > 0;
```

**步骤 3**：替换矩阵查找逻辑（替换原来的 `hBadgeLabel / pBadgeLabel` 判断）
```typescript
const isDefensive = rTier === 'R3' || hasRecentCriticalIncident(apiScores?.recentIncidents);

function getHBucket(h: number): string {
  if (h >= 85) return 'H3';
  if (h >= 75) return 'H2';
  if (h >= 60) return 'H1';
  return 'H0';
}
function getPBucket(p: number): string {
  if (p >= 80) return 'P2';
  if (p >= 60) return 'P1';
  return 'P0';
}

type MatrixKey = keyof typeof messagingConfig.matrix;

const messaging = isDefensive
  ? messagingConfig.override
  : messagingConfig.matrix[`${getHBucket(scores.h)}_${getPBucket(scores.p)}` as MatrixKey];

const hBadgeLabel = messaging.hLabel;
const pBadgeLabel = messaging.pLabel;
// isDefensive 时 pBadgeLabel 一定来自 override，原格子的 pLabel 不得外露
```

**步骤 4**：`hBadgeCls / pBadgeCls` 颜色逻辑保持不变（已基于 `isDefensive` 正确计算）。

---

## 5. 验收

- [ ] `li_main`（R1, H78, P76）→ H78 落在 H2（75-84），P76 落在 P1 → 查 **H2_P1** 格 → "照护到位" + "保障待加强"
- [ ] `li_father`（R3, H60, P72）→ isDefensive = true → **override** → "照护需关注" + "保障需关注"
- [ ] `li_wife`（R0, H84, P80）→ H84 落在 H2，P80 落在 P2 → 查 **H2_P2** 格 → "照护到位" + "保障稳妥"
- [ ] `li_child`（R0, H86, P84）→ H86 落在 H3，P84 落在 P2 → 查 **H3_P2** 格 → "照护优良" + "保障稳妥"（不出现"照护卓越"）
- [ ] override 状态下，任何格子的原 pLabel 均不外露，全部用 "保障需关注"
- [ ] `GET /overview/li_main` 返回 `recentIncidents: []`（无事件时空数组，不为 null）
- [ ] `GET /overview/li_father` 返回 `recentIncidents` 中含有结构化对象 `{ type, occurredAt }`
- [ ] `healthcare-messaging.json` 在前端成功 import，无 TypeScript 类型报错

## 6. 工作量: 4h
