/**
 * 11 人 Persona 双关名字典(SEED 统一迁移 · 2026-04-20)
 *
 * 芹芹拍板 persona_key 不变,只改 display_name;本字典是前端唯一真相,
 * 替代散落在 frontend/api.ts + admin/api.ts 多处的 NAME_MAP / DEMO_PERSONA_CREDENTIALS。
 *
 * 非 11 人 persona_key(bf04_/bf05_/yiyang 000* 等)视为"匿名背景样本",
 * admin 抽屉点进去显示 AnonymousSampleNotice 占位,不渲染具体详情。
 */

export interface PersonaEntry {
  key: string;
  name: string;
  shortLabel: string;
  ageHint: string;
  diseaseHint: string;
  layerHint: string;
  familyRole?: string;
}

export const PERSONA_DICT: Record<string, PersonaEntry> = {
  li_main:     { key: 'li_main',     name: '李健',     shortLabel: '李健',   ageHint: '45岁 男',  diseaseHint: '健康',                   layerHint: 'L0',     familyRole: '家庭主账号' },
  li_wife:     { key: 'li_wife',     name: '张安康',   shortLabel: '张安康', ageHint: '42岁 女',  diseaseHint: '健康',                   layerHint: 'L0',     familyRole: '配偶' },
  li_child:    { key: 'li_child',    name: '李小康',   shortLabel: '小康',   ageHint: '10岁 男',  diseaseHint: '健康',                   layerHint: 'L0',     familyRole: '子女' },
  li_father:   { key: 'li_father',   name: '李长护',   shortLabel: '李长护', ageHint: '76岁 男',  diseaseHint: '脑卒中后遗+高血压+长护', layerHint: 'L5/R3', familyRole: '父亲' },
  li_mother:   { key: 'li_mother',   name: '王双控',   shortLabel: '王双控', ageHint: '73岁 女',  diseaseHint: '糖尿病+高血压',         layerHint: 'L3/R2', familyRole: '母亲' },
  bf01_zhou:   { key: 'bf01_zhou',   name: '周压控',   shortLabel: '周压控', ageHint: '61岁 男',  diseaseHint: '高血压单病',             layerHint: 'L2/R1' },
  bf01_wu:     { key: 'bf01_wu',     name: '吴糖控',   shortLabel: '吴糖控', ageHint: '57岁 女',  diseaseHint: '糖尿病单病',             layerHint: 'L3/R2' },
  bf01_zhao:   { key: 'bf01_zhao',   name: '赵冠心',   shortLabel: '赵冠心', ageHint: '54岁 男',  diseaseHint: '冠心病单病',             layerHint: 'L3/R2' },
  liu_h3:      { key: 'liu_h3',      name: '刘三高',   shortLabel: '刘三高', ageHint: '65岁',     diseaseHint: '高血压+糖尿病+血脂异常', layerHint: 'L3/R2' },
  chen_lipid:  { key: 'chen_lipid',  name: '陈一脂',   shortLabel: '陈一脂', ageHint: '48岁',     diseaseHint: '血脂异常单病',           layerHint: 'L1/R0' },
  zhao_ascvd:  { key: 'zhao_ascvd',  name: '赵四病',   shortLabel: '赵四病', ageHint: '68岁',     diseaseHint: 'ASCVD 冠心+高压+糖尿+血脂', layerHint: 'L4/R3' },
};

export const PROTAGONIST_KEYS: ReadonlySet<string> = new Set(Object.keys(PERSONA_DICT));

export function isProtagonist(personaKey: string | null | undefined): boolean {
  return !!personaKey && PROTAGONIST_KEYS.has(personaKey);
}

export function personaName(personaKey: string | null | undefined, fallback = ''): string {
  if (!personaKey) return fallback;
  return PERSONA_DICT[personaKey]?.name ?? fallback ?? personaKey;
}

export function personaShortLabel(personaKey: string | null | undefined, fallback = ''): string {
  if (!personaKey) return fallback;
  return PERSONA_DICT[personaKey]?.shortLabel ?? fallback ?? personaKey;
}
