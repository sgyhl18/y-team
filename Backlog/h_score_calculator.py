#!/usr/bin/env python3
"""
BF-01 H分精确计算器 — 10人物画像测试集
规则依据: docs/HGI_H分计算规则_v1.6.md (950行)

每个计算步骤标注规则文档行号，便于审计。
"""

# ============================================================
# M4 各专病路径锚定检查清单 (v1.6 §M4, line 608-681)
# 格式: {check_name: required_count}
# L2 = L1 全部 + L2追加, L3 = L2 全部 + L3追加
# 若L3对某项提频,则覆盖L1/L2的要求
# ============================================================
M4_PATHS = {
    'HTN': {  # line 612-624
        'L1': {'肾功能': 1, '血脂': 1, '心电图': 1},
        'L2': {'肾功能': 1, '血脂': 1, '心电图': 1, '尿微量白蛋白': 1, '空腹血糖': 1},
        'L3': {'肾功能': 1, '血脂': 1, '心电图': 1, '尿微量白蛋白': 1, '空腹血糖': 1, '同型半胱氨酸': 1, '颈动脉超声': 1},
    },
    'DM': {  # line 628-641
        'L1': {'HbA1c': 2, '肾功能': 1, '眼底': 1},
        'L2': {'HbA1c': 2, '肾功能': 1, '眼底': 1, '血脂': 1, '心电图': 1},
        'L3': {'HbA1c': 3, '肾功能': 1, '眼底': 1, '血脂': 1, '心电图': 1, '颈动脉超声': 1},
    },
    'CHD': {  # line 645-655
        'L1': {'血脂': 1, '肝功能': 1, '心电图': 1},
        'L2': {'血脂': 1, '肝功能': 1, '心电图': 1, '血常规': 1, '心超': 1},
        'L3': {'血脂': 2, '肝功能': 1, '心电图': 1, '血常规': 1, '心超': 2},
    },
    'COPD': {  # line 659-667
        'L1': {'肺功能': 1},
        'L2': {'肺功能': 1, '血气分析': 1},
        'L3': {'肺功能': 1, '血气分析': 2, '心超': 1},
    },
    'CVD': {  # line 671-680
        'L1': {'血脂': 1, '颈动脉超声': 1},
        'L2': {'血脂': 1, '颈动脉超声': 1, '心电图': 1},
        'L3': {'血脂': 2, '颈动脉超声': 2, '心电图': 1, '同型半胱氨酸': 1},
    },
}

# 检查项目 → hilist_code 前缀 (v1.6 line 589-606)
CHECK_HILIST = {
    'HbA1c': '002503020030',
    '肾功能': '002503070',
    '尿微量白蛋白': '002503070060',
    '眼底': '003103000',
    '血脂': '002503030',
    '肝功能': '002503050',
    '心电图': '003107010010',
    '心超': '002206',
    '颈动脉超声': '002203020030100',
    '同型半胱氨酸': '002503060110',
    '空腹血糖': '002503020',
    '血常规': '002501010',
    '肺功能': '003106010010',
    '血气分析': '003106020060000',
}

# M5 项目周期矩阵 (v1.6 line 707-716)
# (id, name, min_age, max_age, gender, hilist_prefix)
# gender: 'all', 'F', 'age_gender'(骨密度特殊), 'child'(视力)
M5_ITEMS = [
    ('M5-01', '年度体检',       0, 999, 'all',        '001105'),
    ('M5-03', '空腹血糖/糖化', 40, 999, 'all',        '002503020'),
    ('M5-04', '血脂筛查',      40, 999, 'all',        '002503030'),
    ('M5-05', '宫颈癌筛查',    35,  64, 'F',          '002707'),
    ('M5-06', '粪便隐血',      50, 999, 'all',        '002501030'),
    ('M5-07', '结肠镜',        50, 999, 'all',        '003109'),
    ('M5-09', '骨密度',         0, 999, 'age_gender', '002302'),
    ('M5-10', '视力筛查',       6,  17, 'all',        '003103000010000'),
]

# 强制服药病种 (v1.6 line 470-471)
MANDATORY_MED = {'M03904', 'M01633', 'M04601', 'M04100', 'M05300'}


def m5_applicable(item_id, age, gender):
    """判断M5项目是否适用 (v1.6 line 707-716)"""
    for sid, name, min_a, max_a, gen, _ in M5_ITEMS:
        if sid != item_id:
            continue
        # 骨密度特殊规则: ≥65F / ≥70M (v1.6 line 715)
        if sid == 'M5-09':
            return (gender == 'F' and age >= 65) or (gender == 'M' and age >= 70)
        # 视力: 6-17岁儿童 (v1.6 line 716-717)
        if sid == 'M5-10':
            return 6 <= age <= 17
        # 性别
        if gen == 'F' and gender != 'F':
            return False
        # 年龄
        return min_a <= age <= max_a
    return False


def hilist_overlaps(prefix_a, prefix_b):
    """两个hilist_code前缀是否重叠 (一个是另一个的前缀)"""
    return prefix_a.startswith(prefix_b) or prefix_b.startswith(prefix_a)


def calc_h(persona):
    """计算单个人物的H分, 返回 (h_score, detail_dict)"""
    p = persona
    details = {}

    # ── M1: 疾病复杂度基线 (满分20, v1.6 line 169-270) ──
    if p['age'] < 18:
        idx_total = sum(p.get('pci_items', {}).values())
        m1 = max(0, 20 - idx_total * 2.5)
        details['M1'] = f"PCI={idx_total}, 20-{idx_total}×2.5={20-idx_total*2.5} → {m1:.2f}"
    else:
        cci_total = sum(p.get('cci_items', {}).values())
        disab = 1.3 if p['insutype'] == '410' else 1.0  # line 177-178
        raw = 20 - cci_total * 2.5 * disab
        m1 = max(0, raw)
        details['M1'] = f"CCI={cci_total}, 失能={disab}, 20-{cci_total}×2.5×{disab}={raw:.2f} → {m1:.2f}"

    # ── M2: 近期状态稳定 (满分15, v1.6 line 274-345) ──
    ev = p.get('m2_events', {})
    annual = 10*ev.get('rescue_12m',0) + 6*ev.get('inpt_12m',0) + 2*ev.get('er_12m',0)
    recent = 0.3 * (10*ev.get('rescue_6m',0) + 6*ev.get('inpt_6m',0) + 2*ev.get('er_6m',0))
    repeat = 4*ev.get('inpt_30d',0) + 2*ev.get('er_30d',0)
    raw_m2 = 15 - annual - recent - repeat
    m2 = max(0, raw_m2)
    details['M2'] = f"全年扣{annual}, 近期扣{recent:.1f}, 反复扣{repeat} → 15-{annual}-{recent:.1f}-{repeat}={raw_m2:.1f} → {m2:.1f}"

    # ── M3: 用药依从PDC (满分25, v1.6 line 349-534) ──
    m3 = None  # None = 缺失
    m3_diseases = p.get('m3_diseases', [])
    if m3_diseases:
        w_sum = 0
        w_denom = 0
        m3_parts = []
        for d in m3_diseases:
            is_mand = d['m_code'] in MANDATORY_MED
            refills = d['refill_count']
            supply = d['supply_days']
            sufficient = refills >= 2 and supply >= 91  # line 461-463

            if is_mand and not sufficient:
                # 强制服药类, 数据不足 → PDC=0 (line 476-478)
                pdc_eff = 0.0
                note = f"强制服药,取药{refills}次/供药{supply}天<阈值 → PDC=0"
            elif not is_mand and not sufficient:
                # 非强制, 不足 → 缺失, 不进加权 (line 479)
                m3_parts.append(f"  {d['name']}({d['m_code']}): 非强制,数据不足 → 缺失(跳过)")
                continue
            else:
                pdc_eff = d['pdc']
                note = f"PDC={pdc_eff:.3f}"

            w_sum += pdc_eff * d['cci_w']
            w_denom += d['cci_w']
            m3_parts.append(f"  {d['name']}({d['m_code']}): {note}, CCI权重={d['cci_w']}")

        if w_denom > 0:
            pdc_combined = w_sum / w_denom
            m3 = round(pdc_combined * 25, 2)
            details['M3'] = f"PDC_综合={w_sum:.4f}/{w_denom:.1f}={pdc_combined:.4f} × 25 = {m3:.2f}\n" + "\n".join(m3_parts)
        else:
            details['M3'] = "全部缺失\n" + "\n".join(m3_parts)
    else:
        details['M3'] = "不适用(非慢病管理)"

    # ── M4: 检查检验依从 (满分25, v1.6 line 554-681) ──
    m4 = None
    m4_completed_hilist = set()  # 用于M5排除
    m4_paths = p.get('m4_paths', [])
    if m4_paths:
        w_sum = 0
        w_denom = 0
        m4_parts = []
        for path in m4_paths:
            code = path['path_code']
            level = path['level']
            cci_w = path['cci_w']
            checks_done = path['checks_done']
            requirements = M4_PATHS.get(code, {}).get(level, {})

            total_items = len(requirements)
            completed = 0
            item_details = []
            for check_name, req_count in requirements.items():
                actual = checks_done.get(check_name, 0)
                met = actual >= req_count
                symbol = '✅' if met else '❌'
                item_details.append(f"    {check_name}: {actual}/{req_count}次 {symbol}")
                if met:
                    completed += 1
                    if check_name in CHECK_HILIST:
                        m4_completed_hilist.add(CHECK_HILIST[check_name])

            rate = completed / total_items if total_items > 0 else 0
            w_sum += rate * cci_w
            w_denom += cci_w
            m4_parts.append(f"  {code} {level}: {completed}/{total_items}={rate:.4f} × CCI={cci_w}")
            m4_parts.extend(item_details)

        if w_denom > 0:
            m4_rate = w_sum / w_denom
            m4 = round(m4_rate * 25, 2)
            details['M4'] = f"加权率={w_sum:.4f}/{w_denom:.1f}={m4_rate:.4f} × 25 = {m4:.2f}\n" + "\n".join(m4_parts)
        else:
            details['M4'] = "无有效路径\n" + "\n".join(m4_parts)
        details['M4_hilist'] = m4_completed_hilist
    else:
        details['M4'] = "不适用(非慢病管理或无路径)"

    # ── M5: 预防筛查 (满分15, v1.6 line 684-717) ──
    m5 = None
    age, gender = p['age'], p['gender']
    is_child = age < 18

    applicable = []
    m5_parts = []
    m5_done_set = set(p.get('m5_done', []))

    for sid, sname, _, _, _, hilist_pfx in M5_ITEMS:
        # 儿童只用 M5-01 + M5-10 (v1.6 line 131, §2.4)
        if is_child and sid not in ('M5-01', 'M5-10'):
            continue

        if not m5_applicable(sid, age, gender):
            m5_parts.append(f"  {sid} {sname}: 不适用(年龄/性别)")
            continue

        # M4/M5去重: M4已计分的hilist前缀与M5重叠 → 排除 (v1.6 line 690-693)
        excluded = False
        for m4_pfx in m4_completed_hilist:
            if hilist_overlaps(m4_pfx, hilist_pfx):
                excluded = True
                break
        if excluded:
            m5_parts.append(f"  {sid} {sname}: M4已覆盖({hilist_pfx}) → 排除")
            continue

        done = sid in m5_done_set
        symbol = '✅' if done else '❌'
        m5_parts.append(f"  {sid} {sname}: {symbol}")
        applicable.append(done)

    if applicable:
        done_count = sum(applicable)
        total_count = len(applicable)
        m5 = round(done_count / total_count * 15, 2)
        details['M5'] = f"{done_count}/{total_count} × 15 = {m5:.2f}\n" + "\n".join(m5_parts)
    else:
        details['M5'] = "无适用项目\n" + "\n".join(m5_parts)

    # ── H 分合成 (v1.6 line 31-38, 应评维度折算法) ──
    modules = [('M1', m1, 20), ('M2', m2, 15), ('M3', m3, 25), ('M4', m4, 25), ('M5', m5, 15)]
    actual_sum = 0
    max_sum = 0
    synth_parts = []
    for name, score, maxs in modules:
        if score is not None:
            actual_sum += score
            max_sum += maxs
            synth_parts.append(f"  {name}: {score:.2f}/{maxs}")
        else:
            synth_parts.append(f"  {name}: 缺失")

    h_score = round(actual_sum / max_sum * 100, 1) if max_sum > 0 else 0
    details['合成'] = f"H = {actual_sum:.2f}/{max_sum} × 100 = {h_score}\n" + "\n".join(synth_parts)

    return h_score, details


# ============================================================
# 10 个人物画像定义
# ============================================================

PERSONAS = [
    # ── 1. 陈女士 38F 健康人群 ──
    {
        'name': '陈女士', 'age': 38, 'gender': 'F', 'insutype': '310',
        'track': '健康人群',
        'cci_items': {},  # CCI=0
        'm2_events': {},
        # M3, M4: 不适用(健康人群)
        'm5_done': ['M5-01', 'M5-05'],  # 体检✅, 宫颈✅(35-64F, 38→适用)
    },

    # ── 2. 周大爷 62M HTN管理优秀 L1 ──
    {
        'name': '周大爷', 'age': 62, 'gender': 'M', 'insutype': '310',
        'track': '慢病管理',
        'cci_items': {'HTN_LOW': 0.5},  # CCI=0.5
        'm2_events': {},
        'm3_diseases': [
            {'m_code': 'M03904', 'name': '高血压', 'cci_w': 0.5,
             'pdc': 0.90, 'refill_count': 4, 'supply_days': 360},
        ],
        'm4_paths': [
            {'path_code': 'HTN', 'level': 'L1', 'cci_w': 0.5,
             'checks_done': {'肾功能': 1, '血脂': 1, '心电图': 1}},
        ],
        'm5_done': ['M5-01', 'M5-03', 'M5-06'],  # 体检✅, 血糖✅, 粪便隐血✅
    },

    # ── 3. 吴阿姨 58F DM管理一般 L1 ──
    {
        'name': '吴阿姨', 'age': 58, 'gender': 'F', 'insutype': '390',
        'track': '慢病管理',
        'cci_items': {'DM_NO_COMP': 1},  # CCI=1
        'm2_events': {},
        'm3_diseases': [
            {'m_code': 'M01633', 'name': '糖尿病', 'cci_w': 1,
             'pdc': 0.548, 'refill_count': 3, 'supply_days': 200},
        ],
        'm4_paths': [
            {'path_code': 'DM', 'level': 'L1', 'cci_w': 1,
             'checks_done': {'HbA1c': 1, '肾功能': 1, '眼底': 0}},
             # HbA1c只查1次(需≥2), 肾功能✅, 眼底❌
        ],
        'm5_done': ['M5-01', 'M5-03'],
        # 体检✅; HbA1c做了1次→hilist 002503020030匹配M5-03的002503020→但HbA1c在M4未达标
        # → M4未计分 → M5-03不被排除 → HbA1c测试本身匹配M5-03 → M5-03 ✅
    },

    # ── 4. 赵师傅 55M CHD管理差 L1 ──
    {
        'name': '赵师傅', 'age': 55, 'gender': 'M', 'insutype': '310',
        'track': '慢病管理',
        'cci_items': {'CHD': 1},  # CCI=1
        'm2_events': {'er_12m': 1, 'er_6m': 1},  # 1次急诊(近半年)
        'm3_diseases': [
            {'m_code': 'M04601', 'name': '冠心病', 'cci_w': 1,
             'pdc': 0, 'refill_count': 1, 'supply_days': 90},
             # 强制服药类, 取药1次<2 → M3=0
        ],
        'm4_paths': [
            {'path_code': 'CHD', 'level': 'L1', 'cci_w': 1,
             'checks_done': {'血脂': 1, '肝功能': 0, '心电图': 0}},
        ],
        'm5_done': [],  # 什么都没做
    },

    # ── 5. 李大爷 72M CVD+偏瘫+HTN L3 ──
    # CCI: 脑血管病1 + 偏瘫2 + 高血压0.5 = 3.5
    # (v1.6 line 186: 互斥规则只对M码相同的重叠行, CVD和偏瘫ICD不同→各自计入)
    {
        'name': '李大爷', 'age': 72, 'gender': 'M', 'insutype': '310',
        'track': '慢病管理',
        'cci_items': {'HEMIPLEGIA': 2, 'HTN_LOW': 0.5},  # CCI=2.5 (偏瘫G81与脑血管病I60-69同类互斥,取max=2)
        'm2_events': {'inpt_12m': 1, 'inpt_6m': 1},  # 1次住院(非Z51,近半年)
        'm3_diseases': [
            {'m_code': 'M03904', 'name': '高血压', 'cci_w': 0.5,
             'pdc': 0.85, 'refill_count': 4, 'supply_days': 350},
            {'m_code': 'M04803', 'name': '脑血管病', 'cci_w': 2,
             'pdc': 0.80, 'refill_count': 4, 'supply_days': 300},
             # 脑血管病非强制服药类, cci_w=2(偏瘫G81与CVD互斥后合并权重)
        ],
        'm4_paths': [
            # L3患者: 所有路径按L3评 (v1.6 line 568-570)
            {'path_code': 'CVD', 'level': 'L3', 'cci_w': 2,  # 偏瘫+CVD互斥后合并权重=2
             'checks_done': {'血脂': 2, '颈动脉超声': 1, '心电图': 1, '同型半胱氨酸': 0}},
            {'path_code': 'HTN', 'level': 'L3', 'cci_w': 0.5,
             'checks_done': {'肾功能': 1, '血脂': 1, '心电图': 1, '尿微量白蛋白': 0,
                             '空腹血糖': 1, '同型半胱氨酸': 0, '颈动脉超声': 1}},  # 空腹血糖✅(原文"血糖查了")
        ],
        'm5_done': ['M5-01', 'M5-03'],  # 体检✅, 血糖✅
    },

    # ── 6. 孙阿姨 65F DM伴并发症+HTN L2 管理好 ──
    # CCI: DM_WITH_COMP=2 + HTN_LOW=0.5 = 2.5
    # L2: 糖尿病伴并发症 → L2 (line 567)
    {
        'name': '孙阿姨', 'age': 65, 'gender': 'F', 'insutype': '310',
        'track': '慢病管理',
        'cci_items': {'DM_WITH_COMP': 2, 'HTN_LOW': 0.5},
        'm2_events': {},
        'm3_diseases': [
            {'m_code': 'M01633', 'name': '糖尿病', 'cci_w': 2,
             'pdc': 0.92, 'refill_count': 4, 'supply_days': 350},
            {'m_code': 'M03904', 'name': '高血压', 'cci_w': 0.5,
             'pdc': 0.95, 'refill_count': 4, 'supply_days': 360},
        ],
        'm4_paths': [
            {'path_code': 'DM', 'level': 'L2', 'cci_w': 2,
             'checks_done': {'HbA1c': 3, '肾功能': 1, '眼底': 1, '血脂': 1, '心电图': 1}},
            {'path_code': 'HTN', 'level': 'L2', 'cci_w': 0.5,
             'checks_done': {'肾功能': 1, '血脂': 1, '心电图': 1, '尿微量白蛋白': 1, '空腹血糖': 1}},
        ],
        'm5_done': ['M5-01', 'M5-09'],
        # 体检✅, 骨密度✅(≥65F)
        # 宫颈(M5-05): 65岁>64 → 不适用! (v1.6 line 712: 35-64岁)
        # 血糖(M5-03): M4完成了HbA1c+HTN空腹血糖 → hilist重叠 → M5排除
        # 血脂(M5-04): M4完成了血脂 → M5排除
        # 粪便隐血❌, 结肠镜❌
    },

    # ── 7. 郑大叔 68M COPD+CHD L2 管理差 ──
    # CCI: COPD=1(≥2次主诊断) + CHD=1 = 2
    # L2: 备案≥2种 (line 567)
    {
        'name': '郑大叔', 'age': 68, 'gender': 'M', 'insutype': '390',
        'track': '慢病管理',
        'cci_items': {'COPD': 1, 'CHD': 1},
        'm2_events': {'inpt_12m': 2, 'er_12m': 1, 'inpt_6m': 1, 'er_6m': 1},
        'm3_diseases': [
            {'m_code': 'M05300', 'name': '慢阻肺', 'cci_w': 1,
             'pdc': 0, 'refill_count': 2, 'supply_days': 60},
             # 强制服药类, 2次取药但供药60天<91 → M3=0
            {'m_code': 'M04601', 'name': '冠心病', 'cci_w': 1,
             'pdc': 0.493, 'refill_count': 2, 'supply_days': 180},
        ],
        'm4_paths': [
            {'path_code': 'COPD', 'level': 'L2', 'cci_w': 1,
             'checks_done': {'肺功能': 0, '血气分析': 0}},
            {'path_code': 'CHD', 'level': 'L2', 'cci_w': 1,
             'checks_done': {'血脂': 1, '肝功能': 0, '心电图': 1, '血常规': 0, '心超': 0}},
        ],
        'm5_done': [],  # 什么都没做
    },

    # ── 8. 王先生 50M HTN零取药 L1 ──
    {
        'name': '王先生', 'age': 50, 'gender': 'M', 'insutype': '310',
        'track': '慢病管理',
        'cci_items': {'HTN_LOW': 0.5},
        'm2_events': {},
        'm3_diseases': [
            {'m_code': 'M03904', 'name': '高血压', 'cci_w': 0.5,
             'pdc': 0, 'refill_count': 0, 'supply_days': 0},
             # 强制服药类, 完全无取药 → M3=0 (line 478)
        ],
        'm4_paths': [
            {'path_code': 'HTN', 'level': 'L1', 'cci_w': 0.5,
             'checks_done': {'肾功能': 1, '血脂': 0, '心电图': 0}},
        ],
        'm5_done': [],  # 什么都没做
    },

    # ── 9. 小明 10M 哮喘(风险人群,儿童) ──
    {
        'name': '小明', 'age': 10, 'gender': 'M', 'insutype': '390',
        'track': '风险人群(儿童)',
        'pci_items': {'ASTHMA': 1},  # PCI=1 (哮喘≥2次主诊断)
        'm2_events': {'er_12m': 1, 'er_6m': 1},
        # M3: 不适用(风险人群,非慢病管理)
        # M4: 不适用(风险人群)
        'm5_done': ['M5-01', 'M5-10'],  # 体检✅, 视力✅(≥6岁儿童)
    },

    # ── 10. 钱奶奶 78F 长护险 CVD+DM伴并发症+失能 L3 ──
    # CCI: CVD=1 + DM_WITH_COMP=2 = 3, × 失能系数1.3 (line 177-178)
    # L3: CCI≥3 (line 568)
    {
        'name': '钱奶奶', 'age': 78, 'gender': 'F', 'insutype': '410',
        'track': '长护险照护人群',
        'cci_items': {'CVD': 1, 'DM_WITH_COMP': 2},  # CCI=3
        'm2_events': {'inpt_12m': 2, 'er_12m': 1, 'inpt_6m': 1, 'er_6m': 1},
        'm3_diseases': [
            {'m_code': 'M01633', 'name': '糖尿病', 'cci_w': 2,
             'pdc': 0.70, 'refill_count': 4, 'supply_days': 280},
            {'m_code': 'M04803', 'name': '脑血管病', 'cci_w': 1,
             'pdc': 0.55, 'refill_count': 3, 'supply_days': 160},
             # 脑血管病非强制, 但数据充足(3次≥2, 160天≥91)
        ],
        'm4_paths': [
            {'path_code': 'DM', 'level': 'L3', 'cci_w': 2,
             'checks_done': {'HbA1c': 2, '肾功能': 1, '眼底': 0, '血脂': 0, '心电图': 0, '颈动脉超声': 0}},
            {'path_code': 'CVD', 'level': 'L3', 'cci_w': 1,
             'checks_done': {'血脂': 0, '颈动脉超声': 1, '心电图': 0, '同型半胱氨酸': 0}},
        ],
        'm5_done': [],  # 什么都没做
    },
]


# ============================================================
# 运行
# ============================================================
if __name__ == '__main__':
    results = []
    for p in PERSONAS:
        h_score, details = calc_h(p)
        print(f"\n{'='*65}")
        print(f"#{len(results)+1} {p['name']} | {p['age']}岁{p['gender']} | {p['track']} | 险种{p['insutype']}")
        print(f"{'='*65}")
        for key in ['M1', 'M2', 'M3', 'M4', 'M5', '合成']:
            if key in details:
                print(f"\n[{key}]")
                print(details[key])
        results.append((p['name'], p['age'], p['gender'], p['track'], h_score))
        print()

    print("\n" + "="*65)
    print("H 分汇总")
    print("="*65)
    print(f"{'#':<3} {'姓名':<8} {'年龄':<5} {'性别':<4} {'赛道':<14} {'H分':<6}")
    print("-"*50)
    for i, (name, age, gender, track, h) in enumerate(results, 1):
        print(f"{i:<3} {name:<8} {age:<5} {gender:<4} {track:<14} {h}")
