# 长护 SOP 模板规范

**前端接口**：`frontend/admin/api.ts → LtcSopTemplateConfig`
**管理页面**：`frontend/admin/pages/LtcSopTemplatesPage.tsx`
**后端端点**：`GET/POST/PUT /admin/ltc/config/sop-templates`

> ⚠️ SOP 模板是服务质量的操作规范，修改前须了解对应的临床/照护标准。evidence 类型和 role 枚举不得随意扩展。

---

## 一、类型枚举

### 执行角色 RoleType（4种）

| role | 中文 | 主要职责 |
|---|---|---|
| `照护师` | 照护师 | 日常生活照护、协助服务 |
| `护士` | 护士 | 临床护理、有创操作 |
| `康复师` | 康复师（PT/OT） | 康复训练、功能评估 |
| `通用` | 通用 | 评估类、不限执行角色 |

### 证据类型 EvidenceType（4种）

| evidenceType | 含义 |
|---|---|
| `照片` | 上传服务照片（如体位、创面） |
| `GPS+签名` | 采集GPS位置 + 客户/家属电子签名 |
| `音频` | 录制音频（如步态评估、交流记录） |
| `无` | 该步骤无需证据（执行即可） |

---

## 二、SopTemplate 数据结构

```typescript
interface SopTemplate {
  id: string;
  code: string;         // 唯一编码，如 'SOP-001'
  name: string;         // 模板名称
  role: RoleType;       // 执行角色
  version: string;      // 版本号，如 'v2.1'
  updatedAt: string;    // 最后更新日期
  steps: SopStep[];     // 操作步骤列表
}

interface SopStep {
  id: string;
  stepNo: number;       // 步骤序号（从1开始）
  description: string;  // 操作描述
  mandatory: boolean;   // 是否必须完成（false = 可选步骤）
  evidenceType: EvidenceType;
  riskHint: string;     // 风险提示（空字符串=无风险）
}
```

---

## 三、当前 10 条 SOP 模板（SOP-001 至 SOP-010）

| code | 名称 | role | 关键风险 | 步骤数 |
|---|---|---|---|---|
| SOP-001 | 翻身拍背操作规程 | 照护师 | 坠床/压疮 | 5 |
| SOP-002 | 进食照护规程 | 照护师 | 误吸 | 5 |
| SOP-003 | 口腔清洁规程 | 照护师 | 感染 | 4 |
| SOP-004 | 床上擦浴规程 | 照护师 | 感染 | 6 |
| SOP-005 | 压疮换药规程 | 护士 | 感染/操作意外 | 7 |
| SOP-006 | 血糖监测规程 | 护士 | 感染/异常值 | 4 |
| SOP-007 | 尿管护理规程 | 护士 | 感染 | 5 |
| SOP-008 | 跌倒风险评估 | 通用 | 跌倒 | 5 |
| SOP-009 | 认知状态评估 | 照护师 | — | （见代码） |
| SOP-010 | 康复训练规程 | 康复师 | — | （见代码） |

---

## 四、SOP-001 翻身拍背（详细示例）

| stepNo | 描述 | mandatory | evidenceType | riskHint |
|---|---|---|---|---|
| 1 | 评估患者意识及翻身禁忌 | ✅ | 照片 | 坠床风险 |
| 2 | 协助侧卧并调整体位至30° | ✅ | 照片 | — |
| 3 | 空掌拍背，自下而上，持续2分钟 | ✅ | 无 | — |
| 4 | 检查受压皮肤并记录异常 | ❌(可选) | 照片 | 压疮风险 |
| 5 | 记录完成时间并电子签收 | ✅ | GPS+签名 | — |

---

## 五、SOP-005 压疮换药（临床级示例）

| stepNo | 描述 | mandatory | evidenceType | riskHint |
|---|---|---|---|---|
| 1 | 核对医嘱及知情同意书 | ✅ | 照片 | — |
| 2 | 准备换药包，核查有效期 | ✅ | 照片 | — |
| 3 | 评估创面Pushkin分级并拍照存档 | ✅ | 照片 | 感染风险 |
| 4 | 清洁创面：生理盐水冲洗 | ✅ | 无 | 感染风险 |
| 5 | 按医嘱上药并覆盖敷料 | ✅ | 照片 | 操作意外 |
| 6 | 记录创面尺寸及分级变化 | ✅ | 照片 | — |
| 7 | 整理用物，电子签收 | ✅ | GPS+签名 | — |

---

## 六、与服务项目的关系

SOP 模板通过 `sopCode`（或 `serviceSopCode`）与服务项目（`14-ltc-service-items.md`）关联：
- 一个服务项目可以关联多个 SOP 步骤（嵌入 `sopSteps`）
- SOP 模板是可复用的独立规范，同一模板可被多个服务项目引用
- 服务执行时，照护师端按 SOP 步骤逐一操作并采集证据

---

## 七、禁止行为

- ❌ 不得自行扩展 EvidenceType（只能是：照片/GPS+签名/音频/无）
- ❌ 不得自行扩展 RoleType（只能是：照护师/护士/康复师/通用）
- ❌ 修改 mandatory 字段时需确认不破坏现有 KPI 扣分规则（SOP步骤缺失 −10分）
