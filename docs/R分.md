* ====================================================================
**# 项目：HGI健康保障指数 - R分（风险分层）计算
** 问题，现在预测的效果还是不很好
* ====================================================================

clear all
set more off
capture log close

// 1. 生成时间戳
local today = string(date(c(current_date), "DMY"), "%tdCCYYNNDD")
local time  = subinstr(c(current_time), ":", "", .)
local timestamp = "`today'_`time'"
log using "/Users/lijie/数据分析/HGI_R_`timestamp'.smcl", replace

// --- 核心参数设置 ---
global root "/Users/lijie/数据分析/AH"
cd "$root"
global feature_year = 2023
global target_year  = 2024

// 医疗类别定义 (用于剔除孕产)
disp "当前模式: train, 特征年份: $feature_year, 目标年份: $target_year"

// ********************************************************************
**# 第0步：定纳入建模分析的人员清单
// ********************************************************************

disp ">>> 0. 正在提取人员清单..."
use "${root}/AH_CBXX.dta", clear

desc
distinct //查看字段唯一值个数
missings report //查看缺失值报告

// 1. 日期格式转换
keep if 人员参保状态=="1"

gen insu_start_date = date(个人参保日期, "YMD")
gen insu_end_date = date(暂停参保日期, "YMD")
format insu_start_date insu_end_date %td

// 2. 筛选建模队列 (Cohort Selection)
// 逻辑：必须在特征年(2023)之前就参保，且在目标年(2024)结束时依然在保（或未暂停），这样才能确保 2023 年有完整的特征观察期，2024 年有完整的费用表现期

// A. 必须在 2023-01-01 之前已参保
keep if insu_start_date <= date("2023-01-01", "YMD")

// B. 必须在 2024-12-31 之后才暂停参保，或者一直处于参保状态（暂停日期为空）
keep if insu_end_date >= date("2024-12-31", "YMD") | missing(insu_end_date)

// 3. 处理重复记录：存在一个人有多种险种或参保记录变更
tabu 险种类型
gen type_rank = 3 
capture confirm numeric variable 险种类型
if _rc == 0 {
    // 如果是数字型
    replace type_rank = 1 if 险种类型 == 310
    replace type_rank = 2 if 险种类型 == 390
}
else {
    // 如果是字符型
    replace type_rank = 1 if ustrregexm(险种类型, "^310")
    replace type_rank = 2 if ustrregexm(险种类型, "^390")
}

gsort 人员编号 -insu_start_date type_rank
bysort 人员编号: keep if _n == 1

drop type_rank

tabu 险种类型

// 4. 保存建模底册：这个 temp_cohort.dta 将作为后续所有特征 Merge 的"主干"
keep 人员编号 性别 出生日期 险种类型 人员类别
rename (性别 出生日期 险种类型 人员类别) (CBXX_=)
save "R_2023_modeling_cohort.dta", replace

disp ">>> 建模队列筛选完成。筛选后入组人数：" _N

// ********************************************************************
**# 第一步：特征工程 - 人口学与险种信息
// ********************************************************************
disp ">>> 1. 正在提取2023年特征队列人群人员身份信息..."
use "R_2023_modeling_cohort.dta", clear

// 1. 关联 JZXX 找最新的险种（只取特征年数据）
merge 1:m 人员编号 using "${root}/AH_JZXX.dta", keep(1 3) nogen  //这里是以上一步算出来的人员信息为基础，叠加就诊信息的数据。所以最终会有一部分人没有就诊信息，因为这些人没有就诊

desc
distinct //查看字段唯一值个数
missings report //查看缺失值报告

// 2. 只有匹配上就诊记录的人，才需要按时间排序取最新的险种
gen visit_date = date(substr(开始时间, 1, 10), "YMD")
replace visit_date = . if year(visit_date) != $feature_year
gen 特征期就诊=0
replace 特征期就诊=1 if year(visit_date) == $feature_year

sort 人员编号 特征期就诊 visit_date
bysort 人员编号: keep if _n == _N

// 3. 生成险种特征
tabu 险种类型,sort
replace 险种类型= CBXX_险种类型 if 险种类型=="" | 特征期就诊==0
capture confirm numeric variable 险种类型
if _rc == 0 {
    tostring 险种类型, gen(temp_insu_str) force
}
else {
    gen temp_insu_str = trim(险种类型) //trim是去掉首尾的空格
}
gen insu_type_code = substr(temp_insu_str, 1, 3)

gen is_employee = 0
replace is_employee = 1 if insu_type_code == "310" | insu_type_code == "320" | insu_type_code == "370"  | insu_type_code == "340" //职工基本医疗保险、公务员医疗补助、离休人员医疗保障、企业补充医疗保险
tabu 险种类型

tabu insu_type_code 险种类型

drop temp_insu_str insu_type_code 特征期就诊

// 4. 清洗年龄、性别
gen dob = date(出生日期, "YMD")
replace dob = date(CBXX_出生日期, "YMD") if dob==.
gen age = floor((date("$feature_year-12-31", "YMD") - dob) / 365.25)
replace age= 年龄 if missing(age)
sum age
sum age if age >= 0 & age <= 110
replace age = r(mean) if age < 0 | age > 110 | missing(age)

gen age_group = .
replace age_group = 1 if age < 18
replace age_group = 2 if age >= 18 & age < 45
replace age_group = 3 if age >= 45 & age < 65
replace age_group = 4 if age >= 65

destring 性别, replace force
destring CBXX_性别, replace force
count if missing(性别)
replace 性别 = CBXX_性别 if missing(性别)

keep 人员编号 is_employee age age_group 性别
save "R_2023_modeling_cohort2.dta", replace


// ********************************************************************
**# 第二步：特征工程 - 医疗利用与历史费用
// ********************************************************************
disp ">>> 2. 正在处理2023年费用与利用 (数据源: AH_JSXX)..."
use "${root}/AH_JSXX.dta", clear

desc
distinct //查看字段唯一值个数
missings report //查看缺失值报告

* 1. 锁定特征年份 
capture confirm variable 开始时间
if _rc == 0 {
    gen visit_date = date(substr(开始时间, 1, 10), "YMD")
}
else {
    gen visit_date = date(substr(结算时间, 1, 10), "YMD") // 备选字段名
}
keep if year(visit_date) == $feature_year

* 2. 剔除孕产相关 (为了特征准确性)
tabu 险种类型,sort
// A. 按险种剔除
capture confirm numeric variable 险种类型
if _rc == 0 {
    // 如果是【数字型】：转成文本
    tostring 险种类型, gen(temp_insu_str) force
}
else {
    // 如果是【文本型】：直接复制并去空格
    gen temp_insu_str = trim(险种类型)
}
drop if ustrregexm(temp_insu_str, "510")
drop temp_insu_str
tabu 险种类型,sort

// B. 按医疗类别剔除
tabu 医疗类别
capture confirm variable 医疗类别
if _rc == 0 {
    capture confirm numeric variable 医疗类别
    if _rc == 0 { 
        tostring 医疗类别, gen(med_type_str) 
        replace med_type_str = trim(med_type_str)
    }
    else { 
        gen med_type_str = trim(医疗类别) 
    }
    
    drop if inlist(med_type_str, "51", "52", "2106", "2107") //外伤还是保留了
}
tabu 医疗类别,sort

* 3. 识别住院 (用于计算住院次数特征)
gen is_inpatient = 0
replace is_inpatient = 1 if ustrregexm(med_type_str, "21")

* 4. 按结算ID去重统计：JSXX表核心逻辑：一笔结算对应多行明细，但"医疗费总额"是整单金额，所以必须按 结算ID 去重，或者取 max
collapse (max) is_inpatient (max) cost_per_settle=医疗费总额, by(人员编号 就诊id 结算id)
collapse (sum) cost_per_visit=cost_per_settle (max) is_visit_inpatient=is_inpatient, by(人员编号 就诊id)

* 5. 汇总到人头
     gen visit_count = 1 // 每一行现在代表一次结算(一次就诊)
     collapse (sum) total_history_cost=cost_per_visit /// 2023年总费用
         (sum) total_visit_count=visit_count      /// 结算次数(近似就诊次数)
         (sum) inpatient_count=is_visit_inpatient       /// 住院次数
         , by(人员编号)

// 6. 生成衍生特征
gen log_history_cost = ln(total_history_cost + 1) //还有一些人，2023年队列中的，他没有就诊，所以没有数据
gen outpatient_count = total_visit_count - inpatient_count

// 7. 缩尾处理
missings report total_history_cost inpatient_count outpatient_count
foreach var in total_history_cost inpatient_count outpatient_count {
    _pctile `var', p(99)
    local p99_val = r(r1)
    replace `var' = `p99_val' if `var' > `p99_val' & !missing(`var') //缺失值依然保留为缺失值，只有那些真正有数字（比如住院 50 次的人）才会被削平到 12 次。
}

save "R_2023_modeling_cohort_temp_utilization_history.dta", replace


// ********************************************************************
**# 第三步：特征工程 - 临床疾病特征 (CCI/PCI) - 【基于 H 分逻辑完整重构】
// ********************************************************************
disp ">>> 3. 正在基于 $feature_year 数据重新计算 CCI/PCI 特征..."
use "${root}/AH_JZXX.dta", clear

// 1. 时间筛选：仅锁定在特征观察年 (2023)
gen visit_date = date(substr(开始时间, 1, 10), "YMD")
keep if year(visit_date) == $feature_year

// 2. 基础信息准备 (用于区分成人/儿童规则)
gen dob = date(出生日期, "YMD")
gen age_at_obs = floor((date("$feature_year-12-31", "YMD") - dob) / 365.25)

// 3. 疾病打标 (复刻 H 分 1.3 逻辑)
// --- 成人组标签 (CCI) ---
gen tag_mi        = (ustrregexm(住院主诊断代码,"^I2[125]") | ustrregexm(病种编码,"^I2[125]")) & age_at_obs > 18
gen tag_chf       = (ustrregexm(住院主诊断代码,"^I50") | ustrregexm(病种编码,"^I50")) & age_at_obs > 18
gen tag_pvd       = (ustrregexm(住院主诊断代码,"^I7[0137]") | ustrregexm(病种编码,"^I7[0137]")) & age_at_obs > 18
gen tag_cvd       = (ustrregexm(住院主诊断代码,"^(I6[0-9]|G45)") | ustrregexm(病种编码,"^(I6[0-9]|G45)")) & age_at_obs > 18
gen tag_dementia  = (ustrregexm(住院主诊断代码,"^(F0[0-3]|G30)") | ustrregexm(病种编码,"^(F0[0-3]|G30)")) & age_at_obs > 18
gen tag_copd_raw  = (ustrregexm(住院主诊断代码,"^(J41|J42|J43|J44|J47)") | ustrregexm(病种编码,"^(J41|J42|J43|J44|J47)")) & age_at_obs > 18
gen tag_rheuma    = (ustrregexm(住院主诊断代码,"^(M05|M06|M32)") | ustrregexm(病种编码,"^(M05|M06|M32)")) & age_at_obs > 18
gen tag_ulcer_raw = (ustrregexm(住院主诊断代码,"^K2[5-8]") | ustrregexm(病种编码,"^K2[5-8]")) & age_at_obs > 18
gen tag_liver_mild = (ustrregexm(住院主诊断代码,"^(B18|K7[0134])") | ustrregexm(病种编码,"^(B18|K7[0134])")) & age_at_obs > 18
gen tag_dm_uncomp = (ustrregexm(住院主诊断代码,"^E1[0-4]\\.9$") | ustrregexm(病种编码,"^E1[0-4]\\.9$") | ustrregexm(住院主诊断代码,"M00200") | ustrregexm(病种编码,"M00200")) & age_at_obs > 18
gen tag_dm_comp   = (ustrregexm(住院主诊断代码,"^E1[0-4]\\.[0-8]") | ustrregexm(病种编码,"^E1[0-4]\\.[0-8]") | ustrregexm(住院主诊断代码,"M_DM_COMP") | ustrregexm(病种编码,"M_DM_COMP")) & age_at_obs > 18
gen tag_hemi      = (ustrregexm(住院主诊断代码,"^(G81|G82)") | ustrregexm(病种编码,"^(G81|G82)")) & age_at_obs > 18
gen tag_renal     = (ustrregexm(住院主诊断代码,"^(N18|N19|Z49)") | ustrregexm(病种编码,"^(N18|N19|Z49)") | ustrregexm(住院主诊断代码,"M0301") | ustrregexm(病种编码,"M0301")) & age_at_obs > 18
gen tag_cancer    = (ustrregexm(住院主诊断代码,"^C([0-6]|7[0-6])") | ustrregexm(病种编码,"^C([0-6]|7[0-6])") | ustrregexm(住院主诊断代码,"M01000") | ustrregexm(病种编码,"M01000")) & age_at_obs > 18
gen tag_liver_severe= (ustrregexm(住院主诊断代码,"^(K72|I85)") | ustrregexm(病种编码,"^(K72|I85)")) & age_at_obs > 18
gen tag_meta_cancer = (ustrregexm(住院主诊断代码,"^C7[7-9]") | ustrregexm(病种编码,"^C7[7-9]")) & age_at_obs > 18
gen tag_aids      = (ustrregexm(住院主诊断代码,"^B2[0-4]") | ustrregexm(病种编码,"^B2[0-4]")) & age_at_obs > 18
gen tag_htn       = (ustrregexm(住院主诊断代码,"^I1[0-5]") | ustrregexm(病种编码,"^I1[0-5]") | ustrregexm(住院主诊断代码,"M00100") | ustrregexm(病种编码,"M00100")) & age_at_obs > 18

// --- 儿童组标签 (PCI) ---
gen tag_pci_cancer   = (ustrregexm(住院主诊断代码,"^C") | ustrregexm(病种编码,"^C")) & age_at_obs <= 18
gen tag_pci_chd      = (ustrregexm(住院主诊断代码,"^Q2[0-8]") | ustrregexm(病种编码,"^Q2[0-8]")) & age_at_obs <= 18
gen tag_pci_resp_raw = (ustrregexm(住院主诊断代码,"^J45") | ustrregexm(病种编码,"^J45")) & age_at_obs <= 18
gen tag_pci_neuro    = (ustrregexm(住院主诊断代码,"^(G40|G80)") | ustrregexm(病种编码,"^(G40|G80)")) & age_at_obs <= 18
gen tag_pci_renal    = (ustrregexm(住院主诊断代码,"^(N04|N18)") | ustrregexm(病种编码,"^(N04|N18)")) & age_at_obs <= 18
gen tag_pci_heme     = (ustrregexm(住院主诊断代码,"^D[67]") | ustrregexm(病种编码,"^D[67]")) & age_at_obs <= 18
gen tag_pci_endo     = (ustrregexm(住院主诊断代码,"^E10") | ustrregexm(病种编码,"^E10")) & age_at_obs <= 18
gen tag_pci_peri     = (ustrregexm(住院主诊断代码,"^P(07|21)")) & age_at_obs <= 18

// 4. 处理需多次诊断才生效的疾病 (复刻 H 分 1.4 逻辑)
bysort 人员编号: egen copd_count = total(tag_copd_raw)
bysort 人员编号: egen ulcer_count = total(tag_ulcer_raw)
bysort 人员编号: egen pci_resp_count = total(tag_pci_resp_raw)

// 5. 压缩为单人单行 (保留 2023 年最全的疾病画像)
collapse (max) tag_* age_at_obs copd_count ulcer_count pci_resp_count, by(人员编号)

// 6. 修正最终标签逻辑
gen tag_copd = (copd_count >= 2)
gen tag_ulcer = (ulcer_count >= 2)
gen tag_pci_resp = (pci_resp_count >= 2)

// 互斥逻辑：重病覆盖轻病 (复刻 H 分 1.4 逻辑)
replace tag_dm_uncomp = 0 if tag_dm_comp == 1
replace tag_cancer = 0 if tag_meta_cancer == 1
replace tag_liver_mild = 0 if tag_liver_severe == 1

// 7. 计算 2023 年共病得分 (复刻 H 分 1.6 权重)
gen comorbidity_score = 0

// A. 成人计分 (Age > 18)
replace comorbidity_score = comorbidity_score + 1 * (tag_mi + tag_chf + tag_pvd + tag_cvd + tag_dementia + tag_copd + tag_rheuma + tag_ulcer + tag_liver_mild + tag_dm_uncomp) if age_at_obs > 18
replace comorbidity_score = comorbidity_score + 2 * (tag_hemi + tag_renal + tag_cancer + tag_dm_comp) if age_at_obs > 18
replace comorbidity_score = comorbidity_score + 3 * (tag_liver_severe) if age_at_obs > 18
replace comorbidity_score = comorbidity_score + 6 * (tag_meta_cancer + tag_aids) if age_at_obs > 18
replace comorbidity_score = comorbidity_score + 0.5 * tag_htn if age_at_obs > 18

// B. 儿童计分 (Age <= 18)
replace comorbidity_score = comorbidity_score + 4 * tag_pci_cancer if age_at_obs <= 18
replace comorbidity_score = comorbidity_score + 3 * (tag_pci_neuro + tag_pci_renal) if age_at_obs <= 18
replace comorbidity_score = comorbidity_score + 2 * (tag_pci_chd + tag_pci_heme + tag_pci_endo + tag_pci_peri) if age_at_obs <= 18
replace comorbidity_score = comorbidity_score + 1 * tag_pci_resp if age_at_obs <= 18

// 8. 识别 2023 年高危硬指标 (用于 R3 兜底)
// 逻辑：如果 2023 年已经确诊了脑血管病、中重度肾病、或转移性肿瘤，则判定为高危
gen is_high_risk_disease = 0
replace is_high_risk_disease = 1 if tag_cvd == 1 | tag_renal == 1 | tag_meta_cancer == 1

// 9. 清理并保存
rename comorbidity_score cci_proxy
keep 人员编号 cci_proxy is_high_risk_disease
save "R_2023_modeling_cohort_clinical_features.dta", replace
disp ">>> 2023年疾病画像特征工程完成。"



// ********************************************************************
**# 第四步：构建目标变量 (Target Cost - 2024年) 
// ********************************************************************
disp ">>> 4. 构建目标变量 (2024年费用，剔除孕产)..."
use "${root}/AH_JSXX.dta", clear

desc
distinct //查看字段唯一值个数
missings report //查看缺失值报告

// 1. 锁定目标年份 (2024)
capture confirm variable 开始时间
if _rc == 0 {
    gen visit_date = date(substr(开始时间, 1, 10), "YMD")
}
else {
    gen visit_date = date(substr(结算时间, 1, 10), "YMD")
}
keep if year(visit_date) == $target_year

// 2. 剔除孕产相关费用
// A. 按险种剔除 (510)
tabu 险种类型
capture confirm numeric variable 险种类型
if _rc == 0 {
    // 如果是【数字型】：转成文本
    tostring 险种类型, gen(temp_insu_str) force
}
else {
    // 如果是【文本型】：直接复制并去空格
    gen temp_insu_str = trim(险种类型)
}
drop if ustrregexm(temp_insu_str, "510")
drop temp_insu_str
tabu 险种类型

// B. 按医疗类别剔除 (生育相关)
tabu 医疗类别
capture confirm variable 医疗类别
if _rc == 0 {
    // 类型标准化
    capture confirm numeric variable 医疗类别
    if _rc == 0 { 
        tostring 医疗类别, gen(med_type_str) force
        replace med_type_str = trim(med_type_str)
    }
    else { 
        gen med_type_str = trim(医疗类别) 
    }
    
    drop if inlist(med_type_str, "51", "52", "2106", "2107") //外伤还是保留了
}
tabu 医疗类别

// 3. 按结算ID去重并汇总
collapse (max) cost_per_settle=医疗费总额, by(人员编号 结算id)
collapse (sum) target_cost=cost_per_settle, by(人员编号)


// 4. 异常值处理 (缩尾)
summarize target_cost, detail
_pctile target_cost, p(99)
local p99_target = r(r1)
replace target_cost = `p99_target' if target_cost > `p99_target' & !missing(target_cost) // 注意：Stata里缺失值(.)是无穷大，所以判断时用 !missing() 更稳健
replace target_cost = 0 if missing(target_cost) | target_cost < 0 // 防御性代码：费用不应为负

save "R_2023_modeling_cohort_temp_target.dta", replace


// ********************************************************************
**# 第五步：宽表整合
// ********************************************************************
disp ">>> 5. 正在整合宽表..."
use "R_2023_modeling_cohort2.dta", clear

// 0. 合并人口学与险种信息
//merge 1:1 人员编号 using "R_2023_modeling_cohort2.dta", keep(1 3) nogen

// 1. 合并历史利用特征
merge 1:1 人员编号 using "R_2023_modeling_cohort_temp_utilization_history.dta", keep(1 3) nogen

// 2. 合并临床特征 (H分结果)
merge 1:1 人员编号 using "R_2023_modeling_cohort_clinical_features.dta", keep(1 3) nogen

// 3. 合并目标变量 (2024年费用)
merge 1:1 人员编号 using "R_2023_modeling_cohort_temp_target.dta", keep(1 3) nogen

desc
distinct //查看字段唯一值个数
missings report //查看缺失值报告

// 4. 统一补零 (Imputation)
// 定义需要补零的变量列表
local vars_to_impute "total_history_cost total_visit_count inpatient_count outpatient_count log_history_cost cci_proxy is_high_risk_disease target_cost"

// 统一循环补零
foreach v of local vars_to_impute {
    replace `v' = 0 if missing(`v')
}

// 5. 构造建模目标
gen cost_modeling = target_cost + 1


// ********************************************************************
**# 第六步：模型训练 (GLM)
// ********************************************************************
disp ">>> 6. 训练 GLM 模型..."

glm cost_modeling ///
    i.age_group          ///
    i.性别               ///
    i.is_employee        ///
    log_history_cost     ///
    inpatient_count      ///
    outpatient_count     ///
    cci_proxy            ///
    , family(gamma) link(log)

predict pred_cost, mu
replace pred_cost = pred_cost - 1
replace pred_cost = 0 if pred_cost < 0
estimates save "hgi_model_2023_2024.ster", replace

//display 1 / e(phi)【后面要看看这个值】

// ********************************************************************
**# 第七步：风险分层建模
// ********************************************************************
disp ">>> 7. 计算 RR 并分层..."

bysort 性别 age_group: egen group_mean_cost = mean(pred_cost)
gen RR = pred_cost / group_mean_cost
replace RR = 1 if group_mean_cost <= 1

xtile risk_rank = RR, nq(100)
gen R_Score = ""
replace R_Score = "R0" if risk_rank <= 60
replace R_Score = "R1" if risk_rank > 60 & risk_rank <= 85
replace R_Score = "R2" if risk_rank > 85 & risk_rank <= 95
replace R_Score = "R3" if risk_rank > 95
tabu R_Score

replace R_Score = "R3" if is_high_risk_disease == 1
tabu R_Score



// ====================================================================
**# 第八步：评估模型对 2024 年费用的预测准确度
// ====================================================================
disp ">>> 正在执行模型验证 (2024预测值 vs 2024实际值)..."

// 1. 计算整体相关性（Pearson 和 Spearman）
pwcorr target_cost pred_cost, sig
spearman target_cost pred_cost

// 2. 计算平均绝对误差 (MAE)
gen abs_error = abs(target_cost - pred_cost)
summarize abs_error
local mae = r(mean)
disp "模型平均绝对误差 (MAE): " `mae'

// 3. 分组对比图表：查看 R0-R3 每个级别内，预测花费和实际花费的吻合度，这能一眼看出模型是否在某个风险等级上存在显著的高估或低估
tabstat target_cost pred_cost, by(R_Score) stat(mean sd n)

// 4. 计算"风险捕获率"
// 统计实际费用在前 5% 的人，有多少被模型准确预测到了 R3 组
_pctile target_cost, p(95)
gen is_actual_high_risk = (target_cost >= r(r1))
tab is_actual_high_risk R_Score, cell




// ********************************************************************
**# 做2025年分层预测应用
// 重置全局变量，进入"2025预测模式"
// 特征年改为 2024，模型将基于 2024 年的特征预测 2025 年风险
global feature_year_new = 2024

// ********************************************************************
// 第0步：定纳入建模分析的人员清单
// ********************************************************************

disp ">>> 0. 正在提取人员清单..."
use "${root}/AH_CBXX.dta", clear

desc
distinct //查看字段唯一值个数
missings report //查看缺失值报告

// 1. 日期格式转换
keep if 人员参保状态=="1"

gen insu_start_date = date(个人参保日期, "YMD")
gen insu_end_date = date(暂停参保日期, "YMD")
format insu_start_date insu_end_date %td

// 2. 筛选建模队列 (Cohort Selection)

// A. 必须在 2025-01-01 之前已参保
keep if insu_start_date <= date("2025-01-01", "YMD")

// B. 必须在 2025-12-31 之后才暂停参保，或者一直处于参保状态（暂停日期为空）
keep if insu_end_date >= date("2025-12-31", "YMD") | missing(insu_end_date)

// 3. 处理重复记录：存在一个人有多种险种或参保记录变更
tabu 险种类型
gen type_rank = 3 
capture confirm numeric variable 险种类型
if _rc == 0 {
    // 如果是数字型
    replace type_rank = 1 if 险种类型 == 310
    replace type_rank = 2 if 险种类型 == 390
}
else {
    // 如果是字符型
    replace type_rank = 1 if ustrregexm(险种类型, "^310")
    replace type_rank = 2 if ustrregexm(险种类型, "^390")
}

gsort 人员编号 -insu_start_date type_rank
bysort 人员编号: keep if _n == 1

drop type_rank

tabu 险种类型

// 4. 保存建模底册：这个 temp_cohort.dta 将作为后续所有特征 Merge 的"主干"
keep 人员编号 性别 出生日期 险种类型 人员类别
rename (性别 出生日期 险种类型 人员类别) (CBXX_=)
save "R_2024_modeling_cohort.dta", replace

disp ">>> 2024特征人群队列筛选完成。筛选后入组人数：" _N

// ********************************************************************
// 第一步：特征工程 - 人口学与险种信息
// ********************************************************************
disp ">>> 1. 正在提取2024年人员身份信息..."
use "R_2024_modeling_cohort.dta", clear

// 1. 关联 JZXX 找最新的险种（只取特征年数据）
merge 1:m 人员编号 using "${root}/AH_JZXX.dta", keep(1 3) nogen //这里是以上一步算出来的人员信息为基础，叠加就诊信息的数据。所以最终会有一部分人没有就诊信息，因为这些人没有就诊

desc
distinct //查看字段唯一值个数
missings report //查看缺失值报告

// 2. 只有匹配上就诊记录的人，才需要按时间排序取最新的险种
gen visit_date = date(substr(开始时间, 1, 10), "YMD")
replace visit_date = . if year(visit_date) != $feature_year_new
gen 特征期就诊=0
replace 特征期就诊=1 if year(visit_date) == $feature_year_new

sort 人员编号 特征期就诊 visit_date
bysort 人员编号: keep if _n == _N

// 3. 生成险种特征
tabu 险种类型,sort
replace 险种类型= CBXX_险种类型 if 险种类型=="" | 特征期就诊==0
capture confirm numeric variable 险种类型
if _rc == 0 {
    tostring 险种类型, gen(temp_insu_str) force
}
else {
    gen temp_insu_str = trim(险种类型) //trim是去掉首尾的空格
}
gen insu_type_code = substr(temp_insu_str, 1, 3)

gen is_employee = 0
replace is_employee = 1 if insu_type_code == "310" | insu_type_code == "320" | insu_type_code == "370"  | insu_type_code == "340" //职工基本医疗保险、公务员医疗补助、离休人员医疗保障、企业补充医疗保险
tabu 险种类型

tabu insu_type_code 险种类型

drop temp_insu_str insu_type_code 特征期就诊

// 4. 清洗年龄性别
gen dob = date(出生日期, "YMD")
replace dob = date(CBXX_出生日期, "YMD") if dob==.
gen age = floor((date("$feature_year_new-12-31", "YMD") - dob) / 365.25)
replace age= 年龄 if missing(age)
sum age
sum age if age >= 0 & age <= 110
replace age = r(mean) if age < 0 | age > 110 | missing(age)

gen age_group = .
replace age_group = 1 if age < 18
replace age_group = 2 if age >= 18 & age < 45
replace age_group = 3 if age >= 45 & age < 65
replace age_group = 4 if age >= 65

destring 性别, replace force
destring CBXX_性别, replace force
count if missing(性别)
replace 性别 = CBXX_性别 if missing(性别)

keep 人员编号 is_employee age age_group 性别
save "R_2024_modeling_cohort2.dta", replace



// ********************************************************************
// 第二步：特征工程 - 医疗利用与历史费用
// ********************************************************************
disp ">>> 2. 正在处理2024年费用与利用 (数据源: AH_JSXX)..."
use "${root}/AH_JSXX.dta", clear

desc
distinct //查看字段唯一值个数
missings report //查看缺失值报告

* 1. 锁定特征年份 
capture confirm variable 开始时间
if _rc == 0 {
    gen visit_date = date(substr(开始时间, 1, 10), "YMD")
}
else {
    gen visit_date = date(substr(结算时间, 1, 10), "YMD") // 备选字段名
}
keep if year(visit_date) == $feature_year_new

* 2. 剔除孕产相关 (为了特征准确性)
tabu 险种类型,sort
// A. 按险种剔除
capture confirm numeric variable 险种类型
if _rc == 0 {
    // 如果是【数字型】：转成文本
    tostring 险种类型, gen(temp_insu_str) force
}
else {
    // 如果是【文本型】：直接复制并去空格
    gen temp_insu_str = trim(险种类型)
}
drop if ustrregexm(temp_insu_str, "510")
drop temp_insu_str
tabu 险种类型,sort

// B. 按医疗类别剔除
tabu 医疗类别
capture confirm variable 医疗类别
if _rc == 0 {
    capture confirm numeric variable 医疗类别
    if _rc == 0 { 
        tostring 医疗类别, gen(med_type_str) 
        replace med_type_str = trim(med_type_str)
    }
    else { 
        gen med_type_str = trim(医疗类别) 
    }
    
    drop if inlist(med_type_str, "51", "52", "2106", "2107") //外伤还是保留了
}
tabu 医疗类别,sort

* 3. 识别住院 (用于计算住院次数特征)
gen is_inpatient = 0
replace is_inpatient = 1 if ustrregexm(med_type_str, "21")

* 4. 按结算ID去重统计：JSXX表核心逻辑：一笔结算对应多行明细，但"医疗费总额"是整单金额，所以必须按 结算ID 去重，或者取 max
collapse (max) is_inpatient (max) cost_per_settle=医疗费总额, by(人员编号 就诊id 结算id)
collapse (sum) cost_per_visit=cost_per_settle (max) is_visit_inpatient=is_inpatient, by(人员编号 就诊id)

* 5. 汇总到人头
     gen visit_count = 1 // 每一行现在代表一次结算(一次就诊)
     collapse (sum) total_history_cost=cost_per_visit /// 2024年总费用
         (sum) total_visit_count=visit_count      /// 结算次数(近似就诊次数)
         (sum) inpatient_count=is_visit_inpatient       /// 住院次数
         , by(人员编号)

// 6. 生成衍生特征
gen log_history_cost = ln(total_history_cost + 1) //还有一些人，2023年队列中的，他没有就诊，所以没有数据
gen outpatient_count = total_visit_count - inpatient_count

// 7. 缩尾处理
missings report total_history_cost inpatient_count outpatient_count
foreach var in total_history_cost inpatient_count outpatient_count {
    _pctile `var', p(99)
    local p99_val = r(r1)
    replace `var' = `p99_val' if `var' > `p99_val' & !missing(`var') //缺失值依然保留为缺失值，只有那些真正有数字（比如住院 50 次的人）才会被削平到 12 次。
}

save "R_2024_modeling_cohort_temp_utilization_history.dta", replace


// ********************************************************************
// 第三步：特征工程 - 临床疾病特征 (CCI/PCI) - 【基于 H 分逻辑完整重构】
// ********************************************************************
disp ">>> 3. 正在基于 $feature_year_new 数据重新计算 CCI/PCI 特征..."
use "${root}/AH_JZXX.dta", clear

// 1. 时间筛选：仅锁定在特征观察年 (2024)
gen visit_date = date(substr(开始时间, 1, 10), "YMD")
keep if year(visit_date) == $feature_year_new

// 2. 基础信息准备 (用于区分成人/儿童规则)
gen dob = date(出生日期, "YMD")
gen age_at_obs = floor((date("$feature_year_new-12-31", "YMD") - dob) / 365.25)

// 3. 疾病打标 (复刻 H 分 1.3 逻辑)
// --- 成人组标签 (CCI) ---
gen tag_mi        = (ustrregexm(住院主诊断代码,"^I2[125]") | ustrregexm(病种编码,"^I2[125]")) & age_at_obs > 18
gen tag_chf       = (ustrregexm(住院主诊断代码,"^I50") | ustrregexm(病种编码,"^I50")) & age_at_obs > 18
gen tag_pvd       = (ustrregexm(住院主诊断代码,"^I7[0137]") | ustrregexm(病种编码,"^I7[0137]")) & age_at_obs > 18
gen tag_cvd       = (ustrregexm(住院主诊断代码,"^(I6[0-9]|G45)") | ustrregexm(病种编码,"^(I6[0-9]|G45)")) & age_at_obs > 18
gen tag_dementia  = (ustrregexm(住院主诊断代码,"^(F0[0-3]|G30)") | ustrregexm(病种编码,"^(F0[0-3]|G30)")) & age_at_obs > 18
gen tag_copd_raw  = (ustrregexm(住院主诊断代码,"^(J41|J42|J43|J44|J47)") | ustrregexm(病种编码,"^(J41|J42|J43|J44|J47)")) & age_at_obs > 18
gen tag_rheuma    = (ustrregexm(住院主诊断代码,"^(M05|M06|M32)") | ustrregexm(病种编码,"^(M05|M06|M32)")) & age_at_obs > 18
gen tag_ulcer_raw = (ustrregexm(住院主诊断代码,"^K2[5-8]") | ustrregexm(病种编码,"^K2[5-8]")) & age_at_obs > 18
gen tag_liver_mild = (ustrregexm(住院主诊断代码,"^(B18|K7[0134])") | ustrregexm(病种编码,"^(B18|K7[0134])")) & age_at_obs > 18
gen tag_dm_uncomp = (ustrregexm(住院主诊断代码,"^E1[0-4]\\.9$") | ustrregexm(病种编码,"^E1[0-4]\\.9$") | ustrregexm(住院主诊断代码,"M00200") | ustrregexm(病种编码,"M00200")) & age_at_obs > 18
gen tag_dm_comp   = (ustrregexm(住院主诊断代码,"^E1[0-4]\\.[0-8]") | ustrregexm(病种编码,"^E1[0-4]\\.[0-8]") | ustrregexm(住院主诊断代码,"M_DM_COMP") | ustrregexm(病种编码,"M_DM_COMP")) & age_at_obs > 18
gen tag_hemi      = (ustrregexm(住院主诊断代码,"^(G81|G82)") | ustrregexm(病种编码,"^(G81|G82)")) & age_at_obs > 18
gen tag_renal     = (ustrregexm(住院主诊断代码,"^(N18|N19|Z49)") | ustrregexm(病种编码,"^(N18|N19|Z49)") | ustrregexm(住院主诊断代码,"M0301") | ustrregexm(病种编码,"M0301")) & age_at_obs > 18
gen tag_cancer    = (ustrregexm(住院主诊断代码,"^C([0-6]|7[0-6])") | ustrregexm(病种编码,"^C([0-6]|7[0-6])") | ustrregexm(住院主诊断代码,"M01000") | ustrregexm(病种编码,"M01000")) & age_at_obs > 18
gen tag_liver_severe= (ustrregexm(住院主诊断代码,"^(K72|I85)") | ustrregexm(病种编码,"^(K72|I85)")) & age_at_obs > 18
gen tag_meta_cancer = (ustrregexm(住院主诊断代码,"^C7[7-9]") | ustrregexm(病种编码,"^C7[7-9]")) & age_at_obs > 18
gen tag_aids      = (ustrregexm(住院主诊断代码,"^B2[0-4]") | ustrregexm(病种编码,"^B2[0-4]")) & age_at_obs > 18
gen tag_htn       = (ustrregexm(住院主诊断代码,"^I1[0-5]") | ustrregexm(病种编码,"^I1[0-5]") | ustrregexm(住院主诊断代码,"M00100") | ustrregexm(病种编码,"M00100")) & age_at_obs > 18

// --- 儿童组标签 (PCI) ---
gen tag_pci_cancer   = (ustrregexm(住院主诊断代码,"^C") | ustrregexm(病种编码,"^C")) & age_at_obs <= 18
gen tag_pci_chd      = (ustrregexm(住院主诊断代码,"^Q2[0-8]") | ustrregexm(病种编码,"^Q2[0-8]")) & age_at_obs <= 18
gen tag_pci_resp_raw = (ustrregexm(住院主诊断代码,"^J45") | ustrregexm(病种编码,"^J45")) & age_at_obs <= 18
gen tag_pci_neuro    = (ustrregexm(住院主诊断代码,"^(G40|G80)") | ustrregexm(病种编码,"^(G40|G80)")) & age_at_obs <= 18
gen tag_pci_renal    = (ustrregexm(住院主诊断代码,"^(N04|N18)") | ustrregexm(病种编码,"^(N04|N18)")) & age_at_obs <= 18
gen tag_pci_heme     = (ustrregexm(住院主诊断代码,"^D[67]") | ustrregexm(病种编码,"^D[67]")) & age_at_obs <= 18
gen tag_pci_endo     = (ustrregexm(住院主诊断代码,"^E10") | ustrregexm(病种编码,"^E10")) & age_at_obs <= 18
gen tag_pci_peri     = (ustrregexm(住院主诊断代码,"^P(07|21)")) & age_at_obs <= 18

// 4. 处理需多次诊断才生效的疾病 (复刻 H 分 1.4 逻辑)
bysort 人员编号: egen copd_count = total(tag_copd_raw)
bysort 人员编号: egen ulcer_count = total(tag_ulcer_raw)
bysort 人员编号: egen pci_resp_count = total(tag_pci_resp_raw)

// 5. 压缩为单人单行 (保留 2023 年最全的疾病画像)
collapse (max) tag_* age_at_obs copd_count ulcer_count pci_resp_count, by(人员编号)

// 6. 修正最终标签逻辑
gen tag_copd = (copd_count >= 2)
gen tag_ulcer = (ulcer_count >= 2)
gen tag_pci_resp = (pci_resp_count >= 2)

// 互斥逻辑：重病覆盖轻病 (复刻 H 分 1.4 逻辑)
replace tag_dm_uncomp = 0 if tag_dm_comp == 1
replace tag_cancer = 0 if tag_meta_cancer == 1
replace tag_liver_mild = 0 if tag_liver_severe == 1

// 7. 计算 2024 年共病得分 (复刻 H 分 1.6 权重)
gen comorbidity_score = 0

// A. 成人计分 (Age > 18)
replace comorbidity_score = comorbidity_score + 1 * (tag_mi + tag_chf + tag_pvd + tag_cvd + tag_dementia + tag_copd + tag_rheuma + tag_ulcer + tag_liver_mild + tag_dm_uncomp) if age_at_obs > 18
replace comorbidity_score = comorbidity_score + 2 * (tag_hemi + tag_renal + tag_cancer + tag_dm_comp) if age_at_obs > 18
replace comorbidity_score = comorbidity_score + 3 * (tag_liver_severe) if age_at_obs > 18
replace comorbidity_score = comorbidity_score + 6 * (tag_meta_cancer + tag_aids) if age_at_obs > 18
replace comorbidity_score = comorbidity_score + 0.5 * tag_htn if age_at_obs > 18

// B. 儿童计分 (Age <= 18)
replace comorbidity_score = comorbidity_score + 4 * tag_pci_cancer if age_at_obs <= 18
replace comorbidity_score = comorbidity_score + 3 * (tag_pci_neuro + tag_pci_renal) if age_at_obs <= 18
replace comorbidity_score = comorbidity_score + 2 * (tag_pci_chd + tag_pci_heme + tag_pci_endo + tag_pci_peri) if age_at_obs <= 18
replace comorbidity_score = comorbidity_score + 1 * tag_pci_resp if age_at_obs <= 18

// 8. 识别 2024 年高危硬指标 (用于 R3 兜底)
// 逻辑：如果 2024 年已经确诊了脑血管病、中重度肾病、或转移性肿瘤，则判定为高危
gen is_high_risk_disease = 0
replace is_high_risk_disease = 1 if tag_cvd == 1 | tag_renal == 1 | tag_meta_cancer == 1

// 9. 清理并保存
rename comorbidity_score cci_proxy
keep 人员编号 cci_proxy is_high_risk_disease
save "R_2024_modeling_cohort_clinical_features.dta", replace
disp ">>> 2024年疾病画像特征工程完成。"


// ********************************************************************
// 第四步：宽表整合
// ********************************************************************
disp ">>> 4. 正在整合宽表..."
use "R_2024_modeling_cohort2.dta", clear

// 0. 合并人口学与险种信息
//merge 1:1 人员编号 using "R_2023_modeling_cohort2.dta", keep(1 3) nogen

// 1. 合并历史利用特征
merge 1:1 人员编号 using "R_2024_modeling_cohort_temp_utilization_history.dta", keep(1 3) nogen

// 2. 合并临床特征 (H分结果)
merge 1:1 人员编号 using "R_2024_modeling_cohort_clinical_features.dta", keep(1 3) nogen

desc
distinct //查看字段唯一值个数
missings report //查看缺失值报告

// 4. 统一补零 (Imputation)
// 定义需要补零的变量列表
local vars_to_impute "total_history_cost total_visit_count inpatient_count outpatient_count log_history_cost cci_proxy is_high_risk_disease"

// 统一循环补零
foreach v of local vars_to_impute {
    replace `v' = 0 if missing(`v')
}

// 加载训练好的模型
estimates use "hgi_model_2023_2024.ster"

// 预测 2025 年预期费用
predict pred_cost_2025, mu
replace pred_cost_2025 = pred_cost_2025 - 1
replace pred_cost_2025 = 0 if pred_cost_2025 < 0

// 计算 2025 年相对风险 RR
bysort 性别 age_group: egen group_avg_2025 = mean(pred_cost_2025)
gen RR_2025 = pred_cost_2025 / group_avg_2025
replace RR_2025 = 1 if group_avg_2025 <= 1

// 划分 2025 年等级
xtile rank_2025 = RR_2025, nq(100)
gen R_Score_2025 = "R0"
replace R_Score_2025 = "R1" if rank_2025 > 60
replace R_Score_2025 = "R2" if rank_2025 > 85
replace R_Score_2025 = "R3" if rank_2025 > 95
replace R_Score_2025 = "R3" if is_high_risk_disease == 1
tabu R_Score_2025



// ********************************************************************
**# 第十一步：导出最终预测结果与清理
// ********************************************************************
disp ">>> 11. 正在导出 2025 年风险预测清单..."

keep 人员编号 性别 is_employee age age_group R_Score_2025 RR_2025 pred_cost_2025
label var R_Score_2025 "2025年预测风险分层"
label var RR_2025 "2025年预测相对风险值"
label var pred_cost_2025 "2025年预测医疗费用金额"

save "HGI_R_Score_2025_Predictions.dta", replace

// 清理所有临时文件
capture erase "R_2023_modeling_cohort.dta"
capture erase "R_2023_modeling_cohort2.dta"
capture erase "R_2023_modeling_cohort_temp_utilization_history.dta"
capture erase "R_2023_modeling_cohort_clinical_features.dta"
capture erase "R_2023_modeling_cohort_temp_target.dta"
capture erase "R_2024_modeling_cohort.dta"
capture erase "R_2024_modeling_cohort2.dta"
capture erase "R_2024_modeling_cohort_temp_utilization_history.dta"
capture erase "R_2024_modeling_cohort_clinical_features.dta"
capture erase "R_2024_modeling_cohort_temp_target.dta"

disp ">>> 恭喜！2023-2024模型训练及2025年风险预测已全部成功完成。"
log close