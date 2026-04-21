import React, { useState, useMemo } from 'react';
import {
  WC_AI_CONSULTATIONS, WC_KNOWLEDGE_BASE,
  WcAiConsultation, WcKnowledgeItem,
} from '../../wc-api';

interface WcAiConsultPanelProps {}

type SubTab = 'pending' | 'resolved' | 'knowledge';

const WcAiConsultPanel: React.FC<WcAiConsultPanelProps> = () => {
  const [subTab, setSubTab] = useState<SubTab>('pending');
  const [consultations, setConsultations] = useState<WcAiConsultation[]>(WC_AI_CONSULTATIONS);
  const [knowledgeItems, setKnowledgeItems] = useState<WcKnowledgeItem[]>(WC_KNOWLEDGE_BASE);
  const [kbSearch, setKbSearch] = useState('');
  const [kbCategory, setKbCategory] = useState('全部');
  const [replyingId, setReplyingId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');
  const [showKbForm, setShowKbForm] = useState(false);
  const [kbFormCategory, setKbFormCategory] = useState('');
  const [kbFormQuestion, setKbFormQuestion] = useState('');
  const [kbFormAnswer, setKbFormAnswer] = useState('');

  const pending = useMemo(() => consultations.filter(c => c.escalatedToHuman && !c.humanReplyBy), [consultations]);
  const resolved = useMemo(() => consultations.filter(c => c.aiResolved || c.humanReplyBy), [consultations]);

  const categories = useMemo(() => {
    const cats = new Set(knowledgeItems.map(k => k.category));
    return ['全部', ...Array.from(cats)];
  }, [knowledgeItems]);

  const filteredKb = useMemo(() => {
    return knowledgeItems.filter(k => {
      if (kbCategory !== '全部' && k.category !== kbCategory) return false;
      if (kbSearch && !k.question.includes(kbSearch) && !k.answer.includes(kbSearch)) return false;
      return true;
    });
  }, [knowledgeItems, kbSearch, kbCategory]);

  const stats = useMemo(() => {
    const total = consultations.length;
    const aiSolved = consultations.filter(c => c.aiResolved).length;
    return {
      aiRate: total > 0 ? ((aiSolved / total) * 100).toFixed(1) : '0',
      pendingCount: pending.length,
      weekKnowledge: knowledgeItems.filter(k => k.updatedAt >= '2024-03-18').length,
    };
  }, [consultations, pending, knowledgeItems]);

  const handleReply = (id: string) => {
    if (!replyText.trim()) return;
    setConsultations(prev => prev.map(c =>
      c.id === id
        ? {
            ...c,
            humanReplyBy: '张经理',
            messages: [...c.messages, { role: 'manager' as const, content: replyText, timestamp: new Date().toLocaleString() }],
          }
        : c
    ));
    setReplyingId(null);
    setReplyText('');
  };

  const handleEscalateToRisk = (c: WcAiConsultation) => {
    setConsultations(prev => prev.map(item =>
      item.id === c.id ? { ...item, humanReplyBy: '张经理' } : item
    ));
  };

  const handleAddKb = () => {
    if (!kbFormCategory || !kbFormQuestion || !kbFormAnswer) return;
    const newItem: WcKnowledgeItem = {
      id: `KB-${String(knowledgeItems.length + 1).padStart(2, '0')}`,
      category: kbFormCategory,
      question: kbFormQuestion,
      answer: kbFormAnswer,
      hitCount: 0,
      updatedAt: new Date().toISOString().slice(0, 10),
    };
    setKnowledgeItems(prev => [newItem, ...prev]);
    setShowKbForm(false);
    setKbFormCategory('');
    setKbFormQuestion('');
    setKbFormAnswer('');
  };

  const tabs: { key: SubTab; label: string; count?: number }[] = [
    { key: 'pending', label: '待人工', count: pending.length },
    { key: 'resolved', label: 'AI已答', count: resolved.length },
    { key: 'knowledge', label: '知识库管理' },
  ];

  return (
    <div>
      {/* Top stats */}
      <div className="grid grid-cols-3 gap-4 mb-4">
        <div className="bg-blue-50 rounded-lg p-4 text-center">
          <div className="text-2xl font-bold text-blue-700">{stats.aiRate}%</div>
          <div className="text-xs text-blue-600 mt-1">AI解决率</div>
        </div>
        <div className="bg-amber-50 rounded-lg p-4 text-center">
          <div className="text-2xl font-bold text-amber-700">{stats.pendingCount}</div>
          <div className="text-xs text-amber-600 mt-1">待人工处理</div>
        </div>
        <div className="bg-green-50 rounded-lg p-4 text-center">
          <div className="text-2xl font-bold text-green-700">{stats.weekKnowledge}</div>
          <div className="text-xs text-green-600 mt-1">本周新增知识</div>
        </div>
      </div>

      {/* Sub tabs */}
      <div className="flex gap-1 mb-4 border-b">
        {tabs.map(t => (
          <button
            key={t.key}
            onClick={() => setSubTab(t.key)}
            className={`px-4 py-2 text-sm font-medium border-b-2 -mb-px ${
              subTab === t.key
                ? 'border-violet-500 text-violet-700'
                : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
          >
            {t.label}{t.count !== undefined && `(${t.count})`}
          </button>
        ))}
      </div>

      {/* Pending tab */}
      {subTab === 'pending' && (
        <div className="space-y-3">
          {pending.length === 0 && <p className="text-sm text-gray-400">暂无待人工处理的咨询</p>}
          {pending.map(c => (
            <div key={c.id} className="border rounded-lg p-4 bg-white">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-gray-800">
                    {c.workerName} - {c.askerName}({c.askerRole})
                  </span>
                  <span className="text-xs bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded">待人工</span>
                </div>
                <span className="text-xs text-gray-400">{c.createdAt}</span>
              </div>

              {/* Messages */}
              <div className="space-y-2 mb-3">
                {c.messages.map((m, i) => (
                  <div key={i} className={`text-sm ${m.role === 'user' ? 'text-gray-800' : m.role === 'ai' ? 'text-blue-700' : 'text-violet-700'}`}>
                    <span className="font-medium text-xs text-gray-500 mr-1">
                      {m.role === 'user' ? '提问' : m.role === 'ai' ? 'AI回复' : '人工回复'}:
                    </span>
                    {m.content}
                  </div>
                ))}
              </div>

              {c.knowledgeGap && (
                <div className="text-xs text-amber-600 bg-amber-50 rounded px-2 py-1 mb-3">
                  AI判断: 超出知识库范围 - {c.knowledgeGap}
                </div>
              )}

              {/* Reply area */}
              {replyingId === c.id ? (
                <div className="mt-2">
                  <textarea
                    value={replyText}
                    onChange={e => setReplyText(e.target.value)}
                    className="w-full border rounded px-3 py-2 text-sm h-16 resize-none mb-2"
                    placeholder="输入回复内容..."
                    autoFocus
                  />
                  <div className="flex gap-2">
                    <button
                      onClick={() => handleReply(c.id)}
                      className="px-3 py-1 text-xs rounded bg-violet-600 text-white hover:bg-violet-700"
                    >
                      发送回复
                    </button>
                    <button
                      onClick={() => { setReplyingId(null); setReplyText(''); }}
                      className="px-3 py-1 text-xs rounded border border-gray-300 text-gray-600"
                    >
                      取消
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex gap-2 mt-2">
                  <button
                    onClick={() => setReplyingId(c.id)}
                    className="px-2.5 py-1 text-xs rounded border border-gray-300 bg-white hover:bg-gray-50 text-gray-700"
                  >
                    回复
                  </button>
                  <button
                    onClick={() => handleEscalateToRisk(c)}
                    className="px-2.5 py-1 text-xs rounded border border-red-200 bg-red-50 hover:bg-red-100 text-red-600"
                  >
                    转为风险事件
                  </button>
                  <button className="px-2.5 py-1 text-xs rounded border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-600">
                    补充知识库
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* AI resolved tab */}
      {subTab === 'resolved' && (
        <div className="space-y-2">
          {resolved.length === 0 && <p className="text-sm text-gray-400">暂无已解决的咨询</p>}
          {resolved.map(c => (
            <div key={c.id} className="border rounded-lg p-3 bg-gray-50">
              <div className="flex items-center justify-between mb-1">
                <span className="text-sm font-medium text-gray-700">
                  {c.workerName} - {c.askerName}({c.askerRole})
                </span>
                <div className="flex items-center gap-2">
                  {c.aiResolved && <span className="text-xs bg-green-100 text-green-700 px-1.5 py-0.5 rounded">AI已答</span>}
                  {c.humanReplyBy && <span className="text-xs bg-violet-100 text-violet-700 px-1.5 py-0.5 rounded">人工已答</span>}
                  <span className="text-xs text-gray-400">{c.createdAt}</span>
                </div>
              </div>
              <p className="text-xs text-gray-600 truncate">
                Q: {c.messages[0]?.content}
              </p>
              {c.messages.find(m => m.role === 'ai') && (
                <p className="text-xs text-blue-600 truncate mt-0.5">
                  A: {c.messages.find(m => m.role === 'ai')?.content}
                </p>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Knowledge base tab */}
      {subTab === 'knowledge' && (
        <div>
          {/* Filters */}
          <div className="flex items-center gap-3 mb-4">
            <select
              value={kbCategory}
              onChange={e => setKbCategory(e.target.value)}
              className="border rounded px-3 py-1.5 text-sm"
            >
              {categories.map(c => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <input
              type="text"
              value={kbSearch}
              onChange={e => setKbSearch(e.target.value)}
              className="border rounded px-3 py-1.5 text-sm flex-1"
              placeholder="搜索问题或答案..."
            />
            <button
              onClick={() => setShowKbForm(true)}
              className="px-3 py-1.5 text-sm rounded bg-violet-600 text-white hover:bg-violet-700 whitespace-nowrap"
            >
              + 新增知识条目
            </button>
          </div>

          {/* Table */}
          <div className="border rounded-lg overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-3 py-2 text-left text-xs font-medium text-gray-500">分类</th>
                  <th className="px-3 py-2 text-left text-xs font-medium text-gray-500">问题模板</th>
                  <th className="px-3 py-2 text-left text-xs font-medium text-gray-500">答案摘要</th>
                  <th className="px-3 py-2 text-center text-xs font-medium text-gray-500">命中次数</th>
                  <th className="px-3 py-2 text-center text-xs font-medium text-gray-500">更新时间</th>
                  <th className="px-3 py-2 text-center text-xs font-medium text-gray-500">操作</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {filteredKb.map(k => (
                  <tr key={k.id} className="hover:bg-gray-50">
                    <td className="px-3 py-2 text-xs">
                      <span className="bg-gray-100 text-gray-600 px-1.5 py-0.5 rounded">{k.category}</span>
                    </td>
                    <td className="px-3 py-2 text-xs text-gray-800">{k.question}</td>
                    <td className="px-3 py-2 text-xs text-gray-600 max-w-xs truncate">{k.answer}</td>
                    <td className="px-3 py-2 text-xs text-center text-gray-500">{k.hitCount}次</td>
                    <td className="px-3 py-2 text-xs text-center text-gray-400">{k.updatedAt}</td>
                    <td className="px-3 py-2 text-center">
                      <button className="text-xs text-violet-600 hover:underline">编辑</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-2 text-xs text-gray-400">知识条目总数: {knowledgeItems.length}</div>
        </div>
      )}

      {/* New knowledge item modal */}
      {showKbForm && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-md p-6">
            <h3 className="text-lg font-semibold mb-4">新增知识条目</h3>

            <label className="block text-sm font-medium text-gray-700 mb-1">分类</label>
            <input
              type="text"
              value={kbFormCategory}
              onChange={e => setKbFormCategory(e.target.value)}
              className="w-full border rounded px-3 py-2 text-sm mb-3"
              placeholder="如: 康复训练-通用"
            />

            <label className="block text-sm font-medium text-gray-700 mb-1">问题模板</label>
            <input
              type="text"
              value={kbFormQuestion}
              onChange={e => setKbFormQuestion(e.target.value)}
              className="w-full border rounded px-3 py-2 text-sm mb-3"
              placeholder="常见问题描述"
            />

            <label className="block text-sm font-medium text-gray-700 mb-1">答案</label>
            <textarea
              value={kbFormAnswer}
              onChange={e => setKbFormAnswer(e.target.value)}
              className="w-full border rounded px-3 py-2 text-sm mb-4 h-24 resize-none"
              placeholder="标准答案内容..."
            />

            <div className="flex justify-end gap-2">
              <button
                onClick={() => setShowKbForm(false)}
                className="px-4 py-2 text-sm rounded border border-gray-300 text-gray-600 hover:bg-gray-50"
              >
                取消
              </button>
              <button
                onClick={handleAddKb}
                disabled={!kbFormCategory || !kbFormQuestion || !kbFormAnswer}
                className="px-4 py-2 text-sm rounded bg-violet-600 text-white hover:bg-violet-700 disabled:opacity-50"
              >
                保存
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default WcAiConsultPanel;
