/**
 * V1 纯前端聚合声明：
 * 本方案为纯前端聚合架构，仅用于验证“档案交互价值”，不作为长期架构依据。
 * V2 必须上后端聚合层（GET /health/{persona}/archive-events），将分组/关联/统计逻辑迁移到后端。
 * V1 适用范围：小规模 Pilot / 数据结构稳定 / 事件量 < 50。
 */
import React, { useState } from 'react';
import { PersonaKey, Page } from '../types';
import { useArchiveData } from './archive/useArchiveData';
import ArchiveStoryCard from './archive/ArchiveStoryCard';
import ArchiveChapter from './archive/ArchiveChapter';

interface ArchiveTabProps {
  persona: PersonaKey;
  onNavigatePage?: (page: Page) => void;
}

const PERSONA_NAME: Record<string, string> = {
  li_main: '李健',
  li_father: '李长护',
  li_mother: '王双控',
  li_wife: '张安康',
  li_child: '李小康',
};

const ArchiveTab: React.FC<ArchiveTabProps> = ({ persona, onNavigatePage }) => {
  const { chapters, loading, loadingMore, error, hasMore, loadMore, summaryText, costSummary, lastUpdated, storyStats } = useArchiveData(persona);
  const [showAssociations, setShowAssociations] = useState(true);

  if (loading) {
    return (
      <div className="h-full flex items-center justify-center bg-gray-50">
        <div className="w-8 h-8 border-[3px] border-blue-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col bg-gray-50">
      {/* 删除重复的"我的健康档案"标题——顶部导航栏已有，不再重复 */}

      <div className="flex-1 overflow-y-auto px-4 pt-3 pb-28">
        {error && !error.includes('密码') && (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 mb-4">
            {error}
          </div>
        )}

        <ArchiveStoryCard
          personaName={PERSONA_NAME[persona] ?? persona}
          summaryText={summaryText}
          costSummary={costSummary}
          completedCount={storyStats.completedCount}
          pendingCount={storyStats.pendingCount}
          onNavigatePage={onNavigatePage}
        />

        <div className="mt-5 space-y-3">
          {chapters.map((chapter, index) => (
            <ArchiveChapter
              key={chapter.id}
              chapter={chapter}
              defaultOpen={index === 0}
              showAssociations={showAssociations}
              onNavigatePage={onNavigatePage}
            />
          ))}
        </div>

        {hasMore && (
          <button
            onClick={loadMore}
            disabled={loadingMore}
            className="w-full py-3 bg-white border border-gray-200 rounded-2xl text-sm font-bold text-gray-500 mt-4 disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {loadingMore ? '加载中...' : '加载更早记录'}
          </button>
        )}

        <div className="mt-6 mb-4 flex items-center justify-between px-2">
          <p className="text-[10px] text-gray-400">最近更新：{lastUpdated}</p>
          <label className="flex items-center gap-2 text-[10px] text-gray-400">
            <span>关联提示</span>
            <input
              type="checkbox"
              checked={showAssociations}
              onChange={e => setShowAssociations(e.target.checked)}
              className="w-4 h-4 rounded"
            />
          </label>
        </div>
      </div>
    </div>
  );
};

export default ArchiveTab;
