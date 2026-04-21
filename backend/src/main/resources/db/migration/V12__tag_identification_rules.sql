-- ============================================================
-- V12: audience_tags 增加结构化识别规则字段
-- identification_rules 存储 JSON：
--   icdCodes       ICD-10诊断码列表
--   icdNote        ICD说明
--   drugCodes      ATC/药品分类码
--   drugNote       用药说明
--   labRules       检验指标规则 [{name, operator, value, unit, note}]
--   visitRule      就诊/住院条件描述
--   pdcThreshold   用药依从性PDC阈值（整数，如80表示≥80%）
--   exclusions     排除条件
--   logic          命中逻辑：ICD_OR_DRUG（诊断码或用药任一命中）| ICD_AND_DRUG | LAB_ONLY | COMPOSITE
-- ============================================================
ALTER TABLE audience_tags
  ADD COLUMN identification_rules TEXT DEFAULT NULL
    COMMENT '结构化识别规则JSON（ICD码/药品码/检验阈值等）'
  AFTER definition;

-- ────────────────────────────────────────────────────────────
-- L0 低风险健康人
-- ────────────────────────────────────────────────────────────
UPDATE audience_tags SET identification_rules = '{
  "logic": "COMPOSITE",
  "exclusions": "近12月内无以下ICD诊断：E10-E14（糖尿病）、I10-I15（高血压）、I20-I25（冠心病）、I50（心衰）、I63-I64（脑卒中）、C00-C97（恶性肿瘤）、N18（慢性肾病）、J44（COPD）",
  "visitRule": "近12月门诊费用低（<3000元/年）；无住院记录；无长期处方记录（连续用药<30天）",
  "note": "通过排除慢病ICD码来正向识别健康人群；HGI-H分≥70且R分≤20"
}' WHERE value = 'L0_healthy';

UPDATE audience_tags SET identification_rules = '{
  "logic": "AGE_RANGE",
  "ageMin": 0,
  "ageMax": 18,
  "visitRule": "年龄0-18岁；参保险种为城乡居民医保",
  "note": "直接通过参保年龄判断"
}' WHERE value = 'child';

-- ────────────────────────────────────────────────────────────
-- L1 未病高危
-- ────────────────────────────────────────────────────────────
UPDATE audience_tags SET identification_rules = '{
  "logic": "ICD_OR_LAB",
  "icdCodes": ["Z82", "Z82.3", "Z82.49", "Z82.61", "Z87.891", "R73.01", "R73.09", "E78.0", "E78.5", "R03.0"],
  "icdNote": "Z82家族史（心血管/糖尿病/肿瘤）；R73.01空腹血糖受损；E78血脂异常；R03血压偏高",
  "labRules": [
    {"name": "空腹血糖（FPG）", "operator": "BETWEEN", "value": "6.1", "value2": "6.9", "unit": "mmol/L", "note": "糖耐量异常区间"},
    {"name": "HbA1c", "operator": "BETWEEN", "value": "5.7", "value2": "6.4", "unit": "%", "note": "前驱糖尿病范围"},
    {"name": "LDL-C", "operator": ">=", "value": "3.4", "unit": "mmol/L", "note": "血脂边缘升高"},
    {"name": "BMI", "operator": ">=", "value": "24", "unit": "kg/m²", "note": "超重（中国标准）"}
  ],
  "visitRule": "近6月反复门诊（≥3次）但无慢病确诊记录",
  "note": "满足任一ICD或检验异常即命中；需排除已确诊慢病"
}' WHERE value = 'L1_high_risk';

UPDATE audience_tags SET identification_rules = '{
  "logic": "ICD_OR_LAB",
  "icdCodes": ["Z80", "Z80.0", "Z80.3", "Z80.9", "Z15.0", "Z15.01", "Z15.09"],
  "icdNote": "Z80恶性肿瘤家族史；Z15遗传易感性；筛查超期无ICD但有高危因素登记",
  "labRules": [
    {"name": "CEA", "operator": ">", "value": "5", "unit": "ng/mL", "note": "癌胚抗原升高"},
    {"name": "AFP", "operator": ">", "value": "20", "unit": "ng/mL", "note": "甲胎蛋白升高"},
    {"name": "CA125", "operator": ">", "value": "35", "unit": "U/mL", "note": "卵巢癌标志物"},
    {"name": "CA199", "operator": ">", "value": "37", "unit": "U/mL", "note": "胰腺/消化道肿瘤标志物"},
    {"name": "PSA", "operator": ">", "value": "4", "unit": "ng/mL", "note": "前列腺特异抗原升高"}
  ],
  "visitRule": "距上次癌症高危筛查超过12个月；或影像报告提示可疑结节/占位",
  "exclusions": "已确诊恶性肿瘤（C00-C97）的患者不在此标签，使用C02-C06标签",
  "note": "满足ICD家族史或任一肿瘤标志物异常即命中"
}' WHERE value = 'L1_cancer_risk';

UPDATE audience_tags SET identification_rules = '{
  "logic": "ICD_OR_LAB",
  "icdCodes": ["R73.0", "R73.01", "R73.09", "E78.0", "E78.1", "E78.2", "E78.5", "R03.0", "Z72.0", "E66"],
  "icdNote": "R73糖尿病前期；E78血脂异常；R03血压升高；Z72.0吸烟；E66肥胖",
  "labRules": [
    {"name": "空腹血糖（FPG）", "operator": "BETWEEN", "value": "6.1", "value2": "6.9", "unit": "mmol/L"},
    {"name": "餐后2h血糖", "operator": "BETWEEN", "value": "7.8", "value2": "11.0", "unit": "mmol/L"},
    {"name": "TG（甘油三酯）", "operator": ">", "value": "1.7", "unit": "mmol/L"},
    {"name": "LDL-C", "operator": ">", "value": "3.4", "unit": "mmol/L"},
    {"name": "收缩压（SBP）", "operator": "BETWEEN", "value": "130", "value2": "139", "unit": "mmHg"},
    {"name": "BMI", "operator": "BETWEEN", "value": "24", "value2": "27.9", "unit": "kg/m²"}
  ],
  "visitRule": "近12月有内科/内分泌科就诊记录但无糖尿病/高血压确诊ICD",
  "note": "三高前期或代谢综合征风险人群，满足任一检验异常即命中"
}' WHERE value = 'L1_metabolic_risk';

-- ────────────────────────────────────────────────────────────
-- L2 慢病稳定期
-- ────────────────────────────────────────────────────────────
UPDATE audience_tags SET identification_rules = '{
  "logic": "ICD_AND_PDC",
  "icdCodes": ["E10", "E11", "E12", "E13", "E14", "I10", "I11", "I12", "I13", "I15", "E78", "I20", "I23", "I24", "I25", "I50", "I63", "I64", "J44", "J45", "J46", "N18.1", "N18.2", "N18.3"],
  "icdNote": "慢病确诊ICD（糖尿病/高血压/血脂异常/冠心病/心衰/脑血管/COPD/哮喘/早期肾病），排除I21/I22(急性心梗)和N18.4+(晚期肾病)",
  "pdcThreshold": 80,
  "visitRule": "近6月无急性住院（无Z入院主诊断）；近3月有复诊记录",
  "exclusions": "近6月无心梗（I21）/脑卒中（I63-I64）/急性心衰住院",
  "note": "慢病确诊+用药依从PDC≥80%+近6月无急性住院，三条件同时满足"
}' WHERE value = 'L2_chronic_stable';

UPDATE audience_tags SET identification_rules = '{
  "logic": "ICD_AND_PDC",
  "icdCodes": ["I10", "I11", "I11.0", "I11.9", "I12", "I12.0", "I12.9", "I13", "I15", "I15.0", "I15.1", "I15.2", "I15.8", "I15.9"],
  "icdNote": "原发性高血压I10；高血压性心脏病I11；高血压性慢性肾病I12；合并性高血压I13；继发性高血压I15",
  "drugCodes": ["C02", "C03AA", "C03BA", "C03CA", "C07", "C08", "C09"],
  "drugNote": "ATC分类：C02降压药；C03利尿剂；C07β受体阻滞剂；C08钙通道阻滞剂；C09ACEI/ARB",
  "labRules": [
    {"name": "收缩压（SBP）", "operator": "<", "value": "140", "unit": "mmHg", "note": "控制达标"},
    {"name": "舒张压（DBP）", "operator": "<", "value": "90", "unit": "mmHg", "note": "控制达标"},
    {"name": "血清肌酐（Cr）", "operator": "in_range", "unit": "μmol/L", "note": "肾功能监测"},
    {"name": "血钾（K+）", "operator": "BETWEEN", "value": "3.5", "value2": "5.5", "unit": "mmol/L"}
  ],
  "pdcThreshold": 80,
  "visitRule": "近3月高血压门诊随访≥1次",
  "exclusions": "近6月无急性心梗（I21）、急性心衰（I50急性）住院",
  "note": "高血压ICD + 降压药PDC≥80% + 近3月随访，三条件同时满足为稳定"
}' WHERE value = 'V01_hypertension';

UPDATE audience_tags SET identification_rules = '{
  "logic": "ICD_AND_PDC",
  "icdCodes": ["E10", "E10.0", "E10.1", "E10.9", "E11", "E11.0", "E11.1", "E11.2", "E11.3", "E11.4", "E11.5", "E11.9", "E13", "E14"],
  "icdNote": "1型糖尿病E10；2型糖尿病E11（含各种并发症亚码）；其他糖尿病E13；未指定E14",
  "drugCodes": ["A10A", "A10B", "A10BA02", "A10BB", "A10BD", "A10BH", "A10BJ", "A10BK"],
  "drugNote": "ATC A10A胰岛素；A10B口服降糖药（二甲双胍A10BA02；磺脲类A10BB；DPP-4抑制剂A10BH；GLP-1 A10BJ；SGLT-2 A10BK）",
  "labRules": [
    {"name": "HbA1c", "operator": "in_range", "unit": "%", "note": "有检测记录；稳定期目标<8%"},
    {"name": "空腹血糖（FPG）", "operator": "<", "value": "10", "unit": "mmol/L", "note": "基本控制"},
    {"name": "尿微量白蛋白（UACR）", "operator": "in_range", "unit": "mg/g", "note": "肾脏损伤监测"},
    {"name": "眼底检查", "operator": "completed", "unit": "次/年", "note": "糖尿病视网膜筛查"}
  ],
  "pdcThreshold": 80,
  "visitRule": "近6月内分泌科/内科就诊≥1次",
  "exclusions": "近6月无糖尿病酮症酸中毒（E11.1）、低血糖（E11.0）急性住院",
  "note": "糖尿病ICD + 降糖药PDC≥80% + HbA1c有监测记录 + 近6月无急性并发症住院"
}' WHERE value = 'V02_diabetes';

UPDATE audience_tags SET identification_rules = '{
  "logic": "ICD_AND_PDC",
  "icdCodes": ["I48", "I48.0", "I48.1", "I48.2", "I48.3", "I48.4", "I48.9"],
  "icdNote": "心房颤动I48（阵发性I48.0；持续性I48.1；慢性I48.2；典型扑动I48.3；非典型I48.4）",
  "drugCodes": ["B01AA03", "B01AE07", "B01AF01", "B01AF02", "B01AF03"],
  "drugNote": "华法林B01AA03；达比加群B01AE07；利伐沙班B01AF01；阿哌沙班B01AF02；依度沙班B01AF03（NOAC类）",
  "labRules": [
    {"name": "INR（华法林监测）", "operator": "BETWEEN", "value": "2.0", "value2": "3.0", "unit": "", "note": "治疗窗监测；仅适用于华法林"},
    {"name": "血清肌酐（Cr）", "operator": "in_range", "unit": "μmol/L", "note": "NOAC剂量调整依据"},
    {"name": "血红蛋白（Hb）", "operator": ">", "value": "80", "unit": "g/L", "note": "出血风险监测"}
  ],
  "pdcThreshold": 80,
  "visitRule": "近3月有心内科/心律失常随访；抗凝药PDC≥80%",
  "exclusions": "近6月无大出血（I60-I62脑出血；K92胃肠出血）或新发脑卒中住院",
  "note": "房颤ICD + 抗凝药PDC≥80% + INR/肾功有监测 + 近6月无出血卒中事件"
}' WHERE value = 'V06_af';

UPDATE audience_tags SET identification_rules = '{
  "logic": "ICD_AND_PDC",
  "icdCodes": ["M05", "M05.0", "M05.1", "M05.2", "M05.3", "M05.8", "M05.9", "M06", "M06.0", "M06.9", "L40", "L40.0", "L40.5"],
  "icdNote": "类风湿关节炎M05-M06；银屑病L40（寻常型L40.0；关节病型L40.5）",
  "drugCodes": ["L01XC", "L04AA", "L04AB", "L04AC", "L04AX", "M01CB", "M01CC"],
  "drugNote": "生物制剂L04AA（阿巴西普）；TNF拮抗剂L04AB（依那西普/英夫利昔/阿达木）；IL-6抑制剂L04AC；JAK抑制剂L04AX；甲氨蝶呤M01CB",
  "labRules": [
    {"name": "CRP（C反应蛋白）", "operator": "<", "value": "10", "unit": "mg/L", "note": "炎症控制指标"},
    {"name": "ESR（血沉）", "operator": "<", "value": "28", "unit": "mm/h", "note": "活动度指标"},
    {"name": "DAS28评分", "operator": "<", "value": "3.2", "unit": "分", "note": "低疾病活动度达标"},
    {"name": "结核感染T-SPOT/PPD", "operator": "screened", "unit": "", "note": "生物制剂前筛查已完成"}
  ],
  "pdcThreshold": 80,
  "visitRule": "近3月风湿科随访≥1次；DAS28评分有记录",
  "exclusions": "近6月无严重感染（如败血症A40-A41）住院记录",
  "note": "类风湿/银屑病ICD + 免疫药PDC≥80% + DAS28/PASI评分稳定 + 感染筛查完成"
}' WHERE value = 'I01_ra';

UPDATE audience_tags SET identification_rules = '{
  "logic": "ICD_AND_LAB",
  "icdCodes": ["C00-C97"],
  "icdNote": "所有恶性肿瘤（C00-C97范围）；治疗结束后随访期，主诊断通常为Z08（恶性肿瘤随访）或Z85（肿瘤病史）",
  "additionalIcdCodes": ["Z08", "Z08.0", "Z08.1", "Z08.7", "Z08.8", "Z85", "Z85.0", "Z85.1"],
  "labRules": [
    {"name": "肿瘤标志物", "operator": "in_normal_range", "unit": "", "note": "对应病种标志物在正常范围或稳定下降"},
    {"name": "影像学复查", "operator": "no_progression", "unit": "", "note": "CT/MRI/PET-CT无进展证据"}
  ],
  "visitRule": "近6月肿瘤科随访≥1次；影像/肿标复查无缺口",
  "exclusions": "近3月无肿瘤进展/复发记录；无新化疗/靶向/免疫治疗记录（否则归入C04）",
  "note": "肿瘤治疗结束进入随访期：Z08/Z85随访ICD + 近6月无进展证据 + 按计划复查无缺口"
}' WHERE value = 'C05_cancer_remission';

-- ────────────────────────────────────────────────────────────
-- L3 慢病控制差/并发症高危
-- ────────────────────────────────────────────────────────────
UPDATE audience_tags SET identification_rules = '{
  "logic": "ICD_AND_VISIT_PATTERN",
  "icdCodes": ["I10-I15", "E10-E14", "E78"],
  "icdNote": "高血压/糖尿病/血脂异常（同L2），但叠加以下控制不达标信号",
  "pdcThreshold": 0,
  "pdcNote": "PDC<80%（用药不连续）",
  "visitRule": "近12月急诊就诊≥2次 OR 住院≥1次（含30天再入院）；关键检验缺口≥2项（如HbA1c/血脂/肾功超期未查）",
  "labRules": [
    {"name": "HbA1c", "operator": ">", "value": "9.0", "unit": "%", "note": "血糖控制差"},
    {"name": "收缩压", "operator": ">", "value": "160", "unit": "mmHg", "note": "血压控制差"},
    {"name": "LDL-C", "operator": ">", "value": "4.1", "unit": "mmol/L", "note": "血脂控制差"}
  ],
  "exclusions": "无，L3为L2的升级状态",
  "note": "满足慢病ICD且同时满足：PDC<80% 或 近12月急诊≥2次 或 关键检验缺口≥2项，任一条件即命中L3"
}' WHERE value = 'L3_chronic_unstable';

UPDATE audience_tags SET identification_rules = '{
  "logic": "ICD_AND_VISIT_PATTERN",
  "icdCodes": ["I10", "I11", "I12", "I13", "E11", "E11.2", "E11.3", "E11.4", "E78", "I25"],
  "icdNote": "高血压+糖尿病+血脂异常≥2项合并；冠心病I25；并发症倾向",
  "drugCodes": ["C02", "C03", "C07", "C08", "C09", "A10"],
  "drugNote": "多种慢病药合并使用（≥3种长期处方药）",
  "labRules": [
    {"name": "HbA1c", "operator": ">", "value": "8.5", "unit": "%", "note": "血糖控制差"},
    {"name": "收缩压", "operator": ">", "value": "150", "unit": "mmHg", "note": "血压控制不达标"},
    {"name": "LDL-C", "operator": ">", "value": "3.4", "unit": "mmol/L", "note": "血脂控制差"},
    {"name": "eGFR", "operator": "BETWEEN", "value": "45", "value2": "59", "unit": "mL/min/1.73m²", "note": "早期肾功能下降"}
  ],
  "visitRule": "近12月急诊≥2次 OR 住院≥1次；多药并用（≥4种长期处方）；Care Gap：HbA1c/血脂/肾功任意2项超期未查",
  "pdcNote": "至少1种主要慢病药PDC<80%",
  "note": "高血压+糖尿病+血脂任2项合并且控制不达标（检验超期 OR PDC<80% OR 急诊住院），命中L3-V03"
}' WHERE value = 'V03_hypertension_dm_complex';

UPDATE audience_tags SET identification_rules = '{
  "logic": "ICD_AND_VISIT_PATTERN",
  "icdCodes": ["I50", "I50.0", "I50.1", "I50.9", "I11.0", "I13.0", "I13.2"],
  "icdNote": "心力衰竭I50（充血性I50.0；左心I50.1）；高血压心衰I11.0；高血压心肾衰I13.0/I13.2",
  "drugCodes": ["C03", "C07AB", "C09A", "C09B", "C09C", "C09D", "C10AA"],
  "drugNote": "利尿剂C03；β受体阻滞剂C07AB；ACEI C09A；ARB C09C；ARNI（沙库巴曲缬沙坦）C09DX04；他汀C10AA",
  "labRules": [
    {"name": "BNP", "operator": ">", "value": "100", "unit": "pg/mL", "note": "B型利钠肽升高提示心衰"},
    {"name": "NT-proBNP", "operator": ">", "value": "300", "unit": "pg/mL", "note": "N端前BNP升高"},
    {"name": "血清肌酐（Cr）", "operator": "in_range", "unit": "μmol/L", "note": "肾功监测（利尿剂）"},
    {"name": "血钾（K+）", "operator": "BETWEEN", "value": "3.5", "value2": "5.5", "unit": "mmol/L", "note": "RAAS药物相关"}
  ],
  "visitRule": "近12月因心衰住院≥1次；随访间隔>45天视为缺口",
  "pdcThreshold": 80,
  "note": "心衰ICD + 近12月心衰住院≥1次 + BNP/NT-proBNP有检测；连续45天无随访为Care Gap"
}' WHERE value = 'V07_heart_failure';

UPDATE audience_tags SET identification_rules = '{
  "logic": "ICD_AND_LAB",
  "icdCodes": ["N18", "N18.1", "N18.2", "N18.3", "E11.2", "I12.9"],
  "icdNote": "慢性肾病N18（G1-G3期）；糖尿病肾病E11.2；高血压肾病I12；CKD 1-3期eGFR 30-89",
  "drugCodes": ["A10BK", "C09A", "C09AA", "C09B", "C09C"],
  "drugNote": "SGLT-2抑制剂A10BK（护肾作用）；ACEI C09AA；ARB C09C（减少蛋白尿）",
  "labRules": [
    {"name": "eGFR", "operator": "BETWEEN", "value": "30", "value2": "89", "unit": "mL/min/1.73m²", "note": "CKD G2-G3b"},
    {"name": "UACR（尿白蛋白/肌酐比）", "operator": ">", "value": "30", "unit": "mg/g", "note": "蛋白尿阳性"},
    {"name": "血清肌酐（Cr）", "operator": "in_range", "unit": "μmol/L", "note": "肾功能监测"},
    {"name": "血钾（K+）", "operator": "BETWEEN", "value": "3.5", "value2": "5.5", "unit": "mmol/L"}
  ],
  "visitRule": "近6月肾内科/内分泌科就诊≥1次；UACR+肾功复查不超过3个月为正常",
  "note": "CKD G1-3 ICD + eGFR 30-89 + UACR>30，三条件中满足2条即命中"
}' WHERE value = 'K01_ckd_early';

UPDATE audience_tags SET identification_rules = '{
  "logic": "ICD_AND_VISIT_PATTERN",
  "icdCodes": ["J44", "J44.0", "J44.1", "J44.9"],
  "icdNote": "慢性阻塞性肺病J44（急性下呼吸道感染J44.0；急性加重J44.1；未指定J44.9）",
  "drugCodes": ["R03A", "R03AC", "R03AK", "R03BB", "R03BC", "R03DA"],
  "drugNote": "短效β2激动剂R03AC；长效β2激动剂R03AC；长效抗胆碱药R03BB；ICS+LABA复方R03AK",
  "labRules": [
    {"name": "FEV1/FVC", "operator": "<", "value": "0.7", "unit": "", "note": "肺功能确诊COPD（气流受限）"},
    {"name": "FEV1%预计值", "operator": "<", "value": "60", "unit": "%", "note": "GOLD 3-4级（重度/极重度）"}
  ],
  "visitRule": "近12月因COPD急性加重住院≥2次 OR 急诊≥2次；吸入依从性PDC<70%",
  "pdcThreshold": 0,
  "pdcNote": "吸入药PDC<70%（频繁加重主要原因）",
  "note": "COPD ICD J44 + 近12月急性加重≥2次（住院/急诊） + 吸入PDC<70%，三条件满足2条命中"
}' WHERE value = 'R01_copd';

UPDATE audience_tags SET identification_rules = '{
  "logic": "ICD_AND_VISIT_PATTERN",
  "icdCodes": ["J45.5", "J45.50", "J45.51", "J46"],
  "icdNote": "重度持续性哮喘J45.5；哮喘持续状态J46；亚分类J45.50（未并发）J45.51（急性加重）",
  "drugCodes": ["R03AC", "R03AK05", "R03AK06", "R03BA", "R03BB", "R03DC"],
  "drugNote": "高剂量ICS+LABA复方R03AK；吸入糖皮质激素R03BA；长效抗胆碱R03BB；白三烯调节剂R03DC",
  "labRules": [
    {"name": "FeNO（呼出气一氧化氮）", "operator": ">", "value": "50", "unit": "ppb", "note": "2型炎症生物标志物（生物制剂适应症评估）"},
    {"name": "血嗜酸粒细胞", "operator": ">=", "value": "300", "unit": "/μL", "note": "IL-5通路靶向治疗适应症"},
    {"name": "IgE", "operator": ">", "value": "30", "unit": "IU/mL", "note": "抗IgE（奥马珠单抗）适应症评估"}
  ],
  "visitRule": "近12月口服激素使用≥3个月 OR 急诊/住院≥2次",
  "note": "重度哮喘ICD J45.5 + 近12月口服激素≥3月或急诊≥2次 + 评估生物制剂适应症（FeNO/嗜酸细胞/IgE）"
}' WHERE value = 'R02_severe_asthma';

UPDATE audience_tags SET identification_rules = '{
  "logic": "ICD_AND_VISIT_PATTERN",
  "icdCodes": ["K50", "K50.0", "K50.1", "K50.8", "K50.9", "K51", "K51.0", "K51.2", "K51.3", "K51.4", "K51.5", "K51.8", "K51.9"],
  "icdNote": "克罗恩病K50（小肠K50.0；结肠K50.1）；溃疡性结肠炎K51（肠炎K51.0；全结肠炎K51.0）",
  "drugCodes": ["A07EC01", "L04AB", "L04AC", "L04AA", "L01XC"],
  "drugNote": "美沙拉嗪A07EC01；TNF拮抗剂L04AB（英夫利昔/阿达木/戈利木）；IL-12/23抑制剂L04AC；维得利珠单抗L04AA34",
  "labRules": [
    {"name": "CRP", "operator": ">", "value": "10", "unit": "mg/L", "note": "炎症活动"},
    {"name": "粪便钙卫蛋白", "operator": ">", "value": "250", "unit": "μg/g", "note": "肠道炎症活动指标"},
    {"name": "血清白蛋白", "operator": "<", "value": "35", "unit": "g/L", "note": "营养不良风险"}
  ],
  "visitRule": "近12月因IBD住院≥1次 OR 急诊就诊≥2次；距上次肠镜>6个月为缺口",
  "note": "IBD ICD K50/K51 + 中重度活动期（近12月住院≥1次 OR CRP持续升高）+ 生物制剂使用中"
}' WHERE value = 'I02_ibd';

-- ────────────────────────────────────────────────────────────
-- L4 重大疾病高费用
-- ────────────────────────────────────────────────────────────
UPDATE audience_tags SET identification_rules = '{
  "logic": "ICD_ONLY",
  "icdCodes": ["C00-C97", "I21", "I22", "I63", "I64", "N18.5", "N18.6", "Z49"],
  "icdNote": "恶性肿瘤C00-C97；急性心肌梗死I21/I22；脑梗死I63/不明卒中I64；终末期肾病N18.5-N18.6；透析Z49",
  "visitRule": "连续参保≥N个月（按产品规则）；高额治疗费用（单次住院费用>1万元 OR 年度费用>5万元）",
  "note": "重大病种ICD命中即进入L4通道，具体路径再按C01-C06/V04/K02-K03等细分"
}' WHERE value = 'L4_major_disease';

UPDATE audience_tags SET identification_rules = '{
  "logic": "ICD_ONLY",
  "icdCodes": ["C00", "C01", "C02", "C03", "C04", "C05", "C06", "C07", "C08", "C09", "C10", "C11", "C12", "C13", "C14", "C15", "C16", "C17", "C18", "C19", "C20", "C21", "C22", "C23", "C24", "C25", "C30", "C31", "C32", "C33", "C34", "C37", "C38", "C40", "C41", "C43", "C44", "C45", "C46", "C47", "C48", "C49", "C50", "C51", "C52", "C53", "C54", "C55", "C56", "C57", "C58", "C60", "C61", "C62", "C63", "C64", "C65", "C66", "C67", "C68", "C69", "C70", "C71", "C72", "C73", "C74", "C75", "C76", "C77", "C78", "C79", "C80", "C81", "C82", "C83", "C84", "C85", "C86", "C88", "C90", "C91", "C92", "C93", "C94", "C95", "C96", "C97"],
  "icdNote": "全部实体瘤及血液肿瘤ICD-10编码（C00-C97）；确诊导航期通常为可疑检查→病理确认阶段",
  "visitRule": "7-30天黄金就医导航期；出现疑似肿瘤检查组合（CT+肿标+门诊转住院）但病理未出",
  "note": "可疑肿瘤期（未确诊）：出现疑似组合检查 + 门诊转住院记录；确诊后自动升级至C03/C04"
}' WHERE value = 'C02_cancer_diagnosis';

UPDATE audience_tags SET identification_rules = '{
  "logic": "ICD_AND_PROCEDURE",
  "icdCodes": ["C00-C97", "Z85"],
  "procedureCodes": ["根治手术ICD-9-CM: 各肿瘤对应手术码", "放射治疗: 92.2x"],
  "icdNote": "恶性肿瘤C00-C97 + 肿瘤手术/放疗操作记录；Z85既往肿瘤史（治疗结束）",
  "labRules": [
    {"name": "肿瘤标志物", "operator": "post_treatment_monitoring", "unit": "", "note": "术后0-90天监测基线变化"},
    {"name": "影像学（CT/MRI）", "operator": "no_residual", "unit": "", "note": "术后确认无残留病灶"}
  ],
  "visitRule": "肿瘤手术/放疗记录出院后0-90天内；肿瘤科随访≥1次",
  "note": "肿瘤ICD C00-C97 + 近90天内有手术（根治/切除）或放疗操作码 + 处于辅助治疗/随访阶段"
}' WHERE value = 'C03_cancer_surgery';

UPDATE audience_tags SET identification_rules = '{
  "logic": "ICD_AND_DRUG",
  "icdCodes": ["C00-C97"],
  "drugCodes": ["L01A", "L01B", "L01C", "L01D", "L01E", "L01F", "L01X", "L01XC", "L01XE", "L01XX"],
  "drugNote": "细胞毒类化疗药L01A-D；靶向酪氨酸激酶抑制剂L01XE；单克隆抗体L01XC（含PD-1/PD-L1免疫治疗）；其他靶向L01XX",
  "visitRule": "正在接受化疗/靶向/免疫治疗（最近30天有给药记录）；住院或门诊化疗室记录",
  "note": "肿瘤晚期：C00-C97 ICD + 近30天有化疗/靶向/免疫治疗给药记录 + 高额药费（单次>3000元）"
}' WHERE value = 'C04_cancer_advanced';

UPDATE audience_tags SET identification_rules = '{
  "logic": "ICD_AND_SYMPTOM_PATTERN",
  "icdCodes": ["C00-C97"],
  "additionalIcdCodes": ["Z51.5"],
  "icdNote": "恶性肿瘤晚期+必须有姑息治疗Z51.5；以症状管理为主（疼痛/营养/心理）",
  "drugCodes": ["N02A", "N02AA", "N02AB", "A07FA", "A09"],
  "drugNote": "阿片类镇痛药N02A（吗啡N02AA；哌替啶N02AB）；营养支持",
  "visitRule": "频繁急诊就诊（≥2次/月）；治疗目标从根治转为症状管理；无化疗/靶向活跃给药记录",
  "note": "晚期肿瘤 + 姑息治疗ICD Z51.5 + 阿片类镇痛药使用 + 无活跃抗肿瘤治疗"
}' WHERE value = 'C06_palliative';

UPDATE audience_tags SET identification_rules = '{
  "logic": "ICD_AND_PROCEDURE",
  "icdCodes": ["I21", "I21.0", "I21.1", "I21.2", "I21.3", "I21.4", "I21.9", "I22", "I22.0", "I22.1", "I22.8", "I22.9", "Z95.5"],
  "icdNote": "急性心肌梗死I21（前壁I21.0；后壁I21.1；下壁I21.2；其他I21.3）；再发I22；冠脉支架史Z95.5",
  "procedureCodes": ["经皮冠状动脉介入PCI: 36.0x", "冠状动脉造影: 88.57"],
  "drugCodes": ["B01AC04", "B01AC06", "B01AC22", "B01AC24", "C10AA", "C10BX"],
  "drugNote": "阿司匹林B01AC06；氯吡格雷B01AC04；替格瑞洛B01AC24；普拉格雷B01AC22（双抗用药）；他汀C10AA",
  "labRules": [
    {"name": "肌钙蛋白（TnI/TnT）", "operator": "elevated_then_declining", "unit": "", "note": "急性心梗诊断标志"},
    {"name": "LDL-C", "operator": "<", "value": "1.8", "unit": "mmol/L", "note": "心梗后LDL控制目标"},
    {"name": "LVEF（射血分数）", "operator": "in_range", "unit": "%", "note": "心功能随访"}
  ],
  "visitRule": "急性心梗出院后0-90天；双联抗血小板用药PDC≥80%",
  "pdcThreshold": 80,
  "note": "心梗ICD I21/I22 或 PCI术后Z95.5 + 出院后0-90天 + 双抗PDC≥80%，命中V04"
}' WHERE value = 'V04_post_mi';

UPDATE audience_tags SET identification_rules = '{
  "logic": "ICD_ONLY",
  "icdCodes": ["N18.4", "N18.5", "N18.6"],
  "icdNote": "CKD G4期N18.4（eGFR 15-29）；CKD G5期N18.5（eGFR<15）；终末期肾病（ESRD）N18.6",
  "labRules": [
    {"name": "eGFR", "operator": "<", "value": "30", "unit": "mL/min/1.73m²", "note": "CKD G4-G5确认"},
    {"name": "血红蛋白（Hb）", "operator": "<", "value": "100", "unit": "g/L", "note": "肾性贫血"},
    {"name": "PTH（甲状旁腺激素）", "operator": ">", "value": "300", "unit": "pg/mL", "note": "继发性甲旁亢"},
    {"name": "血钾（K+）", "operator": ">", "value": "5.5", "unit": "mmol/L", "note": "高钾血症风险"}
  ],
  "visitRule": "肾内科就诊增多；正在进行透析通路准备评估（内瘘/腹透置管）",
  "note": "CKD G4-G5 ICD N18.4-N18.6 + eGFR<30 + 进入透析准备阶段"
}' WHERE value = 'K02_ckd_dialysis_prep';

UPDATE audience_tags SET identification_rules = '{
  "logic": "ICD_AND_PROCEDURE",
  "icdCodes": ["N18.6", "Z49", "Z49.0", "Z49.1", "Z49.2", "Z99.2"],
  "icdNote": "ESRD N18.6；肾脏替代治疗Z49（准备Z49.0；血液透析Z49.1；腹膜透析Z49.2）；透析依赖Z99.2",
  "procedureCodes": ["血液透析: 39.95", "腹膜透析: 54.98"],
  "labRules": [
    {"name": "Kt/V（透析充分性）", "operator": ">=", "value": "1.2", "unit": "", "note": "透析充分性目标"},
    {"name": "血红蛋白（Hb）", "operator": "BETWEEN", "value": "100", "value2": "120", "unit": "g/L", "note": "肾性贫血治疗目标"},
    {"name": "血清钙（Ca）", "operator": "in_range", "unit": "mmol/L", "note": "骨代谢管理"},
    {"name": "铁蛋白", "operator": ">", "value": "200", "unit": "μg/L", "note": "铁储备监测"}
  ],
  "visitRule": "每周2-3次规律血透 OR 每天腹透；高频结算记录",
  "note": "维持透析：Z49/Z99.2 ICD + 高频透析操作码（每周≥2次）+ 月度化验记录"
}' WHERE value = 'K03_dialysis';

-- ────────────────────────────────────────────────────────────
-- L5 康复/长护
-- ────────────────────────────────────────────────────────────
UPDATE audience_tags SET identification_rules = '{
  "logic": "ICD_AND_ADL",
  "icdCodes": ["I63", "I64", "G45", "S72", "S82", "M16", "M17", "Z96.6", "G30", "G31", "F00-F03"],
  "icdNote": "脑卒中I63/I64；TIA G45；髋/股骨骨折S72；胫腓骨骨折S82；髋膝关节置换M16/M17/Z96.6；阿尔茨海默G30；失智F00",
  "visitRule": "出院后0-6个月康复窗口期；有住院出院记录；尚未启动规范康复评估计划",
  "labRules": [
    {"name": "ADL评分（Barthel指数）", "operator": "<", "value": "60", "unit": "分", "note": "日常生活能力下降"},
    {"name": "FIM功能独立性评定", "operator": "<", "value": "80", "unit": "分", "note": "功能障碍"}
  ],
  "note": "康复期通用标签：大病/手术出院后0-6个月 + ADL评分<60分，具体路径按V05/N01/N02/N03/N04细分"
}' WHERE value = 'L5_rehab_ltc';

UPDATE audience_tags SET identification_rules = '{
  "logic": "ICD_AND_PROCEDURE",
  "icdCodes": ["I63", "I63.0", "I63.1", "I63.2", "I63.3", "I63.4", "I63.5", "I63.8", "I63.9", "I64", "G45", "G45.0", "G45.1", "G45.3", "G45.9"],
  "icdNote": "脑梗死I63（多种亚型）；不明卒中I64；TIA G45（椎基底G45.0；颈动脉G45.1；一过性失明G45.3）",
  "drugCodes": ["B01AC", "B01AA", "B01AE", "B01AF", "N03"],
  "drugNote": "抗血小板B01AC（阿司匹林/氯吡格雷）；抗凝B01AA/AE/AF（华法林/NOAC）；抗癫药N03",
  "labRules": [
    {"name": "NIHSS卒中评分", "operator": ">", "value": "0", "unit": "分", "note": "神经功能缺损评分"},
    {"name": "mRS改良Rankin量表", "operator": "BETWEEN", "value": "1", "value2": "4", "unit": "分", "note": "功能残障评估"},
    {"name": "ADL（Barthel）", "operator": "<", "value": "75", "unit": "分", "note": "日常活动受限"}
  ],
  "visitRule": "卒中/TIA住院出院后0-6个月；二级预防用药PDC≥80%；7天内未完成康复评估为缺口",
  "pdcThreshold": 80,
  "note": "卒中ICD I63/I64/G45 + 出院后0-6个月 + 二级预防PDC≥80%；7天内无康复评估记录为干预触发点"
}' WHERE value = 'V05_stroke_rehab';

UPDATE audience_tags SET identification_rules = '{
  "logic": "ICD_AND_PROCEDURE",
  "icdCodes": ["S72", "S72.0", "S72.1", "S72.2", "S72.3", "S72.4", "S72.9", "S82", "M16", "M16.0", "M16.1", "M17", "M17.0", "M17.1", "Z96.64", "Z96.65"],
  "icdNote": "股骨颈/粗隆骨折S72；胫腓骨骨折S82；髋关节OA置换M16；膝关节OA置换M17；人工髋Z96.64；人工膝Z96.65",
  "procedureCodes": ["全髋置换: 81.51", "全膝置换: 81.54", "骨折内固定: 79.3x"],
  "visitRule": "骨折或关节置换手术出院后；14天内无康复评估记录为干预触发点；居家康复阶段",
  "labRules": [
    {"name": "VAS疼痛评分", "operator": "in_range", "unit": "分", "note": "疼痛管理监测"},
    {"name": "关节活动度（ROM）", "operator": "in_range", "unit": "度", "note": "康复进展评估"}
  ],
  "note": "骨折/置换手术ICD + 出院居家康复阶段 + 14天内无上门/远程康复评估记录"
}' WHERE value = 'N01_fracture_rehab';

UPDATE audience_tags SET identification_rules = '{
  "logic": "ICD_AND_VISIT_PATTERN",
  "icdCodes": ["W00", "W01", "W05", "W06", "W07", "W08", "W10", "W11", "W12", "W13", "W14", "W15", "W17", "W18", "W19", "M41", "M48.0", "M80"],
  "icdNote": "意外跌倒W00-W19（平地跌W00；滑倒W01；床坠W06；楼梯跌倒W10）；脊柱侧弯M41；骨质疏松伴骨折M80",
  "labRules": [
    {"name": "Fried虚弱量表", "operator": ">=", "value": "3", "unit": "项", "note": "虚弱（Frailty）阳性"},
    {"name": "TUG测试（起立行走）", "operator": ">", "value": "12", "unit": "秒", "note": "跌倒风险阳性"},
    {"name": "骨密度T值（DXA）", "operator": "<", "value": "-2.5", "unit": "SD", "note": "骨质疏松确认"},
    {"name": "25-OH-VitD", "operator": "<", "value": "30", "unit": "nmol/L", "note": "维生素D缺乏"}
  ],
  "visitRule": "近12月跌倒相关急诊/住院≥2次；或Fried量表≥3项（虚弱阳性）",
  "note": "跌倒ICD W00-W19 + 近12月跌倒急诊≥2次 OR Fried虚弱量表≥3项 + TUG>12秒，命中N02"
}' WHERE value = 'N02_fall_risk';

UPDATE audience_tags SET identification_rules = '{
  "logic": "ICD_AND_ASSESSMENT",
  "icdCodes": ["G30", "G30.0", "G30.1", "G30.8", "G30.9", "G31", "G31.0", "G31.1", "G31.2", "G31.8", "G31.9", "F00", "F01", "F02", "F03"],
  "icdNote": "阿尔茨海默G30（早发G30.0；晚发G30.1）；其他神经退行G31；血管性痴呆F01；其他痴呆F02；未指定F03",
  "labRules": [
    {"name": "MMSE量表", "operator": "BETWEEN", "value": "10", "value2": "23", "unit": "分", "note": "轻中度认知障碍"},
    {"name": "MoCA量表", "operator": "<", "value": "26", "unit": "分", "note": "认知障碍筛查阳性（<26分）"},
    {"name": "CDR（临床痴呆评定）", "operator": "BETWEEN", "value": "0.5", "value2": "1", "unit": "分", "note": "可疑/轻度痴呆"}
  ],
  "visitRule": "有神经内科/精神科就诊记录；认知筛查量表有异常结果但干预计划尚未启动",
  "note": "失智/MCI ICD + MMSE 10-23分或MoCA<26分 + 干预计划缺失，命中N03触发早期干预"
}' WHERE value = 'N03_dementia_risk';

UPDATE audience_tags SET identification_rules = '{
  "logic": "ASSESSMENT_ONLY",
  "icdCodes": ["Z74", "Z74.0", "Z74.1", "Z74.2", "Z74.3", "Z74.8", "Z74.9"],
  "icdNote": "照护依赖Z74（行动依赖Z74.0；护理照护Z74.1；家务帮助Z74.2；协助照护他人Z74.3）",
  "labRules": [
    {"name": "Barthel ADL指数", "operator": "<=", "value": "60", "unit": "分", "note": "长护险申请门槛参考值"},
    {"name": "长护险评估量表（各地版本）", "operator": ">=", "value": "60", "unit": "分", "note": "达到长护申请分值（各城市不同）"}
  ],
  "visitRule": "ADL评估≤60分；已提交或正在准备长护险认定申请；或处于失能边缘（ADL评分60-75分但持续下降）",
  "exclusions": "已纳入长护险但照护计划完善者不在此标签",
  "note": "ADL≤60分 OR 长护评估量表达标 + 照护计划/资源对接缺失，命中N04"
}' WHERE value = 'N04_ltc_threshold';

UPDATE audience_tags SET identification_rules = '{
  "logic": "ASSESSMENT_ONLY",
  "labRules": [
    {"name": "Barthel ADL指数", "operator": "<", "value": "40", "unit": "分", "note": "重度失能（<40分）"},
    {"name": "长护险认定结论", "operator": "approved", "unit": "", "note": "已通过长护险认定"}
  ],
  "icdCodes": ["Z74", "Z99"],
  "visitRule": "已通过长护险认定；或Barthel ADL<40分；高频照护服务使用记录",
  "note": "已认定长护险 OR Barthel<40分（重度失能）；持续照护需求但政策外增值服务缺口"
}' WHERE value = 'disability';

-- ────────────────────────────────────────────────────────────
-- S 特殊通道
-- ────────────────────────────────────────────────────────────
UPDATE audience_tags SET identification_rules = '{
  "logic": "ICD_ONLY",
  "icdCodes": ["E70", "E71", "E72", "E73", "E74", "E75", "E76", "E77", "E78.0", "D55", "D56", "D57", "D58", "G11", "G12", "G60", "G71", "G72", "G80", "G82", "G83", "Q00-Q99"],
  "icdNote": "代谢性罕见病E70-E77（苯丙酮尿症/戈谢病等）；溶血性贫血D55-D58（地贫）；遗传性神经肌肉病G11-G72；先天畸形Q00-Q99",
  "visitRule": "罕见病/孤儿病诊断确认；或拟使用超高值疗法（CAR-T/基因疗法/单价>50万治疗）；或单人年度药费预计超过50万元",
  "note": "罕见病ICD命中 OR 拟使用超高值疗法 → 进入特殊通道S，需药企/基金/再保共担机制"
}' WHERE value = 'S_rare_disease';
