# 列表分页统一规范 + Batch 1 实施计划

> **版本**：V1.0
> **日期**：2026-04-16
> **目标**：生产上线前完成高风险列表分页改造，统一前后端分页规范
> **来源**：开发测试同事问题反馈（issues-list.md）+ 二轮评审收敛

---

## 一、统一规范（所有分页接口必须遵守）

### 1.1 请求参数

| 参数 | 类型 | 默认值 | 约束 |
|---|---|---|---|
| `page` | int | `1` | ≥ 1，**前端从 1 开始**（后端内部转为 0-based）|
| `size` | int | 按端区分 | 见下方分端规则 |
| `sort` | string | 按业务定 | 格式 `字段名,asc` 或 `字段名,desc`（如 `createdAt,desc`）|

**分端 size 规则**：

| 端 | 默认 size | 可选项 | 硬上限 |
|---|---|---|---|
| 管理端（PC 内网）| 100 | 100 / 200 / 500 | **500** |
| 参保人 H5 | 10 | —（上拉加载）| 50 |
| 家医端 / 照护师端 | 20 | —（上拉加载）| 50 |

> **为什么管理端上限 500 不给 1000**：500 行表格 = ~5000 个 DOM 节点，浏览器可承受；1000 行 = 10000 节点，不加虚拟滚动会掉帧。未来如需 1000+，引入 `react-virtualized` 再开放。

> **H5 端交互模式**：首次加载 10 条 → 下拉到底加载下一页 → 累加显示 → 上拉刷新回第 1 页。

**示例请求**：
```
GET /api/v1/admin/enrollees?page=1&size=100&sort=createdAt,desc
```

### 1.2 返回格式

**V1（当前）**：直接用 Spring `Page<T>` 包在 `ApiResponse` 内：

```json
{
  "code": 200,
  "data": {
    "content": [ ... ],
    "totalElements": 1234,
    "totalPages": 62,
    "number": 0,
    "size": 20,
    "first": true,
    "last": false
  }
}
```

> ⚠️ **V1 临时协议**：直接返回 Spring `Page<T>` 字段，开发快。
> V2 收口到自定义 `PageResponse<T>`（字段名前端友好化，解耦 Spring 框架）。
> V2 不在本次范围内，但规范文档先留占位。

### 1.3 摘要接口独立

**规则**：凡是页面顶部有"统计卡片"的列表，必须把统计拆成独立 `/summary` 接口。

```
GET /api/v1/admin/enrollees/summary     → { total, activeCount, ... }
GET /api/v1/admin/enrollees?page=0&size=20  → Page<EnrolleeListDto>
```

**为什么**：打开页面第一眼看统计数字，不需要查全量列表。summary 可以用 `COUNT(*)` 快速返回。

### 1.4 默认时间窗（按业务配置，不一刀切）

| 接口类别 | 默认时间窗 | 可覆盖 | 前端展示 |
|---|---|---|---|
| 预约 | 最近 30 天 | ✅ | 筛选栏显示"最近 30 天" |
| 工单 | 最近 90 天 | ✅ | 筛选栏显示 |
| 转诊工单 | 最近 90 天 | ✅ | 筛选栏显示 |
| 长护申请 | **无** | — | 不加时间限制 |
| 参保人列表 | **无** | — | 全量分页 |
| 档案页 | 最近 6 个月 | "加载更多" | 按钮加载更早 |

**硬规则**：如果有默认时间窗，前端**必须在筛选栏显式展示当前范围**，不能隐性过滤。

### 1.5 保护阀

| 保护阀 | 实现位置 | 规则 |
|---|---|---|
| `size` 上限 100 | 后端 `PageUtil.clamp()` | `size > 100 → 100` |
| `page` 下限 0 | 后端 `PageUtil.clamp()` | `page < 0 → 0` |
| 筛选变化 → reset page=0 | 前端 `usePaginatedQuery` hook | 任何筛选/搜索参数变化自动回第 0 页 |
| 前端不做排序/过滤 | 前端规范 | 排序和过滤全部交给后端，前端只展示当前页 |

### 1.6 DTO 替代 Map（核心列表）

**规则**：Batch 1 的 5 个核心列表，趁改分页一起把 `Map<String, Object>` 收成 typed DTO。

**为什么**：Map 没有编译保护，生产环境字段容易飘。DTO 有明确字段名 + 类型 + 脱敏控制。

---

## 二、Batch 1 实施计划（5 个高风险列表）

### 2.0 前置：后端通用工具

**文件**：`backend/src/main/java/com/hgi/healtharchive/common/PageUtil.java`

```java
package com.hgi.healtharchive.common;

import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;

public final class PageUtil {

    private static final int MAX_PAGE_SIZE = 100;
    private static final int DEFAULT_PAGE_SIZE = 20;

    private PageUtil() {}

    /**
     * 前端传 page 从 1 开始（用户友好），内部转为 0-based（Spring 标准）。
     * size 超限则 clamp：< 1 → 默认值，> 上限 → 压到上限。
     */
    public static Pageable of(int page, int size, String sortField, Sort.Direction direction) {
        page = Math.max(page - 1, 0);                   // 前端 1-based → 后端 0-based
        if (size < 1) size = DEFAULT_PAGE_SIZE;
        if (size > MAX_PAGE_SIZE) size = MAX_PAGE_SIZE;
        return PageRequest.of(page, size, Sort.by(direction, sortField));
    }

    public static Pageable of(int page, int size) {
        return of(page, size, "createdAt", Sort.Direction.DESC);
    }

    /** 管理端专用：上限 500 */
    public static Pageable ofAdmin(int page, int size, String sortField, Sort.Direction direction) {
        page = Math.max(page - 1, 0);
        if (size < 1) size = 100;                        // 管理端默认 100
        if (size > 500) size = 500;                      // 管理端上限 500
        return PageRequest.of(page, size, Sort.by(direction, sortField));
    }

    /** H5/移动端专用：上限 50 */
    public static Pageable ofMobile(int page, int size) {
        page = Math.max(page - 1, 0);
        if (size < 1) size = 10;                         // 移动端默认 10
        if (size > 50) size = 50;                        // 移动端上限 50
        return PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "createdAt"));
    }
}
```

---

### 2.1 参保人列表 `/admin/enrollees`

**当前**：`AdminService.getPatients()` → `List<Map<String, Object>>` 全量返回

**改后**：

**Controller**：
```java
@GetMapping("/enrollees")
public ApiResponse<Page<EnrolleeListDto>> getEnrollees(
        @RequestParam(defaultValue = "0") int page,
        @RequestParam(defaultValue = "20") int size) {
    return ApiResponse.ok(adminEnrolleesService.getEnrollees(PageUtil.of(page, size)));
}

@GetMapping("/enrollees/summary")
public ApiResponse<Map<String, Object>> getEnrolleeSummary() {
    return ApiResponse.ok(adminEnrolleesService.getSummary());
}
```

**新增 DTO**：
```java
public record EnrolleeListDto(
    Long id,
    String personaKey,
    String name,
    Integer age,
    String gender,
    String layerCode,      // L0-L5
    String riskTier,       // R0-R3
    Integer hgiScore,
    String phone,          // 脱敏：138****8000
    String community,
    LocalDate enrolledAt
) {}
```

**Service**：
```java
public Page<EnrolleeListDto> getEnrollees(Pageable pageable) {
    return healthProfileRepo.findAll(pageable).map(this::toEnrolleeListDto);
}

public Map<String, Object> getSummary() {
    long total = healthProfileRepo.count();
    // ... 各层级统计
    return Map.of("total", total, ...);
}
```

**前端**：`frontend/admin/pages/EnrolleesPage.tsx`
- 引入 `<Pagination>` 组件
- API 调用改为 `fetchEnrollees({ page, size })`
- 顶部统计改为独立 `fetchEnrolleeSummary()`

---

### 2.2 预约列表 `/admin/appointments`

**当前**：`AdminService.getAllAppointments()` → `List<Appointment>` 全量

**改后**：
- Controller 加 `page/size` 参数 + `/appointments/summary`
- Service 改 `Page<Appointment>` 返回
- **默认时间窗**：最近 30 天（`WHERE appointment_date > NOW() - 30 DAY`）
- 前端筛选栏显示 "最近 30 天"，可切换 "全部"

---

### 2.3 工单列表 `/admin/workorders`

**当前**：全量返回

**改后**：
- 同上模式
- **默认时间窗**：最近 90 天
- DTO：`WorkOrderListDto`（含状态、创建时间、负责人、摘要）

---

### 2.4 长护申请列表 `/admin/ltc/applications`

**当前**：`AdminLtcCenterController` → `List<LtcApplicationDto>` 全量

**改后**：
- 已有 DTO（`LtcApplicationDto`），只需加分页参数
- **无默认时间窗**（申请跨周期）

---

### 2.5 转诊工单 `/admin/referral-center/workqueue`

**当前**：`ReferralCenterService.listWorkQueue()` → `List<Referral>` 全量

**改后**：
- 加 `page/size` 参数
- **默认时间窗**：最近 90 天
- ⚠️ **V1 先用 Referral entity 直出**（赶 Batch 1 进度）
- **Batch 2 前必须收口 `ReferralListDto`**——entity 直出会暴露不该给前端的字段，且后端改表会直接影响前端

---

### 2.6 前端统一分页组件

**文件**：`frontend/admin/components/Pagination.tsx`

```typescript
interface PaginationProps {
  page: number;
  totalPages: number;
  totalElements: number;
  onPageChange: (page: number) => void;
}
```

功能：
- 上一页 / 当前页 / 下一页
- "第 X / Y 页 · 共 Z 条"
- 首页 / 末页快捷跳转
- `page=0` 时"上一页" disabled

**文件**：`frontend/admin/hooks/usePaginatedQuery.ts`

```typescript
function usePaginatedQuery<T>(
  endpoint: string,
  options: { size?: number; sort?: string; defaultFilters?: Record<string, string> }
): {
  data: T[];
  page: number;
  totalPages: number;
  totalElements: number;
  loading: boolean;
  error: string;
  setPage: (p: number) => void;
  setFilters: (f: Record<string, string>) => void;  // 内部自动 reset page=0
}
```

---

## 三、Batch 2 / Batch 3 列表（记录在案，Batch 1 完成后排期）

### Batch 2（8 个中风险）

| # | 接口 | 前端页面 |
|---|---|---|
| 6 | `/admin/ltc/orders` | 长护派单 |
| 7 | `/admin/ltc/fulfillment` | 长护履约 |
| 8 | `/admin/ltc/incidents` | 事件报告 |
| 9 | `/admin/ltc/review` | 质控审核 |
| 10 | `/admin/ltc/kpi` | 绩效结算 |
| 11 | `/doctor/residents` | 家医端患者列表 |
| 12 | `/doctor/tasks` | 家医端任务列表 |
| 13 | `/doctor/caregaps` | 家医端 CareGap |

### Batch 3（档案页 + 低风险）

| # | 改动 | 方式 |
|---|---|---|
| 14 | 参保人档案页 | "加载更多"按钮（不是标准分页）|
| 15 | 医疗/长护/体检记录 | cursor-based 逐步加载 |
| 16 | 剩余 LTC 列表 | 标准分页 |

### 不改的（配置类，量小稳定）

疾病规则库 / 保险产品 / SOP 模板 / KPI 规则 / 城市配置 — 数据 < 100 条。

---

## 四、压测清单（Batch 1 完成后执行）

| # | 测试项 | 方法 | 通过标准 |
|---|---|---|---|
| 1 | 5 个列表 page=0 响应时间 | curl + time | < 200ms |
| 2 | 翻到第 50 页响应时间 | curl page=50 | < 500ms |
| 3 | SQL 执行计划 | MySQL `EXPLAIN` | 走索引，不全表扫描 |
| 4 | size=101 保护阀 | curl size=101 | 实际返回 ≤ 100 条 |
| 5 | 1000 参保人 + 5000 工单 下翻页 | seed 数据 + 手测 | 无明显卡顿 |
| 6 | 筛选变化后翻页 | 前端改筛选条件 | 自动回第 1 页 |
| 7 | **前端真实交互耗时** | 点击翻页到表格稳定可交互 | **< 1 秒**（含状态更新+表格重渲染+分页组件刷新）|

---

## 五、工作量（修正版）

| 阶段 | 工作 | 后端 | 前端 | 合计 |
|---|---|---|---|---|
| 规范 + PageUtil | 本文档 + 工具类 | 0.5 天 | 0 | 0.5 天 |
| Batch 1 后端 | 5 Controller + 5 Service + 3 DTO + 5 summary | 3 天 | 0 | 3 天 |
| Batch 1 前端 | Pagination 组件 + usePaginatedQuery + 5 页面接入 | 0 | 3 天 | 3 天 |
| 压测 | 6 项测试 | 0.5 天 | 0.5 天 | 1 天 |
| **Batch 1 合计** | | | | **7.5 天** |
| Batch 2 | 8 接口 + 8 页面 | 2 天 | 3 天 | 5 天 |
| Batch 3 | 档案"加载更多" + 剩余 | 1 天 | 2 天 | 3 天 |
| **总计** | | | | **15.5 天（~3 周）** |

---

## 六、执行路线

```
Week 1：
  Day 1: 规范定稿 + PageUtil + Pagination 组件
  Day 2-3: Batch 1 后端（5 个 Controller + Service + DTO + summary）
  Day 4-5: Batch 1 前端（5 个页面接入分页）

Week 2：
  Day 1: Batch 1 压测 + 修复
  Day 2-5: Batch 2 全量（8 接口 + 8 页面）

Week 3：
  Day 1-3: Batch 3（档案"加载更多" + 剩余 LTC）
  Day 4: 全量回归测试
  Day 5: 文档更新 + 上线准备
```

**Batch 1 完成即可上线**——5 个高风险列表分页了，短期不会卡。Batch 2/3 可以上线后持续迭代。

---

## 变更日志

| 日期 | 版本 | 变更 |
|---|---|---|
| 2026-04-16 | V1.0 | 初版——统一规范 + Batch 1 实施计划 + 评审反馈全部采纳 |
