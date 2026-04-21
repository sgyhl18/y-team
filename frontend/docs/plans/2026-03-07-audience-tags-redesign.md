# Audience Tags × Disease Queue Integration Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** 重构人群标签库（AudienceTagsPage），实现"入口识别层 × 管理分层"两轴标签体系，并将疾病队列的 populationTags 通过 `parentAudienceTag` 字段显式关联至人群标签库。

**Architecture:**
- `AudienceTag` 新增 `tagType`（LAYER/DISEASE/DEMOGRAPHIC）、`diseaseSystem`、`severity`、`relatedQueueCodes[]` 字段
- `DiseaseQueueRule` 新增 `parentAudienceTag?: string` 字段（指向 AudienceTag.value）
- `identificationRules` 从 JSON 字符串迁移为 typed object（`IdentificationRules`）
- AudienceTagsPage 完全重写为卡片网格 + 疾病系统分组 + 严重程度过滤 + accordion 展开

**Tech Stack:** React + TypeScript + Tailwind CSS + admin/api.ts (mock data)

---

## Task 1: 扩展 TypeScript 类型（admin/api.ts）

**Files:**
- Modify: `frontend/admin/api.ts` — lines ~1313-1340（AudienceTag + IdentificationRules 接口）
- Modify: `frontend/admin/api.ts` — lines ~3220-3228（DiseaseQueueRule 接口）

**Step 1: 更新 `AudienceTag` 接口，新增 4 个字段**

在 `AudienceTag` 接口中添加：
```typescript
export type AudienceTagType = 'LAYER' | 'DISEASE' | 'DEMOGRAPHIC';
export type DiseaseSeverity = 'SCREEN' | 'STABLE' | 'UNSTABLE' | 'COMP' | 'SEVERE' | 'POSTTX' | 'REHAB';
export type DiseaseSystem = '心血管代谢' | '肿瘤' | '肾脏泌尿' | '呼吸系统' | '神经精神' | '骨骼运动' | '免疫炎症' | '精神心理' | '健康人群' | '特殊通道';

export interface AudienceTag {
  id?: number;
  value: string;
  label: string;
  category?: string;
  layerCode?: string;
  definition?: string;
  identificationRules?: IdentificationRules;  // 从 string 改为 typed object
  sortOrder?: number;
  // ── 新增字段 ──
  tagType?: AudienceTagType;           // 'LAYER' | 'DISEASE' | 'DEMOGRAPHIC'
  diseaseSystem?: DiseaseSystem;       // 疾病系统分类（DISEASE 类型必填）
  severity?: DiseaseSeverity;          // 严重程度（DISEASE 类型必填）
  relatedQueueCodes?: string[];        // 关联的 DiseaseQueueRule.code 列表
}
```

**Step 2: 更新 `IdentificationRules` — 将 `ageMin`/`ageMax` 字段补充进去**

当前 `IdentificationRules` 接口缺少 `ageMin`/`ageMax`（但 mock 数据中有 `minAge`/`maxAge`）。统一为 `minAge`/`maxAge`：
```typescript
export interface IdentificationRules {
  logic: string;
  icdCodes?: string[];
  icdNote?: string;
  drugCodes?: string[];
  drugNote?: string;
  labRules?: LabRule[];
  visitRule?: string;
  pdcThreshold?: number;
  pdcNote?: string;
  exclusions?: string;
  minAge?: number;
  maxAge?: number;
  note?: string;
  components?: string[];
}
```

**Step 3: 更新 `DiseaseQueueRule` 接口，新增 `parentAudienceTag` 字段**

```typescript
export interface DiseaseQueueRule {
  code: string;
  name: string;
  diseaseCode: DiseaseCode;
  tier: PopulationTier;
  identificationRules: IdentificationRule;
  targetCount: number;
  currentCount: number;
  enrolledCount: number;
  parentAudienceTag?: string;  // 新增：关联的 AudienceTag.value（如 'V01_hypertension'）
}
```

**Verification:** `cd frontend && npx tsc --noEmit 2>&1 | tail -20` — 确保无新类型错误（原有错误可忽略）

---

## Task 2: 迁移 MOCK_AUDIENCE_TAGS（admin/api.ts）

**Files:**
- Modify: `frontend/admin/api.ts` — MOCK_AUDIENCE_TAGS 数组（lines ~1343-1459）

**迁移策略：**
1. 将 `identificationRules` 从 JSON 字符串改为直接使用 typed object（删除 `JSON.stringify`）
2. 为每个标签添加 `tagType`、`diseaseSystem`、`severity`（适用时）、`relatedQueueCodes`
3. 新增 6 个缺失的疾病标签

**Step 1: 全量替换 MOCK_AUDIENCE_TAGS**

完整替换内容如下（直接用 typed object，不再用 string）：

```typescript
const MOCK_AUDIENCE_TAGS: AudienceTag[] = [
  // ── L0 层（LAYER 类型）─────────────────────────────────────────────────────
  { id:1,  value:'L0_healthy', label:'低风险健康人', category:'健康状态', layerCode:'L0', sortOrder:1,
    tagType:'LAYER', diseaseSystem:'健康人群',
    definition:'近12月无慢病确诊；门诊费用低；无长期处方；HGI-H分≥70且R分≤20',
    identificationRules:{ logic:'COMPOSITE', exclusions:'近12月无ICD：E10-E14/I10-I15/I20-I25/I50/I63-I64/C00-C97/N18/J44', visitRule:'近12月门诊费用<3000元/年，无住院，连续用药<30天' } },
  { id:2,  value:'child', label:'儿童（0-18岁）', category:'年龄段', layerCode:'L0', sortOrder:2,
    tagType:'DEMOGRAPHIC', diseaseSystem:'健康人群',
    definition:'年龄0-18岁，参加居民医保，近12月无慢病确诊',
    identificationRules:{ logic:'AGE_RANGE', minAge:0, maxAge:18, visitRule:'年龄0-18岁；参保险种为城乡居民医保' },
    relatedQueueCodes:['HEALTHY_CHILD_QUEUE'] },

  // ── L1 层（LAYER 类型 + DISEASE 子标签）─────────────────────────────────────
  { id:3,  value:'L1_high_risk', label:'未病高危人群', category:'健康状态', layerCode:'L1', sortOrder:10,
    tagType:'LAYER', diseaseSystem:'心血管代谢',
    definition:'有高危因素（吸烟/肥胖/家族史）或检验异常（血脂/血糖/血压边缘）；HGI风险分R1–R2',
    identificationRules:{ logic:'ICD_OR_LAB', icdCodes:['Z82','R73.01','R73.09','E78.0','E78.5','R03.0'], labRules:[{name:'FPG',operator:'BETWEEN',value:'6.1',value2:'6.9',unit:'mmol/L'},{name:'HbA1c',operator:'BETWEEN',value:'5.7',value2:'6.4',unit:'%'},{name:'LDL-C',operator:'>=',value:'3.4',unit:'mmol/L'}] } },
  { id:4,  value:'L1_cancer_risk', label:'癌症高危（C01）', category:'肿瘤相关', layerCode:'L1', sortOrder:11,
    tagType:'DISEASE', diseaseSystem:'肿瘤', severity:'SCREEN',
    definition:'吸烟史或肿瘤家族史；肿瘤标志物异常；高危筛查超期>12月',
    identificationRules:{ logic:'ICD_OR_LAB', icdCodes:['Z80','Z80.0','Z80.3','Z15.0'], labRules:[{name:'CEA',operator:'>',value:'5',unit:'ng/mL'},{name:'AFP',operator:'>',value:'20',unit:'ng/mL'},{name:'CA125',operator:'>',value:'35',unit:'U/mL'},{name:'PSA',operator:'>',value:'4',unit:'ng/mL'}], exclusions:'已确诊C00-C97者使用C02-C06标签' },
    relatedQueueCodes:['CRC_SCREEN_QUEUE','LUNG_SCREEN_QUEUE','GC_SCREEN_QUEUE'] },
  { id:5,  value:'L1_metabolic_risk', label:'代谢高危（三高前期）', category:'心血管代谢', layerCode:'L1', sortOrder:12,
    tagType:'DISEASE', diseaseSystem:'心血管代谢', severity:'SCREEN',
    definition:'糖耐量异常/空腹血糖受损；血脂异常；血压边缘130-139/85-89；BMI上升',
    identificationRules:{ logic:'ICD_OR_LAB', icdCodes:['R73.0','E78.0','E78.5','R03.0','E66'], labRules:[{name:'FPG',operator:'BETWEEN',value:'6.1',value2:'6.9',unit:'mmol/L'},{name:'TG',operator:'>',value:'1.7',unit:'mmol/L'},{name:'SBP',operator:'BETWEEN',value:'130',value2:'139',unit:'mmHg'}] } },

  // ── L2 层（DISEASE 类型：稳定期）─────────────────────────────────────────────
  { id:6,  value:'L2_chronic_stable', label:'慢病稳定期', category:'慢性病', layerCode:'L2', sortOrder:20,
    tagType:'LAYER', diseaseSystem:'心血管代谢',
    definition:'慢病确诊明确；用药规律PDC≥80%；近6月无急性住院；复诊及关键检验基本完成',
    identificationRules:{ logic:'ICD_AND_PDC', icdCodes:['E10-E14','I10-I15','E78'], pdcThreshold:80, visitRule:'近6月无急性住院；近3月有复诊记录', exclusions:'近6月无I21/I63-I64急性事件住院' } },
  { id:7,  value:'V01_hypertension', label:'高血压稳定（V01）', category:'心血管代谢', layerCode:'L2', sortOrder:21,
    tagType:'DISEASE', diseaseSystem:'心血管代谢', severity:'STABLE',
    definition:'高血压ICD确诊，降压药PDC≥80%，近3月随访，近6月无急性心梗/心衰住院',
    identificationRules:{ logic:'ICD_AND_PDC', icdCodes:['I10','I11','I12','I13','I15'], drugCodes:['C02','C03AA','C03BA','C07','C08','C09'], pdcThreshold:80, labRules:[{name:'SBP',operator:'<',value:'140',unit:'mmHg'},{name:'DBP',operator:'<',value:'90',unit:'mmHg'}] },
    relatedQueueCodes:['HN_HTN_G3_COMP_QUEUE','HN_HTN_G3_HIGH_RISK'] },
  { id:8,  value:'V02_diabetes', label:'糖尿病稳定（V02）', category:'心血管代谢', layerCode:'L2', sortOrder:22,
    tagType:'DISEASE', diseaseSystem:'心血管代谢', severity:'STABLE',
    definition:'糖尿病ICD确诊，降糖药PDC≥80%，HbA1c有监测，近6月无急性并发症住院',
    identificationRules:{ logic:'ICD_AND_PDC', icdCodes:['E10','E11','E13','E14'], drugCodes:['A10A','A10B','A10BA02','A10BH','A10BJ','A10BK'], pdcThreshold:80, labRules:[{name:'HbA1c',operator:'in_range',unit:'%'},{name:'UACR',operator:'in_range',unit:'mg/g'}] },
    relatedQueueCodes:['DM_COMP_QUEUE','DM_COMP_HIGH_RISK'] },
  { id:9,  value:'V06_af', label:'房颤/抗凝管理（V06）', category:'心血管代谢', layerCode:'L2', sortOrder:23,
    tagType:'DISEASE', diseaseSystem:'心血管代谢', severity:'STABLE',
    definition:'房颤ICD确诊，抗凝药PDC≥80%，INR/肾功有监测，近6月无大出血或卒中',
    identificationRules:{ logic:'ICD_AND_PDC', icdCodes:['I48','I48.0','I48.1','I48.2','I48.9'], drugCodes:['B01AA03','B01AE07','B01AF01','B01AF02','B01AF03'], pdcThreshold:80, labRules:[{name:'INR',operator:'BETWEEN',value:'2.0',value2:'3.0',unit:''}] } },
  { id:10, value:'I01_ra', label:'类风湿/银屑病稳定（I01）', category:'免疫炎症', layerCode:'L2', sortOrder:24,
    tagType:'DISEASE', diseaseSystem:'免疫炎症', severity:'STABLE',
    definition:'类风湿/银屑病ICD确诊，免疫调节药PDC≥80%，DAS28/PASI评分稳定，感染筛查完成',
    identificationRules:{ logic:'ICD_AND_PDC', icdCodes:['M05','M06','L40','L40.0','L40.5'], drugCodes:['L04AA','L04AB','L04AC','L04AX','M01CB'], pdcThreshold:80, labRules:[{name:'DAS28',operator:'<',value:'3.2',unit:'分'},{name:'结核T-SPOT',operator:'screened',unit:''}] } },
  { id:11, value:'C05_cancer_remission', label:'肿瘤缓解随访（C05）', category:'肿瘤相关', layerCode:'L2', sortOrder:25,
    tagType:'DISEASE', diseaseSystem:'肿瘤', severity:'POSTTX',
    definition:'肿瘤治疗结束进入缓解/随访阶段，近6月无复发证据，按计划完成复查',
    identificationRules:{ logic:'ICD_AND_LAB', icdCodes:['Z08','Z08.0','Z08.7','Z85','Z85.0'], labRules:[{name:'肿瘤标志物',operator:'in_normal_range',unit:''},{name:'影像学复查',operator:'no_progression',unit:''}], exclusions:'近3月无进展/复发记录；无活跃化疗/靶向记录' } },

  // ── L3 层（DISEASE 类型：不稳定/并发症高危）──────────────────────────────────
  { id:12, value:'L3_chronic_unstable', label:'慢病控制差/并发症高危', category:'慢性病', layerCode:'L3', sortOrder:30,
    tagType:'LAYER', diseaseSystem:'心血管代谢',
    definition:'近12月急诊/住院频次上升；PDC<80%；Care Gap多；多病共存；30天内再入院',
    identificationRules:{ logic:'ICD_AND_VISIT_PATTERN', icdCodes:['I10-I15','E10-E14','E78'], pdcNote:'PDC<80%', visitRule:'近12月急诊≥2次 OR 住院≥1次；关键检验缺口≥2项（HbA1c/血脂/肾功超期）' } },
  { id:13, value:'V03_hypertension_dm_complex', label:'三高控制差/多病共存（V03）', category:'心血管代谢', layerCode:'L3', sortOrder:31,
    tagType:'DISEASE', diseaseSystem:'心血管代谢', severity:'COMP',
    definition:'高血压/糖尿病/血脂异常≥2项控制不达标；Care Gap≥2项；急诊住院增多',
    identificationRules:{ logic:'ICD_AND_VISIT_PATTERN', icdCodes:['I10','I11','I12','E11','E78','I25'], labRules:[{name:'HbA1c',operator:'>',value:'8.5',unit:'%'},{name:'SBP',operator:'>',value:'150',unit:'mmHg'},{name:'LDL-C',operator:'>',value:'3.4',unit:'mmol/L'}], pdcNote:'至少1种主要慢病药PDC<80%' } },
  { id:14, value:'V07_heart_failure', label:'心衰管理（V07）', category:'心血管代谢', layerCode:'L3', sortOrder:32,
    tagType:'DISEASE', diseaseSystem:'心血管代谢', severity:'UNSTABLE',
    definition:'心衰ICD确诊，近12月心衰住院≥1次，BNP/NT-proBNP有检测，连续45天无随访为Care Gap',
    identificationRules:{ logic:'ICD_AND_VISIT_PATTERN', icdCodes:['I50','I50.0','I50.1','I50.9','I11.0'], labRules:[{name:'BNP',operator:'>',value:'100',unit:'pg/mL'},{name:'NT-proBNP',operator:'>',value:'300',unit:'pg/mL'}], pdcThreshold:80, visitRule:'近12月心衰住院≥1次；随访间隔>45天为缺口' },
    relatedQueueCodes:['HF_QUEUE','HF_HIGH_RISK'] },
  { id:15, value:'K01_ckd_early', label:'CKD早期/糖肾（K01）', category:'肾脏泌尿', layerCode:'L3', sortOrder:33,
    tagType:'DISEASE', diseaseSystem:'肾脏泌尿', severity:'STABLE',
    definition:'CKD G1-G3，eGFR 30-89，合并糖尿病肾病或高血压肾损害，UACR异常',
    identificationRules:{ logic:'ICD_AND_LAB', icdCodes:['N18','N18.1','N18.2','N18.3','E11.2','I12.9'], labRules:[{name:'eGFR',operator:'BETWEEN',value:'30',value2:'89',unit:'mL/min/1.73m²'},{name:'UACR',operator:'>',value:'30',unit:'mg/g'}] },
    relatedQueueCodes:['CKD_QUEUE','CKD_HIGH_RISK'] },
  { id:16, value:'R01_copd', label:'COPD频繁急性加重（R01）', category:'呼吸系统', layerCode:'L3', sortOrder:34,
    tagType:'DISEASE', diseaseSystem:'呼吸系统', severity:'UNSTABLE',
    definition:'COPD ICD J44，近12月急性加重/住院≥2次，吸入药PDC<70%',
    identificationRules:{ logic:'ICD_AND_VISIT_PATTERN', icdCodes:['J44','J44.0','J44.1','J44.9'], labRules:[{name:'FEV1/FVC',operator:'<',value:'0.7',unit:''},{name:'FEV1%',operator:'<',value:'60',unit:'%'}], pdcNote:'吸入药PDC<70%', visitRule:'近12月急性加重住院≥2次 OR 急诊≥2次' },
    relatedQueueCodes:['COPD_QUEUE','COPD_HIGH_RISK'] },
  { id:17, value:'R02_severe_asthma', label:'重度哮喘（R02）', category:'呼吸系统', layerCode:'L3', sortOrder:35,
    tagType:'DISEASE', diseaseSystem:'呼吸系统', severity:'SEVERE',
    definition:'重度持续性哮喘，近12月口服激素≥3月或急诊≥2次，评估生物制剂适应症',
    identificationRules:{ logic:'ICD_AND_VISIT_PATTERN', icdCodes:['J45.5','J45.50','J45.51','J46'], labRules:[{name:'FeNO',operator:'>',value:'50',unit:'ppb'},{name:'血嗜酸粒细胞',operator:'>=',value:'300',unit:'/μL'},{name:'IgE',operator:'>',value:'30',unit:'IU/mL'}], visitRule:'近12月口服激素≥3月 OR 急诊/住院≥2次' } },
  { id:18, value:'I02_ibd', label:'IBD中重度（I02）', category:'免疫炎症', layerCode:'L3', sortOrder:36,
    tagType:'DISEASE', diseaseSystem:'免疫炎症', severity:'SEVERE',
    definition:'IBD中重度活动期，近12月住院/急诊≥1次，肠镜随访缺口，生物制剂使用中',
    identificationRules:{ logic:'ICD_AND_VISIT_PATTERN', icdCodes:['K50','K50.0','K50.1','K51','K51.0'], drugCodes:['A07EC01','L04AB','L04AC'], labRules:[{name:'CRP',operator:'>',value:'10',unit:'mg/L'},{name:'粪便钙卫蛋白',operator:'>',value:'250',unit:'μg/g'}], visitRule:'近12月住院≥1次；距上次肠镜>6月为缺口' } },

  // ── L4 层（DISEASE 类型：重大疾病）────────────────────────────────────────────
  { id:19, value:'L4_major_disease', label:'重大疾病高费用（L4-A）', category:'重大疾病', layerCode:'L4', sortOrder:40,
    tagType:'LAYER', diseaseSystem:'肿瘤',
    definition:'新发肿瘤/急性心梗/脑卒中/透析等重大病种；单次住院>1万或年度>5万',
    identificationRules:{ logic:'ICD_ONLY', icdCodes:['C00-C97','I21','I22','I63','I64','N18.5','N18.6','Z49'], visitRule:'高额治疗费用（单次住院>1万 OR 年度费用>5万）' } },
  { id:20, value:'C02_cancer_diagnosis', label:'可疑→确诊肿瘤导航（C02）', category:'肿瘤相关', layerCode:'L4', sortOrder:41,
    tagType:'DISEASE', diseaseSystem:'肿瘤', severity:'SCREEN',
    definition:'疑似肿瘤检查组合出现（CT+肿标+门诊转住院），7-30天黄金导航期，病理待确认',
    identificationRules:{ logic:'ICD_ONLY', icdCodes:['C00-C97'], visitRule:'疑似组合检查+门诊转住院记录；7-30天导航期；确诊后升级至C03/C04' } },
  { id:21, value:'C03_cancer_surgery', label:'肿瘤术后/早期（C03）', category:'肿瘤相关', layerCode:'L4', sortOrder:42,
    tagType:'DISEASE', diseaseSystem:'肿瘤', severity:'POSTTX',
    definition:'肿瘤手术/放疗后0-90天，辅助治疗及随访阶段，复查影像/肿标尚未完成',
    identificationRules:{ logic:'ICD_AND_PROCEDURE', icdCodes:['C00-C97','Z85'], labRules:[{name:'肿瘤标志物',operator:'post_treatment_monitoring',unit:''},{name:'影像学',operator:'no_residual',unit:''}], visitRule:'手术/放疗出院后0-90天；肿瘤科随访≥1次' },
    relatedQueueCodes:['CRC_POSTTX_QUEUE','GC_POSTTX_QUEUE'] },
  { id:22, value:'C04_cancer_advanced', label:'肿瘤晚期系统治疗（C04）', category:'肿瘤相关', layerCode:'L4', sortOrder:43,
    tagType:'DISEASE', diseaseSystem:'肿瘤', severity:'SEVERE',
    definition:'肿瘤晚期，正在接受化疗/靶向/免疫治疗，高额药费，需事前授权（PA）',
    identificationRules:{ logic:'ICD_AND_DRUG', icdCodes:['C00-C97'], drugCodes:['L01A','L01B','L01C','L01D','L01E','L01F','L01XC','L01XE','L01XX'], visitRule:'近30天有化疗/靶向/免疫治疗给药记录；高额药费（单次>3000元）' } },
  { id:23, value:'C06_palliative', label:'肿瘤姑息/症状管理（C06）', category:'肿瘤相关', layerCode:'L4', sortOrder:44,
    tagType:'DISEASE', diseaseSystem:'肿瘤', severity:'SEVERE',
    definition:'晚期肿瘤进入支持/姑息治疗，频繁急诊，以疼痛/营养/心理管理为主',
    identificationRules:{ logic:'ICD_AND_SYMPTOM_PATTERN', icdCodes:['C00-C97','Z51.5'], drugCodes:['N02A','N02AA','N02AB'], visitRule:'频繁急诊≥2次/月；无活跃抗肿瘤治疗记录' } },
  { id:24, value:'V04_post_mi', label:'心梗/支架术后（V04）', category:'心血管代谢', layerCode:'L4', sortOrder:45,
    tagType:'DISEASE', diseaseSystem:'心血管代谢', severity:'POSTTX',
    definition:'急性心梗或PCI手术后0-90天，双联抗血小板PDC≥80%，心脏康复评估待完成',
    identificationRules:{ logic:'ICD_AND_PROCEDURE', icdCodes:['I21','I21.0','I21.1','I21.2','I21.3','I21.9','I22','Z95.5'], drugCodes:['B01AC04','B01AC06','B01AC24','C10AA'], pdcThreshold:80, labRules:[{name:'LDL-C',operator:'<',value:'1.8',unit:'mmol/L'}] },
    relatedQueueCodes:['CHD_PCI_QUEUE','CHD_PCI_HIGH_RISK'] },
  { id:25, value:'K02_ckd_dialysis_prep', label:'CKD4-5透析准备（K02）', category:'肾脏泌尿', layerCode:'L4', sortOrder:46,
    tagType:'DISEASE', diseaseSystem:'肾脏泌尿', severity:'SEVERE',
    definition:'CKD G4-G5，eGFR<30，正在准备透析方式选择及通路建立',
    identificationRules:{ logic:'ICD_ONLY', icdCodes:['N18.4','N18.5','N18.6'], labRules:[{name:'eGFR',operator:'<',value:'30',unit:'mL/min/1.73m²'},{name:'PTH',operator:'>',value:'300',unit:'pg/mL'},{name:'Hb',operator:'<',value:'100',unit:'g/L'}], visitRule:'进入透析通路准备评估' } },
  { id:26, value:'K03_dialysis', label:'维持透析（K03）', category:'肾脏泌尿', layerCode:'L4', sortOrder:47,
    tagType:'DISEASE', diseaseSystem:'肾脏泌尿', severity:'SEVERE',
    definition:'已进入规律维持性透析（血透或腹透），高频结算，透析并发症管理',
    identificationRules:{ logic:'ICD_AND_PROCEDURE', icdCodes:['N18.6','Z49','Z49.0','Z49.1','Z49.2','Z99.2'], labRules:[{name:'Kt/V',operator:'>=',value:'1.2',unit:''},{name:'Hb',operator:'BETWEEN',value:'100',value2:'120',unit:'g/L'}], visitRule:'每周≥2次规律血透 OR 每天腹透；高频结算记录' } },

  // ── L5 层（DISEASE 类型：康复/失能）─────────────────────────────────────────
  { id:27, value:'L5_rehab_ltc', label:'康复/长护风险（L5）', category:'康复长护', layerCode:'L5', sortOrder:50,
    tagType:'LAYER', diseaseSystem:'骨骼运动',
    definition:'出院后康复窗口期0-6月；或反复跌倒/ADL下降；或骨折/卒中/手术后功能受限',
    identificationRules:{ logic:'ICD_AND_ADL', icdCodes:['I63','I64','S72','S82','M16','M17','G30','F00-F03'], labRules:[{name:'ADL（Barthel）',operator:'<',value:'60',unit:'分'},{name:'FIM',operator:'<',value:'80',unit:'分'}], visitRule:'大病/手术出院后0-6月；尚未启动规范康复评估' } },
  { id:28, value:'V05_stroke_rehab', label:'卒中/TIA出院康复（V05）', category:'康复长护', layerCode:'L5', sortOrder:51,
    tagType:'DISEASE', diseaseSystem:'神经精神', severity:'REHAB',
    definition:'脑卒中/TIA出院后0-6月，二级预防用药PDC≥80%，7天内无康复评估为触发点',
    identificationRules:{ logic:'ICD_AND_PROCEDURE', icdCodes:['I63','I63.0','I63.1','I63.3','I63.5','I63.9','I64','G45','G45.0','G45.1'], drugCodes:['B01AC','B01AA','B01AE','B01AF'], pdcThreshold:80, labRules:[{name:'NIHSS',operator:'>',value:'0',unit:'分'},{name:'mRS',operator:'BETWEEN',value:'1',value2:'4',unit:'分'}] },
    relatedQueueCodes:['STROKE_QUEUE','STROKE_HIGH_RISK'] },
  { id:29, value:'N01_fracture_rehab', label:'骨折术后居家康复（N01）', category:'康复长护', layerCode:'L5', sortOrder:52,
    tagType:'DISEASE', diseaseSystem:'骨骼运动', severity:'REHAB',
    definition:'骨折或关节置换手术后居家康复，14天内无上门/远程康复评估为干预触发点',
    identificationRules:{ logic:'ICD_AND_PROCEDURE', icdCodes:['S72','S72.0','S72.1','S82','M16','M17','Z96.64','Z96.65'], visitRule:'手术出院后居家康复阶段；14天内无康复评估记录为干预触发点' },
    relatedQueueCodes:['FX_REHAB_QUEUE','FX_REHAB_HIGH_RISK'] },
  { id:30, value:'N02_fall_risk', label:'反复跌倒/虚弱（N02）', category:'康复长护', layerCode:'L5', sortOrder:53,
    tagType:'DISEASE', diseaseSystem:'骨骼运动', severity:'UNSTABLE',
    definition:'近12月跌倒史≥2次或Fried虚弱量表≥3项；家居环境改造需求；照护计划缺失',
    identificationRules:{ logic:'ICD_AND_VISIT_PATTERN', icdCodes:['W00','W01','W06','W10','W19','M80'], labRules:[{name:'Fried虚弱量表',operator:'>=',value:'3',unit:'项'},{name:'TUG测试',operator:'>',value:'12',unit:'秒'},{name:'骨密度T值',operator:'<',value:'-2.5',unit:'SD'}], visitRule:'近12月跌倒急诊/住院≥2次' } },
  { id:31, value:'N03_dementia_risk', label:'失智/MCI早期（N03）', category:'康复长护', layerCode:'L5', sortOrder:54,
    tagType:'DISEASE', diseaseSystem:'神经精神', severity:'STABLE',
    definition:'认知筛查提示MCI或失智早期，MMSE/MoCA评分下降，早期干预计划缺失',
    identificationRules:{ logic:'ICD_AND_ASSESSMENT', icdCodes:['G30','G30.0','G30.1','G30.9','G31','F00','F01','F02','F03'], labRules:[{name:'MMSE',operator:'BETWEEN',value:'10',value2:'23',unit:'分'},{name:'MoCA',operator:'<',value:'26',unit:'分'},{name:'CDR',operator:'BETWEEN',value:'0.5',value2:'1',unit:'分'}] },
    relatedQueueCodes:['DEM_QUEUE','DEM_HIGH_RISK'] },
  { id:32, value:'N04_ltc_threshold', label:'长护临界/待遇衔接（N04）', category:'康复长护', layerCode:'L5', sortOrder:55,
    tagType:'DISEASE', diseaseSystem:'骨骼运动', severity:'SEVERE',
    definition:'ADL≤60分或长护评估量表达标，照护计划/资源对接不完善，需补充照护服务',
    identificationRules:{ logic:'ASSESSMENT_ONLY', icdCodes:['Z74','Z74.0','Z74.1','Z74.2','Z74.3'], labRules:[{name:'Barthel ADL',operator:'<=',value:'60',unit:'分'},{name:'长护评估量表',operator:'>=',value:'60',unit:'分'}], visitRule:'ADL≤60分；已提交或准备长护认定申请', exclusions:'已纳入长护且照护计划完善者不在此标签' } },
  { id:33, value:'disability', label:'失能期', category:'康复长护', layerCode:'L5', sortOrder:56,
    tagType:'DISEASE', diseaseSystem:'骨骼运动', severity:'SEVERE',
    definition:'ADL明显下降（≥2项ADL依赖），Barthel<40分，已或即将进入长护险',
    identificationRules:{ logic:'ASSESSMENT_ONLY', icdCodes:['Z74','Z99'], labRules:[{name:'Barthel ADL',operator:'<',value:'40',unit:'分'},{name:'长护险认定',operator:'approved',unit:''}], visitRule:'已通过长护险认定 OR Barthel<40分（重度失能）' } },

  // ── S 层 ─────────────────────────────────────────────────────────────────────
  { id:34, value:'S_rare_disease', label:'罕见病/超高值疗法（S）', category:'特殊通道', layerCode:'S', sortOrder:60,
    tagType:'LAYER', diseaseSystem:'特殊通道',
    definition:'罕见病明确诊断；或超高值疗法需求（CAR-T/基因疗法/单价>50万）；需特殊风险池',
    identificationRules:{ logic:'ICD_ONLY', icdCodes:['E70','E71','E72','E73','E74','E75','E76','D55','D56','D57','G11','G12','G60','G71','Q00-Q99'], visitRule:'罕见病ICD命中 OR 拟使用超高值疗法（单年药费预计>50万元）→ 进入特殊通道S' } },

  // ── 新增 6 个标签（2026-03-07）────────────────────────────────────────────────
  { id:35, value:'V07_heart_failure_severe', label:'重症心衰（V07严重）', category:'心血管代谢', layerCode:'L4', sortOrder:33,
    tagType:'DISEASE', diseaseSystem:'心血管代谢', severity:'SEVERE',
    definition:'心衰NYHA III-IV级，近90天住院≥2次，EF<35%，持续利尿剂依赖',
    identificationRules:{ logic:'ICD_AND_VISIT_PATTERN', icdCodes:['I50','I50.0','I50.1','I50.9'], labRules:[{name:'LVEF',operator:'<',value:'35',unit:'%'},{name:'BNP',operator:'>',value:'400',unit:'pg/mL'},{name:'NT-proBNP',operator:'>',value:'1200',unit:'pg/mL'}], visitRule:'近90天心衰住院≥2次；NYHA III-IV级' },
    relatedQueueCodes:['HF_HIGH_RISK'] },
  { id:36, value:'F01_smi_stable', label:'严重精神障碍稳定期（F01）', category:'精神心理', layerCode:'L2', sortOrder:26,
    tagType:'DISEASE', diseaseSystem:'精神心理', severity:'STABLE',
    definition:'精神分裂症/双相情感障碍/偏执症，病情稳定，坚持服药，6月无住院',
    identificationRules:{ logic:'ICD_AND_PDC', icdCodes:['F20','F20.0','F25','F31','F31.0','F22','F23'], drugCodes:['N05A','N05AA','N05AB','N05AE','N05AF','N05AL','N05AX'], pdcThreshold:80, visitRule:'近6月无精神科住院；社区随访≥2次' },
    relatedQueueCodes:['SMI_QUEUE'] },
  { id:37, value:'F02_smi_severe', label:'严重精神障碍急性发作（F02）', category:'精神心理', layerCode:'L4', sortOrder:48,
    tagType:'DISEASE', diseaseSystem:'精神心理', severity:'SEVERE',
    definition:'精神分裂症/双相情感障碍急性发作期，近3月住院或门急诊≥2次，用药中断>14天',
    identificationRules:{ logic:'ICD_AND_VISIT_PATTERN', icdCodes:['F20','F20.0','F25','F31','F31.1','F31.2','F32.2','F32.3'], visitRule:'近3月精神科住院 OR 急诊≥2次；抗精神病药中断>14天为Care Gap' },
    relatedQueueCodes:['SMI_HIGH_RISK'] },
  { id:38, value:'R03_lung_cancer_screen', label:'肺癌高危筛查（R03）', category:'呼吸系统', layerCode:'L1', sortOrder:13,
    tagType:'DISEASE', diseaseSystem:'呼吸系统', severity:'SCREEN',
    definition:'吸烟史≥20包年，年龄45-75岁，或有肺癌家族史，LDCT筛查缺口>12月',
    identificationRules:{ logic:'ICD_OR_LAB', icdCodes:['Z87.891','Z80.1','F17.2'], labRules:[{name:'LDCT胸部低剂量CT',operator:'overdue',value:'365',unit:'天'}], visitRule:'年龄45-75岁；吸烟史≥20包年 OR 肺癌家族史；LDCT超期>12月' },
    relatedQueueCodes:['LUNG_SCREEN_QUEUE','LUNG_HIGH_RISK'] },
  { id:39, value:'R04_crc_screen', label:'结直肠癌高危筛查（R04）', category:'肿瘤相关', layerCode:'L1', sortOrder:14,
    tagType:'DISEASE', diseaseSystem:'肿瘤', severity:'SCREEN',
    definition:'年龄45-75岁或有结直肠癌家族史，结肠镜筛查缺口>5年，粪便隐血连续阳性',
    identificationRules:{ logic:'ICD_OR_LAB', icdCodes:['Z80.0','Z84.8','K57','K63.5'], labRules:[{name:'粪便隐血',operator:'positive',unit:''},{name:'结肠镜',operator:'overdue',value:'1825',unit:'天'}], visitRule:'年龄45-75岁；结肠镜超期>5年 OR 粪便隐血连续阳性≥2次' },
    relatedQueueCodes:['CRC_SCREEN_QUEUE','CRC_HIGH_RISK'] },
  { id:40, value:'R05_gc_screen', label:'胃癌高危筛查（R05）', category:'肿瘤相关', layerCode:'L1', sortOrder:15,
    tagType:'DISEASE', diseaseSystem:'肿瘤', severity:'SCREEN',
    definition:'Hp感染或萎缩性胃炎确诊，年龄40-75岁，胃镜筛查缺口>3年',
    identificationRules:{ logic:'ICD_OR_LAB', icdCodes:['B96.81','K29.4','K29.5','K31.7','Z80.0'], labRules:[{name:'幽门螺旋杆菌',operator:'positive',unit:''},{name:'胃镜',operator:'overdue',value:'1095',unit:'天'}], visitRule:'年龄40-75岁；Hp感染 OR 萎缩性胃炎；胃镜超期>3年' },
    relatedQueueCodes:['GC_SCREEN_QUEUE','GC_HIGH_RISK'] },
];
```

**注意：** `identificationRules` 字段中的 `LabRule` 对象的 `operator` 字段用字符串字面量。不需要修改 `LabRule` 接口，因为 `operator` 已经是 `string` 类型。

**Verification:** `cd frontend && npx tsc --noEmit 2>&1 | grep -v "error TS" | head -5` — 确保 40 条标签类型匹配 `AudienceTag` 接口

---

## Task 3: 更新 MOCK_DISEASE_RULEBOOKS 中的 queueRules（admin/api.ts）

**Files:**
- Modify: `frontend/admin/api.ts` — MOCK_DISEASE_RULEBOOKS 所有 queueRules 条目

为 15 个病种的 30 条 queueRule 各添加 `parentAudienceTag` 字段。以下是映射关系：

| diseaseCode | queueRule.code | parentAudienceTag |
|---|---|---|
| HTN_G3_comp | HN_HTN_G3_COMP_QUEUE | V01_hypertension |
| HTN_G3_comp | HN_HTN_G3_HIGH_RISK | V01_hypertension |
| DM_comp | DM_COMP_QUEUE | V02_diabetes |
| DM_comp | DM_COMP_HIGH_RISK | V02_diabetes |
| CHD_PCI_post | CHD_PCI_QUEUE | V04_post_mi |
| CHD_PCI_post | CHD_PCI_HIGH_RISK | V04_post_mi |
| COPD_aeb | COPD_QUEUE | R01_copd |
| COPD_aeb | COPD_HIGH_RISK | R01_copd |
| STROKE_rehab | STROKE_QUEUE | V05_stroke_rehab |
| STROKE_rehab | STROKE_HIGH_RISK | V05_stroke_rehab |
| HEALTHY_ADULT | HEALTHY_ADULT_QUEUE | L0_healthy |
| HEALTHY_ADULT | HEALTHY_ADULT_HIGH_RISK | L1_high_risk |
| CHILDREN | HEALTHY_CHILD_QUEUE | child |
| CHILDREN | HEALTHY_CHILD_HIGH_RISK | child |
| DEM | DEM_QUEUE | N03_dementia_risk |
| DEM | DEM_HIGH_RISK | N03_dementia_risk |
| HF | HF_QUEUE | V07_heart_failure |
| HF | HF_HIGH_RISK | V07_heart_failure_severe |
| FX | FX_REHAB_QUEUE | N01_fracture_rehab |
| FX | FX_REHAB_HIGH_RISK | N01_fracture_rehab |
| CKD | CKD_QUEUE | K01_ckd_early |
| CKD | CKD_HIGH_RISK | K02_ckd_dialysis_prep |
| SMI | SMI_QUEUE | F01_smi_stable |
| SMI | SMI_HIGH_RISK | F02_smi_severe |
| LUNG | LUNG_SCREEN_QUEUE | R03_lung_cancer_screen |
| LUNG | LUNG_HIGH_RISK | R03_lung_cancer_screen |
| CRC | CRC_SCREEN_QUEUE | R04_crc_screen |
| CRC | CRC_HIGH_RISK | R04_crc_screen |
| GC | GC_SCREEN_QUEUE | R05_gc_screen |
| GC | GC_HIGH_RISK | R05_gc_screen |

每条 queueRule 对象加一行：`parentAudienceTag: 'xxx',`（在 `enrolledCount` 之后）

**Verification:** `cd frontend && npx tsc --noEmit 2>&1 | grep "parentAudienceTag" | head -5` — 无报错

---

## Task 4: 重写 AudienceTagsPage.tsx（并行任务 A）

**Files:**
- Modify: `frontend/admin/pages/AudienceTagsPage.tsx`（完整重写，从 592 行改为新版本）

**新页面结构：**
```
AudienceTagsPage
  ├── Header（标题 + 统计）
  ├── AxisTabRow（轴选择：LAYER / DISEASE / DEMOGRAPHIC / 全部）
  ├── FilterBar（仅 DISEASE 激活时显示）
  │   ├── DiseaseSystemChips（心血管代谢 / 肿瘤 / 肾脏 / 呼吸 / 神经精神 / 骨骼 / 免疫 / 精神心理）
  │   └── SeverityChips（SCREEN / STABLE / UNSTABLE / COMP / SEVERE / POSTTX / REHAB）
  ├── CardGrid（3列，按疾病系统分组展示）
  │   └── TagCard（点击 accordion 展开）
  │       ├── Header（label + tagType badge + diseaseSystem badge + severity badge）
  │       ├── Definition（展示 definition 文字）
  │       └── Accordion详情（识别规则 / 关联队列 / 多病共存参考）
  └── Footer（新增标签按钮）
```

**Step 1: 完整重写 AudienceTagsPage.tsx**

```tsx
import React, { useEffect, useState } from 'react';
import {
  getAudienceTags, AudienceTag, AudienceTagType, DiseaseSystem, DiseaseSeverity,
} from '../api';
import { Tag, ChevronDown, ChevronRight, Activity, Dna, Stethoscope, Brain, Bone, Heart, Filter } from 'lucide-react';

// ── 常量 ────────────────────────────────────────────────────────────────────
const TAG_TYPE_LABELS: Record<AudienceTagType, string> = {
  LAYER: 'L层级',
  DISEASE: '疾病维度',
  DEMOGRAPHIC: '人口特征',
};
const TAG_TYPE_COLORS: Record<AudienceTagType, string> = {
  LAYER: 'bg-blue-100 text-blue-700',
  DISEASE: 'bg-green-100 text-green-700',
  DEMOGRAPHIC: 'bg-purple-100 text-purple-700',
};

const SEVERITY_LABELS: Record<DiseaseSeverity, string> = {
  SCREEN: '筛查期',
  STABLE: '稳定期',
  UNSTABLE: '不稳定',
  COMP: '并发症',
  SEVERE: '重症',
  POSTTX: '治疗后',
  REHAB: '康复期',
};
const SEVERITY_COLORS: Record<DiseaseSeverity, string> = {
  SCREEN: 'bg-teal-50 text-teal-700 border-teal-200',
  STABLE: 'bg-green-50 text-green-700 border-green-200',
  UNSTABLE: 'bg-yellow-50 text-yellow-700 border-yellow-200',
  COMP: 'bg-orange-50 text-orange-700 border-orange-200',
  SEVERE: 'bg-red-50 text-red-700 border-red-200',
  POSTTX: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  REHAB: 'bg-violet-50 text-violet-700 border-violet-200',
};

const DISEASE_SYSTEMS: DiseaseSystem[] = [
  '心血管代谢', '肿瘤', '肾脏泌尿', '呼吸系统', '神经精神', '骨骼运动', '免疫炎症', '精神心理', '健康人群', '特殊通道',
];
const DISEASE_SYSTEM_COLORS: Record<DiseaseSystem, string> = {
  '心血管代谢': 'bg-red-50 text-red-700',
  '肿瘤': 'bg-purple-50 text-purple-700',
  '肾脏泌尿': 'bg-cyan-50 text-cyan-700',
  '呼吸系统': 'bg-sky-50 text-sky-700',
  '神经精神': 'bg-indigo-50 text-indigo-700',
  '骨骼运动': 'bg-amber-50 text-amber-700',
  '免疫炎症': 'bg-orange-50 text-orange-700',
  '精神心理': 'bg-violet-50 text-violet-700',
  '健康人群': 'bg-green-50 text-green-700',
  '特殊通道': 'bg-slate-50 text-slate-700',
};

const ALL_SEVERITIES: DiseaseSeverity[] = ['SCREEN','STABLE','UNSTABLE','COMP','SEVERE','POSTTX','REHAB'];

// ── 识别规则展示组件 ─────────────────────────────────────────────────────────
const RuleDetail: React.FC<{ tag: AudienceTag }> = ({ tag }) => {
  const rules = tag.identificationRules;
  if (!rules) return <p className="text-xs text-gray-400">暂无识别规则</p>;
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <span className="text-xs font-medium text-gray-500 w-16">识别逻辑</span>
        <code className="text-xs bg-gray-100 px-2 py-0.5 rounded font-mono text-gray-700">{rules.logic}</code>
      </div>
      {rules.icdCodes && rules.icdCodes.length > 0 && (
        <div className="flex gap-2">
          <span className="text-xs font-medium text-gray-500 w-16 flex-shrink-0">ICD 诊断</span>
          <div className="flex flex-wrap gap-1">
            {rules.icdCodes.map(c => (
              <code key={c} className="text-xs bg-blue-50 text-blue-700 px-1.5 py-0.5 rounded font-mono border border-blue-100">{c}</code>
            ))}
          </div>
        </div>
      )}
      {rules.drugCodes && rules.drugCodes.length > 0 && (
        <div className="flex gap-2">
          <span className="text-xs font-medium text-gray-500 w-16 flex-shrink-0">药品 ATC</span>
          <div className="flex flex-wrap gap-1">
            {rules.drugCodes.map(c => (
              <code key={c} className="text-xs bg-emerald-50 text-emerald-700 px-1.5 py-0.5 rounded font-mono border border-emerald-100">{c}</code>
            ))}
          </div>
        </div>
      )}
      {rules.labRules && rules.labRules.length > 0 && (
        <div className="flex gap-2">
          <span className="text-xs font-medium text-gray-500 w-16 flex-shrink-0">检验规则</span>
          <div className="space-y-0.5">
            {rules.labRules.map((lr, i) => (
              <div key={i} className="text-xs text-gray-600">
                <span className="font-medium text-gray-700">{lr.name}</span>
                {' '}{lr.operator} {lr.value}{lr.value2 ? `–${lr.value2}` : ''}{lr.unit ? ` ${lr.unit}` : ''}
              </div>
            ))}
          </div>
        </div>
      )}
      {rules.pdcThreshold !== undefined && (
        <div className="flex gap-2">
          <span className="text-xs font-medium text-gray-500 w-16">PDC 阈值</span>
          <span className="text-xs text-gray-600">{rules.pdcThreshold}%</span>
        </div>
      )}
      {rules.visitRule && (
        <div className="flex gap-2">
          <span className="text-xs font-medium text-gray-500 w-16">就诊规则</span>
          <span className="text-xs text-gray-600">{rules.visitRule}</span>
        </div>
      )}
      {rules.exclusions && (
        <div className="flex gap-2">
          <span className="text-xs font-medium text-gray-500 w-16 flex-shrink-0 text-orange-600">排除条件</span>
          <span className="text-xs text-orange-700">{rules.exclusions}</span>
        </div>
      )}
      {(rules.minAge !== undefined || rules.maxAge !== undefined) && (
        <div className="flex gap-2">
          <span className="text-xs font-medium text-gray-500 w-16">年龄范围</span>
          <span className="text-xs text-gray-600">{rules.minAge ?? 0}–{rules.maxAge ?? '∞'} 岁</span>
        </div>
      )}
      {rules.note && (
        <div className="text-xs text-gray-400 italic">{rules.note}</div>
      )}
    </div>
  );
};

// ── 单张卡片 ─────────────────────────────────────────────────────────────────
const TagCard: React.FC<{ tag: AudienceTag }> = ({ tag }) => {
  const [open, setOpen] = useState(false);
  const [activeSection, setActiveSection] = useState<'rules' | 'queues' | 'comorbid'>('rules');

  return (
    <div className={`bg-white rounded-xl border transition-all duration-200 ${open ? 'border-blue-300 shadow-md' : 'border-gray-200 hover:border-blue-200 hover:shadow-sm'}`}>
      {/* 卡片头部 */}
      <button
        className="w-full text-left p-4"
        onClick={() => setOpen(o => !o)}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 mb-1.5">
              {tag.tagType && (
                <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full ${TAG_TYPE_COLORS[tag.tagType]}`}>
                  {TAG_TYPE_LABELS[tag.tagType]}
                </span>
              )}
              {tag.diseaseSystem && (
                <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${DISEASE_SYSTEM_COLORS[tag.diseaseSystem as DiseaseSystem]}`}>
                  {tag.diseaseSystem}
                </span>
              )}
              {tag.severity && (
                <span className={`text-[10px] px-1.5 py-0.5 rounded border ${SEVERITY_COLORS[tag.severity]}`}>
                  {SEVERITY_LABELS[tag.severity]}
                </span>
              )}
            </div>
            <p className="font-medium text-sm text-gray-800 leading-snug">{tag.label}</p>
            <code className="text-[10px] text-gray-400 font-mono">{tag.value}</code>
          </div>
          <div className="flex-shrink-0 mt-1">
            {open ? <ChevronDown size={14} className="text-gray-400" /> : <ChevronRight size={14} className="text-gray-400" />}
          </div>
        </div>
        {tag.definition && (
          <p className="text-xs text-gray-500 mt-2 line-clamp-2">{tag.definition}</p>
        )}
        {tag.relatedQueueCodes && tag.relatedQueueCodes.length > 0 && (
          <div className="flex items-center gap-1 mt-2">
            <span className="text-[10px] text-gray-400">关联队列:</span>
            {tag.relatedQueueCodes.slice(0,2).map(c => (
              <code key={c} className="text-[10px] bg-blue-50 text-blue-600 px-1.5 py-0.5 rounded font-mono">{c}</code>
            ))}
            {tag.relatedQueueCodes.length > 2 && (
              <span className="text-[10px] text-gray-400">+{tag.relatedQueueCodes.length-2}</span>
            )}
          </div>
        )}
      </button>

      {/* Accordion 展开内容 */}
      {open && (
        <div className="border-t border-gray-100 px-4 pb-4">
          {/* 子Tab切换 */}
          <div className="flex gap-1 mt-3 mb-3">
            {(['rules', 'queues', 'comorbid'] as const).map(s => (
              <button
                key={s}
                onClick={() => setActiveSection(s)}
                className={`text-xs px-3 py-1 rounded-full transition-colors ${activeSection===s ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
              >
                {s==='rules' ? '识别规则' : s==='queues' ? '关联队列' : '共病参考'}
              </button>
            ))}
          </div>
          {activeSection === 'rules' && <RuleDetail tag={tag} />}
          {activeSection === 'queues' && (
            <div>
              {tag.relatedQueueCodes && tag.relatedQueueCodes.length > 0 ? (
                <div className="space-y-1.5">
                  {tag.relatedQueueCodes.map(c => (
                    <div key={c} className="flex items-center gap-2 bg-blue-50 rounded-lg px-3 py-2">
                      <Activity size={12} className="text-blue-500 flex-shrink-0" />
                      <code className="text-xs text-blue-700 font-mono">{c}</code>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-gray-400">该标签暂无直接关联的专病队列</p>
              )}
            </div>
          )}
          {activeSection === 'comorbid' && (
            <p className="text-xs text-gray-400">多病共存参考逻辑：{tag.tagType === 'LAYER' ? 'L层级标签为汇总层，多病共存由DISEASE标签组合体现' : '可与其他DISEASE标签并存；L层级取最高风险标签'}</p>
          )}
        </div>
      )}
    </div>
  );
};

// ── 主页面 ───────────────────────────────────────────────────────────────────
const AudienceTagsPage: React.FC = () => {
  const [tags, setTags]               = useState<AudienceTag[]>([]);
  const [loading, setLoading]         = useState(true);
  const [axisFilter, setAxisFilter]   = useState<AudienceTagType | 'ALL'>('ALL');
  const [sysFilter, setSysFilter]     = useState<DiseaseSystem | 'ALL'>('ALL');
  const [sevFilter, setSevFilter]     = useState<DiseaseSeverity | 'ALL'>('ALL');

  useEffect(() => { getAudienceTags().then(setTags).finally(() => setLoading(false)); }, []);

  const filtered = tags.filter(t => {
    if (axisFilter !== 'ALL' && t.tagType !== axisFilter) return false;
    if (sysFilter !== 'ALL' && t.diseaseSystem !== sysFilter) return false;
    if (sevFilter !== 'ALL' && t.severity !== sevFilter) return false;
    return true;
  });

  if (loading) return <div className="p-8 text-center text-gray-400">加载中...</div>;

  return (
    <div className="p-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-bold text-gray-900">人群标签库</h1>
          <p className="text-sm text-gray-500 mt-0.5">两轴标签体系：L层级（汇总风险层）× 疾病维度（专病管理分层）</p>
        </div>
        <div className="flex gap-3 text-sm text-gray-500">
          <span>共 <b className="text-gray-900">{tags.length}</b> 个标签</span>
          <span>|</span>
          <span>L层级 <b className="text-blue-600">{tags.filter(t=>t.tagType==='LAYER').length}</b></span>
          <span>疾病维度 <b className="text-green-600">{tags.filter(t=>t.tagType==='DISEASE').length}</b></span>
        </div>
      </div>

      {/* Axis Tab Row */}
      <div className="flex gap-2 mb-4">
        {(['ALL','LAYER','DISEASE','DEMOGRAPHIC'] as const).map(a => (
          <button
            key={a}
            onClick={() => { setAxisFilter(a); if (a !== 'DISEASE') { setSysFilter('ALL'); setSevFilter('ALL'); } }}
            className={`px-4 py-1.5 rounded-full text-sm font-medium transition-colors ${axisFilter===a ? 'bg-blue-600 text-white' : 'bg-white border border-gray-200 text-gray-600 hover:border-blue-300'}`}
          >
            {a==='ALL' ? '全部标签' : TAG_TYPE_LABELS[a]}
          </button>
        ))}
      </div>

      {/* Disease System + Severity Filter（仅 DISEASE 激活时显示完整过滤，但全部时也显示） */}
      {(axisFilter === 'DISEASE' || axisFilter === 'ALL') && (
        <div className="bg-gray-50 rounded-xl p-4 mb-6 space-y-3">
          <div className="flex items-center gap-2 flex-wrap">
            <Filter size={13} className="text-gray-400 flex-shrink-0" />
            <span className="text-xs font-medium text-gray-500 w-14">疾病系统</span>
            <button
              onClick={() => setSysFilter('ALL')}
              className={`text-xs px-2.5 py-1 rounded-full border transition-colors ${sysFilter==='ALL' ? 'bg-gray-700 text-white border-gray-700' : 'bg-white text-gray-600 border-gray-200 hover:border-gray-400'}`}
            >全部</button>
            {DISEASE_SYSTEMS.filter(s => tags.some(t=>t.diseaseSystem===s)).map(s => (
              <button
                key={s}
                onClick={() => setSysFilter(s)}
                className={`text-xs px-2.5 py-1 rounded-full border transition-colors ${sysFilter===s ? 'bg-gray-700 text-white border-gray-700' : `${DISEASE_SYSTEM_COLORS[s]} border-transparent hover:border-current`}`}
              >{s}</button>
            ))}
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-medium text-gray-500 w-14 ml-[21px]">严重程度</span>
            <button
              onClick={() => setSevFilter('ALL')}
              className={`text-xs px-2.5 py-1 rounded-full border transition-colors ${sevFilter==='ALL' ? 'bg-gray-700 text-white border-gray-700' : 'bg-white text-gray-600 border-gray-200 hover:border-gray-400'}`}
            >全部</button>
            {ALL_SEVERITIES.filter(s => tags.some(t=>t.severity===s)).map(s => (
              <button
                key={s}
                onClick={() => setSevFilter(s)}
                className={`text-xs px-2.5 py-1 rounded-full border transition-colors ${sevFilter===s ? 'bg-gray-700 text-white border-gray-700' : `${SEVERITY_COLORS[s]}`}`}
              >{SEVERITY_LABELS[s]}</button>
            ))}
          </div>
        </div>
      )}

      {/* Card Grid */}
      {filtered.length === 0 ? (
        <p className="text-center text-gray-400 py-12">没有符合条件的标签</p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map(tag => <TagCard key={tag.id ?? tag.value} tag={tag} />)}
        </div>
      )}
    </div>
  );
};

export default AudienceTagsPage;
```

**Verification:**
1. `cd frontend && npx tsc --noEmit 2>&1 | grep "AudienceTagsPage" | head -10` — 无新错误
2. 打开 admin 管理端 → 人群标签库 → 应看到卡片网格布局，点击卡片展开详情

---

## Task 5: 更新 DiseaseQueuePage.tsx — 展示 parentAudienceTag（并行任务 B）

**Files:**
- Modify: `frontend/admin/pages/DiseaseQueuePage.tsx`

**Step 1: 读取当前文件，找到 queueRule 展示部分**

找到渲染 queueRule 的地方（通常是 `.map(rule => ...)` 块），在已有内容旁边添加 `parentAudienceTag` badge。

**Step 2: 在每条 queueRule 行中添加 badge**

```tsx
// 找到展示 rule.name 或 rule.code 的行，在旁边添加：
{rule.parentAudienceTag && (
  <span className="inline-flex items-center gap-1 bg-indigo-50 text-indigo-700 text-[10px] px-2 py-0.5 rounded-full border border-indigo-200">
    <Tag size={9} />
    {rule.parentAudienceTag}
  </span>
)}
```

需要在文件顶部 import `Tag` from `lucide-react`（如果还没有）。

**Verification:**
1. `cd frontend && npx tsc --noEmit 2>&1 | grep "DiseaseQueuePage" | head -5` — 无新错误
2. 打开 admin → 专病队列管理 → 每条队列规则旁边应显示 `parentAudienceTag` indigo badge

---

## 实施顺序

```
Task 1 (类型) → Task 2 (mock 数据) → Task 3 (queueRules parentAudienceTag)
                                   ↓                         ↓
                              Task 4 (AudienceTagsPage)  Task 5 (DiseaseQueuePage)  ← 并行
```

Task 4 和 Task 5 可以并发进行，因为它们只读取数据，不互相依赖。

## End-to-End 验证

```bash
cd frontend && npx tsc --noEmit 2>&1 | grep -c "error TS"
# 不应新增 TypeScript 错误（原有错误可忽略）
```

验证清单：
- [ ] AudienceTagsPage：卡片网格布局，3 列，点击展开 accordion
- [ ] 轴过滤：全部/L层级/疾病维度/人口特征 Tab 切换
- [ ] 疾病系统过滤：点击芯片显示对应标签
- [ ] 严重程度过滤：SCREEN/STABLE/等芯片切换
- [ ] 识别规则 Tab：ICD 代码蓝色、药品 ATC 绿色展示
- [ ] 关联队列 Tab：显示 relatedQueueCodes 列表
- [ ] DiseaseQueuePage：每条队列规则旁有 parentAudienceTag indigo badge
- [ ] 新增的 6 个标签（id 35-40）正确出现在标签库中
