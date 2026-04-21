import React, { useState, useEffect } from 'react';
import {
  WcInjuryPath, WC_INJURY_PATHS,
  WcInjuryType, WC_INJURY_LABELS, WC_INJURY_COLORS,
} from '../../wc-api';

/* ── 服务项名称 ──────────────────────────────────────────────── */
const SVC_NAMES: Record<string, string> = {
  WC001: '工伤康复建档', WC002: '48h联系建档', WC003: '康复宣教',
  WC004: '功能评定', WC005: '康复方案制定', WC006: '康复训练指导',
  WC007: '辅具评估', WC008: '心理支持', WC009: '阶段评定',
  WC010: '复工评估', WC011: '家属培训',
  WC012: '远程康复指导', WC013: '远程随访评估', WC014: '远程用药指导',
  WC015: '远程营养指导', WC016: '远程心理辅导', WC017: '远程设备指导',
  WC018: '远程家庭护理', WC019: '远程康复咨询',
  WC020: '上门康复评定', WC021: '导尿护理', WC022: '伤口换药',
  WC023: '上门功能训练', WC024: '上门辅具适配', WC025: '社区康复资源链接',
  WC026: '手功能专项训练', WC027: '认知康复训练', WC028: '言语吞咽训练',
  WC029: '脊髓损伤护理', WC030: '膀胱管理', WC031: '压疮预防护理',
  WC032: '关节活动训练', WC033: '精细运动训练', WC034: '感觉再训练',
  WC035: '截肢残端护理', WC036: '假肢训练', WC037: '烧伤康复训练',
  WC038: '重度照护协助', WC039: '体位管理', WC040: '吞咽喂食协助',
  WC041: '日常生活照护', WC042: '排泄护理', WC043: '移动转运协助',
};

const BASE_SERVICES = Array.from({ length: 11 }, (_, i) => `WC${String(i + 1).padStart(3, '0')}`);
const SPECIALTY_SERVICE_CODES = Array.from({ length: 32 }, (_, i) => `WC${String(i + 12).padStart(3, '0')}`);

/* ── 评估工具名称 ────────────────────────────────────────────── */
const TOOL_NAMES: Record<string, string> = {
  WCAT01: 'Berg平衡量表', WCAT02: '认知筛查MoCA', WCAT03: '吞咽评估',
  WCAT04: 'FIM功能独立评定', WCAT05: '注意力测试', WCAT06: '情绪状态评估',
  WCAT07: '感觉功能评定', WCAT08: '疼痛视觉评分VAS', WCAT09: '改良Ashworth痉挛量表',
  WCAT10: '关节活动度ROM', WCAT11: '肌力徒手检查MMT', WCAT12: '膀胱功能评定',
  WCAT13: '感觉神经传导评估', WCAT14: '假肢适配评估', WCAT15: '精细运动评定',
  WCAT16: '握力测定', WCAT17: '压疮/皮肤评估', WCAT18: '家属照护能力评估',
  WCAT19: '复工准备度评估', WCAT20: '神经电生理检查', WCAT21: '功能生活评定',
};

const CORE_TOOLS = ['WCAT01', 'WCAT04', 'WCAT08', 'WCAT17'];
const PVS_EXTRA_LOCKED = ['WCAT07', 'WCAT18'];
const ALL_TOOL_CODES = Array.from({ length: 21 }, (_, i) => `WCAT${String(i + 1).padStart(2, '0')}`);

/* ── 深拷贝 path ─────────────────────────────────────────────── */
function clonePath(p: WcInjuryPath): WcInjuryPath {
  return {
    ...p,
    riskPoints: [...p.riskPoints],
    defaultServices: [...p.defaultServices],
    specialtyServices: [...p.specialtyServices],
    defaultTools: [...p.defaultTools],
    specialtyTools: [...p.specialtyTools],
  };
}

const WcInjuryPathsPage: React.FC = () => {
  const [paths, setPaths] = useState<WcInjuryPath[]>(WC_INJURY_PATHS.map(clonePath));
  const [editingType, setEditingType] = useState<WcInjuryType | null>(null);
  const [editData, setEditData] = useState<WcInjuryPath | null>(null);
  const [savedTypes, setSavedTypes] = useState<WcInjuryType[]>([]);
  const [tagInput, setTagInput] = useState('');
  const [toast, setToast] = useState('');

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(''), 2500);
    return () => clearTimeout(t);
  }, [toast]);

  /* ── 打开编辑 ────────────────────────────────────────────── */
  const openEdit = (type: WcInjuryType) => {
    const p = paths.find(x => x.injuryType === type)!;
    setEditData(clonePath(p));
    setEditingType(type);
    setTagInput('');
  };

  const closeEdit = () => { setEditingType(null); setEditData(null); };

  /* ── 保存 ────────────────────────────────────────────────── */
  const handleSave = () => {
    if (!editData || !editingType) return;
    setPaths(prev => prev.map(p => p.injuryType === editingType ? clonePath(editData) : p));
    setSavedTypes(prev => prev.includes(editingType) ? prev : [...prev, editingType]);
    setToast(`✓ ${WC_INJURY_LABELS[editingType]} 路径已保存`);
    closeEdit();
  };

  /* ── 风险标签增删 ──────────────────────────────────────────── */
  const addTag = () => {
    if (!editData || !tagInput.trim()) return;
    setEditData({ ...editData, riskPoints: [...editData.riskPoints, tagInput.trim()] });
    setTagInput('');
  };
  const removeTag = (idx: number) => {
    if (!editData) return;
    setEditData({ ...editData, riskPoints: editData.riskPoints.filter((_, i) => i !== idx) });
  };

  /* ── 服务项 toggle ─────────────────────────────────────────── */
  const toggleSpecialtySvc = (code: string) => {
    if (!editData) return;
    const has = editData.specialtyServices.includes(code);
    setEditData({
      ...editData,
      specialtyServices: has
        ? editData.specialtyServices.filter(c => c !== code)
        : [...editData.specialtyServices, code],
    });
  };

  /* ── 工具 toggle ───────────────────────────────────────────── */
  const isToolLocked = (code: string): boolean => {
    if (CORE_TOOLS.includes(code)) return true;
    if (editData?.injuryType === 'PVS' && PVS_EXTRA_LOCKED.includes(code)) return true;
    return false;
  };

  const toggleSpecialtyTool = (code: string) => {
    if (!editData || isToolLocked(code)) return;
    const has = editData.specialtyTools.includes(code);
    setEditData({
      ...editData,
      specialtyTools: has
        ? editData.specialtyTools.filter(c => c !== code)
        : [...editData.specialtyTools, code],
    });
  };

  /* ── 渲染 ─────────────────────────────────────────────────── */
  return (
    <div className="p-6 space-y-6 relative">
      {/* Toast */}
      {toast && (
        <div className="fixed top-4 right-4 z-50 bg-green-600 text-white px-4 py-2.5 rounded-xl text-sm font-bold shadow-lg">
          {toast}
        </div>
      )}

      {/* Header */}
      <div>
        <h2 className="text-xl font-black text-gray-900">病种路径库</h2>
        <p className="text-sm text-gray-400 mt-0.5">9条固定记录（对应9个病种），不可新增/删除</p>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr>
              <th className="text-xs font-bold text-gray-400 uppercase tracking-wider py-3 px-4 text-left bg-gray-50">病种</th>
              <th className="text-xs font-bold text-gray-400 uppercase tracking-wider py-3 px-4 text-left bg-gray-50">路径摘要</th>
              <th className="text-xs font-bold text-gray-400 uppercase tracking-wider py-3 px-4 text-center bg-gray-50">风险重点数</th>
              <th className="text-xs font-bold text-gray-400 uppercase tracking-wider py-3 px-4 text-center bg-gray-50">默认服务项数</th>
              <th className="text-xs font-bold text-gray-400 uppercase tracking-wider py-3 px-4 text-center bg-gray-50">操作</th>
            </tr>
          </thead>
          <tbody>
            {paths.map(p => (
              <tr key={p.injuryType} className="border-t border-gray-100 hover:bg-gray-50/60">
                <td className="py-4 px-4 text-sm text-gray-700">
                  <span className={`inline-block px-2 py-0.5 rounded text-xs font-medium ${WC_INJURY_COLORS[p.injuryType]}`}>
                    {WC_INJURY_LABELS[p.injuryType]}
                  </span>
                </td>
                <td className="py-4 px-4 text-sm text-gray-600 max-w-xs truncate">
                  {p.summary.length > 40 ? p.summary.slice(0, 40) + '…' : p.summary}
                </td>
                <td className="py-4 px-4 text-sm text-gray-700 text-center">{p.riskPoints.length}</td>
                <td className="py-4 px-4 text-sm text-gray-700 text-center">{p.specialtyServices.length}</td>
                <td className="py-4 px-4 text-center">
                  <button
                    onClick={() => openEdit(p.injuryType)}
                    className="px-3 py-1.5 bg-blue-600 text-white rounded-lg text-xs font-bold hover:bg-blue-700"
                  >
                    编辑
                  </button>
                  {savedTypes.includes(p.injuryType) && (
                    <span className="ml-2 px-2 py-0.5 bg-green-100 text-green-700 text-xs font-bold rounded-full">已保存</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Drawer overlay */}
      {editingType !== null && (
        <div className="fixed inset-0 z-40 flex justify-end">
          {/* Backdrop */}
          <div className="fixed inset-0 bg-black/20 z-40" onClick={closeEdit} />

          {/* Drawer panel */}
          <div
            className="fixed right-0 top-0 h-full w-[520px] bg-white shadow-2xl z-50 flex flex-col transition-transform duration-300"
            style={{ transform: editingType ? 'translateX(0)' : 'translateX(100%)' }}
          >
            {editData && (
              <>
                {/* Drawer header */}
                <div className="flex items-center justify-between px-6 py-5 border-b border-gray-100">
                  <div className="flex items-center gap-2">
                    <span className={`px-2 py-0.5 rounded text-xs font-medium ${WC_INJURY_COLORS[editData.injuryType]}`}>
                      {WC_INJURY_LABELS[editData.injuryType]}
                    </span>
                    <span className="text-lg font-black text-gray-900">编辑</span>
                  </div>
                  <button onClick={closeEdit} className="p-2 rounded-lg hover:bg-gray-100 text-gray-400 hover:text-gray-600 transition-colors text-lg leading-none">&times;</button>
                </div>

                {/* Drawer body */}
                <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
                  {/* 路径摘要 */}
                  <div>
                    <h4 className="text-sm font-bold text-gray-700 mb-3">路径摘要</h4>
                    <textarea
                      rows={3}
                      className="w-full border border-gray-200 rounded-lg px-3 py-2.5 text-sm text-gray-700 resize-none focus:outline-none focus:ring-2 focus:ring-blue-500"
                      value={editData.summary}
                      onChange={e => setEditData({ ...editData, summary: e.target.value })}
                    />
                  </div>

                  {/* 风险重点 */}
                  <div>
                    <h4 className="text-sm font-bold text-gray-700 mb-3">风险重点标签</h4>
                    <div className="flex flex-wrap gap-2 mb-2">
                      {editData.riskPoints.map((tag, i) => (
                        <span key={i} className="flex items-center gap-1 px-2.5 py-1 bg-gray-100 rounded-full text-xs text-gray-700">
                          {tag}
                          <button onClick={() => removeTag(i)} className="text-gray-400 hover:text-red-500 transition-colors leading-none">&times;</button>
                        </span>
                      ))}
                    </div>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        className="border border-dashed border-gray-300 rounded-full px-3 py-1 text-xs text-gray-500 focus:outline-none focus:border-blue-400 focus:text-gray-700 w-28"
                        placeholder="输入后按 Enter 添加"
                        value={tagInput}
                        onChange={e => setTagInput(e.target.value)}
                        onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addTag(); } }}
                      />
                    </div>
                  </div>

                  {/* 病种特色服务项 */}
                  <div>
                    <h4 className="text-sm font-bold text-gray-700 mb-3">病种特色服务项</h4>

                    {/* 通用底座 */}
                    <div className="mb-3">
                      <p className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">通用底座（基础必配）</p>
                      <div className="grid grid-cols-2 gap-1">
                        {BASE_SERVICES.map(code => (
                          <label key={code} className="flex items-center gap-2.5 py-2 opacity-60">
                            <input type="checkbox" checked disabled className="accent-gray-400" />
                            <span className="text-sm text-gray-500">{code} {SVC_NAMES[code]}</span>
                          </label>
                        ))}
                      </div>
                    </div>

                    {/* 病种加配 */}
                    <div>
                      <p className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">病种加配</p>
                      <div className="grid grid-cols-2 gap-1 max-h-48 overflow-y-auto">
                        {SPECIALTY_SERVICE_CODES.map(code => (
                          <label key={code} className="flex items-center gap-2.5 py-2 hover:bg-gray-50 rounded-lg px-1 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={editData.specialtyServices.includes(code)}
                              onChange={() => toggleSpecialtySvc(code)}
                              className="accent-blue-500"
                            />
                            <span className="text-sm text-gray-700">{code} {SVC_NAMES[code]}</span>
                          </label>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* 默认评估工具装配 */}
                  <div>
                    <h4 className="text-sm font-bold text-gray-700 mb-3">默认评估工具装配</h4>

                    {/* 核心必配 */}
                    <div className="mb-3">
                      <p className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">
                        核心必配（锁定）
                        {editData.injuryType === 'PVS' && ' + PVS额外锁定'}
                      </p>
                      <div className="grid grid-cols-1 gap-1">
                        {[...CORE_TOOLS, ...(editData.injuryType === 'PVS' ? PVS_EXTRA_LOCKED : [])].map(code => (
                          <label key={code} className="flex items-center gap-2.5 py-2 opacity-60">
                            <input type="checkbox" checked disabled className="accent-gray-400" />
                            <span className="text-sm text-gray-500">{code} — {TOOL_NAMES[code]}</span>
                            <span className="ml-auto text-xs text-gray-400 flex items-center gap-1">锁定</span>
                          </label>
                        ))}
                      </div>
                    </div>

                    {/* 病种专项工具 */}
                    <div>
                      <p className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">病种专项工具</p>
                      <div className="grid grid-cols-1 gap-1 max-h-48 overflow-y-auto">
                        {ALL_TOOL_CODES.filter(code => !isToolLocked(code)).map(code => (
                          <label key={code} className="flex items-center gap-2.5 py-2 hover:bg-gray-50 rounded-lg px-1 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={editData.specialtyTools.includes(code)}
                              onChange={() => toggleSpecialtyTool(code)}
                              className="accent-blue-500"
                            />
                            <span className="text-sm text-gray-700">{code} — {TOOL_NAMES[code]}</span>
                          </label>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Drawer footer */}
                <div className="px-6 py-4 border-t border-gray-100 flex justify-end gap-2">
                  <button
                    onClick={closeEdit}
                    className="px-5 py-2 border border-gray-200 text-gray-600 rounded-lg text-sm font-medium hover:bg-gray-50"
                  >
                    取消
                  </button>
                  <button
                    onClick={handleSave}
                    className="px-5 py-2 bg-blue-600 text-white rounded-lg text-sm font-bold hover:bg-blue-700"
                  >
                    保存
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default WcInjuryPathsPage;
