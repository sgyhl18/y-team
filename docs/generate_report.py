#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
生成上海市市长汇报文档：
HGI 健康档案平台 — 三医联动·商保赋能·数字健康新生态
"""

from docx import Document
from docx.shared import Pt, Cm, RGBColor, Inches
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_ALIGN_VERTICAL, WD_TABLE_ALIGNMENT
from docx.oxml.ns import qn
from docx.oxml import OxmlElement
import copy

doc = Document()

# ── 页面设置 ───────────────────────────────────────────────────────────────────
section = doc.sections[0]
section.page_width  = Cm(21)
section.page_height = Cm(29.7)
section.left_margin   = Cm(3.0)
section.right_margin  = Cm(2.5)
section.top_margin    = Cm(2.5)
section.bottom_margin = Cm(2.5)

# ── 颜色常量 ──────────────────────────────────────────────────────────────────
DEEP_BLUE   = RGBColor(0x1A, 0x3A, 0x6B)   # 深政务蓝
MID_BLUE    = RGBColor(0x1E, 0x6B, 0xB8)   # 中蓝
ACCENT_BLUE = RGBColor(0x2D, 0x8C, 0xFF)   # 亮蓝
DEEP_TEAL   = RGBColor(0x0D, 0x6E, 0x6E)   # 深青
GREEN       = RGBColor(0x16, 0x72, 0x3A)   # 深绿
ORANGE      = RGBColor(0xC4, 0x52, 0x0A)   # 橙
GRAY        = RGBColor(0x55, 0x55, 0x55)
LIGHT_GRAY  = RGBColor(0x88, 0x88, 0x88)
WHITE       = RGBColor(0xFF, 0xFF, 0xFF)
BLACK       = RGBColor(0x1A, 0x1A, 0x1A)

def set_cell_bg(cell, hex_color: str):
    """设置表格单元格背景色"""
    tc   = cell._tc
    tcPr = tc.get_or_add_tcPr()
    shd  = OxmlElement('w:shd')
    shd.set(qn('w:val'),   'clear')
    shd.set(qn('w:color'), 'auto')
    shd.set(qn('w:fill'),  hex_color)
    tcPr.append(shd)

def set_cell_border(cell, top=None, bottom=None, left=None, right=None):
    tc   = cell._tc
    tcPr = tc.get_or_add_tcPr()
    tcBorders = OxmlElement('w:tcBorders')
    for side, color in [('top', top), ('bottom', bottom), ('left', left), ('right', right)]:
        if color:
            el = OxmlElement(f'w:{side}')
            el.set(qn('w:val'),   'single')
            el.set(qn('w:sz'),    '12')
            el.set(qn('w:space'), '0')
            el.set(qn('w:color'), color)
            tcBorders.append(el)
    tcPr.append(tcBorders)

def no_border_table(table):
    """去掉表格所有边框"""
    tbl  = table._tbl
    tblPr= tbl.tblPr
    tblBorders = OxmlElement('w:tblBorders')
    for side in ('top','left','bottom','right','insideH','insideV'):
        el = OxmlElement(f'w:{side}')
        el.set(qn('w:val'),   'none')
        el.set(qn('w:sz'),    '0')
        el.set(qn('w:space'), '0')
        el.set(qn('w:color'), 'auto')
        tblBorders.append(el)
    tblPr.append(tblBorders)

def para(text='', bold=False, italic=False, size=11, color=BLACK,
         align=WD_ALIGN_PARAGRAPH.LEFT, space_before=0, space_after=6,
         indent=0, line_spacing=None):
    p = doc.add_paragraph()
    p.alignment = align
    pf = p.paragraph_format
    pf.space_before = Pt(space_before)
    pf.space_after  = Pt(space_after)
    if indent:
        pf.left_indent = Cm(indent)
    if line_spacing:
        pf.line_spacing = Pt(line_spacing)
    if text:
        run = p.add_run(text)
        run.bold   = bold
        run.italic = italic
        run.font.size  = Pt(size)
        run.font.color.rgb = color
    return p

def heading1(text, prefix=''):
    """一级标题 — 带色块左边框效果用表格模拟"""
    table = doc.add_table(rows=1, cols=2)
    no_border_table(table)
    table.columns[0].width = Cm(0.4)
    table.columns[1].width = Cm(14.1)
    c0, c1 = table.cell(0,0), table.cell(0,1)
    set_cell_bg(c0, '1A3A6B')
    c0.width = Cm(0.4)
    # 右单元格
    p_in = c1.paragraphs[0]
    p_in.paragraph_format.space_before = Pt(2)
    p_in.paragraph_format.space_after  = Pt(2)
    p_in.paragraph_format.left_indent  = Cm(0.3)
    run = p_in.add_run(('  ' + prefix + '  ' if prefix else '  ') + text)
    run.bold = True
    run.font.size  = Pt(14)
    run.font.color.rgb = DEEP_BLUE
    # 底部空行
    doc.add_paragraph().paragraph_format.space_after = Pt(4)
    return table

def heading2(text):
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(10)
    p.paragraph_format.space_after  = Pt(4)
    run = p.add_run('▍ ' + text)
    run.bold = True
    run.font.size  = Pt(12)
    run.font.color.rgb = MID_BLUE
    return p

def heading3(text):
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(6)
    p.paragraph_format.space_after  = Pt(3)
    run = p.add_run('● ' + text)
    run.bold = True
    run.font.size  = Pt(11)
    run.font.color.rgb = DEEP_TEAL
    return p

def bullet(text, level=1, color=BLACK):
    symbol = '•' if level == 1 else '–'
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(1)
    p.paragraph_format.space_after  = Pt(1)
    p.paragraph_format.left_indent  = Cm(level * 0.6)
    run = p.add_run(f'{symbol}  {text}')
    run.font.size  = Pt(10.5)
    run.font.color.rgb = color
    return p

def bullet_bold(label, text, label_color=DEEP_BLUE):
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(1)
    p.paragraph_format.space_after  = Pt(2)
    p.paragraph_format.left_indent  = Cm(0.6)
    r1 = p.add_run('•  ' + label + '：')
    r1.bold = True
    r1.font.size = Pt(10.5)
    r1.font.color.rgb = label_color
    r2 = p.add_run(text)
    r2.font.size = Pt(10.5)
    r2.font.color.rgb = BLACK
    return p

def body(text, indent=0, size=10.5):
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(1)
    p.paragraph_format.space_after  = Pt(3)
    if indent:
        p.paragraph_format.left_indent = Cm(indent)
    run = p.add_run(text)
    run.font.size  = Pt(size)
    run.font.color.rgb = BLACK
    return p

def divider():
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(2)
    p.paragraph_format.space_after  = Pt(2)
    run = p.add_run('─' * 66)
    run.font.size  = Pt(8)
    run.font.color.rgb = RGBColor(0xCC, 0xCC, 0xCC)
    return p

def highlight_box(title, lines, bg_hex='EEF4FF', title_color=DEEP_BLUE, border_hex='1A3A6B'):
    """带背景色的高亮信息框（用表格模拟）"""
    table = doc.add_table(rows=1, cols=1)
    no_border_table(table)
    cell = table.cell(0, 0)
    set_cell_bg(cell, bg_hex)
    set_cell_border(cell, top=border_hex, bottom=border_hex, left=border_hex, right=border_hex)
    cell.width = Cm(14.5)

    if title:
        p_title = cell.add_paragraph()
        p_title.paragraph_format.space_before = Pt(4)
        p_title.paragraph_format.space_after  = Pt(3)
        p_title.paragraph_format.left_indent  = Cm(0.3)
        rt = p_title.add_run('◆  ' + title)
        rt.bold = True
        rt.font.size = Pt(11)
        rt.font.color.rgb = title_color

    for line in lines:
        pl = cell.add_paragraph()
        pl.paragraph_format.left_indent  = Cm(0.5)
        pl.paragraph_format.space_before = Pt(1)
        pl.paragraph_format.space_after  = Pt(2)
        rl = pl.add_run(line)
        rl.font.size = Pt(10.5)
        rl.font.color.rgb = BLACK

    # bottom padding
    pb = cell.add_paragraph()
    pb.paragraph_format.space_after = Pt(4)

    doc.add_paragraph().paragraph_format.space_after = Pt(4)
    return table

def value_card_table(cards):
    """
    cards: list of (icon, title, color_hex, bullets_list)
    渲染为两列卡片表格
    """
    rows_needed = (len(cards) + 1) // 2
    table = doc.add_table(rows=rows_needed, cols=2)
    no_border_table(table)
    table.alignment = WD_TABLE_ALIGNMENT.CENTER

    idx = 0
    for r in range(rows_needed):
        for c in range(2):
            if idx >= len(cards):
                break
            icon, title, color_hex, bullets_list = cards[idx]
            cell = table.cell(r, c)
            cell.width = Cm(7.0)
            set_cell_bg(cell, color_hex)
            set_cell_border(cell,
                top=color_hex[:6] if len(color_hex)==6 else color_hex,
                bottom=color_hex[:6] if len(color_hex)==6 else color_hex,
                left=color_hex[:6] if len(color_hex)==6 else color_hex,
                right=color_hex[:6] if len(color_hex)==6 else color_hex)

            # Title
            pt = cell.add_paragraph()
            pt.paragraph_format.space_before = Pt(6)
            pt.paragraph_format.space_after  = Pt(4)
            pt.paragraph_format.left_indent  = Cm(0.4)
            rt = pt.add_run(f'{icon}  {title}')
            rt.bold = True
            rt.font.size = Pt(11)
            rt.font.color.rgb = DEEP_BLUE

            for b in bullets_list:
                pb = cell.add_paragraph()
                pb.paragraph_format.left_indent  = Cm(0.5)
                pb.paragraph_format.space_before = Pt(1)
                pb.paragraph_format.space_after  = Pt(2)
                rb = pb.add_run('• ' + b)
                rb.font.size = Pt(10)
                rb.font.color.rgb = GRAY

            # padding
            pp = cell.add_paragraph()
            pp.paragraph_format.space_after = Pt(6)
            idx += 1

    doc.add_paragraph().paragraph_format.space_after = Pt(6)
    return table

def page_break():
    doc.add_page_break()

# ═════════════════════════════════════════════════════════════════════════════
#  封面
# ═════════════════════════════════════════════════════════════════════════════

# 顶部装饰色块（用表格模拟宽色带）
cover_top = doc.add_table(rows=1, cols=1)
no_border_table(cover_top)
ct_cell = cover_top.cell(0, 0)
set_cell_bg(ct_cell, '1A3A6B')
ct_p = ct_cell.paragraphs[0]
ct_p.paragraph_format.space_before = Pt(14)
ct_p.paragraph_format.space_after  = Pt(14)
ct_run = ct_p.add_run('　')
ct_run.font.size = Pt(2)

doc.add_paragraph().paragraph_format.space_after = Pt(20)

# 主标题
t1 = para('HGI 健康档案平台', bold=True, size=26, color=DEEP_BLUE,
          align=WD_ALIGN_PARAGRAPH.CENTER, space_before=0, space_after=4)

t2 = para('三医联动 · 商保赋能 · 数字健康新生态', bold=True, size=16, color=MID_BLUE,
          align=WD_ALIGN_PARAGRAPH.CENTER, space_before=0, space_after=8)

t3 = para('助力上海"十五五"健康战略 · 服务市民全生命周期健康管理',
          bold=False, size=12, color=GRAY,
          align=WD_ALIGN_PARAGRAPH.CENTER, space_before=0, space_after=30)

divider()

# 汇报信息表
info_table = doc.add_table(rows=4, cols=2)
no_border_table(info_table)
info_table.alignment = WD_TABLE_ALIGNMENT.CENTER

info_data = [
    ('汇报单位', 'HGI 健康档案（上海）科技有限公司'),
    ('汇报对象', '上海市人民政府'),
    ('汇报时间', '2026年3月'),
    ('文件级别', '内部汇报材料'),
]
for i, (k, v) in enumerate(info_data):
    c0, c1 = info_table.cell(i, 0), info_table.cell(i, 1)
    p0 = c0.paragraphs[0]
    p0.paragraph_format.space_before = Pt(3)
    p0.paragraph_format.space_after  = Pt(3)
    r0 = p0.add_run(k)
    r0.bold = True
    r0.font.size = Pt(11)
    r0.font.color.rgb = DEEP_BLUE

    p1 = c1.paragraphs[0]
    p1.paragraph_format.space_before = Pt(3)
    p1.paragraph_format.space_after  = Pt(3)
    r1 = p1.add_run(v)
    r1.font.size = Pt(11)
    r1.font.color.rgb = BLACK

doc.add_paragraph().paragraph_format.space_after = Pt(30)

# 底部色条
cover_bot = doc.add_table(rows=1, cols=3)
no_border_table(cover_bot)
for hex_c in ['1A3A6B', '1E6BB8', '2D8CFF']:
    cell = cover_bot.cell(0, ['1A3A6B','1E6BB8','2D8CFF'].index(hex_c))
    set_cell_bg(cell, hex_c)
    pp = cell.paragraphs[0]
    pp.paragraph_format.space_before = Pt(5)
    pp.paragraph_format.space_after  = Pt(5)

page_break()

# ═════════════════════════════════════════════════════════════════════════════
#  目录（简版）
# ═════════════════════════════════════════════════════════════════════════════

para('目　　录', bold=True, size=16, color=DEEP_BLUE,
     align=WD_ALIGN_PARAGRAPH.CENTER, space_before=0, space_after=16)

toc_items = [
    ('一', '战略背景与政策依据 — 十五五规划健康目标解读'),
    ('二', '三医联动与商保协同的逻辑框架'),
    ('三', 'HGI 平台系统概述与核心能力'),
    ('四', '四维价值体系详述'),
    ('　　4.1', '对参保人：全生命周期健康管理与精准保障'),
    ('　　4.2', '对家庭医生与强基层：数字化赋能与绩效提升'),
    ('　　4.3', '对医保基金与长护基金：精细化管理与合规控费'),
    ('　　4.4', '对产业发展：商保、医药、健康服务生态共建'),
    ('五', '数据基础设施与安全合规'),
    ('六', '实施路径与推进建议'),
    ('七', '结语与愿景'),
]
for num, title in toc_items:
    p_toc = doc.add_paragraph()
    p_toc.paragraph_format.space_before = Pt(3)
    p_toc.paragraph_format.space_after  = Pt(3)
    p_toc.paragraph_format.left_indent  = Cm(0.5 if '4.' not in num else 1.5)
    r_num = p_toc.add_run(num + '、')
    r_num.bold = True
    r_num.font.size = Pt(11)
    r_num.font.color.rgb = MID_BLUE
    r_txt = p_toc.add_run(title)
    r_txt.font.size = Pt(11)
    r_txt.font.color.rgb = BLACK

page_break()

# ═════════════════════════════════════════════════════════════════════════════
#  一、战略背景与政策依据
# ═════════════════════════════════════════════════════════════════════════════

heading1('战略背景与政策依据 — 十五五规划健康目标解读', '一')

heading2('1.1  国家"十五五"健康战略部署')

body('党的二十大将"推进健康中国建设"列为重大战略任务，"十五五"规划（2026—2030年）进一步明确：')

bullets = [
    '到2030年，人均预期寿命达到79岁，主要健康指标居于中高收入国家前列；',
    '生物医药与健康产业成为国家战略性新兴产业，总规模突破10万亿元；',
    '基本医疗保险参保覆盖率稳定在95%以上，三级诊疗体系基本成熟；',
    '长期护理保险全国推开，失能失智老人护理保障实现基本覆盖；',
    '商业健康险与基本医保形成"基本+补充+个性化"的多层次保障格局。',
]
for b in bullets:
    bullet(b)

para()

heading2('1.2  上海"十五五"健康与产业双目标')

highlight_box(
    '上海核心量化目标',
    [
        '健康目标：人均预期寿命≥84岁（全国最高），孕产妇死亡率≤3/10万，儿童死亡率≤3‰；',
        '产业目标：生物医药产业规模突破1万亿元，健康服务业增加值占GDP比重超8%；',
        '数字化目标：全市居民电子健康档案建档率≥95%，家庭医生签约率≥75%；',
        '老龄化应对：全市60岁以上老人突破600万，长护险参保规模居全国首位；',
        '"一老一小"：婴幼儿照护体系建立，老年友好城市建设全面推进。',
    ],
    bg_hex='EEF4FF',
    border_hex='1A3A6B'
)

heading2('1.3  政策机遇与现实挑战')

body('上海在医保数字化、家庭医生服务、长护险试点等领域均处于全国领先位置，但同时面临以下深层矛盾：')

challenges = [
    ('数据孤岛问题', '医保云、卫健档案、商业保险数据相互割裂，无法形成居民完整健康画像；'),
    ('基层能力短板', '家庭医生签约数量庞大，但数字工具不足，主动健康管理能力薄弱；'),
    ('基金可持续压力', '医保基金支出年增速约8%，长护基金随失能人口增加面临中长期压力；'),
    ('商保协同缺位', '补充医疗险、惠民保等产品与基本医保尚未形成有效数据协同；'),
    ('产业数据红利未释放', '生物医药研发、健康服务个性化亟需真实世界数据支撑，当前数据流通壁垒明显。'),
]
for k, v in challenges:
    bullet_bold(k, v, label_color=ORANGE)

page_break()

# ═════════════════════════════════════════════════════════════════════════════
#  二、三医联动与商保协同的逻辑框架
# ═════════════════════════════════════════════════════════════════════════════

heading1('三医联动与商保协同的逻辑框架', '二')

heading2('2.1  三医联动的内涵与现状')

body('"三医联动"即医疗、医保、医药三个子系统的协同改革。在上海已有坚实基础：')
bullet_bold('医疗端', '市区两级医疗机构电子病历互联互通，DRG/DIP付费改革全面推进；')
bullet_bold('医保端', '个人医保云账户为核心，实时结算，电子凭证覆盖率全国居首；')
bullet_bold('医药端', '带量采购、阳光采购持续降低药品耗材价格，处方外流逐步落地。')

para()

heading2('2.2  商保协同的战略意义')

body('商业保险是多层次保障体系的"第三支柱"。沪惠保等惠民保产品已覆盖超千万上海市民，但当前商保与三医的协同停留在保单层面，缺乏：')
for item in ['基于真实就诊记录的精准理赔核实机制；',
             '基于健康数据的主动风险预测与干预能力；',
             '与家庭医生、健康任务体系联动的激励闭环。']:
    bullet(item)

para()

heading2('2.3  HGI 平台的连接器角色')

highlight_box(
    'HGI 平台连接逻辑',
    [
        '数据层：以个人医保云为主锚点，依法授权对接卫健档案、长护评估、家医签约数据，形成统一健康档案；',
        '服务层：面向参保人（患者端）、家庭医生（医生端）、照护师（照护端）提供三端联动应用；',
        '治理层：向医保基金、长护基金提供实时可信的绩效数据和风险预警；',
        '产业层：在隐私保护框架下，向商业保险公司、医药企业开放脱敏聚合数据与健康服务接口。',
    ],
    bg_hex='E8F5E9',
    title_color=GREEN,
    border_hex='167239'
)

page_break()

# ═════════════════════════════════════════════════════════════════════════════
#  三、HGI 平台系统概述与核心能力
# ═════════════════════════════════════════════════════════════════════════════

heading1('HGI 平台系统概述与核心能力', '三')

heading2('3.1  平台定位')

body('HGI 健康档案平台是一套以"个人全生命周期健康档案"为核心的数字健康管理系统，通过'
     '三端应用（参保人端 / 家庭医生端 / 照护师端）和一个管理中台（管理端），实现'
     '从居民健康记录、主动干预、服务派发到绩效评价的全链路数字化闭环。')

para()

heading2('3.2  四大核心模块')

modules = [
    ('【A】HGI 健康评分引擎',
     ['H 分（医疗消耗评分）：基于就诊记录、住院、用药量化个人医疗需求强度；',
      'P 分（医保保障评分）：评估现有医保保障覆盖充分性与潜在保障缺口；',
      'R 分（健康风险评分）：整合慢病、生活方式、家族史等维度预测健康风险；',
      '综合 HGI 分：三维度加权，形成动态个人健康画像，驱动后续服务推送。']),
    ('【B】三端联动应用',
     ['参保人端（微信小程序）：健康档案、任务打卡、保障查询、服务推荐、年度报告；',
      '家庭医生端（医生App）：工作台、签约居民健康看板、慢病随访、转诊协调；',
      '照护师端（照护App）：工单接派、GPS打卡签到、服务执行记录、质量留证；',
      '管理端（Web）：参保人管理、长护服务配置、医疗中心绩效、数据分析大屏。']),
    ('【C】专病管理与Care Gap引擎',
     ['覆盖高血压、糖尿病、冠心病、COPD、脑卒中、儿童保健等7类病种；',
      'Care Gap识别：对照标准临床路径，自动发现诊疗缺口，生成随访任务；',
      '里程碑激励：通过权益解锁机制（折扣/返现/增值服务），提升依从性；',
      '专病队列管理：为基金管理方提供结构化的病种绩效追踪。']),
    ('【D】长护险全链路管理',
     ['评估管理：电子化Barthel评分+AI辅助，生成标准化长护等级评定报告；',
      '派单系统：基于评估结果、服务包配置、照护师地理位置的智能派单；',
      '服务执行：照片/GPS/签名多维证据链，防止虚假服务记录；',
      '基金核算：服务记录与基金核算系统直连，实现"精准入账"。']),
]

for title, pts in modules:
    heading3(title)
    for pt in pts:
        bullet(pt, level=1)
    para()

heading2('3.3  数据架构')

body('平台采用"居民授权 + 联邦计算"的数据治理模式：')
bullet_bold('数据来源', '医保云（就诊记录/费用/长护）、卫健档案（门诊病历/体检/接种）、'
            '平台自采（行为数据/服务记录/问卷）三类来源；')
bullet_bold('数据安全', '国密算法存储，最小化数据采集原则，居民可随时查看授权清单并撤销；')
bullet_bold('对外接口', '向商保、医药开放脱敏聚合统计数据API，严格遵守《数据安全法》《个人信息保护法》。')

page_break()

# ═════════════════════════════════════════════════════════════════════════════
#  四、四维价值体系
# ═════════════════════════════════════════════════════════════════════════════

heading1('四维价值体系详述', '四')

# ── 4.1 参保人
heading2('4.1  对参保人：全生命周期健康管理与精准保障')

body('HGI 平台以"让每一位上海市民看得懂自己的健康状况、用得上个性化的保障服务"为核心'
     '目标，面向参保人提供以下价值：')

para()
heading3('（1）健康状况透明化')
bullet('通过 HGI 健康档案，居民可一站式查看历史就诊记录、用药情况、慢病管理进展、'
       '长护评估结果，打破数据零散分散的现状；')
bullet('健康评分（H/P/R/HGI）以可视化方式呈现，帮助居民理解自身健康风险等级；')
bullet('年度健康账单：量化全年医疗费用结构，展示医保统筹、个账、商保、自费各端支出，'
       '明确保障缺口，引导理性选险。')

heading3('（2）主动健康干预')
bullet('专病管理路径：高血压、糖尿病等慢病患者按照国家临床路径完成里程碑任务，'
       '每完成一个节点解锁对应权益（如复诊提醒→随访完成→处方管理→并发症筛查）；')
bullet('健康任务体系：覆盖运动打卡、血压/血糖监测、疫苗提醒、体检预约等，'
       '由家庭医生个性化配置，推动居民从"被动就医"向"主动健康"转变；')
bullet('智能提醒：Cancer Screening、慢病复查、长护评估到期等关键节点自动推送，'
       '减少因"忘记"导致的诊疗缺口。')

heading3('（3）个性化服务与保障推荐')
bullet('基于 HGI 分和健康画像，精准推荐适配的商业保险产品（沪惠保、沪银保、'
       '高端医疗险等），帮助居民在商保选择上"少走弯路"；')
bullet('服务推荐：当居民发生出院、报告异常等关键事件时，自动触发家庭医生随访、'
       '照护评估、专科转诊等服务链路；')
bullet('"一老一小"专属功能：老年人长护评估全程数字化，失能家属可实时查看服务进度；'
       '儿童端覆盖生长发育监测、儿科疫苗管理、学生体检档案。')

highlight_box(
    '参保人价值量化指标（目标）',
    [
        '慢病患者随访依从率：从当前约40%提升至70%以上；',
        '长护服务满意度：电子化服务留证使投诉率下降30%；',
        '个人年度医疗费用主动知晓率：从不足20%提升至80%+；',
        '适合商保却未参保比例：通过精准推荐降低20个百分点。',
    ],
    bg_hex='FFF8E1',
    title_color=ORANGE,
    border_hex='C4520A'
)

para()

# ── 4.2 家庭医生 / 强基层
heading2('4.2  对家庭医生与强基层：数字化赋能与绩效提升')

body('"强基层"是上海"十五五"卫健工作的核心战略。HGI 平台将家庭医生从'
     '"签约管理者"升级为"数字化主动健康管家"。')

heading3('（1）工作效率大幅提升')
bullet('智能工作台：家庭医生每日登录即见"需重点关注居民"列表，'
       '系统基于 Care Gap 引擎自动筛选评分下降、随访逾期、异常检验的优先级；')
bullet('随访数字化：电话随访、上门随访、图文随访一体化管理，'
       '自动生成随访记录，省去90%的手工填报时间；')
bullet('转诊协调：一键发起转诊申请，系统自动关联居民档案，专科医生接收到结构化转诊信息，'
       '实现"双向转诊"真正落地。')

heading3('（2）Care Gap 驱动的主动管理')
bullet('系统自动比对居民实际就诊行为与标准临床路径，识别出"应做未做"的诊疗缺口（Care Gap），'
       '形成家医待办任务；')
bullet('覆盖高血压用药核查、糖尿病 HbA1c 季度监测、COPD 肺功能年检、'
       '心脑血管并发症筛查等关键节点；')
bullet('家医行动率和 Care Gap 关闭率纳入绩效考核，与基层绩效工资挂钩，'
       '形成"数据驱动绩效"的闭环。')

heading3('（3）绩效可视化与KPI管理')
bullet('家庭医生端实时展示：签约居民总数、慢病管理达标率、随访完成率、转诊协同率、'
       '居民满意度五维绩效雷达图；')
bullet('机构管理端：按医生/团队/街道多维度比较绩效，识别优秀实践并横向推广；')
bullet('与卫健委考核系统对接，数据自动上报，减少基层考核负担。')

highlight_box(
    '强基层价值量化指标（目标）',
    [
        '家庭医生人均有效随访覆盖量：从400人提升至600+人/年；',
        '慢病规范管理率（高血压/糖尿病）：达到国家基本公卫服务65%的目标；',
        'Care Gap关闭率：首年≥50%，三年内达到75%；',
        '转诊协同满意度：居民与专科医生双端满意度≥85分（百分制）。',
    ],
    bg_hex='E8F5E9',
    title_color=GREEN,
    border_hex='167239'
)

para()

# ── 4.3 医保基金 / 长护基金
heading2('4.3  对医保基金与长护基金：精细化管理与合规控费')

body('医保基金和长护基金是公共财政的重要组成部分，其可持续性直接关系到城市治理能力。'
     'HGI 平台通过数字化手段为基金管理提供以下支撑：')

heading3('（1）医保基金精细化管理')
bullet('主动健康减少不必要就诊：通过专病管理路径和 Care Gap 干预，'
       '减少因慢病失控导致的急性住院（国际数据显示，规范管理可降低高血压急症住院率25%+）；')
bullet('DRG/DIP 绩效辅助分析：系统提供按病种、按机构的费用分布分析，'
       '为基金管理方识别异常费用提供数据支撑；')
bullet('处方合理性监测：通过药品目录管理和用药分析，'
       '协助发现重复用药、过度检查等问题，提高基金使用效率。')

heading3('（2）长护基金精准核算与防欺诈')
bullet('服务留证：照护师每次服务均采集照片（现场状态）、GPS（位置核实）、'
       '电子签名（居民确认），形成不可篡改的服务证据链；')
bullet('智能抽检：系统基于风险分级（蓝/黄/红）自动设定抽检比例（10%~30%），'
       '重点关注高风险服务工单，减少人工巡查成本；')
bullet('KPI 结算联动：照护机构的月度结算与 KPI 评分自动挂钩，'
       '"服务质量好→结算快→激励增"，形成正向飞轮；')
bullet('异常预警：当服务频率、服务时长、居民满意度出现统计异常时，'
       '系统自动推送风险预警给基金管理方。')

heading3('（3）风险预测与基金预算辅助')
bullet('基于历史数据和健康画像，预测未来12个月的高风险人群规模，'
       '为年度长护基金预算提供数据参考；')
bullet('长护风险分级（三色模型）：蓝色（低风险）→黄色（中风险）→红色（高风险），'
       '动态更新，辅助资源优先配置。')

highlight_box(
    '基金管理价值量化指标（目标）',
    [
        '长护基金欺诈/虚假服务投诉：通过留证体系下降40%；',
        '慢病相关急性住院率：规范管理3年后降低15-25%（参照国际同类研究）；',
        '长护基金人均年度核算误差：从人工核算的±8%压缩至±1%以内；',
        '基金管理年度人工成本：数字化后节省约30%。',
    ],
    bg_hex='EEF4FF',
    title_color=DEEP_BLUE,
    border_hex='1A3A6B'
)

para()

# ── 4.4 产业发展
heading2('4.4  对产业发展：商保、医药、健康服务生态共建')

body('HGI 平台不仅是服务平台，更是上海健康产业生态的"数字基础设施"。'
     '通过平台产生的健康数据流和服务流，对以下产业具有显著催化作用：')

heading3('（1）商业保险产业的精细化发展')
bullet('精准风险定价：保险公司在居民授权下，可获取HGI分等汇总健康指标，'
       '实现从"统计精算"向"个体风险定价"的升级，推动上海成为全国商业健康险产品创新中心；')
bullet('主动健康险新模式：基于健康任务完成情况的保费减免/权益奖励，'
       '创造"行为金融学"驱动的新险种，沪动保（运动健康险）、沪银保（慢病防治险）'
       '等创新产品已率先落地，未来可向全国复制；')
bullet('理赔自动化：就诊数据与理赔数据授权联通后，小额理赔可实现"秒赔"，'
       '降低运营成本，提升市民体验；')
bullet('商保市场扩容：精准推荐使"应保未保"人群得到触达，'
       '预计可使上海商保覆盖率提升5-8个百分点，对应新增保费规模约50-80亿元/年。')

heading3('（2）生物医药产业的数据赋能')
bullet('真实世界数据（RWD）支撑：在脱敏和合规框架下，平台汇聚的慢病管理数据、'
       '用药记录、Care Gap数据，可为本土药企的上市后研究（PMS）、药物经济学评价'
       '和适应症扩展提供高质量RWD，助力上海张江"一谷两园"生物医药企业降低研发成本；')
bullet('临床试验招募：专病队列数据可精准匹配符合入组标准的患者，'
       '将临床试验招募周期从平均18个月压缩至6个月；')
bullet('医疗AI训练数据：结构化的多模态健康数据是医疗AI企业最稀缺的训练资源，'
       '平台可在合规框架下成为上海市医疗AI产业的核心数据基础设施。')

heading3('（3）健康服务产业的生态构建')
bullet('长护服务供应链数字化：通过SOP模板、服务项目库、质量抽检体系，'
       '推动照护服务走向标准化、品牌化，助力上海居家养老服务产业提质升级；')
bullet('健康管理服务新需求：健康任务、专病管理等功能催生"健康管家""慢病教育""运动康复"'
       '等新型健康服务需求，为上海健康服务业创造增量市场；')
bullet('医药零售协同：处方外流与长期用药管理数据，可与药房连锁体系协同，'
       '推动上海医药零售向"慢病管理药房"转型。')

page_break()

# ═════════════════════════════════════════════════════════════════════════════
#  五、数据基础设施与安全合规
# ═════════════════════════════════════════════════════════════════════════════

heading1('数据基础设施与安全合规', '五')

body('数据安全和居民隐私保护是平台的生命线。HGI 平台严格遵循国家和上海市数字健康相关法规，'
     '构建"可信授权、最小采集、安全流通"的数据治理体系。')

para()

# 合规框架表格
heading2('5.1  法律法规合规矩阵')

laws = [
    ('《个人信息保护法》',       '居民一事一授权，授权清单可查、可撤销，敏感信息单独授权'),
    ('《数据安全法》',           '数据分级分类管理，医疗健康数据列为重要数据，专项保护'),
    ('《网络安全法》',           '等保三级认证，定期渗透测试，异地容灾备份'),
    ('《基本医疗卫生与健康促进法》','数据采集经医保局/卫健委授权，不违反医疗数据管理规定'),
    ('上海市《数据条例》',       '参与上海数交所数据确权试点，探索数据资产化路径'),
    ('国家医保局数据对接规范',   '通过官方API接入个人医保云，不绕过任何安全审计环节'),
]

law_table = doc.add_table(rows=len(laws)+1, cols=2)
set_cell_bg(law_table.cell(0,0), '1A3A6B')
set_cell_bg(law_table.cell(0,1), '1A3A6B')

for ci, txt in enumerate(['法律法规', '平台合规举措']):
    p_h = law_table.cell(0, ci).paragraphs[0]
    p_h.paragraph_format.space_before = Pt(4)
    p_h.paragraph_format.space_after  = Pt(4)
    rh = p_h.add_run(txt)
    rh.bold = True
    rh.font.size = Pt(10.5)
    rh.font.color.rgb = WHITE

for i, (law, action) in enumerate(laws):
    bg = 'F5F8FF' if i % 2 == 0 else 'FFFFFF'
    for ci, txt in enumerate([law, action]):
        cell = law_table.cell(i+1, ci)
        set_cell_bg(cell, bg)
        pc = cell.paragraphs[0]
        pc.paragraph_format.space_before = Pt(3)
        pc.paragraph_format.space_after  = Pt(3)
        pc.paragraph_format.left_indent  = Cm(0.2)
        rc = pc.add_run(txt)
        rc.font.size = Pt(10)
        rc.bold = (ci == 0)
        rc.font.color.rgb = DEEP_BLUE if ci == 0 else BLACK

doc.add_paragraph().paragraph_format.space_after = Pt(6)

heading2('5.2  数据流通架构')

bullet_bold('居民授权层', '参保人在首次使用时完成分级授权（医保基础数据 / 就诊明细 / 商保联动），'
            '任何第三方数据调用均需居民显式同意；')
bullet_bold('数据处理层', '原始数据不落地第三方，通过联邦学习/差分隐私等技术仅输出统计结果；')
bullet_bold('数据开放层', '向商保/医药开放的均为聚合脱敏数据，不含任何个人识别信息；')
bullet_bold('审计溯源层', '所有数据查询操作留存完整日志，支持监管部门审计。')

page_break()

# ═════════════════════════════════════════════════════════════════════════════
#  六、实施路径与推进建议
# ═════════════════════════════════════════════════════════════════════════════

heading1('实施路径与推进建议', '六')

heading2('6.1  分阶段推进路线图')

phases = [
    ('第一阶段（2026年）',
     '试点深化·数据打通',
     ['以杨浦区为核心试点，完成与医保云个人账户的标准接口对接；',
      '家庭医生端覆盖杨浦区全部社区卫生服务中心，完成 Care Gap 引擎上线；',
      '沪惠保、沪儿保、沪动保等8款商业保险产品正式纳入平台产品库；',
      '长护险照护端完成杨浦区100+名照护师上线，覆盖2,000+名长护对象；',
      '目标：服务参保人≥10万，家庭医生签约覆盖率提升5%。']),
    ('第二阶段（2027—2028年）',
     '扩面推广·生态共建',
     ['扩展至上海全市3+区，对接卫健委电子病历中心、疾控中心数据；',
      '商保联动深化：与3家以上保险公司完成数据API对接，实现理赔辅助自动化；',
      '开放医药企业RWD接口，支持至少5项创新药上市后研究项目；',
      '长护险覆盖全市，照护师≥5,000名，长护对象≥5万名；',
      '目标：服务参保人≥100万，Care Gap关闭率≥60%。']),
    ('第三阶段（2029—2030年）',
     '全市覆盖·产业赋能',
     ['实现上海全市参保人可选择性接入 HGI 平台；',
      '建成上海市健康数据产业生态，接入商保、医药、健康服务机构≥50家；',
      '数据资产入上海数交所，形成可持续的市场化运营模式；',
      '为北京、益阳等拓展城市提供可复制的"上海经验"标准方案；',
      '目标：服务参保人≥500万，助力上海达成"十五五"健康产业目标。']),
]

for phase_title, phase_sub, phase_bullets in phases:
    p_ph = doc.add_paragraph()
    p_ph.paragraph_format.space_before = Pt(8)
    p_ph.paragraph_format.space_after  = Pt(3)
    r_ph1 = p_ph.add_run(phase_title + '　')
    r_ph1.bold = True
    r_ph1.font.size  = Pt(11)
    r_ph1.font.color.rgb = MID_BLUE
    r_ph2 = p_ph.add_run(phase_sub)
    r_ph2.bold = True
    r_ph2.font.size  = Pt(11)
    r_ph2.font.color.rgb = DEEP_TEAL
    for pb in phase_bullets:
        bullet(pb, level=1)

para()

heading2('6.2  政府推进的关键抓手')

bullet_bold('数据授权机制',
    '建议市医保局、卫健委联合发布"个人健康数据授权接入"管理办法，'
    '为平台接入提供制度保障，同时防止无序数据采集；')
bullet_bold('长护险数字化试点',
    '将HGI长护管理系统纳入上海市长护险数字化试点范围，'
    '以杨浦区为样本，论证数字化服务留证对基金安全的正向作用；')
bullet_bold('家庭医生绩效改革配套',
    '将 Care Gap 关闭率、慢病规范管理率纳入市级家庭医生绩效考核指标体系，'
    '打通"数字工具使用→绩效认定→薪酬激励"的通道；')
bullet_bold('商保数据协同试点',
    '推动上海市惠民保（沪惠保）主承保方与平台签订数据协同合作协议，'
    '探索"参保人授权→数据联动→精算优化"的制度框架，为全市商保数字化升级提供模板；')
bullet_bold('产业支持政策',
    '建议将HGI平台纳入上海市数字健康产业扶持目录，申请科委研发资助和浦东新区/杨浦区'
    '健康科技产业园区入驻政策。')

page_break()

# ═════════════════════════════════════════════════════════════════════════════
#  七、结语与愿景
# ═════════════════════════════════════════════════════════════════════════════

heading1('结语与愿景', '七')

body('党的二十大擘画了"把保障人民健康放在优先发展的战略位置"的宏伟蓝图，'
     '"十五五"规划正是将这一蓝图转化为具体行动的关键五年。'
     '上海作为全国健康治理的"排头兵"，具备数字基础设施最完善、医保数字化程度最高、'
     '商业保险市场最成熟、生物医药产业最聚集的综合优势。')

para()

body('HGI 健康档案平台的核心价值，不在于一个新的 App 或一套新的系统，'
     '而在于构建一个以"居民为中心"的数字健康新生态——将原本割裂的医保数据、'
     '卫健档案、商业保险、长护服务连接成一个统一的价值网络，让每一份数据'
     '都能转化为真实的健康改善和产业价值。')

para()

highlight_box(
    'HGI 平台的核心承诺',
    [
        '对市民：看得见自己的健康，管得住自己的慢病，用得上最合适的保障；',
        '对医生：让主动健康管理有据可查、有迹可循、有绩可评；',
        '对基金：每一分医保钱和长护钱都花在刀刃上，基金更安全更可持续；',
        '对产业：以真实健康数据为燃料，点燃上海健康产业的下一个增长极。',
    ],
    bg_hex='EEF4FF',
    title_color=DEEP_BLUE,
    border_hex='1A3A6B'
)

para()

body('我们诚挚希望能得到市政府的指导与支持，携手上海市医疗保障局、卫生健康委员会、'
     '民政局及相关商业生态伙伴，共同将 HGI 平台打造为上海健康治理现代化的重要数字底座，'
     '为全市600万老年市民、300万慢病患者、数百万儿童家庭，以及为这座城市贡献智慧的'
     '每一位家庭医生，创造真实、可量化的价值。')

para()
para('——HGI 健康档案（上海）科技有限公司', bold=False, size=11, color=GRAY,
     align=WD_ALIGN_PARAGRAPH.RIGHT, space_before=10)
para('2026年3月', bold=False, size=11, color=GRAY,
     align=WD_ALIGN_PARAGRAPH.RIGHT)

# ── 保存 ──────────────────────────────────────────────────────────────────────
output_path = '/Users/qq.huang/GRYBY/docs/HGI平台_上海市长汇报_三医联动商保赋能_202603.docx'
doc.save(output_path)
print(f'✅ 文档已生成：{output_path}')
