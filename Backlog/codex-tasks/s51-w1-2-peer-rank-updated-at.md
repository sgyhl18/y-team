# S51-W1-2 · P-05 同龄占比 updatedAt 展示

> **决策依据**: `brainstorm-decisions.md` P-05
> **规则文档**: `frontend/rules/04-population-stratification.md`
> **执行人**: Codex
> **范围**: 纯前端（后端 peer_rank_snapshots 表和 API 已由 S50 完成）

---

## 1. 大白话背景

**现状问题**：首页"同龄对比"区域显示"前 35%"，用户不知道这个数字是几天前算的，也不知道下一次什么时候会更新。可能是今天早上算的，也可能是一个月前的数据——用户完全不知道。

**修复目标**：在百分位数字下方加一行灰色小字 "截至 04/13"（读 `peerRank.updatedAt`），让用户知道数据时效性。后端 API 已由 S50 的 `peer_rank_snapshots.updated_at` 字段支持，前端只需展示。

---

## 2. 当前代码状态

`frontend/components/OverviewTabV2.tsx`（大约 567-583 行）当前显示：
- `peerRank.bucketCode.replace('_', ' · ')` 作为分组标签
- 样本不足（< 50）时显示"·样本不足"红字
- 百分位数字

**缺失**：`peerRank.updatedAt` 没有被展示。

`frontend/api.ts`：`PeerRankData` interface 已有 `updatedAt: string`（ISO 8601），MOCK_PEER_RANK 也已填充了 updatedAt 值。

---

## 3. 前端改动

### 3.1 新增工具函数（`frontend/shared/dateUtils.ts` 或就近同文件顶部）

```typescript
/**
 * 将 ISO 8601 日期字符串格式化为 "MM/DD"（如 "04/13"）
 * 统一处理无效日期和时区问题，所有地方用这个函数，不各写各的
 */
export function formatAsMonthDay(isoString: string | null | undefined): string | null {
  if (!isoString) return null;
  try {
    const d = new Date(isoString);
    if (isNaN(d.getTime())) return null;
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${month}/${day}`;
  } catch {
    return null;
  }
}
```

W1-5 的 `computedAt` 展示也用同一函数，避免分散维护。

### 3.2 `frontend/components/OverviewTabV2.tsx`

在同龄对比面板的百分位数字下方，增加 updatedAt 日期展示：

```tsx
{/* 修改后（增加 updatedAt 行）*/}
<div className="flex-1 bg-white/10 px-3 py-2">
  <p className="text-[9px] text-slate-400 font-bold uppercase tracking-wide mb-0.5">
    {peerRank ? peerRank.bucketCode.replace('_', ' · ') : peer.group}
  </p>
  {peerRank && peerRank.sampleSize < PEER_RANK_SAMPLE_INSUFFICIENT_THRESHOLD ? (
    <p className="text-[10px] font-black text-amber-300 leading-tight">
      前 {peerRank.percentile}%<span className="text-[8px] text-amber-200/80 font-bold ml-1">·样本不足</span>
    </p>
  ) : (
    <p className="text-sm font-black text-white">
      前 {peerRank ? peerRank.percentile : peer.percentile}%
    </p>
  )}
  {formatAsMonthDay(peerRank?.updatedAt) && (
    <p className="text-[8px] text-slate-500 font-bold mt-0.5">
      截至 {formatAsMonthDay(peerRank?.updatedAt)}
    </p>
  )}
</div>
```

---

## 4. 验收

- [ ] `li_main` 首页同龄对比区域显示"截至 04/13"（格式 MM/DD）
- [ ] `li_child` 显示"前 12% · 样本不足" + 截至日期
- [ ] 后端 API 未返回 updatedAt 时，日期行不渲染（可选链 `?.updatedAt` 保证不崩溃）
- [ ] 不影响月度趋势面板的布局

## 5. 工作量: 1h
