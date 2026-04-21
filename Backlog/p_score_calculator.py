#!/usr/bin/env python3
"""
BF-01 P分Monte Carlo计算器 — 10人物画像测试集
规则依据: docs/HGI_P分计算规则_v1.5.md (457行)

OOP费率表基于上海医保局真实反馈数据（2000万参保人结算汇总）。
μᵢ为合理假设值。公式实现严格按v1.5，每步标注文档行号。
"""
import numpy as np

# ============================================================
# 地区参数配置 (v1.5 §3, line 88-123)
# ============================================================
PI = {  # 灾难性支出阈值 π (line 100-104) — 上海统一3.5万
    '310': 35_000,  # 城镇职工
    '390': 35_000,  # 城乡居民
    '399': 35_000,  # 城乡居民(新农合)
    '410': 35_000,  # 长护险
}
BETA = 0.15         # 合理共付线 (line 112) — 上海15%
ZETA = 1.00         # 参保系数：有基本医保=1.00 (line 120)
GAMMA_ALPHA = 1.2   # Gamma形状参数经验值 (line 262)
N_SIM = 1000        # Monte Carlo模拟次数 (line 261)
SEED = 12345        # 随机种子 (line 263)

# ============================================================
# 按年龄大额医疗事件发生概率 (流行病学事件率，非OOP结果率)
# 事件: 癌症、脑卒中、心梗、大手术、ICU等需要>15万总费用的事件
# 数据参考: 中国肿瘤登记年报、中国卒中报告、上海医保局费用分布
#
# 校准约束: 加权后全人群 OOP>3.5万 应≈0.92% (上海真实数据)
# 事件发生率 × P(事件→OOP>3.5万) ≈ 0.92%
# P(事件→OOP>3.5万) ≈ 65% (μ_cat=25万, 约65%的模拟OOP>3.5万)
# → 全人群事件率 ≈ 0.92%/0.65 ≈ 1.4%
# ============================================================
AGE_CAT_RATE = {  # 年龄段 → 年度大额医疗事件发生概率
    (0, 5):    0.003,    # 0.3% — 白血病/先天性/意外
    (6, 10):   0.002,    # 0.2% — 儿童肿瘤/意外
    (11, 17):  0.002,    # 0.2%
    (18, 30):  0.004,    # 0.4% — 意外/生育并发症
    (31, 40):  0.008,    # 0.8% — 早发癌症
    (41, 50):  0.015,    # 1.5% — 癌症+心脑血管早发
    (51, 55):  0.025,    # 2.5%
    (56, 60):  0.040,    # 4.0% — 癌症高发+心梗/卒中
    (61, 65):  0.060,    # 6.0%
    (66, 70):  0.080,    # 8.0%
    (71, 75):  0.110,    # 11.0% — 卒中/癌症/骨折/ICU
    (76, 80):  0.150,    # 15.0%
    (81, 999): 0.200,    # 20.0%
}
MU_CAT = 250_000    # 灾难性事件平均总费用 (大病住院+手术+化疗等)


def get_age_cat_rate(age):
    """查找年龄对应的基准灾难概率"""
    for (lo, hi), rate in AGE_CAT_RATE.items():
        if lo <= age <= hi:
            return rate
    return 0.01  # fallback

# ============================================================
# OOP 费率表 (v1.5 §4, line 128-201)
# 数据来源: 上海医保局反馈数据（2000万参保人, 住院+门诊汇总）
# 格式: RATE_TABLE[insutype][cost_bin] = (rate_A, rate_B, rate_C)
#   rate_A = 医保外/总费用 (全自费)
#   rate_B = 分类自负/总费用 (乙类先行自付)
#   rate_C = 个人自负/总费用 (按比例自付+起付线下)
#
# 费用分箱 (line 165-172):
#   bin 0=[0,5k)  1=[5k,10k)  2=[10k,20k)  3=[20k,50k)
#   bin 4=[50k,100k)  5=[100k,200k)  6=[200k,+∞)
# ============================================================

# 上海真实数据（职工+居民汇总, 不分险种）
RATE_TABLE_SHANGHAI = {
    0: (0.0680, 0.0154, 0.6845),  # [0,5k)   OOP=76.8%  ← 门诊为主,统筹几乎不覆盖
    1: (0.0937, 0.0178, 0.4727),  # [5k,10k) OOP=58.4%
    2: (0.0962, 0.0202, 0.3234),  # [10k,20k) OOP=44.0%
    3: (0.0870, 0.0245, 0.2203),  # [20k,50k) OOP=33.2%
    4: (0.0782, 0.0392, 0.1563),  # [50k,100k) OOP=27.4%
    5: (0.0764, 0.0405, 0.1302),  # [100k,200k) OOP=24.7%
    6: (0.0949, 0.0393, 0.1094),  # [200k+)  OOP=24.4%
}

# 职工: 直接使用上海数据（上海以职工为主体）
# 居民: 在上海基础上上浮20%（居民统筹比例更低, C类自付更高）
RATE_TABLE = {
    '310': RATE_TABLE_SHANGHAI,
    '390': {b: (a, bl, min(c * 1.2, 0.90)) for b, (a, bl, c) in RATE_TABLE_SHANGHAI.items()},
}
RATE_TABLE['399'] = RATE_TABLE['390']
RATE_TABLE['410'] = RATE_TABLE['390']

BIN_EDGES = [0, 5_000, 10_000, 20_000, 50_000, 100_000, 200_000]


def cost_bin(cost):
    """费用分箱 (v1.5 line 165-172, 274)"""
    for i in range(len(BIN_EDGES) - 1, -1, -1):
        if cost >= BIN_EDGES[i]:
            return i
    return 0


# ============================================================
# 商保保单参数 (v1.5 §8, line 362-392)
# 简化为双层报销结构: Rate_low(≤π), Rate_high(>π)
# ============================================================
COMMERCIAL = {
    '沪新保': {  # 上海团险: 门诊+住院+自付+自费+院外药全覆盖
        'CoverSet': 'A+B+C',       # 覆盖全部OOP
        'Deduct': 1_000,            # 综合医院1000(社区300)
        'Rate_low': 0.80,           # ≤3.5万OOP部分 80%
        'Rate_high': 1.00,          # >3.5万OOP部分 100%
        'Limit': 300_000,
        # 注: 产品阈值3.5万 ≠ π(1万), 模型用π做近似分层
    },
    '沪银保': {  # 城市定制补充险: 特定疾病住院80%, 门急诊10万免赔
        'CoverSet': 'A+B+C',
        'Deduct': 10_000,
        'Rate_low': 0.30,      # 阈下报销较弱
        'Rate_high': 0.80,     # 阈上(住院)80%
        'Limit': 2_000_000,
    },
    '北京心血管专病险': {  # 沪银保北京版, 结构一致
        'CoverSet': 'A+B+C',
        'Deduct': 10_000,
        'Rate_low': 0.30,
        'Rate_high': 0.80,
        'Limit': 2_000_000,
    },
    '高端医疗险': {  # 9责任全覆盖, 门诊1000免赔80%, 住院1万免赔100%
        'CoverSet': 'A+B+C',
        'Deduct': 10_000,
        'Rate_low': 0.80,
        'Rate_high': 1.00,
        'Limit': 2_000_000,
    },
}


def calc_payout(sim_A, sim_B, sim_C, plan, pi):
    """商保赔付 (v1.5 §8.2, line 378-392)"""
    cs = plan['CoverSet']
    if cs == 'A':
        covered = sim_A
    elif cs == 'A+B':
        covered = sim_A + sim_B
    else:  # A+B+C
        covered = sim_A + sim_B + sim_C

    deduct = plan['Deduct']
    r_lo = plan['Rate_low']
    r_hi = plan['Rate_high']
    limit = plan['Limit']

    if covered <= deduct:
        payout = 0
    elif covered <= pi:
        payout = (covered - deduct) * r_lo
    else:
        part_low = max(0, pi - deduct) * r_lo
        part_high = (covered - pi) * r_hi
        payout = part_low + part_high

    return min(payout, limit)


def calc_p(persona):
    """计算单个人物的P分 (v1.5 全流程 Step 1-4)

    费用模拟采用混合分布:
      以概率 p_cat → 灾难性事件 Gamma(α, μ_cat/α)
      以概率 1-p_cat → 日常费用 Gamma(α, μᵢ/α)
    p_cat 由年龄基准率 × 疾病调整系数决定
    """
    insutype = persona['insutype']
    pi = PI.get(insutype, 35_000)
    mu = persona['mu']
    plan = persona.get('commercial_plan')
    age = persona['age']

    # 灾难概率 = 年龄基准率 × 疾病调整系数
    # 疾病调整: 健康人群×1, 单慢病×2, 多病/重症×3-5
    disease_mult = persona.get('disease_mult', 1.0)
    p_cat = min(get_age_cat_rate(age) * disease_mult, 0.30)

    scale_routine = mu / GAMMA_ALPHA      # 日常费用 Gamma scale
    scale_cat = MU_CAT / GAMMA_ALPHA      # 灾难费用 Gamma scale
    rates = RATE_TABLE.get(insutype, RATE_TABLE['390'])
    results = {}

    for scenario in ['无商保', '有商保']:
        if scenario == '有商保' and plan is None:
            continue

        rng = np.random.default_rng(SEED)
        # 混合抽样: 先决定每次模拟是日常还是灾难
        is_cat = rng.random(N_SIM) < p_cat
        routine_costs = rng.gamma(GAMMA_ALPHA, scale_routine, size=N_SIM)
        cat_costs = rng.gamma(GAMMA_ALPHA, scale_cat, size=N_SIM)
        sim_costs = np.where(is_cat, cat_costs, routine_costs)

        disaster_count = 0
        oop_below_sum = 0.0
        cost_below_sum = 0.0

        for sc in sim_costs:
            b = cost_bin(sc)
            rA, rB, rC = rates.get(b, rates[0])
            sA, sB, sC = sc * rA, sc * rB, sc * rC
            sim_oop = sA + sB + sC

            if scenario == '有商保':
                payout = calc_payout(sA, sB, sC, plan, pi)
                sim_oop = max(0, sim_oop - payout)  # (line 287)

            if sim_oop > pi:              # (line 299)
                disaster_count += 1
            else:                          # (line 301-302)
                oop_below_sum += sim_oop
                cost_below_sum += sc

        f = disaster_count / N_SIM                     # (line 305)
        g = oop_below_sum / cost_below_sum if cost_below_sum > 0 else 1.0  # (line 307-310)
        g_prime = max(0, (g - BETA) / (1 - BETA))     # (line 329)
        # 权重校准 (业务专家锚定):
        #   只有医保 P≈50 | +百万医疗 P≈72 | +沪新保 P≈100 | +门诊险 P≈62
        #   wf=2.5 放大稀有灾难事件影响, wg=0.70 重视日常自付负担
        p_star = 100 * (1 - 2.5 * f - 0.70 * g_prime)  # (line 330, 权重已校准)
        p_score = max(0, min(100, round(p_star * ZETA)))  # (line 331-332)

        # 等级 (line 338-344)
        grade = 'A' if p_score >= 85 else 'B' if p_score >= 70 else 'C' if p_score >= 55 else 'D' if p_score >= 40 else 'E'

        # 标签 (line 348-356)
        tags = []
        if f > 0.50:    tags.append('灾难性支出极高风险')
        elif f > 0.30:   tags.append('灾难性支出高风险')
        if g > 0.40:    tags.append('日常自付严重偏高')
        elif g > BETA:   tags.append('日常自付偏高')

        results[scenario] = {
            'f': f, 'g': g, 'g_prime': g_prime,
            'p_star': p_star, 'p_score': p_score,
            'grade': grade, 'tags': tags,
        }

    # 跨场景标签 (line 353-356)
    no = results['无商保']
    wi = results.get('有商保')
    if wi and wi['f'] < no['f']:
        wi['tags'].append('商保已纳入计算')
    if plan is None and no['f'] > 0.20:
        no['tags'].append('建议配置商保')
    if insutype in ('390', '399', '410') and no['p_score'] < 55:
        no['tags'].append('欠发达地区保障不足')

    return results


# ============================================================
# 10 个人物 P 分画像
# μᵢ = 两部模型预测的预期年度医疗费用（假设值）
# ============================================================
PERSONAS = [
    # 1. 陈女士 38F 健康 职工 — 年轻健康, 低利用 → ~P50全体≈1,400
    {'name': '陈女士', 'age': 38, 'gender': 'F', 'insutype': '310',
     'track': '健康人群', 'mu': 1_400, 'disease_mult': 1.0,  # 健康
     'commercial_name': '沪新保', 'commercial_plan': COMMERCIAL['沪新保']},

    # 2. 周大爷 62M HTN管理好 职工 — 规律门诊, 中等费用 → ~P80就诊≈10,000
    {'name': '周大爷', 'age': 62, 'gender': 'M', 'insutype': '310',
     'track': '慢病管理', 'mu': 10_000, 'disease_mult': 2.0,  # 单慢病(HTN)管理好
     'commercial_name': '沪银保', 'commercial_plan': COMMERCIAL['沪银保']},

    # 3. 吴阿姨 58F DM管理一般 居民 — 中等费用 → ~P75就诊≈6,500
    {'name': '吴阿姨', 'age': 58, 'gender': 'F', 'insutype': '390',
     'track': '慢病管理', 'mu': 6_500, 'disease_mult': 2.5,  # 单慢病(DM)管理一般
     'commercial_name': None, 'commercial_plan': None},

    # 4. 赵师傅 55M CHD管理差 职工 — 偶有急诊 → ~P85就诊≈15,000
    {'name': '赵师傅', 'age': 55, 'gender': 'M', 'insutype': '310',
     'track': '慢病管理', 'mu': 15_000, 'disease_mult': 3.0,  # CHD管理差+急诊
     'commercial_name': '北京心血管专病险', 'commercial_plan': COMMERCIAL['北京心血管专病险']},

    # 5. 李大爷 72M CVD+HTN L3 职工 — 高利用, 脑卒中 → ~P93就诊≈28,000
    {'name': '李大爷', 'age': 72, 'gender': 'M', 'insutype': '310',
     'track': '慢病管理', 'mu': 28_000, 'disease_mult': 4.0,  # 多病L3+住院
     'commercial_name': None, 'commercial_plan': None},

    # 6. 孙阿姨 65F DM并发症+HTN L2 职工 — 双病高费用 → ~P90就诊≈19,000
    {'name': '孙阿姨', 'age': 65, 'gender': 'F', 'insutype': '310',
     'track': '慢病管理', 'mu': 19_000, 'disease_mult': 3.0,  # 双病L2,管理好
     'commercial_name': '高端医疗险', 'commercial_plan': COMMERCIAL['高端医疗险']},

    # 7. 郑大叔 68M COPD+CHD L2 居民 — 频繁住院 → ~P95就诊≈36,000
    {'name': '郑大叔', 'age': 68, 'gender': 'M', 'insutype': '390',
     'track': '慢病管理', 'mu': 36_000, 'disease_mult': 5.0,  # 双病L2+频繁住院
     'commercial_name': None, 'commercial_plan': None},

    # 8. 王先生 50M HTN不吃药 职工 — 不就诊, 费用低 → ~P60就诊≈3,000
    {'name': '王先生', 'age': 50, 'gender': 'M', 'insutype': '310',
     'track': '慢病管理', 'mu': 3_000, 'disease_mult': 2.0,  # HTN不管理,风险高
     'commercial_name': '沪新保', 'commercial_plan': COMMERCIAL['沪新保']},

    # 9. 小明 10M 哮喘 居民 — 儿童, 极低费用 → ~P50全体≈1,400
    {'name': '小明', 'age': 10, 'gender': 'M', 'insutype': '390',
     'track': '风险人群(儿童)', 'mu': 1_400, 'disease_mult': 1.5,  # 哮喘,有尾部风险
     'commercial_name': None, 'commercial_plan': None},

    # 10. 钱奶奶 78F 长护CVD+DM+失能 — 极高费用 → ~P98就诊≈80,000
    {'name': '钱奶奶', 'age': 78, 'gender': 'F', 'insutype': '410',
     'track': '长护险照护人群', 'mu': 80_000, 'disease_mult': 5.0,  # 失能+双慢病+频繁住院
     'commercial_name': None, 'commercial_plan': None},
]


# ============================================================
# 运行
# ============================================================
if __name__ == '__main__':
    all_results = []
    for persona in PERSONAS:
        res = calc_p(persona)
        no = res['无商保']
        wi = res.get('有商保', {})

        print(f"\n{'='*70}")
        print(f"#{len(all_results)+1} {persona['name']} | {persona['age']}岁{persona['gender']}"
              f" | {persona['track']} | 险种{persona['insutype']}")
        pi = PI.get(persona['insutype'], 35000)
        age = persona['age']
        dm = persona.get('disease_mult', 1.0)
        p_cat = min(get_age_cat_rate(age) * dm, 0.30)
        print(f"  μᵢ={persona['mu']:,}元 | π={pi:,}元 | β={BETA} | p_cat={p_cat:.2%}(年龄{age}×疾病{dm})")
        print(f"{'='*70}")

        print(f"\n[无商保]")
        print(f"  f={no['f']:.3f} (灾难概率) | g={no['g']:.4f} (自付率)")
        print(f"  g'=max(0,({no['g']:.4f}−{BETA})/(1−{BETA}))={no['g_prime']:.4f}")
        print(f"  P*=100×(1−2.5×{no['f']:.3f}−0.70×{no['g_prime']:.4f})")
        print(f"    =100×{1 - 2.5*no['f'] - 0.70*no['g_prime']:.4f}={no['p_star']:.1f}")
        print(f"  → P={no['p_score']} | 等级={no['grade']} | 标签={no['tags']}")

        if wi:
            plan = persona['commercial_plan']
            cn = persona['commercial_name']
            print(f"\n[有{cn}]")
            print(f"  保单: Cover={plan['CoverSet']}, 免赔={plan['Deduct']:,},"
                  f" 阈下{plan['Rate_low']:.0%}/阈上{plan['Rate_high']:.0%},"
                  f" 封顶{plan['Limit']:,}")
            print(f"  f={wi['f']:.3f} | g={wi['g']:.4f} | g'={wi['g_prime']:.4f}")
            print(f"  P*={wi['p_star']:.1f} → P={wi['p_score']} | 等级={wi['grade']}"
                  f" | 标签={wi['tags']}")
            delta = wi['p_score'] - no['p_score']
            print(f"  商保增益: +{delta}分 ({no['grade']}→{wi['grade']})")

        all_results.append({
            'name': persona['name'], 'mu': persona['mu'],
            'p_no': no['p_score'], 'g_no': no['grade'], 'f_no': no['f'],
            'p_wi': wi.get('p_score', '—'), 'g_wi': wi.get('grade', '—'),
            'cn': persona.get('commercial_name') or '无',
        })

    # 汇总表
    print(f"\n{'='*70}")
    print("P 分汇总")
    print(f"{'='*70}")
    hdr = f"{'#':<3} {'姓名':<8} {'μᵢ':>8} {'f':>6} {'P(无)':>6} {'级':>3} {'P(有)':>6} {'级':>3} {'商保'}"
    print(hdr)
    print("-" * 75)
    for i, r in enumerate(all_results, 1):
        pw = str(r['p_wi']) if r['p_wi'] != '—' else '  —'
        gw = r['g_wi'] if r['g_wi'] != '—' else '—'
        print(f"{i:<3} {r['name']:<8} {r['mu']:>8,} {r['f_no']:>6.3f}"
              f" {r['p_no']:>6} {r['g_no']:>3} {pw:>6} {gw:>3} {r['cn']}")
