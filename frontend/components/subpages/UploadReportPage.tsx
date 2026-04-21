import React, { useState } from 'react';
import { ChevronLeft, Upload, CheckCircle2, Loader2, Plus } from 'lucide-react';
import { PersonaKey } from '../../types';
import { submitWorkOrder } from '../../api';

interface Props {
  onBack: () => void;
  persona: PersonaKey;
}

const UploadReportPage: React.FC<Props> = ({ onBack, persona }) => {
  const [status, setStatus] = useState<'idle' | 'uploading' | 'success'>('idle');
  const [error, setError] = useState('');

  const handleUpload = async () => {
    setStatus('uploading');
    setError('');
    try {
      await submitWorkOrder(persona, {
        type: 'report_upload',
        title: '体检报告上传 · 待系统解析',
        materials: [{ name: '体检报告.pdf', size: '—', type: 'pdf' }],
      });
      setStatus('success');
    } catch {
      setError('上传失败，请稍后重试');
      setStatus('idle');
    }
  };

  if (status === 'success') {
    return (
      <div className="h-full bg-white flex flex-col items-center justify-center p-8 text-center">
        <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mb-6">
          <CheckCircle2 className="w-10 h-10 text-green-600" />
        </div>
        <h2 className="text-xl font-bold text-gray-900 mb-2">上传成功</h2>
        <p className="text-gray-500 text-sm mb-4 leading-relaxed">
          档案已更新。系统正在智能分析您的异常指标，预计 1 分钟后生成复查待办。
        </p>
        <button onClick={onBack} className="w-full py-3.5 bg-blue-600 text-white rounded-xl font-bold shadow-lg shadow-blue-100">返回首页</button>
      </div>
    );
  }

  return (
    <div className="h-full bg-gray-50 flex flex-col">
      <div className="bg-white px-4 py-3 flex items-center border-b border-gray-100 h-[64px] shrink-0">
        <button onClick={onBack} className="p-1 -ml-2"><ChevronLeft className="w-6 h-6 text-gray-700" /></button>
        <h1 className="text-base font-bold text-gray-900 flex-1 text-center pr-6">上传体检报告</h1>
      </div>

      <div className="flex-1 overflow-y-auto p-5 space-y-6">
        <div className="bg-white p-6 rounded-3xl border-2 border-dashed border-gray-200 flex flex-col items-center justify-center text-center py-12 bg-gray-50/50">
          <div className="w-16 h-16 bg-blue-50 rounded-full flex items-center justify-center mb-4">
            <Upload className="w-8 h-8 text-blue-600" />
          </div>
          <h3 className="font-bold text-gray-900 mb-2">拍照或选择文件</h3>
          <p className="text-xs text-gray-400 max-w-[200px] leading-relaxed">
            支持 JPG、PNG、PDF<br/>请确保报告字迹清晰，包含指标名称与结果值。
          </p>
          {error && <p className="mt-3 text-xs text-red-500 font-bold">{error}</p>}
          <button
            onClick={handleUpload}
            disabled={status === 'uploading'}
            className="mt-6 px-8 py-3 bg-blue-600 text-white rounded-xl font-bold flex items-center gap-2 shadow-lg shadow-blue-100 disabled:opacity-60"
          >
            {status === 'uploading' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
            {status === 'uploading' ? '正在上传…' : '选择报告'}
          </button>
        </div>

        <div>
          <h3 className="text-xs font-bold text-gray-400 uppercase tracking-widest pl-1 mb-3">上传须知</h3>
          <div className="bg-white p-4 rounded-2xl border border-gray-100 space-y-3">
            <div className="flex gap-3">
              <div className="w-1.5 h-1.5 rounded-full bg-blue-500 mt-1.5 shrink-0"></div>
              <p className="text-[11px] text-gray-600 leading-relaxed">上传后 HGI 分数将根据新指标实时更新。</p>
            </div>
            <div className="flex gap-3">
              <div className="w-1.5 h-1.5 rounded-full bg-blue-500 mt-1.5 shrink-0"></div>
              <p className="text-[11px] text-gray-600 leading-relaxed">系统将自动为您规划"异常复查"任务包。</p>
            </div>
            <div className="flex gap-3">
              <div className="w-1.5 h-1.5 rounded-full bg-blue-500 mt-1.5 shrink-0"></div>
              <p className="text-[11px] text-gray-600 leading-relaxed">数据仅限授权健康管理使用，严格加密存储。</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default UploadReportPage;
