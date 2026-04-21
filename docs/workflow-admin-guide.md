# Workflow 管理端操作手册

> 面向管理员角色。日常运营使用参考。
> 对应前端模块：侧边栏 → **引擎调试** → **Workflow 管理** + **Orchestrate 工具台**

---

## 一、管理端就这两个模块吗？

**是的,管理员一共 2 个模块**。两个模块各自职责：

| 模块 | 用途 | 读/写 |
|---|---|---|
| **Workflow 管理** | 查看和操作**已存在的** Plan(综合管理计划)/ Bundle(任务包)/ Step(任务步骤)| 读 + 写 |
| **Orchestrate 工具台** | **手动触发**生成新的 Plan(正常流程是后端规则自动触发,这个是管理员兜底)| 写 |

两个模块都是**运维工具**,日常主要是医生和参保人在跑,管理员只在异常场景下介入。

---

## 二、3 个日常使用场景(学会这 3 个就够了)

### 场景 A · 看某个人的所有 Plan 进度(最常用)

**用途**:运营问"王大妈的综合管理计划现在走到哪一步了?"

1. 侧边栏 → **Workflow 管理**
2. 在列表里找到参保人(按 `参保人` 列搜或目测 `li_mother`)
3. 点"查看 / 操作"打开详情 Modal
4. **详情 / 操作** Tab 里:
   - 顶部看 Plan 状态(ACTIVE 进行中 / CANCELLED 已取消 / COMPLETED 已完成)
   - 展开 `任务包` 看每个 Bundle 的进度条(几 / 几 完成)
   - 再展开 Bundle 看每个 Step 的具体状态
5. 切到 **审计轨迹** Tab 看谁、什么时候、为啥做了操作

**什么都不要点按钮** —— 纯查看。

---

### 场景 B · 医生说"我管不到某个人的 Plan,帮我处理下"

这是**医生端权限够不到**的场景。医生只能操作签约范围内的人,如果某个 Plan 的人跟医生没签约,医生端看不到。管理员兜底。

可做的操作:

| 操作 | 按钮 | 什么时候用 |
|---|---|---|
| **关闭 Plan** | 红色 `关闭 Plan (admin)` | 医生说"这个计划应该结束了,但我权限不够",管理员兜底关闭 |
| **变更阶段** | 蓝色 `变更阶段` | 推进 plan 从评估期 → 维持期等 |
| **提前关闭 Bundle** | 红色 `提前关闭` | 某个任务包不适用了,单独关掉它不动其他 |
| **重激活 Bundle** (admin only) | 翠绿 `重激活 (admin)` | 误关了,恢复 |
| **Step 完成 / 跳过** | 绿 `完成` / 灰 `跳过` | 帮医生代操作单条 |

⚠️ **关闭 Plan 会级联关闭所有下属 Bundle + TODO Step,不可撤销**(红底警告已经提示)

---

### 场景 C · 手动给某个人触发新 Plan(测试 / 兜底)

**用途**:
- 研发测试新规则
- 运营怀疑某人该有 Plan 但没有,手动触发看看
- 医生请求重新跑一遍 orchestrate

1. 侧边栏 → **Orchestrate 工具台**
2. **Step 1 · 选 Persona**:点 9 个 demo persona 卡片之一,或输入自定义 personaKey
3. 勾不勾 `realtime=true`:
   - **不勾(默认)**:读 `cfe_feature_result` 缓存,快,日常用
   - **勾**:现场重跑 CFE 规则评估,慢 5-30 秒,仅在"缓存可能陈旧"时才勾(例如刚做了化验但 feature 还没 reevaluate)
4. **Step 2 · 点 Dry-run** —— **必须先跑**:
   - 看预览结果:会触发哪些 signal、会产生哪些 Bundle、会生成什么 Plan 决策
   - 如果 `触发的 Signals = 0`,说明这个人当前没有任何 TRUE feature → 什么都不会触发,执行也是空跑
   - 如果 `Plan 决策 = NO_OP`,说明虽然有 signal 但不满足任何 Plan 触发条件
5. **Step 3 · 确认执行** —— 红色区域按钮:
   - 只有 Dry-run 跑过才激活
   - 点击会弹 `window.confirm` 二次确认
   - 执行后会真实创建 Plan / Bundle / Step,走完整流程(发事件 + 落审计)
6. **Step 4 · 看结果**:翠绿 Success 卡显示 `activatedBundleIds`,跳"Workflow 管理"验证

---

## 三、名词对照(看不懂时查这里)

| 前端术语 | 后端 / DB | 直白解释 |
|---|---|---|
| **Plan** / 计划 | `personal_action_plan` | 某个人的**综合管理计划**(如"慢病双控计划")—— 顶层容器 |
| **Bundle** / 任务包 | `action_bundle_instance` | Plan 下的一组任务(如"高血压强化管理"、"糖尿病强化管理")|
| **Step** / 步骤 | `action_bundle_step_instance` | Bundle 里的单个任务(如"家庭血压监测"、"30 天复诊")|
| **Orchestrate** / 编排 | - | 把 signal(规则判断)→ Bundle proposal(候选)→ Plan decision(归属)串起来的算法流程 |
| **Signal** / 信号 | `cfe_feature_result` where `truth_state='TRUE'` | 规则引擎判定为 TRUE 的 feature(如 HTN_UNCONTROLLED)|
| **Dry-run** / 预览 | - | 只跑算法不持久化,预览会产生什么,验证后再执行 |
| **Phase** / 阶段 | Plan 的 current_phase 字段 | 评估期 → 启动期 → 维持期 → 复核期 四阶段 |

---

## 四、状态色系对照

| 颜色 | 状态 | 含义 |
|---|---|---|
| 🔵 **蓝** | ACTIVE | 进行中(主要状态)|
| 🟡 **琥珀** | DRAFT | 待启动(刚创建还没激活)|
| 🟢 **翠绿** | COMPLETED | 已完成(目标达成)|
| ⚫ **灰** | CANCELLED / TERMINATED / EXPIRED / SUPPRESSED | 各类终态(已结束)|
| 🟣 **靛蓝** | PROPOSED | 仲裁提议中(瞬态,很快会变 ACTIVE)|

---

## 五、什么时候不应该手动操作

❌ **不要做**：
- 看某个 Plan 不顺眼就 `关闭 Plan` —— 除非医生明确要求
- 连续 `重激活` 多个 Bundle 来测试 —— 会污染审计轨迹
- 随便在 Orchestrate 工具台点 `realtime=true` —— 慢且可能影响缓存
- 看到 Plan 卡在 DRAFT 就 `变更阶段` 推进 —— DRAFT→ACTIVE 是后端自动的,手动改是反模式
- 看到 plan_code 重复就觉得有 bug —— **Plan 是可以多代并存的**,一个 persona 历史上可以有多个同 planCode 的 Plan,只要同一时间最多一个 ACTIVE

✅ **应该做**：
- 先 `Dry-run` 再执行(Orchestrate 工具台的默认流程强制你这么做)
- 关闭任何东西都**必填 reason**(系统强制,会记进 `override_log` / `plan_change_log`)
- 定期看**审计轨迹** Tab,了解谁做了什么
- 有疑问先找研发确认,**不要自己拍脑袋操作**(管理员权限最大 = 出错代价也最大)

---

## 六、典型操作轨迹示例(看审计怎么读)

打开某 Plan → **审计轨迹** Tab,可能看到：

```
变更日志(plan_change_log)  3 条
  [PLAN_CLOSE] admin (ADMIN): 测试级联            2026-04-19 22:25
  [PHASE_CHANGE] admin (ADMIN): 测试改阶段         2026-04-19 22:15
  [PHASE_CHANGE] SYSTEM (SYSTEM): null             2026-04-19 21:50

事件流(health_event_log · PLAN_*)  2 条
  [PLAN_CLOSED] Plan closed(CANCELLED): ...        2026-04-19 22:25
  [PLAN_ACTIVATED] Plan activated: ...             2026-04-19 21:50
```

**解读**：
- 最早 21:50 系统自动激活(orchestrate 触发),自动 SYSTEM 操作
- 22:15 admin 手动变更阶段(你在 UI 点的那次)
- 22:25 admin 关闭 Plan(级联关 Bundle/Step)
- 对应 event_log 有 `PLAN_ACTIVATED` 和 `PLAN_CLOSED` 2 个事件

查 `展开状态对比` 按钮可以看 before/after JSON,确认具体字段变化。

---

## 七、紧急求助

| 症状 | 处理 |
|---|---|
| Plan 列表空 | 后端 orchestrate 还没触发任何 Plan,正常。手动 Orchestrate 工具台测一下 |
| 打开 Modal 转圈加载不动 | 刷新页面,检查网络 tab 是否有 403/404/500 |
| 关闭 Plan 后下属 Bundle 还是 ACTIVE | BUG,找研发(应该级联关) |
| Orchestrate Dry-run 返回 `Signals = 0` | 该 persona 目前没有 TRUE feature,可能人群画像和规则不匹配,正常 |
| 同一个 persona 有很多 CANCELLED plan | 正常,每次 close+重跑 orchestrate 会产生新 plan,老的自动变 CANCELLED |

---

**文档版本**：v1.0 · 2026-04-20 · 对应后端 S4 + 前端 S5.4 交付
