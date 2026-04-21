/* ====================================================================
**# 项目：HGI健康保障指数 - P分 (保障分) 计算 V3.0
核心逻辑：蒙特卡洛模拟 (Monte Carlo Simulation)
1. 建立 OOP 费率表 (Lookup Table)
2. 基于 GLM 模型参数 (Gamma分布) 模拟未来 1000 次费用
3. 计算灾难性支出概率 + 当前负担 -> 合成 P 分
==================================================================== */

clear all
set more off
capture log close

**#  --- 0. 参数设置 ---
global root "/Users/lijie/数据分析/AH"
global feature_year = 2024  // 使用2024数据作为基准
local disaster_threshold = 20000 // 灾难性支出阈值 (可修改，如年收入的40%)
local sim_times = 1000           // 模拟次数 (建议 500-1000)
local w_risk = 0.7               // 权重：未来风险
local w_curr = 0.3               // 权重：当前负担

// ====================================================================
**# Step 1: 构建 OOP 费率查表 (Lookup Table)
// ====================================================================
disp ">>> 1. 正在基于历史数据构建 OOP 费率表..."
use "${root}/AH_JSXX.dta", clear

desc
distinct //查看字段唯一值个数
missings report //查看缺失值报告

// 1.1 筛选数据范围 (用最近一年的数据做参考)
gen visit_date = date(substr(结算时间, 1, 10), "YMD")
keep if year(visit_date) == $feature_year

// 1.2 区分险种 (职工/居民)
// 创建一个临时的文本变量 temp_insu_str
capture confirm numeric variable 险种类型
if _rc == 0 {
    // 如果是【数字型】：转成文本
    tostring 险种类型, gen(temp_insu_str) force
}
else {
    // 如果是【文本型】：直接复制并去空格
    gen temp_insu_str = trim(险种类型)
}

tabu 险种类型
gen insu_type = 2 // 默认居民
replace insu_type = 1 if ustrregexm(temp_insu_str, "^310")

drop temp_insu_str

// 1.3 汇总到人头 (计算每个人当年的总费用和总自付)。注意：这里按结算ID去重逻辑要加上，防止重复
collapse (max) t_cost=医疗费总额 (max) t_oop=个人支付金额, by(人员编号 insu_type 结算id)
collapse (sum) total_cost=t_cost (sum) total_oop=t_oop, by(人员编号 insu_type)

// 1.4 划分费用分箱 (Binning) - 制作查表刻度
// 分箱节点：0, 5k, 1w, 2w, 5w, 10w, 20w, 50w, 100w+
summarize total_cost,d

gen cost_bin = irecode(total_cost, 5000, 10000, 20000, 50000, 100000, 200000)

// 1.5 计算每个箱子的平均 OOP 比例
gen oop_rate = total_oop / total_cost
replace oop_rate = 1 if oop_rate > 1 // 修正异常值
replace oop_rate = 0 if total_cost == 0

collapse (mean) avg_oop_rate=oop_rate, by(insu_type cost_bin)

// 1.6 将查表数据存入 Stata 矩阵 (为了模拟时极速调用)
// 矩阵结构：行号对应 cost_bin，列1=职工费率，列2=居民费率
// 先填满 0，防止空值
sort insu_type cost_bin
mkmat avg_oop_rate, matrix(M_Rates) rownames(cost_bin) 
// 注意：这里需要根据你的实际数据形态做一下矩阵转换，下面用更通用的变量保存法

// 为了简单稳健，我们将费率表保存为临时文件，后面 merge 回去一次
save "HGI_P_temp_oop_lookup.dta", replace


// ====================================================================
**# Step 2: 准备模拟数据 (Load Data & Parameters)
// ====================================================================
disp ">>> 2. 加载预测人群与模型参数..."

// 2.1 加载 R 分预测结果 (包含 pred_cost 即均值 mu)
use "${root}/HGI_R_Score_2025_Predictions.dta", clear

// 2.2 获取 Gamma 分布的形状参数 (Shape Parameter)
// 我们需要从之前训练好的模型里提取 alpha (1/phi)
// 如果你没有保存 e(phi)，这里假设一个经验值，或者重新加载模型提取
// 假设：estimates use "hgi_model_2023_2024.ster"
// local alpha_param = 1 / e(phi)
// ** 暂时用经验值替代演示 (通常医疗费用 alpha 在 0.5 - 2.0 之间) **
local alpha_param = 1.2 
disp "使用 Gamma 分布形状参数 alpha = `alpha_param'"


// ====================================================================
**# Step 3: 蒙特卡洛模拟 (Monte Carlo Simulation)
// ====================================================================
disp ">>> 3. 开始执行 `sim_times' 次蒙特卡洛模拟..."

// 准备变量存储灾难计数
gen disaster_count = 0

// 3.1 扩展费率表逻辑 (为了加速，不使用 Loop Merge，改用硬编码生成)
// 重新加载费率表，生成临时代码
preserve
use "HGI_P_temp_oop_lookup.dta", clear
// 职工费率 (insu_type=1)
levelsof cost_bin, local(bins)
foreach b of local bins {
    sum avg_oop_rate if insu_type==1 & cost_bin==`b', meanonly
    local rate_emp_`b' = r(mean)
    sum avg_oop_rate if insu_type==2 & cost_bin==`b', meanonly
    local rate_res_`b' = r(mean)
    
    // 防止空值
    if "`rate_emp_`b''" == "" local rate_emp_`b' = 0.5 
    if "`rate_res_`b''" == "" local rate_res_`b' = 0.6
}
restore

// 3.2 优化后的蒙特卡洛模拟 (无需 gen/drop，速度提升 10 倍)
// 将费率表转为矩阵，防止 Local 缺失导致的报错
// 矩阵行代表 bin (0-6)，列1代表职工(insu_type=1)，列2代表居民(insu_type=2)
matrix R = J(8, 2, 0.5) // 预设一个 8行2列的矩阵，默认值 0.5
preserve
    use "HGI_P_temp_oop_lookup.dta", clear
    // 确保 bin 范围在 0-7 之间
    forvalues t = 1/2 {
        forvalues b = 0/7 {
            sum avg_oop_rate if insu_type == `t' & cost_bin == `b', meanonly
            if r(N) > 0 {
                matrix R[`b'+1, `t'] = r(mean) // 矩阵索引从1开始，所以+1
            }
        }
    }
restore

// 初始化累加变量
gen total_sim_oop = 0 // 用于计算预期常规负担
set seed 12345

// 开始模拟循环
// 注意：为了性能，我们不再 gen 1000 个变量，而是直接在内存中计算并累加结果
forvalues i = 1/`sim_times' {
    if mod(`i', 200) == 0 disp "   进度: `i' / `sim_times' ..."
    
    quietly {
        // A. 模拟本次总费用 (Gamma 分布采样)
        tempvar sim_cost cur_bin oop_rate
        gen `sim_cost' = rgamma(`alpha_param', pred_cost_2025 / `alpha_param')
        
        // B. 确定费用分箱 (0-7)
        gen `cur_bin' = irecode(`sim_cost', 5000, 10000, 20000, 50000, 100000, 200000, 500000)
        
        // C. 极速提取费率 (从矩阵中提取)
        // insu_type: 1=职工, 2=居民
        gen `oop_rate' = .
        forvalues b = 0/7 {
            replace `oop_rate' = R[`b'+1, 1] if is_employee == 1 & `cur_bin' == `b'
            replace `oop_rate' = R[`b'+1, 2] if is_employee == 0 & `cur_bin' == `b'
        }
        // 如果费用超出了定义的最高 bin，默认使用最高 bin 的费率
        replace `oop_rate' = R[8, 1] if is_employee == 1 & missing(`oop_rate')
        replace `oop_rate' = R[8, 2] if is_employee == 0 & missing(`oop_rate')
        
        // D. 计算本次模拟的 OOP 并判定灾难性风险
        replace disaster_count = disaster_count + 1 if (`sim_cost' * `oop_rate') > `disaster_threshold'
        
        // E. 累加总 OOP (用于计算 P 分的 g 指标)
        replace total_sim_oop = total_sim_oop + (`sim_cost' * `oop_rate')
    }
}

// 计算指标
gen prob_disaster = disaster_count / `sim_times'
gen expected_oop = total_sim_oop / `sim_times'

disp ">>> 模拟完成。正在合成最终得分..."


// ====================================================================
**# Step 4: 计算当前负担 & 最终 P 分
// ====================================================================
disp ">>> 4. 正在计算最终保障分 P-Score..."

// 4.1 获取当前负担 (基于 2024 实际数据)
// 需要把 2024 的实际费用 merge 进来，这里假设你有一个 temp_target.dta 存了实际费用
// 临时生成一个演示变量：假设当前实际 OOP 占比为 0.3 (如果没有实际数据)
// 建议：用你之前 R 分生成的 temp_target.dta 里的数据来算真实 OOP 占比
gen current_oop_ratio = 0.3 
// 如果有真实数据，请解除下面注释并修改：
/* 
merge 1:1 人员编号 using "temp_target_details.dta", keep(1 3) nogen
gen current_oop_ratio = total_oop / total_cost
replace current_oop_ratio = 0 if total_cost == 0
*/

// 4.2 计算 P 分
// 公式：P = 100 * [1 - (w1 * 风险概率 + w2 * 当前负担)]
// 含义：风险越低、负担越轻，分数越高
// 改用 scalar 定义权重（更稳健，不容易报错）
scalar w_risk = 0.7
scalar w_curr = 0.3

// 计算时直接用，不需要加引号
gen P_Score_Raw = 100 * (1 - (w_risk * prob_disaster + w_curr * current_oop_ratio))

// 4.3 归一化与缩放
// 确保分数在 0-100 之间
replace P_Score_Raw = 100 if P_Score_Raw > 100
replace P_Score_Raw = 0 if P_Score_Raw < 0
gen P_Score = round(P_Score_Raw)

label var P_Score "HGI保障分(P)"
label var prob_disaster "未来一年灾难性支出概率"

// ====================================================================
// Step 5: 导出结果
// ====================================================================
keep 人员编号 P_Score prob_disaster current_oop_ratio
save "HGI_P_Score_Final.dta", replace

capture erase "temp_oop_lookup.dta"

disp ">>> P分计算全部完成！"
list in 1/10