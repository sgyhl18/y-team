import React, { useEffect, useState } from 'react';
import { PageId } from '../types';
import {
  FileText, Upload, ChevronRight, CheckCircle2,
  Wifi, HardDrive, Activity
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { getPatientLabReports, type LabReport as LabReportData } from '../api';
import { LoadingView, ErrorView, EmptyView } from '../../shared/StateViews';

interface LabReportsProps {
  residentId: string | null;
  onNavigate: (page: PageId, params?: any) => void;
}

const RESIDENT_PERSONA_MAP: Record<string, string> = {
  r1: 'li_father',
  r2: 'li_mother',
  r3: 'li_wife',
  r4: 'li_main',
  r5: 'li_child',
};

const LabReports: React.FC<LabReportsProps> = ({ residentId, onNavigate }) => {
  const [sourceTab, setSourceTab] = useState<'全部' | 'HIS接口' | '手动上传'>('全部');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [showUpload, setShowUpload] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadDone, setUploadDone] = useState(false);
  const [apiReports, setApiReports] = useState<LabReportData[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const personaKey = RESIDENT_PERSONA_MAP[residentId ?? ''] ?? residentId ?? 'li_father';

  useEffect(() => {
    setLoading(true);
    setError(false);
    getPatientLabReports(personaKey)
      .then((data: LabReportData[]) => {
        if (data.length > 0) {
          setExpandedId(data[0].id.toString());
          setApiReports(data);
        } else {
          setApiReports([]);
        }
      })
      .catch(() => {
        setApiReports([]);
        setError(true);
      })
      .finally(() => setLoading(false));
  }, [personaKey]);

  if (loading) {
    return <LoadingView text="正在加载检验报告" />;
  }

  if (error) {
    return <ErrorView text="检验报告加载失败，请刷新重试" />;
  }

  if (!apiReports || apiReports.length === 0) {
    return <EmptyView text="暂无检验报告" />;
  }

  const displayReports = apiReports.map((report) => ({
    id: report.id.toString(),
    date: report.date,
    type: report.type,
    hospital: report.hospital,
    source: report.source,
    status: report.status,
    summary: report.summary,
    findings: report.findings,
  }));

  const filtered = displayReports.filter(r => {
    if (sourceTab === 'HIS接口') return r.source === 'his';
    if (sourceTab === '手动上传') return r.source === 'manual';
    return true;
  });

  const handleUpload = () => {
    setUploading(true);
    setTimeout(() => { setUploading(false); setUploadDone(true); }, 1800);
  };

  return (
    <div className="flex flex-col h-full bg-slate-50 overflow-y-auto custom-scrollbar pb-24">
      {/* 来源切换 + 上传按钮 */}
      <div className="bg-white p-4 border-b border-slate-100 shrink-0">
        <div className="flex items-center gap-3 mb-3">
          <div className="flex-1 flex bg-slate-100 p-1 rounded-xl">
            {(['全部', 'HIS接口', '手动上传'] as const).map(t => (
              <button
                key={t}
                onClick={() => setSourceTab(t)}
                className={`flex-1 py-1.5 rounded-lg text-[10px] font-bold transition-all ${
                  sourceTab === t ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-400'
                }`}
              >
                {t}
              </button>
            ))}
          </div>
          <button
            onClick={() => setShowUpload(true)}
            className="flex items-center gap-1.5 px-3 py-2 bg-blue-600 text-white rounded-xl text-[10px] font-bold shadow-lg shadow-blue-100"
          >
            <Upload size={13} /> 上传报告
          </button>
        </div>

        {/* HIS接口状态提示 */}
        <div className="flex items-center gap-2 px-3 py-2 bg-emerald-50 rounded-xl border border-emerald-100">
          <Wifi size={12} className="text-emerald-500" />
          <span className="text-[9px] text-emerald-600 font-bold">HIS接口已连接，数据同步至 2024-02-25 08:00</span>
          <span className="text-[9px] text-slate-400 ml-auto">自动更新</span>
        </div>
      </div>

      {/* 报告列表 */}
      <div className="p-4 space-y-3">
        {filtered.map(r => (
          <div key={r.id} className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
            {/* 报告头部 */}
            <div
              className="p-4 flex items-start gap-3 cursor-pointer active:bg-slate-50"
              onClick={() => setExpandedId(expandedId === r.id ? null : r.id)}
            >
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                r.status === 'abnormal' ? 'bg-red-50 text-red-500' : 'bg-emerald-50 text-emerald-500'
              }`}>
                <FileText size={18} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-0.5">
                  <span className="text-xs font-black text-slate-900">{r.type}</span>
                  {r.status === 'abnormal' && (
                    <span className="px-1.5 py-0.5 bg-red-50 text-red-500 text-[8px] font-black rounded">异常</span>
                  )}
                </div>
                <div className="text-[9px] text-slate-400 font-bold mb-1">{r.date} · {r.hospital}</div>
                <div className="flex items-center gap-1.5">
                  {r.source === 'his' ? (
                    <span className="px-1.5 py-0.5 bg-blue-50 text-blue-500 text-[8px] font-bold rounded flex items-center gap-0.5">
                      <Wifi size={8} /> HIS接口
                    </span>
                  ) : (
                    <span className="px-1.5 py-0.5 bg-slate-100 text-slate-500 text-[8px] font-bold rounded flex items-center gap-0.5">
                      <HardDrive size={8} /> 手动上传
                    </span>
                  )}
                  <span className="text-[9px] text-slate-400">{r.summary}</span>
                </div>
              </div>
              <ChevronRight
                size={16}
                className={`text-slate-300 shrink-0 transition-transform ${expandedId === r.id ? 'rotate-90' : ''}`}
              />
            </div>

            {/* 展开详情 */}
            <AnimatePresence>
              {expandedId === r.id && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  className="overflow-hidden"
                >
                  <div className="px-4 pb-4">
                    <div className="border-t border-slate-50 pt-3 space-y-2 mb-3">
                      {r.findings.map((f, i) => (
                        <div key={i} className="flex items-center justify-between text-[10px]">
                          <span className="text-slate-500 font-bold">{f.name}</span>
                          <div className="flex items-center gap-2">
                            <span className={`font-black ${f.abnormal ? 'text-red-500' : 'text-slate-700'}`}>
                              {f.value} {f.abnormal && '↑'}
                            </span>
                            <span className="text-slate-300">参考 {f.ref}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                    {r.status === 'abnormal' && (
                      <button
                        onClick={() => onNavigate(PageId.TASK_DETAIL)}
                        className="w-full py-2.5 bg-blue-600 text-white rounded-xl text-[10px] font-bold flex items-center justify-center gap-1.5 shadow-sm shadow-blue-100"
                      >
                        <Activity size={13} />
                        基于此报告生成干预任务
                      </button>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        ))}

        <div className="text-center py-4 text-[9px] text-slate-400">
          共 {filtered.length} 份报告 · HIS接口数据由卫健委授权同步
        </div>
      </div>

      {/* 上传报告抽屉 */}
      <AnimatePresence>
        {showUpload && (
          <>
            <div className="fixed inset-0 bg-black/40 z-[60]" onClick={() => { if (!uploading) setShowUpload(false); }} />
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              className="fixed bottom-0 left-1/2 -translate-x-1/2 w-[390px] bg-white rounded-t-[2.5rem] p-6 z-[70]"
            >
              <div className="w-12 h-1.5 bg-slate-100 rounded-full mx-auto mb-5" />
              {uploadDone ? (
                <div className="text-center py-4">
                  <div className="w-16 h-16 bg-emerald-100 rounded-full flex items-center justify-center mx-auto mb-4">
                    <CheckCircle2 size={32} className="text-emerald-600" />
                  </div>
                  <p className="text-base font-black text-slate-900 mb-1">上传成功</p>
                  <p className="text-[10px] text-slate-400 mb-6">报告已添加到居民档案，AI识别摘要将在5分钟内生成</p>
                  <button onClick={() => { setShowUpload(false); setUploadDone(false); }} className="w-full bg-slate-900 text-white py-3.5 rounded-2xl font-bold text-sm">
                    完成
                  </button>
                </div>
              ) : (
                <>
                  <h4 className="text-base font-black text-slate-900 mb-1">上传检验报告</h4>
                  <p className="text-[10px] text-slate-400 mb-5">支持图片(JPG/PNG)和PDF文件，系统将自动OCR提取关键指标</p>

                  {/* 上传区域 */}
                  <div className="border-2 border-dashed border-slate-200 rounded-2xl p-8 text-center mb-5 bg-slate-50">
                    <Upload size={32} className="text-slate-300 mx-auto mb-3" />
                    <p className="text-xs font-bold text-slate-400 mb-1">点击选择文件或拍照上传</p>
                    <p className="text-[9px] text-slate-300">JPG · PNG · PDF · 最大 20MB</p>
                  </div>

                  <div className="space-y-3 mb-5">
                    <div>
                      <label className="text-[10px] text-slate-400 font-bold mb-1 block">报告类型</label>
                      <select className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs text-slate-700 focus:outline-none">
                        <option>血常规</option>
                        <option>生化全套</option>
                        <option>血压监测</option>
                        <option>心电图</option>
                        <option>影像检查</option>
                        <option>其他</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-[10px] text-slate-400 font-bold mb-1 block">检查机构</label>
                      <input
                        type="text"
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs text-slate-700 focus:outline-none"
                        placeholder="输入医院/机构名称"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <button onClick={() => setShowUpload(false)} className="py-3.5 bg-slate-100 text-slate-600 rounded-2xl font-bold text-sm">取消</button>
                    <button
                      onClick={handleUpload}
                      disabled={uploading}
                      className="py-3.5 bg-blue-600 text-white rounded-2xl font-bold text-sm shadow-lg shadow-blue-100 flex items-center justify-center gap-2"
                    >
                      {uploading ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> : '确认上传'}
                    </button>
                  </div>
                </>
              )}
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
};

export default LabReports;
