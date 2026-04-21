# S4: P17 Legacy Mock ID 收敛 + 类型清理

## Context

S3（`073c1385`）完成医生端 P9+P17 MOCK→HYBRID。P17 保留了旧 mock id (s1/s2/s3/s4) 兼容代码，
标注 `// TODO(S4): remove legacy mock id compat, converge to numeric id only`。

S4 是一个**纯清理轮**——去除过渡代码，统一 recordId 为 `number | null`。

**不新增任何 HYBRID 页面，不改后端，不改 data.sql。**

---

## 改动清单（4 个文件）

### S4-1. P17_SettlementDetail.tsx — 去除 legacy mock id 兼容

1. **RECORDS 对象键改为数字 id**：
   - `s1` → 删除（API id=2 对应同一条红级工单王大爷）
   - `s2` → 删除（API id=4 对应同一条黄级工单李阿姨）
   - `s3` → 删除（API id=3 对应同一条蓝级批量）
   - `s4` → 删除（API id=6 对应同一条红级工单孙奶奶）
   - 改为 `FALLBACK_RECORDS: Record<number, ...>` 以数字 id 为键（2/4/3/6），或者简化为只保留一个默认 fallback record

2. **删除 `typeof recordId === 'string' && RECORDS[recordId]` 分支**（useEffect 内 + feeItems 赋值）

3. **删除两处 `// TODO(S4): remove legacy mock id compat` 注释**

4. **`recordId` prop 类型**：改为 `number | null`（不再接受 string）

5. **useEffect 简化**：
   ```typescript
   useEffect(() => {
     let active = true;
     if (recordId === null || recordId === undefined) {
       setDetail(null); // will use fallback in render
       return;
     }
     getDoctorSettlement(recordId)
       .then(res => { if (active) setDetail(res); })
       .catch(() => {
         console.warn('[HYBRID fallback] P17 SettlementDetail using hardcoded values');
         if (active) setDetail(null);
       });
     return () => { active = false; };
   }, [recordId]);
   ```

6. **保留一个 DEFAULT_RECORD 常量** 作为 fallback（用 s1 即红级工单王大爷的数据），当 `detail === null` 时使用

### S4-2. P9_PerformanceStats.tsx — 确认 recordId 传递类型

当前 P9 点击结算记录时：`onNavigate(PageId.SETTLEMENT_DETAIL, { recordId: record.id })`

`record.id` 已经是 `number`（来自 `SettlementRecord.id`），**无需改动**。确认即可。

### S4-3. frontend/doctor/App.tsx — selectedRecordId 类型收敛

```diff
- const [selectedRecordId, setSelectedRecordId] = useState<string | number | null>(null);
+ const [selectedRecordId, setSelectedRecordId] = useState<number | null>(null);
```

`navigateTo` 中 `params.recordId` 赋值处需确保类型正确：
```typescript
if (params?.recordId !== undefined) setSelectedRecordId(Number(params.recordId));
```
加 `Number()` 防御，以防万一有 string 传入。

### S4-4. P17_SettlementDetail.tsx interface 更新

```diff
interface SettlementDetailProps {
-  recordId: string | number | null;
+  recordId: number | null;
   onNavigate: (page: PageId, params?: any) => void;
}
```

---

## 验证清单

### 编译验证
```bash
cd frontend && npx vite build --mode shanghai
```

### 功能验证（启动后浏览器）
1. 医生端 → 绩效 Tab → 收益明细 → 点击任意结算记录 → P17 正常显示详情
2. 点击已退回（孙奶奶）记录 → P17 显示退回状态 + 金额 ¥0
3. 后端停掉 → P9/P17 fallback 到 hardcoded 数据
4. TypeScript 无编译错误

### 预期结果
- P17 不再接受 s1/s2/s3/s4 字符串 id
- 所有 recordId 流转为 `number | null`
- fallback 行为保持：API 失败时显示默认记录

---

## 文件清单（3-4 个文件）

| 操作 | 文件 |
|------|------|
| 修改 | `frontend/doctor/pages/P17_SettlementDetail.tsx` — 去除 legacy mock id，简化 useEffect |
| 修改 | `frontend/doctor/App.tsx` — selectedRecordId 类型 `number \| null` |
| 确认 | `frontend/doctor/pages/P9_PerformanceStats.tsx` — record.id 已是 number，无需改动 |
| 修改 | `Backlog/test-docs/HANDOFF.md` — 追加 S4 完成记录 |

---

## 风险提示

1. **低风险**：纯前端清理，不改后端、不改数据库、不改种子
2. **唯一风险点**：如果有其他页面通过字符串 id 导航到 P17（检查所有 `PageId.SETTLEMENT_DETAIL` 引用），需确保传的是 number
3. 只有 P9 会导航到 P17，传的是 `record.id`（number），安全
