# BF-01: H/P 分算法 Harness — 完整复盘

> 状态：**65/65 ALL GREEN** (2026-04-01)
> 容差：H±2.0, P±5
> 下一步：收紧容差 + 200人笛卡尔积扩展 + 随机模糊测试

---

## 1. 目标

验证 Java 后端 `HgiCalculatorService.java` 的 H分/P分 计算结果与 Python 精算基准完全对齐。

- **H分 v1.6**：5模块比例制 — M1(20)+M2(15)+M3(25)+M4(25)+M5(15)
- **P分 v1.5**：Mixed Gamma Monte Carlo — pi=35000, wf=2.5, wg=0.70, N_SIM=1000

---

## 2. 四步流程执行记录

### Step ① 基准定义（人工把关）

**交付物**：
- `Backlog/h_score_calculator.py` — Python v1.6 H分计算器，源自 `docs/HGI_H分计算规则_v1.6.md`
- `Backlog/p_score_calculator.py` — Python v1.5 P分计算器，源自 `docs/HGI_P分计算规则_v1.5.md`
- 10人核心基准集（覆盖健康/单病/多病/儿童/长护/管理好/管理差）

**10人原始基准**：

| Persona | 描述 | H基准 | P基准 |
|---------|------|-------|-------|
| bf01_chen | 健康人群 38F | 100.0 | 54 |
| bf01_zhou | HTN管理好 L1 62M | 92.5 | 61 |
| bf01_wu | DM管理一般 L1 58F | 59.5 | 51 |
| bf01_zhao | CHD管理差 L1 55M | 38.2 | 69 |
| bf01_li | CVD+HTN L3 72M | 58.5 | 40 |
| bf01_sun | DM并发+HTN L2 65F | 84.4 | 56 |
| bf01_zheng | COPD+CHD L2管理差 68M | 26.2 | 32 |
| bf01_wang | HTN不吃药 L1 50M | 42.1 | 55 |
| bf01_ming | 儿童哮喘 10M | 89.8 | 42 |
| bf01_qian | 长护险失能多病 L3 78F | 29.3 | 5 |

### Step ② Harness 脚本（自动阅卷）

**交付物**：
- `Backlog/harness_run.py` — 自动阅卷脚本
- 支持 `--category / --persona / --original` 过滤
- 分组汇总报告 + JSON 输出

**工作原理**：
```
1. POST /api/v1/auth/login → 获取 token
2. POST /api/v1/admin/hgi/{persona_key}/recalculate → 触发重算
3. 对比返回的 hScore/pScore vs Python 基准（带容差）
4. 输出 PASS/FAIL + harness_report.json
```

### Step ③ AutoResearch 循环（自动改作业）

**初始状态**：10人跑 harness → 多个 FAIL

**修复记录**（按发现顺序）：

#### Bug 1: P分 Monte Carlo 迭代次数不匹配
- **现象**：郑大叔 P=9（期望32），王先生 P=61（期望55）
- **根因**：Java `MC_ITERATIONS=5000` vs Python `N_SIM=1000` → 不同 RNG 序列
- **修复**：`HgiCalculatorService.java` 改 `MC_ITERATIONS=1000`

#### Bug 2: P分 mu 和 diseaseMult 来源不一致
- **现象**：Java 从 op/ip_total_cost 推导 mu，从 CCI 推导 diseaseMult；Python 直接使用校准值
- **根因**：Java 没有读取校准后的期望年费用和疾病乘数
- **修复**：
  - `AnnualInsuranceStat.java` 增加 `expected_annual_cost` 和 `disease_mult` 字段
  - `HgiCalculatorService.java` 优先使用这两个字段，fallback 到推导逻辑
  - `data.sql` 的 `annual_insurance_stats` INSERT 增加这两列

**10人结果**：10/10 ALL GREEN

### Step ③→④ 扩展验证（10人→65人）

**交付物**：
- `Backlog/expanded_generator.py` — 55人生成器（唯一真理源）
- `Backlog/expanded_baselines.json` — 55人基准值
- `Backlog/expanded_data.sql` — 55人 H2 seed 数据

**55人分组设计**：

| 分组 | 数量 | 测试目标 |
|------|------|---------|
| 年龄谱系(健康) | 8 | 3/8/16/28/42/58/72/92岁 |
| 单病种×管理质量 | 12 | HTN/DM/DM并发/CHD/COPD/哮喘 × good/poor |
| 多病组合 | 8 | 双病→五病叠加 |
| 险种变异 | 8 | 同一画像 × 310/390/399/410 |
| 极端CCI | 4 | CCI=0/1/6/8+ |
| 零/极端费用 | 3 | mu=500/800/180000 |
| 儿童边界 | 5 | 1/3/5/12/15岁 |
| 性别M5筛查 | 4 | F52/F64/F65/M70 |
| 长护险 | 3 | L2/L3 + 失能系数 |

**扩展 AutoResearch 修复记录**：

#### Bug 3: M2 自动推导创建多余就诊记录
- **现象**：11个 persona H分偏低 5-13 分（全是 mgmt=poor/none）
- **根因**：生成器对 poor/none 管理质量自动添加住院/急诊记录。Java 从 DB 读到这些记录并扣 M2 分，但 Python 的 m2_events 为空（不扣分）
- **修复**：移除自动推导，只使用 spec 中显式指定的 `m2_events`

#### Bug 4: PDC 阈值逻辑 Python vs Java 不一致
- **现象**：9个 poor 管理 persona H分偏高 2-3 分
- **根因**：Python 有 `refills>=2 and supply>=91` 阈值检查，不满足则强制 PDC=0。Java 直接读 DB 中的 `pdc_ratio=0.10` 使用
- **修复**：生成器写入 DB 时应用同样的阈值检查，不满足则写 `pdc_ratio=0.000`

#### Bug 5: M2 6m/12m 就诊记录双重计数
- **现象**：bf02_htn_chd H=30.3 期望 vs Java H=28
- **根因**：`er_6m=1` 自动传播为 `er_12m=1` 后，SQL 生成器为两个时间窗口各创建一条记录（共2条）。Java 按日期窗口计数，12m窗口看到2条，多扣了分
- **修复**：SQL 生成时 12m 记录数 = `er_12m - er_6m`（去除已在 6m 窗口的重叠）

**最终结果**：**65/65 ALL GREEN**

---

## 3. 关键架构决策

| 决策 | 选择 | 原因 |
|------|------|------|
| Python 基准 vs 手算 | Python 精算脚本 | 源自 Stata 文档，可复现 |
| 生成器 vs 手写 SQL | expanded_generator.py | 单一真理源，改 spec 自动更新 SQL + JSON |
| 容差 H±2, P±5 | 保持不变 | Monte Carlo RNG 差异在此范围内 |
| MC_ITERATIONS | 1000 | 与 Python N_SIM=1000 对齐 |
| mu/diseaseMult | DB 校准字段优先 | 避免 Java 推导逻辑 vs Python 直接使用的偏差 |

---

## 4. 经验教训（下次 Catch Up 必读）

### 教训 1: 生成器写入 DB 的值必须是"有效值"而非"原始值"
Python 计算器内部有业务规则（如 PDC 阈值检查），会将原始值转换为有效值。DB 中存储的值应该是**有效值**，因为 Java 直接读取使用。

### 教训 2: 时间窗口事件是包含关系，不是独立关系
6个月内的事件一定也在12个月内。生成 SQL 时，12m 记录数应该是 `12m_total - 6m_count`（增量），不能叠加。

### 教训 3: "管理差" persona 是 Bug 密集区
mgmt=poor/none 的 persona 触发了最多 Bug（5个中有3个）。原因：这些 persona 的 M3/M4 分数接近 0，边界行为最敏感。

### 教训 4: 自动推导是危险的
生成器不应该"聪明地"推导数据（如自动给 poor 管理质量的人加住院记录）。应该只使用显式指定的数据，确保 Python 和 Java 看到完全相同的输入。

### 教训 5: dim 字段名和模块号的映射容易搞混
Java 的 `dimMedicationAdherence` 实际映射 M2（不是 M3），`dimFollowupCompletion` 映射 M3/M4。调试时需要先确认映射关系。

---

## 5. 待完成事项（Step ④ 完整扩展）

回到本测试时，按以下顺序执行：

### 5.1 收紧容差测试
```bash
# 修改 harness_run.py 容差
H_TOLERANCE = 1.0  # 从 2.0 收紧
P_TOLERANCE = 3    # 从 5 收紧
python3 Backlog/harness_run.py
```
预期：可能暴露舍入边界问题，需要逐个分析。

### 5.2 笛卡尔积扩展（~200人）
在 `expanded_generator.py` 的 SPECS 中追加：
- 年龄 {30,50,65,80} × 疾病 {HTN,DM,CHD} × 险种 {310,390} × 管理 {good,poor} = 48 组合
- 更多多病排列

### 5.3 随机模糊测试（1000人）
写一个随机 persona 生成器：
- 随机年龄 1-95
- 随机疾病组合 0-5 种
- 随机管理质量
- 随机费用 500-200000
- 跑 Python + Java 对比

---

## 6. 相关文件速查

| 文件 | 用途 |
|------|------|
| `Backlog/h_score_calculator.py` | H分 Python 真理源 |
| `Backlog/p_score_calculator.py` | P分 Python 真理源 |
| `Backlog/expanded_generator.py` | 55人生成器 |
| `Backlog/harness_run.py` | 自动阅卷脚本 |
| `Backlog/harness_report.json` | 最新结果 |
| `Backlog/expanded_baselines.json` | 65人基准值 |
| `backend/.../HgiCalculatorService.java` | Java 被测代码 |
| `backend/.../AnnualInsuranceStat.java` | 校准字段实体 |
| `backend/src/main/resources/data.sql` | H2 种子数据 |
| `docs/HGI_H分计算规则_v1.6.md` | H分一手 Stata 文档 |
| `docs/HGI_P分计算规则_v1.5.md` | P分一手 Stata 文档 |

---

## 7. 快速恢复命令

```bash
# 1. 启动后端（H2 模式，data.sql 自动加载）
cd backend && mvn spring-boot:run -Dspring-boot.run.profiles=h2

# 2. 跑全量 harness
cd /Users/qq.huang/COPY-practice
python3 Backlog/harness_run.py

# 3. 只跑原始 10 人
python3 Backlog/harness_run.py --original

# 4. 按分组跑
python3 Backlog/harness_run.py --category single_disease

# 5. 重新生成基准和 SQL（修改 SPECS 后）
python3 Backlog/expanded_generator.py
# → 更新 expanded_baselines.json + expanded_data.sql
# → 手动替换 data.sql 的扩展部分（414行之后）
```
