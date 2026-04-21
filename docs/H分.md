/*******************************************************************************
* HGI 健康分 (H-Score) 最终完整版 V11.2
* 模块1: 疾病诊断/并发症 (30分)
* 模块2: 动态稳定性 (20分)
* 模块3: 患者依从性 (50分 = PDC 20分 + 检查 30分)
* 模块4: 健康人预防筛查 (50分)
*******************************************************************************/

clear all
set more off
version 16

// =============================================================================
**# 0. 全局参数配置
// =============================================================================
global data_path "/Users/lijie/数据分析/AH/"

//local eval_date = daily(c(current_date), "DMY") //保留了一个实时更新测算日期的口子，代码先不删除
local eval_date = date("2025-12-31", "YMD")
local lookback_days = 365
local recent_days = 180
local denominator = 365 // PDC分母: 固定为365天(保守口径)

// 医疗类别定义
local inpt_codes "2101 2102 21303" //普通住院、单病种住院、精神病住院
local er_code "13" //急诊
local rescue_code "1301" //急诊抢救
local exclude_maternity "51, 52, 2106, 2107" //生育相关
local exclude_service "1103, 41, 18, 9904, 990103" //1103是癌症筛查，41是定点药店购药，18是特药购药，9904是大病特药，990103是新冠病毒核酸检测
local include_injury_inpt = 0


// =============================================================================
**# 模块 1: 疾病诊断与并发症 (满分 30 分)
// =============================================================================
display _n(2) ">>> 正在计算模块 1: 疾病诊断与并发症..."

use "${data_path}AH_JZXX.dta", clear

* 1.1 统一ID格式（不管原始数据里的「人员编号」是数值型还是字符串型，都统一转成"干净的字符串型 ID"，方便后续 merge / by / 去重）
capture confirm numeric variable 人员编号
if _rc {
    gen psn_id = trim(人员编号)
}
else {
    tostring 人员编号, gen(psn_id) format(%18.0g)
    replace psn_id = trim(psn_id)
}
drop 人员编号
rename psn_id 人员编号

* 1.2 计算基础信息
gen dob = date(出生日期, "YMD")
gen age = floor((`eval_date' - dob) / 365.25)
gen is_female = (性别 == "2")

* 1.3 疾病打标 (生成 tag_*)——要注意，后面要检查疾病ICD编码
* 成人规则 (CCI)
/*病种备注
tag_mi            : 心肌梗死（Myocardial Infarction，I21/I22/I25）
tag_chf           : 充血性心力衰竭（Congestive Heart Failure，I50）
tag_pvd           : 外周血管疾病（Peripheral Vascular Disease，I70/I71/I73/I77）
tag_cvd           : 脑血管疾病（Cerebrovascular Disease，I60–I69，G45）
tag_dementia      : 痴呆（Dementia，F00–F03，G30）
tag_copd_raw      : 慢性阻塞性肺疾病/慢性肺病（COPD，J41–J44，J47）
tag_rheuma        : 风湿性疾病/结缔组织病（M05/M06/M32）
tag_ulcer_raw     : 消化性溃疡（Peptic Ulcer Disease，K25–K28）
tag_liver_mild    : 轻度肝病（Mild Liver Disease，B18，K70/K71/K73/K74）
tag_dm_uncomp     : 糖尿病（无并发症，E10–E14.9，含医保自定义编码）
tag_dm_comp       : 糖尿病（伴并发症，E10–E14.0–8，或医保并发症编码）
tag_hemi          : 偏瘫/截瘫（Hemiplegia/Paraplegia，G81/G82）
tag_renal         : 中重度肾病（Renal Disease，N18/N19/Z49，含医保编码）
tag_cancer        : 恶性肿瘤（不含转移，C00–C76，含医保编码）
tag_liver_severe  : 重度肝病（Severe Liver Disease，K72/I85）
tag_meta_cancer   : 转移性恶性肿瘤（Metastatic Cancer，C77–C79）
tag_aids          : 艾滋病/获得性免疫缺陷综合征（AIDS，B20–B24）
tag_htn           : 高血压（Hypertension，I10–I15，低权重纳入）
tag_lip           : 血脂异常（Dyslipidemia，E78）
*/
gen tag_mi          = (ustrregexm(住院主诊断代码,"^I2[125]") | ustrregexm(病种编码,"^I2[125]")) & age > 18
gen tag_chf         = (ustrregexm(住院主诊断代码,"^I50") | ustrregexm(病种编码,"^I50")) & age > 18
gen tag_pvd         = (ustrregexm(住院主诊断代码,"^I7[0137]") | ustrregexm(病种编码,"^I7[0137]")) & age > 18
gen tag_cvd         = (ustrregexm(住院主诊断代码,"^(I6[0-9]|G45)") | ustrregexm(病种编码,"^(I6[0-9]|G45)")) & age > 18
gen tag_dementia    = (ustrregexm(住院主诊断代码,"^(F0[0-3]|G30)") | ustrregexm(病种编码,"^(F0[0-3]|G30)")) & age > 18
gen tag_copd_raw    = (ustrregexm(住院主诊断代码,"^(J41|J42|J43|J44|J47)") | ustrregexm(病种编码,"^(J41|J42|J43|J44|J47)")) & age > 18
gen tag_rheuma      = (ustrregexm(住院主诊断代码,"^(M05|M06|M32)") | ustrregexm(病种编码,"^(M05|M06|M32)")) & age > 18
gen tag_ulcer_raw   = (ustrregexm(住院主诊断代码,"^K2[5-8]") | ustrregexm(病种编码,"^K2[5-8]")) & age > 18
gen tag_liver_mild  = (ustrregexm(住院主诊断代码,"^(B18|K7[0134])") | ustrregexm(病种编码,"^(B18|K7[0134])")) & age > 18
gen tag_dm_uncomp   = (ustrregexm(住院主诊断代码,"^E1[0-4]\\.9$") | ustrregexm(病种编码,"^E1[0-4]\\.9$") | ustrregexm(住院主诊断代码,"M00200") | ustrregexm(病种编码,"M00200")) & age > 18
gen tag_dm_comp     = (ustrregexm(住院主诊断代码,"^E1[0-4]\\.[0-8]") | ustrregexm(病种编码,"^E1[0-4]\\.[0-8]") | ustrregexm(住院主诊断代码,"M_DM_COMP") | ustrregexm(病种编码,"M_DM_COMP")) & age > 18
gen tag_hemi        = (ustrregexm(住院主诊断代码,"^(G81|G82)") | ustrregexm(病种编码,"^(G81|G82)")) & age > 18
gen tag_renal       = (ustrregexm(住院主诊断代码,"^(N18|N19|Z49)") | ustrregexm(病种编码,"^(N18|N19|Z49)") | ustrregexm(住院主诊断代码,"M0301") | ustrregexm(病种编码,"M0301")) & age > 18
gen tag_cancer      = (ustrregexm(住院主诊断代码,"^C([0-6]|7[0-6])") | ustrregexm(病种编码,"^C([0-6]|7[0-6])") | ustrregexm(住院主诊断代码,"M01000") | ustrregexm(病种编码,"M01000")) & age > 18
gen tag_liver_severe= (ustrregexm(住院主诊断代码,"^(K72|I85)") | ustrregexm(病种编码,"^(K72|I85)")) & age > 18
gen tag_meta_cancer = (ustrregexm(住院主诊断代码,"^C7[7-9]") | ustrregexm(病种编码,"^C7[7-9]")) & age > 18
gen tag_aids        = (ustrregexm(住院主诊断代码,"^B2[0-4]") | ustrregexm(病种编码,"^B2[0-4]")) & age > 18
gen tag_htn         = (ustrregexm(住院主诊断代码,"^I1[0-5]") | ustrregexm(病种编码,"^I1[0-5]") | ustrregexm(住院主诊断代码,"M00100") | ustrregexm(病种编码,"M00100")) & age > 18
gen tag_lip         = (ustrregexm(住院主诊断代码,"^E78") | ustrregexm(病种编码,"^E78")) & age > 18

* 儿童组规则 (PCI)
/*
tag_pci_cancer   : 儿童恶性肿瘤（Pediatric Cancer，C00–C97）
tag_pci_chd      : 先天性心脏病（Congenital Heart Disease，Q20–Q28）
tag_pci_resp_raw : 儿童哮喘/慢性呼吸系统疾病（J45）
tag_pci_neuro    : 儿童神经系统重大疾病（癫痫/脑瘫等，G40 癫痫，G80 脑性瘫痪）
tag_pci_renal    : 儿童肾脏疾病（肾病综合征/慢性肾病，N04，N18）
tag_pci_heme     : 儿童血液系统疾病（再障、血小板异常等，D67）
tag_pci_endo     : 儿童内分泌系统疾病（主要为 1 型糖尿病，E10）
tag_pci_peri     : 围产期相关疾病（早产、低出生体重等，P07，P21）
*/
gen tag_pci_cancer  = (ustrregexm(住院主诊断代码,"^C") | ustrregexm(病种编码,"^C")) & age <= 18
gen tag_pci_chd     = (ustrregexm(住院主诊断代码,"^Q2[0-8]") | ustrregexm(病种编码,"^Q2[0-8]")) & age <= 18
gen tag_pci_resp_raw= (ustrregexm(住院主诊断代码,"^J45") | ustrregexm(病种编码,"^J45")) & age <= 18
gen tag_pci_neuro   = (ustrregexm(住院主诊断代码,"^(G40|G80)") | ustrregexm(病种编码,"^(G40|G80)")) & age <= 18
gen tag_pci_renal   = (ustrregexm(住院主诊断代码,"^(N04|N18)") | ustrregexm(病种编码,"^(N04|N18)")) & age <= 18
gen tag_pci_heme    = (ustrregexm(住院主诊断代码,"^D[67]") | ustrregexm(病种编码,"^D[67]")) & age <= 18
gen tag_pci_endo    = (ustrregexm(住院主诊断代码,"^E10") | ustrregexm(病种编码,"^E10")) & age <= 18
gen tag_pci_peri    = (ustrregexm(住院主诊断代码,"^P(07|21)")) & age <= 18

* 1.4 聚合到人层级 (处理需多次诊断的疾病，因为这些病症比较轻，单次诊断可信度不高)
bysort 人员编号: egen copd_count = total(tag_copd_raw) //慢性阻塞性肺疾病/慢性肺病次数
bysort 人员编号: egen ulcer_count = total(tag_ulcer_raw) //消化性溃疡次数
bysort 人员编号: egen pci_resp_count = total(tag_pci_resp_raw) //儿童哮喘/慢性呼吸系统疾病次数

* 压缩为单人单行
collapse (max) tag_* age is_female (max) copd_count ulcer_count pci_resp_count, by(人员编号)

* 修正需多次诊断的标签
gen tag_copd = (copd_count >= 2)
gen tag_ulcer = (ulcer_count >= 2)
gen tag_pci_resp = (pci_resp_count >= 2)

* 修正互斥逻辑 (重病覆盖轻病)
replace tag_dm_uncomp = 0 if tag_dm_comp == 1 //糖尿病有无并发症
replace tag_cancer = 0 if tag_meta_cancer == 1 //恶性肿瘤有无转移
replace tag_liver_mild = 0 if tag_liver_severe == 1 //轻度肝病和重度肝病

* 1.5 汇总标签 (用于后续模块)
gen tag_dm = (tag_dm_uncomp == 1 | tag_dm_comp == 1) //合并成糖尿病一个标签，不管有没有并发症

* 1.6 计算疾病负荷总分 (Burden Score)
gen double burden_score = 0
* 成人计分
/*
1分：心肌梗死（tag_mi）、充血性心力衰竭（tag_chf）、外周血管疾病（tag_pvd）、脑血管疾病（tag_cvd）、痴呆（tag_dementia）、慢性阻塞性肺疾病（tag_copd）、风湿性疾病（tag_rheuma）、消化性溃疡（tag_ulcer）、轻度肝病（tag_liver_mild）、糖尿病（无并发症，tag_dm_uncomp）
2分：偏瘫/截瘫（tag_hemi）、中重度肾病（tag_renal）、恶性肿瘤（非转移，tag_cancer）、糖尿病（伴并发症，tag_dm_comp）
3分：重度肝病（tag_liver_severe）
6分：转移性恶性肿瘤（tag_meta_cancer）、艾滋病/获得性免疫缺陷综合征（tag_aids）
低权重慢病：高血压（tag_htn），计 0.5 分
*/
replace burden_score = burden_score + 1 * (tag_mi + tag_chf + tag_pvd + tag_cvd + tag_dementia + tag_copd + tag_rheuma + tag_ulcer + tag_liver_mild + tag_dm_uncomp) if age > 18
replace burden_score = burden_score + 2 * (tag_hemi + tag_renal + tag_cancer + tag_dm_comp) if age > 18
replace burden_score = burden_score + 3 * (tag_liver_severe) if age > 18
replace burden_score = burden_score + 6 * (tag_meta_cancer + tag_aids) if age > 18
replace burden_score = burden_score + 0.5 * tag_htn if age > 18
* 儿童计分
replace burden_score = burden_score + 4 * tag_pci_cancer if age <= 18
replace burden_score = burden_score + 3 * (tag_pci_neuro + tag_pci_renal) if age <= 18
replace burden_score = burden_score + 2 * (tag_pci_chd + tag_pci_heme + tag_pci_endo + tag_pci_peri) if age <= 18
replace burden_score = burden_score + 1 * tag_pci_resp if age <= 18

* 1.7 映射到模块1得分 (满分30)
gen h_score_module1 = 30 - (burden_score * 3)
replace h_score_module1 = 30 if h_score_module1 > 30
replace h_score_module1 = 0 if h_score_module1 < 0

* 1.8 定义人群画像 (健康/患病，风险分层)
* 注：此处健康人定义较为严格，CCI/PCI为0且无高血压才算健康
gen is_healthy = (burden_score == 0 & tag_htn == 0)  //疾病负荷为 0，且没有高血压，才算"健康人"
gen risk_level = "L1"
replace risk_level = "L2" if (tag_htn + tag_dm_uncomp + tag_dm_comp + tag_lip) >= 2 //如果有高血压、糖尿病、血脂异常中的2-3项，就算L2
replace risk_level = "L3" if tag_cvd == 1 | tag_renal == 1 | tag_meta_cancer == 1  //如果有脑血管病、中重度肾病、转移性肿瘤，就算L3

* 强制去重并保存基础画像
duplicates drop 人员编号, force
tempfile person_profile  //把当前计算好的中间结果安全地暂存起来，供后续步骤使用，但不生成永久文件
save `person_profile'


// =============================================================================
**# 模块 2: 动态稳定性 (满分 20 分)
// =============================================================================
display _n(2) ">>> 正在计算模块 2: 动态稳定性..."

use "${data_path}AH_JZXX.dta", clear

* 统一ID
capture confirm numeric variable 人员编号
if _rc {
    gen psn_id = trim(人员编号)
}
else {
    tostring 人员编号, gen(psn_id) format(%18.0g)
    replace psn_id = trim(psn_id)
}
drop 人员编号
rename psn_id 人员编号

* 筛选日期
gen jz_date = date(substr(开始时间, 1, 10), "YMD")
keep if (jz_date >= `eval_date' - `lookback_days') & (jz_date <= `eval_date')
destring 医疗类别, gen(med_type) ignore(" ")

* 2.1 事件识别—该段代码用于从原始就诊数据中识别并标准化风险事件类型（抢救、急诊、住院），同时剔除产科、服务性就医及治疗过程类记录，构建用于动态稳定性评估的事件级数据基础。
gen byte excluded = inlist(med_type, `exclude_maternity') | inlist(med_type, `exclude_service') | ustrregexm(upper(trim(住院主诊断代码)), "^Z51") //Z51 描述的是治疗过程/照护状态，而不是患者"得了什么病"
gen str8 event_type = ""
replace event_type = "RESCUE" if med_type == `rescue_code' & !excluded
replace event_type = "ER"     if med_type == `er_code' & !excluded
replace event_type = "INPT"   if inlist(med_type, `inpt_codes') & !excluded
if `include_injury_inpt' == 1 {
    replace event_type = "INPT" if med_type == 22 & !excluded
} //22是外伤住院。include_injury_inpt之前被限制了=0，所以这个开关不会被打开，也就是说这句代码不会被执行

keep if event_type != ""
duplicates drop 人员编号 jz_date event_type, force

* 2.2 统计频次【统计个体在评估期内的风险事件频次，包括全年事件、近期事件及 30 天内重复事件】
gen n_er_12m = (event_type == "ER")
gen n_inpt_12m = (event_type == "INPT")
gen n_rescue_12m = (event_type == "RESCUE")
gen n_er_recent = (event_type == "ER") & (jz_date >= `eval_date' - `recent_days')
gen n_inpt_recent = (event_type == "INPT") & (jz_date >= `eval_date' - `recent_days')
gen n_rescue_recent = (event_type == "RESCUE") & (jz_date >= `eval_date' - `recent_days')

sort 人员编号 event_type jz_date
by 人员编号 event_type: gen time_gap = jz_date - jz_date[_n-1]
gen n_er_repeat30 = (event_type == "ER" & time_gap <= 30 & time_gap > 0)
gen n_inpt_repeat30 = (event_type == "INPT" & time_gap <= 30 & time_gap > 0)

collapse (sum) n_*, by(人员编号)

* 2.3 计算得分【规则是：Module2=20−(10R+6I+2E)-0.3×(10Rr+6Ir+2Er)-(4I30+2E30)】
gen h_score_module2 = 20
local recent_weight = 0.3
replace h_score_module2 = h_score_module2 - 10 * n_rescue_12m - 6 * n_inpt_12m - 2 * n_er_12m //抢救 > 住院 > 急诊（10 / 6 / 2），是看的年度数据
replace h_score_module2 = h_score_module2 - (10 * `recent_weight') * n_rescue_recent
replace h_score_module2 = h_score_module2 - (6 * `recent_weight') * n_inpt_recent
replace h_score_module2 = h_score_module2 - (2 * `recent_weight') * n_er_recent
replace h_score_module2 = h_score_module2 - 4 * n_inpt_repeat30
replace h_score_module2 = h_score_module2 - 2 * n_er_repeat30

replace h_score_module2 = 0 if h_score_module2 < 0
replace h_score_module2 = 20 if h_score_module2 > 20

* 保存模块2结果
tempfile module2_score
keep 人员编号 h_score_module2
save `module2_score'


// =============================================================================
// 模块 3: 患者依从性 (满分 50 分) = PDC(20) + 检查(30)
// =============================================================================
display _n(2) ">>> 正在计算模块 3: 患者依从性..."

// --- 3.1 PDC 计算 (20分) ---//药品规则库还不全
use "${data_path}PDC计算.dta", clear

* 日期清洗与筛选
gen fill_date = date(substr(费用发生时间, 1, 10), "YMD")
format fill_date %td
keep if inrange(fill_date, `eval_date' - `lookback_days', `eval_date')

gen psn_id = trim(人员编号)
bysort psn_id PDC_明细项名称MXXMMC: egen 购药天数=nvals(fill_date) //统计购药次数，只保留至少买过2次药的人
keep if 购药天数 > 1

* 计算分母
bysort psn_id PDC_明细项名称MXXMMC (fill_date): gen first_date = fill_date[1] //加上括号，代表fill_date不是分组变量，而是组内排序变量
gen denominator_days = `eval_date' - first_date + 1 //分母 = 考核截止日期(`eval_date') - 首次用药日期 + 1

* 计算每次购药够吃多少天
replace PDC_DDD日剂量 = ustrregexra(PDC_DDD日剂量,"[^0-9.]", "") //凡是不是 数字 0–9 或 小数点 . 的字符，全部匹配(删除)
replace PDC_规格 = ustrregexra(PDC_规格,"[^0-9.]", "") //凡是不是 数字 0–9 或 小数点 . 的字符，全部匹配(删除)
destring PDC_DDD日剂量 PDC_规格 PDC_最小包装数量 数量, replace force
gen days_supply = round((PDC_规格 * PDC_最小包装数量 * 数量) / PDC_DDD日剂量) //round是四舍五入取整
drop if missing(days_supply) | days_supply == 0

* 顺延法计算有效天数
sort psn_id PDC_明细项名称MXXMMC fill_date
gen eff_start = .
gen eff_end = .
by psn_id PDC_明细项名称MXXMMC: replace eff_start = fill_date if _n == 1 // 初始化第一条记录
by psn_id PDC_明细项名称MXXMMC: replace eff_end = fill_date + days_supply - 1 if _n == 1 // 初始化第一条记录

forvalues i = 2/365 {
    by psn_id PDC_明细项名称MXXMMC: replace eff_start = max(fill_date, eff_end[_n-1] + 1) if _n == `i'
    by psn_id PDC_明细项名称MXXMMC: replace eff_end = eff_start + days_supply - 1 if _n == `i'
} // 循环处理后续记录
replace eff_end = min(eff_end, `eval_date') //截断算法，药量不能超出考核期「`eval_date'」之后

* 计算分子【顺延计算之后，整体上能覆盖多少天数】
gen covered_days = eff_end - eff_start + 1
drop if covered_days <= 0 // 如果因为截断导致（比如药排队排到明年去了），这笔记录无效，删除
collapse (sum) numerator=covered_days (max) denominator=denominator_days, by(psn_id PDC_明细项名称MXXMMC)

* 计算PDC
gen pdc = numerator / denominator
replace pdc = 1 if pdc > 1 // 防御性代码：理论上不应超过1，处理浮点数误差

* 映射得分 (20分)
gen h_score_module3_pdc = 20
replace h_score_module3_pdc = 15 if pdc < 0.8 & pdc >= 0.6
replace h_score_module3_pdc = 10 if pdc < 0.6

collapse (mean) h_score_module3_pdc, by(psn_id)
rename psn_id 人员编号

tempfile module3_pdc
save `module3_pdc'


// --- 3.2 检查检验依从性 (30分) ---
* 关键步骤：先建立就诊ID链接表*
use "${data_path}AH_JZXX.dta", clear
gen psn_id = trim(人员编号)
tostring 就诊id, replace
keep 就诊id psn_id
duplicates drop
tempfile jzxx_link
save `jzxx_link'

* 加载费用明细并关联【费用明细中没有人员编号】
clear
use "${data_path}AH_FYXX.dta", clear
tostring 就诊id, replace
merge m:1 就诊id using `jzxx_link', keep(3) nonote
drop _merge
rename psn_id 人员编号

* 数据筛选与打标
gen check_date = date(substr(费用发生时间, 1, 10), "YMD")
keep if inrange(check_date, `eval_date' - `lookback_days', `eval_date') //确定数据统计的时间区间
capture confirm string variable 医保目录编码 //验证医保目录编码是不是文本，如果是文本，则=0，如果不是文本，则不为0
if _rc {
	 tostring 医保目录编码, replace 
} //这里是是说，如果不为文本，就把它转为=文本

gen check_type = ""
replace check_type = "hba1c"      if strpos(医保目录编码, "250302003") //糖化血红蛋白
replace check_type = "uacr"       if strpos(医保目录编码, "250307006") //尿白蛋白肌酐比值
replace check_type = "lipid"      if strpos(医保目录编码, "250303") //血脂四项
replace check_type = "liver"      if strpos(医保目录编码, "250305") //肝功能
replace check_type = "renal"      if strpos(医保目录编码, "250307") //肾功能
replace check_type = "k"          if strpos(医保目录编码, "250304001") //血钾
replace check_type = "hcy"        if strpos(医保目录编码, "250310022") //同型半胱氨酸
replace check_type = "ecg"        if strpos(医保目录编码, "310701001") //心电图
replace check_type = "eye"        if strpos(医保目录编码, "3103") //眼底检查
replace check_type = "us_carotid" if strpos(医保目录编码, "2203") //颈动脉超声
replace check_type = "us_echo"    if strpos(医保目录编码, "2206") //心脏超声（心超）

keep if check_type != ""
duplicates drop 人员编号 check_date check_type, force
collapse (count) cnt=check_date, by(人员编号 check_type)
reshape wide cnt, i(人员编号) j(check_type) string

* 合并人员画像，获取疾病标签
merge 1:1 人员编号 using `person_profile', keep(2 3)

* 补全变量【一是merge后，会有很多人，没有做过相关检查，所以，检查部分都是缺失值，那么需要补充为0；如果reshape wide后，没有cnteye（也就是说原始数据没有人做眼底检查），那么就生成一列cnteye并且赋值为0】
foreach var of varlist cnt* {
    capture replace `var' = 0 if missing(`var')
}
local needed_vars "hba1c uacr lipid liver renal k hcy ecg eye us_carotid us_echo"
foreach v of local needed_vars {
    capture confirm variable cnt`v'
    if _rc != 0 {
        gen cnt`v' = 0
    }
}

* 计算得分 (30分)【前序已经整理好了每个人得什么病，做了哪些检查，现在要看检查是否足够】
gen h_score_module3_check = 30

* 糖尿病规则【糖化血红蛋白：要是没做，扣 6分；要是只做了一次（要求两次），扣 1.5分。肾脏检查：没做扣 3分。眼底检查：没做扣 3分。】
gen target_hba1c = 1 + (tag_dm == 1 & risk_level == "L3")
replace h_score_module3_check = h_score_module3_check - 6 if tag_dm == 1 & cnthba1c == 0 
replace h_score_module3_check = h_score_module3_check - 1.5 if tag_dm == 1 & cnthba1c > 0 & cnthba1c < target_hba1c
replace h_score_module3_check = h_score_module3_check - 3 if tag_dm == 1 & cntuacr == 0
replace h_score_module3_check = h_score_module3_check - 3 if tag_dm == 1 & cnteye == 0

* 高血压规则【①肾功能是最高优先级的核心检查（防肾病），若全年未查将给予4.5分的重罚；②为确保用药安全及心脏监测，血钾和心电图（此项也适用于脑血管病患者）均为必查项，缺失一项即扣除1.5分；③针对高危（L3级）人群，额外强制要求筛查同型半胱氨酸（防中风），未做则追加扣除1.5分。】
replace h_score_module3_check = h_score_module3_check - 4.5 if tag_htn == 1 & cntrenal == 0
replace h_score_module3_check = h_score_module3_check - 1.5 if tag_htn == 1 & cntk == 0

gen need_ecg = (tag_htn == 1 | tag_cvd == 1)
replace h_score_module3_check = h_score_module3_check - 1.5 if need_ecg == 1 & cntecg == 0

replace h_score_module3_check = h_score_module3_check - 1.5 if tag_htn == 1 & risk_level == "L3" & cnthcy == 0

* 血脂/心脑血管规则【针对高血脂及脑血管病患者，强制要求每年检测血脂（普通人1次，高危者2次），若完全未查将面临6分的重罚。此外，鉴于他汀类降脂药物的潜在肝毒性，专门针对`血脂异常'患者增加了肝功能筛查要求，未做检查者将被扣除1.5分】
gen need_lipid = (tag_lip == 1 | tag_cvd == 1)
gen target_lipid = 1 + (need_lipid == 1 & risk_level == "L3")
replace h_score_module3_check = h_score_module3_check - 6 if need_lipid == 1 & cntlipid == 0
replace h_score_module3_check = h_score_module3_check - 1.5 if need_lipid == 1 & cntlipid > 0 & cntlipid < target_lipid
replace h_score_module3_check = h_score_module3_check - 1.5 if tag_lip == 1 & cntliver == 0

* 高危筛查规则【强制要求 L3 级高危患者每年至少进行一次颈动脉超声或心脏超声筛查，以监测重大心脑血管风险，若两项深度检查均缺失，则扣除 4.5 分】
gen met_us_req = (cntus_carotid >= 1 | cntus_echo >= 1)
gen target_us_group = (risk_level == "L3" & (tag_cvd==1 | tag_renal==1 | tag_dm==1 | tag_htn==1 | tag_lip==1))
replace h_score_module3_check = h_score_module3_check - 4.5 if target_us_group == 1 & met_us_req == 0

* 封底
replace h_score_module3_check = 0 if h_score_module3_check < 0

* 仅保留患病人群
keep if is_healthy == 0
tempfile module3_check
keep 人员编号 h_score_module3_check
save `module3_check'


// =============================================================================
// 模块 4: 健康人预防筛查 (满分 50 分)
// =============================================================================
display _n(2) ">>> 正在计算模块 4: 健康人预防筛查..."

* 重新加载明细
clear
use "${data_path}AH_FYXX.dta", clear
tostring 就诊id, replace
merge m:1 就诊id using `jzxx_link', keep(3) nonote
drop _merge
rename psn_id 人员编号

gen check_date = date(substr(费用发生时间, 1, 10), "YMD")
keep if inrange(check_date, `eval_date' - `lookback_days', `eval_date')
capture confirm string variable 医保目录编码
if _rc {
	 tostring 医保目录编码, replace 
}

gen prev_type = ""
replace prev_type = "basic"     if strpos(医保目录编码,"1105") //基础检查
replace prev_type = "blood"     if strpos(医保目录编码,"250101") //血常规
replace prev_type = "urine"     if strpos(医保目录编码,"250102") //尿检
replace prev_type = "func"      if strpos(医保目录编码,"250305") | strpos(医保目录编码,"250307") //肝肾功能
replace prev_type = "meta"      if strpos(医保目录编码,"250302") | strpos(医保目录编码,"250303") //代写检查
replace prev_type = "us_abd"    if strpos(医保目录编码,"220") & !strpos(医保目录编码,"2203") & !strpos(医保目录编码,"2206") //腹部超声
replace prev_type = "thyroid"   if strpos(医保目录编码,"250310") //甲状腺功能
replace prev_type = "lung"      if strpos(医保目录编码,"2103") //胸片/肺部检查
replace prev_type = "bowel"     if strpos(医保目录编码,"250103") | strpos(医保目录编码,"3109") //肠道筛查/便常规
replace prev_type = "bone"      if strpos(医保目录编码,"2302") //骨密度检查
replace prev_type = "carotid"   if strpos(医保目录编码,"2203") //颈动脉超声
replace prev_type = "heart"     if strpos(医保目录编码,"2206") | strpos(医保目录编码,"310701") //心电图/心超
replace prev_type = "cervical"  if strpos(医保目录编码,"2707") | strpos(医保目录编码,"2507") //宫颈癌筛查
replace prev_type = "breast"    if strpos(医保目录编码,"210102") | strpos(医保目录编码,"220201") //乳腺癌筛查
replace prev_type = "psa"       if strpos(医保目录编码,"250404") //前列腺癌筛查

keep if prev_type != ""
duplicates drop 人员编号 check_date prev_type, force
collapse (count) cnt=check_date, by(人员编号 prev_type)
reshape wide cnt, i(人员编号) j(prev_type) string

* 合并画像表
merge 1:1 人员编号 using `person_profile', keep(2 3)
* 仅处理健康人群
keep if is_healthy == 1

* 补全
foreach var of varlist cnt* {
    capture replace `var' = 0 if missing(`var')
}
local all_prevs "basic blood urine func meta us_abd thyroid lung bowel bone carotid heart cervical breast psa"
foreach v of local all_prevs {
    capture confirm variable cnt`v'
    if _rc != 0 {
        gen cnt`v' = 0
    }
}

* 计算得分——这里有个问题，后续要处理，就是18岁以下的健康青少年，拿不到预防分（规则中没有设计这块）；青年组在现在的规则下，做全了也拿不到满分（甚至只能拿7分、12分）
gen h_score_module4 = 0

* 青年组 (18-34)【侧重基础与生殖健康。基础检查：完成常规体检加 2 分。基础化验：同时完成血常规和尿常规加 2 分。器官功能：完成肝肾功能检查加 3 分。女性专项：完成宫颈癌筛查 (TCT/HPV) 加 5 分。】
replace h_score_module4 = h_score_module4 + 2 if age>=18 & age<35 & cntbasic > 0
replace h_score_module4 = h_score_module4 + 2 if age>=18 & age<35 & cntblood > 0 & cnturine > 0
replace h_score_module4 = h_score_module4 + 3 if age>=18 & age<35 & cntfunc > 0
replace h_score_module4 = h_score_module4 + 5 if age>=18 & age<35 & is_female==1 & cntcervical > 0

* 中青年组 (35-49)【关注代谢与肺部风险。代谢筛查：完成血糖/血脂代谢筛查加 5 分。脏器超声：完成腹部 B 超加 3 分。甲状腺：完成甲状腺功能检查加 3 分。肺部筛查：完成肺部影像学检查 (胸片/CT) 加 5 分。女性专项：完成乳腺癌或宫颈癌筛查（二选一即可）加 5 分。】
replace h_score_module4 = h_score_module4 + 5 if age>=35 & age<50 & cntmeta > 0
replace h_score_module4 = h_score_module4 + 3 if age>=35 & age<50 & cntus_abd > 0
replace h_score_module4 = h_score_module4 + 3 if age>=35 & age<50 & cntthyroid > 0
replace h_score_module4 = h_score_module4 + 5 if age>=35 & age<50 & cntlung > 0
replace h_score_module4 = h_score_module4 + 5 if age>=35 & age<50 & is_female==1 & (cntbreast > 0 | cntcervical > 0)

* 中老年组 (50-64)【核心权重区，关注心脑、肠道与性别风险。心脑血管：完成颈动脉超声（防中风）加 8 分。肺部肿瘤：完成肺部影像学检查加 8 分。肠道筛查：完成肠道/便常规筛查加 5 分。女性专项：完成骨密度检查加 5 分。男性专项：完成 PSA（前列腺癌）筛查加 5 分。】
replace h_score_module4 = h_score_module4 + 8 if age>=50 & age<65 & cntcarotid > 0
replace h_score_module4 = h_score_module4 + 8 if age>=50 & age<65 & cntlung > 0
replace h_score_module4 = h_score_module4 + 5 if age>=50 & age<65 & cntbowel > 0
replace h_score_module4 = h_score_module4 + 5 if age>=50 & age<65 & is_female==1 & cntbone > 0
replace h_score_module4 = h_score_module4 + 5 if age>=50 & age<65 & is_female==0 & cntpsa > 0

* 老年组 (65+)【聚焦核心功能评估。心脏健康：完成心电图或心超加 5 分。代谢功能：完成肝肾功能检查加 3 分。血管风险：完成颈动脉超声加 5 分。】
replace h_score_module4 = h_score_module4 + 5 if age>=65 & cntheart > 0
replace h_score_module4 = h_score_module4 + 3 if age>=65 & cntfunc > 0
replace h_score_module4 = h_score_module4 + 5 if age>=65 & cntcarotid > 0

replace h_score_module4 = 50 if h_score_module4 > 50
tempfile module4_score
keep 人员编号 h_score_module4
save `module4_score'


// =============================================================================
// 5. 最终汇总与输出
// =============================================================================
display _n(2) ">>> 正在进行最终汇总..."

use `person_profile', clear
merge 1:1 人员编号 using `module2_score', nogen
merge 1:1 人员编号 using `module3_pdc', nogen
merge 1:1 人员编号 using `module3_check', nogen
merge 1:1 人员编号 using `module4_score', nogen

* 补全merge后的数据
/*foreach var in h_score_module2 h_score_module3_pdc h_score_module3_check h_score_module4 {
    replace `var' = 0 if missing(`var')
} */

* 先处理其他模块（补 0 是对的，没做检查=0分）
foreach var in h_score_module3_pdc h_score_module3_check h_score_module4 {
    replace `var' = 0 if missing(`var')
}

* 单独处理模块 2（没记录 = 没住院 = 满分 20分）
replace h_score_module2 = 20 if missing(h_score_module2)

* 计算总分
gen H_score = .

* 患病人群: 模块1+2+3 (30+20+20+30 = 100)
replace H_score = h_score_module1 + h_score_module2 + h_score_module3_pdc + h_score_module3_check if is_healthy == 0

* 健康人群: 模块1+2+4 (30+20+50 = 100)
* 注意：健康人的模块1和2默认是满分(30和20)，加上模块4的预防分
replace H_score = 30 + 20 + h_score_module4 if is_healthy == 1

* 最终修正
replace H_score = 100 if H_score > 100
replace H_score = 0 if H_score < 0
replace H_score = round(H_score)

order 人员编号 age is_healthy risk_level H_score h_score_module1 h_score_module2 h_score_module3_pdc h_score_module3_check h_score_module4
compress

display "计算完成。前20条记录预览："
list 人员编号 age is_healthy H_score h_score_module* in 1/20, clean noobs

save "${data_path}HGI_H_Score_Final.dta", replace
display "文件已保存至: ${data_path}HGI_H_Score_Final.dta"

exit