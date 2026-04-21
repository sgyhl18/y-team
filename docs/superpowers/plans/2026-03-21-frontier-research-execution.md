# 国际前沿跨学科课题研究系列 — 执行计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.
>
> **并行提示**：Phase 2 各批次（A批/B批/C批/D批/Synth批）内的5个任务相互独立，可使用 superpowers:dispatching-parallel-agents 批量并行。批次间有依赖（B批必须等A批全部完成后启动，以此类推）。

**Goal:** 执行28智能体研究系统，产出 ~20万字 的国际前沿跨学科课题研究系列，覆盖价值医疗、行为科学、AI风险预测、长护险科技化、SDOH五大课题。

**Architecture:** 三阶段执行。Phase 1：A9宪法智能体初始化研究框架；Phase 2：五课题各自独立执行「A框架→B英语案例→C非英语案例→D中国适配→Synth综合」流水线，课题间并行；Phase 3：A10新兴领域智能体 + 总报告综合智能体串行收尾。每个子智能体读取spec规范文档和前置输出，独立产出指定章节后提交。

**Tech Stack:** Claude 子智能体（Read/Write/WebSearch/Grep工具），Markdown 输出，Git 提交

---

## 输出文件结构

```
docs/research/
├── README.md                          # 研究系列总索引（Task 1产出）
├── 00_战略总报告.md                    # ~15,000字（Task 28产出）
├── 01_价值医疗与结果付费.md            # ~41,000字（Tasks 2+7+12+17+22产出）
├── 02_行为科学与数字健康依从性.md      # ~40,000字（Tasks 3+8+13+18+23产出）
├── 03_AI驱动的慢病风险预测.md          # ~38,000字（Tasks 4+9+14+19+24产出）
├── 04_长护险与老龄化经济科技化.md      # ~35,000字（Tasks 5+10+15+20+25产出）
├── 05_社会决定因素与健康公平.md        # ~30,000字（Tasks 6+11+16+21+26产出）
└── 06_新兴领域待补充清单.md            # ~8,000字（Task 27产出）
```

## 上下文文件（所有内容智能体必读）

- **规范文档**：`docs/superpowers/specs/2026-03-21-frontier-research-design.md`（核心规范，含结构要求、证据标准、各课题详细规划）

## 证据标注规则（所有内容智能体强制遵守）

| 证据类型 | 标注格式 |
|---|---|
| 强证据（有机构+数据+年份） | `[来源: 机构名 年份]` |
| 中等证据（机构存在但细节不确定） | `[REF-VERIFY: 机构 年份, 建议核验]` |
| 2025年后前沿判断 | `[FRONTIER-2025+: 描述]` → 归入06文档 |
| 禁止 | 无来源的精确数字（"提升了23%"无来源） |

## 执行时序图

```
Phase 0: Task 0（目录初始化）
Phase 1: Task 1（A9宪法 + README）
Phase 2a: Tasks 2-6（A1-A5 框架智能体，可并行）
Phase 2b: Tasks 7-11（B1-B5 英语案例，可并行，等Phase 2a全部完成）
Phase 2c: Tasks 12-16（C1-C5 非英语案例，可并行，等Phase 2b全部完成）
Phase 2d: Tasks 17-21（D1-D5 中国适配，可并行，等Phase 2c全部完成）
Phase 2e: Tasks 22-26（Synth1-5 综合智能体，可并行，等Phase 2d全部完成）
Phase 3a: Task 27（A10 新兴领域，等Phase 2e全部完成）
Phase 3b: Task 28（总报告综合，等Task 27完成）
```

---

## Task 0: 初始化输出目录

**Files:**
- Create: `docs/research/README.md`（空占位符，Task 1覆盖）
- Create: `docs/research/00_战略总报告.md` 至 `docs/research/06_新兴领域待补充清单.md`（空占位符）

- [ ] **Step 1: 创建目录和占位符文件**

```bash
mkdir -p docs/research
for f in "00_战略总报告" "01_价值医疗与结果付费" "02_行为科学与数字健康依从性" "03_AI驱动的慢病风险预测" "04_长护险与老龄化经济科技化" "05_社会决定因素与健康公平" "06_新兴领域待补充清单"; do
  echo "# ${f}（待填充）" > "docs/research/${f}.md"
done
echo "# 研究系列总索引（待填充）" > docs/research/README.md
```

- [ ] **Step 2: 提交**

```bash
git add docs/research/
git commit -m "chore: 初始化前沿研究系列目录结构"
```

---

## Task 1: A9 宪法智能体 — 研究框架 + README

**角色:** 宪法智能体（A9）。建立整个研究系列的共享框架文档，并产出 README.md 研究总索引。

**Files:**
- Read: `docs/superpowers/specs/2026-03-21-frontier-research-design.md`
- Write: `docs/research/README.md`

**输出要求（~3,000字）：**

README.md 必须包含：
1. 研究系列定位（与培训手册的本质区别，用表格呈现）
2. 五大课题简介（每个50-100字，含核心研究问题）
3. 文档导航表（7个文档，适合受众，阅读顺序建议）
4. 证据质量说明（三档标注规则）
5. 研究局限性总体声明（知识截止2025年1月，NotebookLM补充指引）

- [ ] **Step 1: 读取规范文档**

读取 `docs/superpowers/specs/2026-03-21-frontier-research-design.md` 全文

- [ ] **Step 2: 撰写 README.md**

按上述输出要求撰写，中文，约3,000字，严禁编造具体数据

- [ ] **Step 3: 写入文件**

将内容写入 `docs/research/README.md`（覆盖占位符）

- [ ] **Step 4: 质量核验**

检查：包含五大课题简介 / 导航表 / 证据标注说明 / 研究局限声明

- [ ] **Step 5: 提交**

```bash
git add docs/research/README.md
git commit -m "docs: A9宪法智能体 - 研究系列README总索引"
```

---

## ─── PHASE 2a: 框架智能体（A1-A5）───
### 以下5个任务相互独立，可用 dispatching-parallel-agents 并行执行

---

## Task 2: A1 — 课题一框架（价值医疗理论基础）

**角色:** 子智能体A（框架与背景），负责课题一第一章。

**Files:**
- Read: `docs/superpowers/specs/2026-03-21-frontier-research-design.md`（第七节"课题一详细规划"）
- Append to: `docs/research/01_价值医疗与结果付费.md`

**输出要求（~6,000字）：**

产出课题一 **第一章：研究问题与背景**，包含：
- 1.1 核心研究问题定义（5条研究问题，逐一阐释）
- 1.2 价值医疗的历史演变（从按服务付费→P4P→VBC的演化轨迹）
- 1.3 理论框架综述（Porter价值主张、Triple Aim/Quadruple Aim框架）
- 1.4 研究范围说明

同时产出 **附录C 术语表草稿**（15-20个价值医疗专用术语，中英对照+定义）

**全程严格执行三档证据标注**。

- [ ] **Step 1: 读取规范第七节**
- [ ] **Step 2: 撰写第一章（约6,000字）+ 术语表草稿（约800字）**

在文件中追加：
- 文档标题行：`# 课题一：价值医疗与结果付费`
- 第一章完整内容（含1.1-1.4）
- `<!-- 附录C草稿 -->` 标记 + 术语表

- [ ] **Step 3: 写入 `docs/research/01_价值医疗与结果付费.md`**
- [ ] **Step 4: 验证** 第一章含1.1-1.4 / 有标注 / 术语表≥15条
- [ ] **Step 5: 提交**

```bash
git add docs/research/01_价值医疗与结果付费.md
git commit -m "docs: A1框架智能体 - 课题一第一章+术语表草稿"
```

---

## Task 3: A2 — 课题二框架（行为科学理论体系）

**角色:** 子智能体A（框架与背景），负责课题二第一章。

**Files:**
- Read: `docs/superpowers/specs/2026-03-21-frontier-research-design.md`（第八节"课题二详细规划"）
- Append to: `docs/research/02_行为科学与数字健康依从性.md`

**输出要求（~7,000字）：**

产出课题二 **第一章：研究问题与背景**，重点覆盖4个理论框架（每个≥500字）：
- **Nudge理论**（Thaler/Sunstein 2008，证据等级评估）
- **BJ Fogg行为模型**（行为=动机×能力×触发，健康应用）
- **自我决定理论SDT**（自主/胜任/关联三需求）
- **跨理论模型TTM**（变化阶段与干预设计的对应）

还需包含：
- 1.1 核心研究问题（依从性失败的行为科学解释）
- 1.2 历史演变（从"病人不配合"到行为设计）
- 1.4 数字健康依从性的特殊性
- 附录C术语表草稿（15-20条）

**全程严格执行三档证据标注**。

- [ ] **Step 1: 读取规范第八节**
- [ ] **Step 2: 撰写第一章（约7,000字）+ 术语表草稿**

在文件中追加标题行 `# 课题二：行为科学与数字健康依从性`

- [ ] **Step 3: 写入文件**
- [ ] **Step 4: 验证** 4个理论框架均有实质内容 / 有证据等级判断
- [ ] **Step 5: 提交**

```bash
git add docs/research/02_行为科学与数字健康依从性.md
git commit -m "docs: A2框架智能体 - 课题二第一章+术语表草稿"
```

---

## Task 4: A3 — 课题三框架（AI慢病预测方法论）

**角色:** 子智能体A（框架与背景），负责课题三第一章。

**Files:**
- Read: `docs/superpowers/specs/2026-03-21-frontier-research-design.md`（第九节"课题三详细规划"）
- Append to: `docs/research/03_AI驱动的慢病风险预测.md`

**输出要求（~6,000字）：**

产出课题三 **第一章：研究问题与背景**，包含：
- 1.1 核心研究问题（ML vs规则引擎对比、偏见问题、可解释性、部署失败、联邦学习）
- 1.2 慢病风险预测演变（Framingham评分→EHR→ML→联邦学习）
- 1.3 理论框架：
  - 预测建模方法论（统计 vs ML对比）
  - 算法公平性框架（group/individual fairness）
  - 可解释AI在医疗中的监管背景
- 1.4 数据源分类（理赔/EHR/可穿戴/SDOH）
- 附录C术语表草稿

**全程严格执行三档证据标注**。

- [ ] **Step 1-5**: 同上流程，追加标题 `# 课题三：AI驱动的慢病风险预测`

```bash
git commit -m "docs: A3框架智能体 - 课题三第一章+术语表草稿"
```

---

## Task 5: A4 — 课题四框架（长护险老龄化经济）

**角色:** 子智能体A（框架与背景），负责课题四第一章。

**Files:**
- Read: `docs/superpowers/specs/2026-03-21-frontier-research-design.md`（第十节"课题四详细规划"）
- Append to: `docs/research/04_长护险与老龄化经济科技化.md`

**输出要求（~6,000字）：**

产出课题四 **第一章**，包含：
- 1.1 核心研究问题（老龄化经济压力/LTC可持续性/质量标准/科技应用）
- 1.2 长护险历史演变（德国1995→日本2000→各国改革轨迹）
- 1.3 理论框架：
  - LTC经济模型（moral hazard/crowding-out）
  - 照护质量测量（RAI/MDS/InterRAI体系介绍）
  - 去机构化理论
- 1.4 科技介入机会与限制
- 附录C术语表草稿

- [ ] **Step 1-5**: 同上，追加标题 `# 课题四：长护险与老龄化经济科技化`

```bash
git commit -m "docs: A4框架智能体 - 课题四第一章+术语表草稿"
```

---

## Task 6: A5 — 课题五框架（SDOH与健康公平）

**角色:** 子智能体A（框架与背景），负责课题五第一章。

**Files:**
- Read: `docs/superpowers/specs/2026-03-21-frontier-research-design.md`（第十一节"课题五详细规划"）
- Append to: `docs/research/05_社会决定因素与健康公平.md`

**输出要求（~6,000字）：**

产出课题五 **第一章**，包含：
- 1.1 核心研究问题（SDOH影响量/整合方法/算法公平性/中国城乡差距）
- 1.2 SDOH概念演变（Black Report 1980→Marmot Review 2010→WHO框架）
- 1.3 理论框架：
  - WHO SDOH框架（Dahlgren-Whitehead彩虹模型）
  - 健康公平测量方法（绝对差/相对差/concentration index）
  - 算法偏见来源分类
- 1.4 SDOH与慢病管理交叉
- 附录C术语表草稿

- [ ] **Step 1-5**: 同上，追加标题 `# 课题五：社会决定因素与健康公平`

```bash
git commit -m "docs: A5框架智能体 - 课题五第一章+术语表草稿"
```

---

## ─── PHASE 2b: 英语国家案例智能体（B1-B5）───
### 等待 Phase 2a 全部完成后启动。5个任务可并行

> **B/C/D批次强制约束（本批及以下所有内容智能体）：每个事实性陈述必须就地包含 `[来源:...]`、`[REF-VERIFY:...]` 或 `[FRONTIER-2025+:...]` 之一。禁止将未标注的内容提交给Synth。Synth仅验证标注合规，不补做首次标注。**

---

## Task 7: B1 — 课题一英语案例（ACO + PCMH + NHS ICS）

**角色:** 子智能体B（英语国家案例），课题一。

**Files:**
- Read: `docs/superpowers/specs/2026-03-21-frontier-research-design.md`（第七节）
- Read: `docs/research/01_价值医疗与结果付费.md`（读取A1已产出的第一章作为背景）
- Append to: `docs/research/01_价值医疗与结果付费.md`

**输出要求（~10,000字）：**

产出课题一 **第二章（英语案例部分）**，3个案例每个1,500-2,500字：

**案例1：美国 Medicare Shared Savings Program（MSSP/ACO）**
- 政策背景（ACA 2010，ACO机制原理）
- 核心机制（共享节省比例、质量门槛、双边风险轨道）
- 量化结果（节省金额、质量指标变化） `[REF-VERIFY: CMS MSSP 2023 results]`
- 失败案例（退出的ACO、风险选择问题）
- 对研究问题的贡献

**案例2：美国 PCMH（Patient-Centered Medical Home）**
- NCQA认证标准演变
- P4P嵌入方式（PMPM支付 + 绩效奖金）
- 效果数据 `[REF-VERIFY: AHRQ PCMH evidence synthesis]`

**案例3：英国 NHS ICS（Integrated Care System, 2022-）**
- HSC Act 2022背景，42个ICS设计
- 资金池化机制
- 早期效果证据（有限，标注REF-VERIFY）
- 与ACO的结构差异

**证据标注**：每个事实性陈述必须带三档标注之一。

- [ ] **Step 1**: 读取规范第七节 + A1章节
- [ ] **Step 2**: 撰写3个案例（约10,000字），追加第二章标题
- [ ] **Step 3**: 写入文件
- [ ] **Step 4**: 验证 每案例≥1,500字 / 每个数字有标注 / 有失败分析
- [ ] **Step 5**: 提交

```bash
git add docs/research/01_价值医疗与结果付费.md
git commit -m "docs: B1智能体 - 课题一英语案例（ACO/PCMH/NHS ICS）"
```

---

## Task 8: B2 — 课题二英语案例（JAMA Meta分析 + Livongo + NHS BIT）

**角色:** 子智能体B（英语国家案例），课题二。

**Files:**
- Read: `docs/superpowers/specs/2026-03-21-frontier-research-design.md`（第八节）
- Read: `docs/research/02_行为科学与数字健康依从性.md`
- Append to: `docs/research/02_行为科学与数字健康依从性.md`

**输出要求（~11,500字）：**

**案例1：JAMA/Lancet 健康依从性干预Meta分析**（~2,000字）
- 2-3项权威Meta分析综述
- 干预类型效果矩阵 `[REF-VERIFY: 具体meta分析]`
- 干预失效场景

**案例2：Livongo 糖尿病数字疗法**（~2,500字）
- 产品机制（BGM+AI coaching）
- 临床结果（HbA1c改善）`[REF-VERIFY: Livongo clinical studies]`
- 商业模式与Teladoc合并后演变

**案例3：NHS Behavioural Insights Team（BIT）**（~2,500字）
- EAST框架（Easy/Attractive/Social/Timely）
- 医疗依从性干预实验结果 `[REF-VERIFY: NHS BIT health trials]`

**货币激励系统综述**（~1,500字，第三章素材）：
- 短期激励有效场景 vs 反效应场景
- 外在动机挤出内在动机 `[来源: Gneezy & Rustichini 2000, QJE]`

- [ ] **Step 1-5**: 产出约11,500字

```bash
git commit -m "docs: B2智能体 - 课题二英语案例（JAMA Meta/Livongo/NHS BIT）"
```

---

## Task 9: B3 — 课题三英语案例（5个AI预测案例）

**角色:** 子智能体B（英语国家案例），课题三。

**Files:**
- Read: `docs/superpowers/specs/2026-03-21-frontier-research-design.md`（第九节）
- Read: `docs/research/03_AI驱动的慢病风险预测.md`
- Append to: `docs/research/03_AI驱动的慢病风险预测.md`

**输出要求（~12,000字）：**

5个案例，每案例1,500-2,500字：

**案例1：ASCVD预测 PCE vs ML 头对头**
- PCE局限性 + ML挑战研究综述 `[REF-VERIFY: Weng et al 2017; 其他JACC/Circulation研究]`
- ML赢/平/输的场景总结

**案例2：Google/DeepMind 糖尿病视网膜病变**
- Nature/Nature Medicine 关键论文 `[来源: Gulshan et al Nature 2016; Liu et al Nature Medicine 2019]`
- 泰国/英国部署差异与Moorfields争议

**案例3：Epic Systems 再住院预测 + 种族偏见**
- Obermeyer 2019 Science 核心发现 `[来源: Obermeyer et al, Science 2019]`
- Epic回应与修正机制

**案例4：CMS Medicare 欺诈检测ML**
- 规则引擎→ML增强路径 `[REF-VERIFY: CMS OIG reports]`

**案例5：UK Biobank 多病种预测**
- 50万人队列的研究价值
- 研究→临床部署的gap `[REF-VERIFY: UK Biobank papers]`

- [ ] **Step 1-5**: 产出约12,000字

```bash
git commit -m "docs: B3智能体 - 课题三英语案例（5个AI预测案例）"
```

---

## Task 10: B4 — 课题四英语案例（日本介护保险 + 美国PACE）

**角色:** 子智能体B（英语国家案例），课题四。

**Files:**
- Read: `docs/superpowers/specs/2026-03-21-frontier-research-design.md`（第十节）
- Read: `docs/research/04_长护险与老龄化经济科技化.md`
- Append to: `docs/research/04_长护险与老龄化经济科技化.md`

**输出要求（~8,000字）：**

**案例1：日本介护保险（2000-至今）**（~5,000字）
- 1990年代背景（黄金计划）
- 2000年设计（强制参保、7级评估、两节点分担）
- 数字化路径（ケアプランデータ连携）
- 成本控制机制演变（2012/2015/2018改定）
- 量化数据 `[REF-VERIFY: 厚生労働省介護保険事業状況報告]`
- 系统性挑战（照护工人短缺、保险费上涨）

**案例2：美国 PACE**（~3,000字）
- 起源（On Lok 1973）
- 资金模式（Medicare+Medicaid capitation）
- IDT跨学科团队模型
- 覆盖规模与效果 `[REF-VERIFY: CMS PACE evaluation]`
- 城市导向局限性

- [ ] **Step 1-5**: 产出约8,000字

```bash
git commit -m "docs: B4智能体 - 课题四英语案例（日本介护/美国PACE）"
```

---

## Task 11: B5 — 课题五英语案例（Marmot Review + Kaiser Permanente + UPMC + Obermeyer）

**角色:** 子智能体B（英语国家案例），课题五。

**Files:**
- Read: `docs/superpowers/specs/2026-03-21-frontier-research-design.md`（第十一节）
- Read: `docs/research/05_社会决定因素与健康公平.md`
- Append to: `docs/research/05_社会决定因素与健康公平.md`

**输出要求（~10,000字）：**

**案例1：Marmot Review 与 WHO SDOH框架**（~2,500字）
- 英国健康不平等委员会2010核心发现 `[来源: Marmot M et al 2010, Fair Society Healthy Lives]`
- 6条政策行动领域
- 2020年10年后评估结论 `[来源: Marmot et al 2020]`

**案例2：Kaiser Permanente HealthConnect SDOH整合**（~2,500字）
- PRAPARE/AHC-HRSN筛查工具嵌入
- 慢病结局影响数据 `[REF-VERIFY: KP SDOH integration studies]`
- 社区资源连接机制

**案例3：UPMC 社区健康投资**（~2,000字）
- 食物不安全/住房干预设计
- ROI数据 `[REF-VERIFY: UPMC community benefit reports]`

**案例4：Obermeyer 2019 Science 深度解析**（~3,000字）
- 研究设计与核心发现 `[来源: Obermeyer et al, Science 2019, 366(6464)]`
- 偏见机制（成本替代健康状况）
- 修正方案与对所有医疗AI的通用警示

- [ ] **Step 1-5**: 产出约10,000字

```bash
git commit -m "docs: B5智能体 - 课题五英语案例（Marmot/KP/UPMC/Obermeyer）"
```

---

## ─── PHASE 2c: 非英语国家案例智能体（C1-C5）───
### 等待 Phase 2b 全部完成后启动。5个任务可并行

---

## Task 12: C1 — 课题一非英语案例（荷兰Buurtzorg + 德国Selektivverträge + 新加坡Healthier SG）

**角色:** 子智能体C（非英语国家案例），课题一。

**Files:**
- Read: `docs/superpowers/specs/2026-03-21-frontier-research-design.md`（第七节）
- Read: `docs/research/01_价值医疗与结果付费.md`
- Append to: `docs/research/01_价值医疗与结果付费.md`

**输出要求（~7,500字）：**

**案例4：荷兰 Buurtzorg**（~2,500字）
- Jos de Blok 2006创立背景
- 去科层化12人自组织团队模型
- 成本对比 `[REF-VERIFY: Ernst & Young Buurtzorg evaluation 2009/2011]`
- BuurtzorgWeb协作工具
- 失败与争议（扩张局限）

**案例5：德国 Selektivverträge（选择性合同）**（~2,500字）
- GKV多支付方竞争体系
- §73b/140a法律基础
- AOK/Barmer的P4P合同设计
- 效果证据 `[REF-VERIFY: SVR-Gesundheit reports]`

**案例6：新加坡 Healthier SG（2023-）**（~2,500字）
- 人口老龄化与慢病背景
- 全科医生绑定制度（GP Enrolment）
- 健康计划个性化机制
- 早期覆盖数据 `[REF-VERIFY: MOH Singapore reports]`

- [ ] **Step 1-5**: 产出约7,500字

```bash
git commit -m "docs: C1智能体 - 课题一非英语案例（Buurtzorg/德国/新加坡）"
```

---

## Task 13: C2 — 课题二非英语案例（德国mHealth + 日本健保依从性）

**角色:** 子智能体C（非英语国家案例），课题二。

**Files:**
- Read: `docs/superpowers/specs/2026-03-21-frontier-research-design.md`（第八节）
- Read: `docs/research/02_行为科学与数字健康依从性.md`
- Append to: `docs/research/02_行为科学与数字健康依从性.md`

**输出要求（~5,000字）：**

**案例4：德国 DAK/TK 疾病基金 mHealth 项目**（~2,000字）
- DiGA监管框架（DIGA-V 2019）
- 代表性mHealth依从性RCT `[REF-VERIFY: 德国GKV数字健康RCT文献]`

**案例5：日本健康保険組合 依从性激励**（~2,000字）
- 特定健診义务体系
- ポイント制度（积分激励设计）
- 成效数据 `[REF-VERIFY: 厚生労働省特定健診推進実績]`
- 集体主义与合规行为

**跨文化提醒设计证据**（~1,000字，第三章素材）：
- 东亚 vs 西方通知频率/内容偏好研究 `[REF-VERIFY]`

- [ ] **Step 1-5**: 产出约5,000字

```bash
git commit -m "docs: C2智能体 - 课题二非英语案例（德国/日本）"
```

---

## Task 14: C3 — 课题三非英语案例（以色列Maccabi HMO + 爱沙尼亚EHR）

**角色:** 子智能体C（非英语国家案例），课题三。

**Files:**
- Read: `docs/superpowers/specs/2026-03-21-frontier-research-design.md`（第九节）
- Read: `docs/research/03_AI驱动的慢病风险预测.md`
- Append to: `docs/research/03_AI驱动的慢病风险预测.md`

**输出要求（~5,000字）：**

**案例6（主）：以色列 Maccabi HMO 风险分层**（~3,000字）
- 250万成员，1973年成立，20年EHR积累
- 慢病预测模型发表记录 `[REF-VERIFY: Maccabi数据库论文]`
- KMD知识管理系统的临床集成
- 与美国HMO的结构差异
- 局限性：人口相对同质化

**案例7（可选）：爱沙尼亚 X-Road + 国家EHR + AI**（~2,000字）
- X-Road数字基础设施
- EU AI Act合规环境下的医疗AI部署
- 数据主权机制 `[REF-VERIFY: Estonia e-health papers]`

- [ ] **Step 1-5**: 产出约5,000字

```bash
git commit -m "docs: C3智能体 - 课题三非英语案例（Maccabi/爱沙尼亚）"
```

---

## Task 15: C4 — 课题四非英语案例（德国Pflegeversicherung + 荷兰AWBZ + 新加坡CareShield）

**角色:** 子智能体C（非英语国家案例），课题四。

**Files:**
- Read: `docs/superpowers/specs/2026-03-21-frontier-research-design.md`（第十节）
- Read: `docs/research/04_长护险与老龄化经济科技化.md`
- Append to: `docs/research/04_长护险与老龄化经济科技化.md`

**输出要求（~9,000字）：**

**案例3：德国 Pflegeversicherung**（~3,000字）
- 1995年立法（统一德国社会政策改革）
- 现金给付 vs 实物给付设计
- Pflegegrade 5级评估体系
- 可持续性危机 `[REF-VERIFY: GKV-Spitzenverband Pflegestatistik]`

**案例4：荷兰 AWBZ改革 → WLZ + 去机构化**（~3,000字）
- 2015年改革（AWBZ拆分为WLZ/WMO/Zvw）
- 去机构化的社会效果
- 非正式照护者负担 `[REF-VERIFY: SCP荷兰社会文化规划局]`

**案例5：新加坡 CareShield Life（2020-）**（~3,000字）
- ElderShield → CareShield Life改革历程
- 强制参保、政府补贴机制
- 亚洲文化：家庭照护义务 vs 国家责任 `[REF-VERIFY: MOH Singapore]`

- [ ] **Step 1-5**: 产出约9,000字

```bash
git commit -m "docs: C4智能体 - 课题四非英语案例（德国/荷兰/新加坡）"
```

---

## Task 16: C5 — 课题五非英语案例（中国农村慢病管理）

**角色:** 子智能体C（非英语国家案例），课题五。

**Files:**
- Read: `docs/superpowers/specs/2026-03-21-frontier-research-design.md`（第十一节）
- Read: `docs/research/05_社会决定因素与健康公平.md`
- Append to: `docs/research/05_社会决定因素与健康公平.md`

**输出要求（~4,000字）：**

**案例5：中国农村慢病管理与城乡健康公平**
- 新农合数据与城乡慢病患病率差距 `[REF-VERIFY: 国家卫生健康委员会统计年鉴]`
- 基本公卫服务包的SDOH背景
- 流动人口医保断档问题 `[REF-VERIFY: 人社部医保数据]`
- 数字健康对农村渗透（互联网医院/村医APP）
- 技术鸿沟的算法公平性影响

**证据标注**：优先引用官方机构数据。

- [ ] **Step 1-5**: 产出约4,000字

```bash
git commit -m "docs: C5智能体 - 课题五非英语案例（中国农村慢病）"
```

---

## ─── PHASE 2d: 中国适配智能体（D1-D5）───
### 等待 Phase 2c 全部完成后启动。5个任务可并行

---

## Task 17: D1 — 课题一中国适配（DRG/DIP与价值医疗）

**角色:** 子智能体D（中国语境适配），课题一。

**Files:**
- Read: `docs/superpowers/specs/2026-03-21-frontier-research-design.md`（第七节）
- Read: `docs/research/01_价值医疗与结果付费.md`（含已产出内容）
- Read: `frontend/rules/10-incentive-benefits.md`
- Read: `frontend/rules/12-ltc-kpi-rules.md`
- Read: `frontend/rules/07-pathway-tasks.md`
- Append to: `docs/research/01_价值医疗与结果付费.md`

**输出要求（~7,000字）：**

产出 **第四章：中国语境适配分析**：
- 4.1 中国医疗体制特殊性（公立主导、价格管控、医保谈判机制）
- 4.2 DRG/DIP改革是价值医疗吗？（与ACO/P4P的本质差异）
- 4.3 政策窗口分析（已具备/尚不具备的条件）
- 4.4 中国先行实践（浙江/福建医共体、医保"价值医疗"保险产品）
- 4.5 障碍与适配路径

- [ ] **Step 1**: 读取规范 + 三个HGI规则文档
- [ ] **Step 2**: 撰写第四章（约7,000字）
- [ ] **Step 3**: 追加到课题一文档
- [ ] **Step 4**: 验证（有具体政策分析/有HGI参照/有障碍分析）
- [ ] **Step 5**: 提交

```bash
git commit -m "docs: D1智能体 - 课题一第四章中国适配分析"
```

---

## Task 18: D2 — 课题二中国适配（数字健康依从性中国语境）

**角色:** 子智能体D（中国语境适配），课题二。

**Files:**
- Read: `docs/superpowers/specs/2026-03-21-frontier-research-design.md`（第八节）
- Read: `docs/research/02_行为科学与数字健康依从性.md`
- Read: `frontend/rules/10-incentive-benefits.md`
- Read: `frontend/rules/17-message-push.md`
- Append to: `docs/research/02_行为科学与数字健康依从性.md`

**输出要求（~5,000字）：**

产出 **第四章**：
- 4.1 中国数字健康依从性研究现状
- 4.2 文化因素（集体主义/面子文化/家庭决策结构）
- 4.3 监管环境（互联网医疗框架/DTx审批现状）
- 4.4 微信/支付宝生态干预可能性
- 4.5 障碍与适配路径

- [ ] **Step 1-5**: 产出约5,000字

```bash
git commit -m "docs: D2智能体 - 课题二第四章中国适配分析"
```

---

## Task 19: D3 — 课题三中国适配（中国AI医疗监管与数据现状）

**角色:** 子智能体D（中国语境适配），课题三。

**Files:**
- Read: `docs/superpowers/specs/2026-03-21-frontier-research-design.md`（第九节）
- Read: `docs/research/03_AI驱动的慢病风险预测.md`
- Read: `frontend/rules/01-hgi-h-score.md`
- Read: `frontend/rules/03-hgi-r-score.md`
- Append to: `docs/research/03_AI驱动的慢病风险预测.md`

**输出要求（~6,000字）：**

产出 **第四章**：
- 4.1 中国医疗AI数据基础（医保数据平台/HIS碎片化/跨机构流通障碍）
- 4.2 监管框架（NMPA第三类医疗器械/数安法/对AI训练的影响）
- 4.3 中国先行实践（平安好医生/微医AI分诊等）`[REF-VERIFY]`
- 4.4 与HGI规则引擎的ML化路径分析（基于H分/R分文档）
- 4.5 障碍与适配路径

- [ ] **Step 1-5**: 产出约6,000字

```bash
git commit -m "docs: D3智能体 - 课题三第四章中国适配分析"
```

---

## Task 20: D4 — 课题四中国适配（中国长护险政策现状）

**角色:** 子智能体D（中国语境适配），课题四。

**Files:**
- Read: `docs/superpowers/specs/2026-03-21-frontier-research-design.md`（第十节）
- Read: `docs/research/04_长护险与老龄化经济科技化.md`
- Read: `frontend/rules/11-ltc-risk-plan.md`
- Read: `frontend/rules/12-ltc-kpi-rules.md`
- Read: `frontend/rules/13-ltc-sop-templates.md`
- Append to: `docs/research/04_长护险与老龄化经济科技化.md`

**输出要求（~7,000字）：**

产出 **第四章**：
- 4.1 中国长护险特殊性（49城市试点→2023全国/评估标准碎片化）
- 4.2 政策窗口（已具备/尚不具备）
- 4.3 上海/成都/南通实施差异
- 4.4 科技公司参与机会（AI评估/照护机器人）
- 4.5 日本/德国经验适配可行性

- [ ] **Step 1-5**: 产出约7,000字

```bash
git commit -m "docs: D4智能体 - 课题四第四章中国适配分析"
```

---

## Task 21: D5 — 课题五中国适配（中国健康公平与SDOH）

**角色:** 子智能体D（中国语境适配），课题五。

**Files:**
- Read: `docs/superpowers/specs/2026-03-21-frontier-research-design.md`（第十一节）
- Read: `docs/research/05_社会决定因素与健康公平.md`
- Read: `frontend/rules/04-population-stratification.md`
- Read: `frontend/rules/16-city-config.md`
- Append to: `docs/research/05_社会决定因素与健康公平.md`

**输出要求（~5,000字）：**

产出 **第四章**：
- 4.1 中国SDOH结构（城乡二元/户籍/教育收入分层）
- 4.2 中国慢病健康不公平数据（城乡/区域/收入差距）
- 4.3 政策回应（分级诊疗/家庭医生签约）
- 4.4 算法公平性风险（基于L0-L5分层文档分析HGI的SDOH偏差）
- 4.5 障碍与适配路径

- [ ] **Step 1-5**: 产出约5,000字

```bash
git commit -m "docs: D5智能体 - 课题五第四章中国适配分析"
```

---

## ─── PHASE 2e: 综合智能体（Synth1-Synth5）───
### 等待 Phase 2d 全部完成后启动。5个任务可并行

---

## Task 22: Synth1 — 课题一完整报告整合

**角色:** 子智能体Synth，课题一。整合A1/B1/C1/D1输出，产出完整报告。

**Files:**
- Read: `docs/superpowers/specs/2026-03-21-frontier-research-design.md`（第四节标准结构 + 第七节 + 第十四节验收标准）
- Read: `docs/research/01_价值医疗与结果付费.md`（**完整读取**）
- Read: `frontend/rules/10-incentive-benefits.md`
- Read: `frontend/rules/12-ltc-kpi-rules.md`
- Read: `frontend/rules/07-pathway-tasks.md`
- **Overwrite**: `docs/research/01_价值医疗与结果付费.md`（覆写完整报告）

**Synth 专属任务（补充以下内容，与A/B/C/D输出整合）：**

1. **第二章引言与案例过渡段落**（每案例前200-300字的引言，案例间连接段）

2. **第三章：跨案例比较分析**（~5,000字）
   - 比较矩阵（6案例 × 8维度：保险逻辑/付费方式/激励对象/质量测量/规模/可及性/失败模式/中国可学度）
   - 成功要素提炼（跨案例共性3-5条）
   - 失败模式分类
   - 适用条件分析

3. **第五章：HGI战略启示**（~5,000字，基于三个HGI规则文档）
   - 现状差距诊断（HGI当前在哪个位置）
   - 0-12个月可行动项（具体可操作，非"要学习XXX"）
   - 1-3年演进路径
   - 3年以上战略方向
   - 实施优先级矩阵（影响×可行性）

4. **附录A**：核心文献综述表（≥15条，格式：作者|机构|年份|核心发现|证据等级|与课题关联）

5. **附录B**：关键数据汇总表

6. **附录D**：研究局限性声明（知识截止/强证据分类/趋势性判断/NotebookLM补充方向）

**验收标准（逐项确认后才能覆写文件）：**
- [ ] ≥4个有来源的真实国际案例（每案例≥1,500字）
- [ ] 比较矩阵≥6维度
- [ ] 第四章有具体中国分析（非泛泛）
- [ ] 第五章有具体可操作行动项
- [ ] 附录A≥15条（有机构名，非编造论文）
- [ ] 所有数字型结论有来源标注
- [ ] 所有趋势性判断归入附录D或06文档

- [ ] **Step 1**: 读取所有输入文件（规范+完整课题文档+3个HGI文档）
- [ ] **Step 2**: 验证B1/C1/D1证据标注合规，发现问题原地修正
- [ ] **Step 3**: 撰写过渡段落和章节引言
- [ ] **Step 4**: 撰写第三章
- [ ] **Step 5**: 撰写第五章（锚定HGI规则文档现状）
- [ ] **Step 6**: 整理附录A/B/D
- [ ] **Step 7**: 完整覆写课题一文档（保留A1/B1/C1/D1内容，添加Synth内容）
- [ ] **Step 8**: 逐条检查验收标准
- [ ] **Step 9**: 提交

```bash
git add docs/research/01_价值医疗与结果付费.md
git commit -m "docs: Synth1智能体 - 课题一完整报告（~41,000字）"
```

---

## Task 23: Synth2 — 课题二完整报告整合

**角色:** 子智能体Synth，课题二。

**Files:**
- Read: `docs/superpowers/specs/2026-03-21-frontier-research-design.md`（第四节 + 第八节 + 第十四节）
- Read: `docs/research/02_行为科学与数字健康依从性.md`（完整）
- Read: `frontend/rules/10-incentive-benefits.md`
- Read: `frontend/rules/17-message-push.md`
- Read: `docs/training/04_跨域整合一_慢病管理与激励设计的张力_培训手册.md`（若存在则读取）
- **Overwrite**: `docs/research/02_行为科学与数字健康依从性.md`

**Synth专属任务：**

1. **过渡段落与引言**
2. **第三章：跨案例比较分析**（~5,000字）
   - 行为干预有效性矩阵（短期vs长期 × 货币vs非货币 × 数字vs线下）
   - 货币激励双刃剑效应（整合B2货币激励综述素材）
   - 最有效干预组合
   - 失败模式（通知疲劳/内在动机挤出）
3. **第五章：HGI战略启示**（~5,000字）
   - 消息推送规则（17）频控现状诊断
   - 激励权益体系（10）行为设计缺口识别
   - 任务设计行为科学改造建议（具体到taskType级别）
   - 通知内容框架优化（基于EAST/Fogg）
4. **附录A/B/D**（≥15条文献）

- [ ] **Step 1-9**: 同Synth1流程

```bash
git commit -m "docs: Synth2智能体 - 课题二完整报告（~40,000字）"
```

---

## Task 24: Synth3 — 课题三完整报告整合

**角色:** 子智能体Synth，课题三。

**Files:**
- Read: `docs/superpowers/specs/2026-03-21-frontier-research-design.md`（第四节 + 第九节 + 第十四节）
- Read: `docs/research/03_AI驱动的慢病风险预测.md`（完整）
- Read: `frontend/rules/01-hgi-h-score.md`
- Read: `frontend/rules/03-hgi-r-score.md`
- **Overwrite**: `docs/research/03_AI驱动的慢病风险预测.md`

**Synth专属任务：**

1. **过渡段落与引言**
2. **第三章：跨案例比较分析**（~5,000字）
   - 比较矩阵（7案例 × 8维度：数据源/模型类型/可解释性/部署环境/监管路径/偏见风险/临床接受度/规模）
   - ML vs 规则引擎适用边界总结
   - 部署失败的系统性原因
3. **第五章：HGI战略启示**（~5,000字）
   - H分/R分规则引擎vs ML潜力差距诊断（基于规则文档）
   - ML化的前提条件（数据量/特征质量/监管）
   - 算法偏见预防具体措施
   - 可解释性设计建议
4. **附录A/B/D**（≥15条文献）

- [ ] **Step 1-9**

```bash
git commit -m "docs: Synth3智能体 - 课题三完整报告（~38,000字）"
```

---

## Task 25: Synth4 — 课题四完整报告整合

**角色:** 子智能体Synth，课题四。

**Files:**
- Read: `docs/superpowers/specs/2026-03-21-frontier-research-design.md`（第四节 + 第十节 + 第十四节）
- Read: `docs/research/04_长护险与老龄化经济科技化.md`（完整）
- Read: `frontend/rules/11-ltc-risk-plan.md`
- Read: `frontend/rules/12-ltc-kpi-rules.md`
- Read: `frontend/rules/13-ltc-sop-templates.md`
- **Overwrite**: `docs/research/04_长护险与老龄化经济科技化.md`

**Synth专属任务：**

1. **过渡段落与引言**
2. **第三章**（~5,000字）
   - 比较矩阵（5案例 × 8维度：险种结构/给付形式/质量测量/科技整合/可持续性/去机构化程度/亚洲适用性/中国借鉴度）
   - 长护险可持续性关键变量
   - 照护质量测量的国际收敛趋势
3. **第五章**（~5,000字）
   - 基于三个LTC规则文档的现状分析
   - 与InterRAI标准的差距
   - 照护师KPI科学化路径
   - AI评估工具引入时机
4. **附录A/B/D**（≥15条文献）

- [ ] **Step 1-9**

```bash
git commit -m "docs: Synth4智能体 - 课题四完整报告（~35,000字）"
```

---

## Task 26: Synth5 — 课题五完整报告整合

**角色:** 子智能体Synth，课题五。

**Files:**
- Read: `docs/superpowers/specs/2026-03-21-frontier-research-design.md`（第四节 + 第十一节 + 第十四节）
- Read: `docs/research/05_社会决定因素与健康公平.md`（完整）
- Read: `frontend/rules/04-population-stratification.md`
- Read: `frontend/rules/16-city-config.md`
- **Overwrite**: `docs/research/05_社会决定因素与健康公平.md`

**Synth专属任务：**

1. **过渡段落与引言**
2. **第三章**（~4,000字）
   - 比较矩阵（5案例 × 8维度）
   - SDOH对慢病结局影响量总结（vs临床因素）
   - 整合方法的可行条件
   - 算法公平性干预有效策略
3. **第五章**（~4,000字）
   - L0-L5分层与SDOH关系分析（基于分层规则文档）
   - 多城市配置的公平性影响
   - SDOH数据采集可行性
   - 健康公平监控指标建议
4. **附录A/B/D**（≥15条文献）

- [ ] **Step 1-9**

```bash
git commit -m "docs: Synth5智能体 - 课题五完整报告（~30,000字）"
```

---

## ─── PHASE 3a: 新兴领域智能体（A10）───
### 等待 Synth1-5 全部完成（Tasks 22-26 全部提交）后启动

---

## Task 27: A10 — 新兴领域待补充清单

**角色:** 新兴领域智能体（A10）。汇总五课题的`[FRONTIER-2025+]`标注，并补充已知的2024-2025年前沿框架。

**Files:**
- Read: `docs/superpowers/specs/2026-03-21-frontier-research-design.md`（第十三节"06文档结构"）
- Read: `docs/research/01_价值医疗与结果付费.md`（搜索`FRONTIER-2025+`）
- Read: `docs/research/02_行为科学与数字健康依从性.md`（同）
- Read: `docs/research/03_AI驱动的慢病风险预测.md`（同）
- Read: `docs/research/04_长护险与老龄化经济科技化.md`（同）
- Read: `docs/research/05_社会决定因素与健康公平.md`（同）
- Write: `docs/research/06_新兴领域待补充清单.md`

**输出要求（~8,000字）：**

格式严格按spec第十三节：

```
[COURSE-N] 课题编号
[TOPIC] 主题名称
[KNOWN-UP-TO-2025] 截止2025年1月已知内容（2-3句）
[FRONTIER-QUESTION] 2025年后需要回答的具体问题（1-2条）
[SEARCH-KEYWORDS] NotebookLM检索关键词（中英文各2-3个）
[EXPECTED-SOURCES] 建议查阅的期刊/机构/数据库
```

**必须覆盖**（spec第十三节 + 各课题FRONTIER标注）：
- LLM在临床决策支持（2024年后快速演进）
- 可穿戴设备+医保数据融合新进展
- GLP-1药物冲击慢病管理（ozempic效应）
- 中国DRG/DIP改革2024-2025新进展
- AI监管框架（FDA/EU AI Act/中国AI医疗器械）最新动态
- 联邦学习医疗数据2024年实践进展
- 各课题FRONTIER-2025+标注内容（全部汇总）

预计20-25个条目。

- [ ] **Step 1**: 读取5个课题报告，grep提取所有`FRONTIER-2025+`标注
- [ ] **Step 2**: 结合spec第十三节预设领域，组织条目
- [ ] **Step 3**: 按标准格式撰写每个条目（约300-400字/条）
- [ ] **Step 4**: 写入 `docs/research/06_新兴领域待补充清单.md`
- [ ] **Step 5**: 验证（≥20条目 / 格式规范 / 中英文关键词均有）
- [ ] **Step 6**: 提交

```bash
git add docs/research/06_新兴领域待补充清单.md
git commit -m "docs: A10新兴领域智能体 - 06新兴领域待补充清单（NotebookLM就绪）"
```

---

## ─── PHASE 3b: 总报告综合智能体───
### 等待 Task 27 完成后启动。不得提前启动

---

## Task 28: 总报告综合智能体 — 00_战略总报告

**角色:** 总报告综合智能体。读取五课题完整报告和新兴领域清单，提炼战略级洞察。

**Files:**
- Read: `docs/superpowers/specs/2026-03-21-frontier-research-design.md`（第十二节"总报告结构"）
- Read: `docs/research/01_价值医疗与结果付费.md`（重点读第三章/第五章/附录B）
- Read: `docs/research/02_行为科学与数字健康依从性.md`（同）
- Read: `docs/research/03_AI驱动的慢病风险预测.md`（同）
- Read: `docs/research/04_长护险与老龄化经济科技化.md`（同）
- Read: `docs/research/05_社会决定因素与健康公平.md`（同）
- Read: `docs/research/06_新兴领域待补充清单.md`
- Write: `docs/research/00_战略总报告.md`

**输出要求（~15,000字）：**

按spec第十二节结构：

**一、五大课题核心发现摘要**（每课题800-1,000字）
- 每课题2-3条最重要发现
- 最有力的国际证据引用
- 对中国/HGI最直接的启示

**二、跨课题战略洞察**（~3,000字）
穿越所有5课题的顶层结论3-5条（例如：数据质量是所有高级应用前提；行为改变可持续性普遍被高估；技术方案不能脱离制度环境）

**三、国际前沿 vs HGI现状差距矩阵**（表格）
5课题 × 6维度（建议：方法论成熟度/数据基础/激励机制/干预效果/规模化可行性/中国适配难度）

**四、HGI三年演进行动清单**（~5,000字）
- **0-12个月**：基于现有系统可立即着手（具体操作）
- **1-2年**：需技术/数据能力建设
- **2-3年**：需外部合作/政策窗口

每条行动项必须具体可执行（非"应该重视XXX"），标明依据的课题研究。

**五、研究局限性与后续建议**（~1,000字）
- 知识截止声明
- NotebookLM补充方向（与06文档对应）

- [ ] **Step 1**: 读取6个课题文档（重点：第三章/第五章/附录B）
- [ ] **Step 2**: 提炼五大课题摘要
- [ ] **Step 3**: 识别跨课题战略洞察
- [ ] **Step 4**: 构建差距矩阵
- [ ] **Step 5**: 整合行动清单
- [ ] **Step 6**: 写入 `docs/research/00_战略总报告.md`
- [ ] **Step 7**: 验证（5课题均有覆盖/行动项具体/差距矩阵完整）
- [ ] **Step 8**: 提交

```bash
git add docs/research/00_战略总报告.md
git commit -m "docs: 总报告综合智能体 - 00战略总报告完成"
```

---

## Task 29: 最终收尾与验收

- [ ] **Step 1: 字数检查**

```bash
for f in docs/research/*.md; do
  echo "=== $f ==="
  wc -c "$f"
done
```

- [ ] **Step 2: 逐课题验收清单**（对01-05.md各自确认）

- [ ] ≥4个有来源的真实国际案例（每案例≥1,500字）
- [ ] 有跨案例比较矩阵（≥6维度）
- [ ] 第四章有具体中国分析（非泛泛而谈）
- [ ] 第五章有具体可操作行动项（非"应该重视XXX"）
- [ ] 附录A有≥15条文献记录（有机构名，非编造论文细节）
- [ ] 所有数字型结论有来源标注
- [ ] 所有趋势性判断归入附录D或06文档

- [ ] **Step 3: 最终提交**

```bash
git add docs/research/
git commit -m "docs: 国际前沿课题研究系列完成 — 全7文档 ~20万字"
```

---

*计划版本：v1.0 | 2026-03-21 | 总任务数：29（含最终收尾）*
