import React from 'react';
import { ArrowLeft, ShieldAlert, Info } from 'lucide-react';

interface Props {
  personaKey: string;
  onBack: () => void;
}

/**
 * 匿名背景样本占位页(SEED 统一迁移 · 2026-04-20)
 *
 * 非 11 人白名单 persona_key(bf04_/bf05_/yiyang 社区 100 人 / 未来 anon_*)点
 * 进档案详情时,渲染本组件替代 EnrolleeProfilePage,明示"该样本仅用于大盘
 * 统计展示,无完整档案"——避免假数据伪装成真实参保人。
 */
const AnonymousSampleNotice: React.FC<Props> = ({ personaKey, onBack }) => {
  return (
    <div className="min-h-screen bg-gray-50">
      <div className="sticky top-0 z-30 bg-white border-b border-gray-200 shadow-sm">
        <div className="flex items-center justify-between px-6 py-2.5">
          <div className="flex items-center gap-3">
            <button
              onClick={onBack}
              className="flex items-center gap-1.5 text-gray-500 hover:text-gray-800 text-sm"
            >
              <ArrowLeft className="w-4 h-4" />
              返回列表
            </button>
            <span className="text-gray-300">|</span>
            <span className="font-bold text-gray-800">匿名背景样本</span>
            <span className="text-xs font-mono text-gray-400 bg-gray-100 px-2 py-0.5 rounded">
              {personaKey}
            </span>
          </div>
        </div>
      </div>

      <div className="max-w-3xl mx-auto px-6 py-16">
        <div className="bg-white rounded-2xl border border-amber-200 p-10 text-center shadow-sm">
          <div className="inline-flex w-16 h-16 bg-amber-50 rounded-full items-center justify-center mb-6">
            <ShieldAlert className="w-8 h-8 text-amber-500" />
          </div>
          <h1 className="text-xl font-bold text-gray-900 mb-3">
            该参保人为匿名背景样本
          </h1>
          <p className="text-sm text-gray-600 leading-relaxed mb-6">
            仅用于大盘数字(在管人数 / 高风险 / 长护在服)统计展示,
            <br />
            不具备完整档案数据,不进入 E2E 演示主线流程。
          </p>

          <div className="bg-indigo-50 border border-indigo-100 rounded-lg p-4 text-left mt-6">
            <div className="flex items-start gap-2">
              <Info className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
              <div className="text-xs text-indigo-800 leading-relaxed">
                <p className="font-bold mb-1">核心演示主角共 11 人</p>
                <p className="text-indigo-700">
                  李健 / 张安康 / 李小康 / 李长护 / 王双控 / 周压控 / 吴糖控 / 赵冠心 / 刘三高 / 陈一脂 / 赵四病
                </p>
                <p className="mt-2 text-indigo-600 text-[11px]">
                  只有这 11 人提供完整档案、路径入组、care gap、任务等详细数据;
                  其他参保人仅用于撑起大盘统计数字。
                </p>
              </div>
            </div>
          </div>

          <button
            onClick={onBack}
            className="mt-8 px-6 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 text-sm rounded-lg transition-colors"
          >
            返回参保人档案列表
          </button>
        </div>
      </div>
    </div>
  );
};

export default AnonymousSampleNotice;
