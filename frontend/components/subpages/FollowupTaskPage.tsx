import React, { useState } from 'react';
import { ChevronLeft, CheckCircle2, ClipboardList, Clock, AlertCircle, Loader2 } from 'lucide-react';
import { getManagementTasks, submitFollowupAnswer } from '../../api';

interface Props {
  onBack: () => void;
  persona: string;
}

const questions = [
  {
    id: 'q1',
    text: '近一周是否按时服用降压药？',
    options: ['每天都服用', '偶尔漏服（1-2次）', '经常漏服（3次以上）'],
  },
  {
    id: 'q2',
    text: '近一周血压控制情况如何？',
    options: ['控制良好（收缩压<140mmHg）', '偶有偏高', '经常偏高（>160mmHg）'],
  },
  {
    id: 'q3',
    text: '是否出现以下不适症状？',
    options: ['无不适', '轻微头晕或头痛', '胸闷、心悸或气促'],
  },
  {
    id: 'q4',
    text: '饮食和生活习惯近期有哪些变化？',
    options: ['已按建议减少食盐和油脂', '基本未变', '饮食不规律或应酬较多'],
  },
];

const FollowupTaskPage: React.FC<Props> = ({ onBack, persona }) => {
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async () => {
    setSubmitting(true);
    setError('');
    try {
      // Find the followup questionnaire task and submit answers
      const tasks = await getManagementTasks(persona);
      const task = tasks.find(t => t.actionType === 'followup_questionnaire');
      if (task?.id) {
        await submitFollowupAnswer(task.id, persona, answers);
      }
      setSubmitted(true);
    } catch {
      setError('提交失败，请稍后重试');
    } finally {
      setSubmitting(false);
    }
  };

  const allAnswered = questions.every(q => answers[q.id]);
  const hasRisk = answers['q2'] === '经常偏高（>160mmHg）' || answers['q3'] === '胸闷、心悸或气促';

  if (submitted) {
    return (
      <div className="h-full bg-white flex flex-col items-center justify-center p-8 text-center">
        <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mb-6">
          <CheckCircle2 className="w-10 h-10 text-green-600" />
        </div>
        <h2 className="text-xl font-bold text-gray-900 mb-2">问卷已提交</h2>
        <p className="text-gray-500 text-sm mb-2 leading-relaxed">
          家庭医生将查看您的回答并进行评估。
        </p>
        {hasRisk && (
          <div className="w-full bg-orange-50 border border-orange-100 rounded-xl p-4 mb-6 text-left">
            <div className="flex items-center gap-2 text-orange-600 mb-1">
              <AlertCircle className="w-4 h-4" />
              <span className="text-xs font-bold">医生将优先处理您的异常情况</span>
            </div>
            <p className="text-[11px] text-orange-500">您反映了一些需要关注的症状，医生会尽快联系您。</p>
          </div>
        )}
        <p className="text-xs text-gray-400 mb-8">预计1个工作日内回复</p>
        <button onClick={onBack} className="w-full py-3.5 bg-blue-600 text-white rounded-xl font-bold shadow-lg shadow-blue-100">
          返回
        </button>
      </div>
    );
  }

  return (
    <div className="h-full bg-gray-50 flex flex-col">
      <div className="bg-white px-4 py-3 flex items-center border-b border-gray-100 h-[64px] shrink-0">
        <button onClick={onBack} className="p-1 -ml-2">
          <ChevronLeft className="w-6 h-6 text-gray-700" />
        </button>
        <h1 className="text-base font-bold text-gray-900 flex-1 text-center pr-6">随访评估问卷</h1>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {/* 任务来源提示 */}
        <div className="bg-blue-50 border border-blue-100 rounded-2xl p-4 flex gap-3">
          <ClipboardList className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
          <div>
            <p className="text-xs font-bold text-blue-800">家庭医生发起的慢病随访评估</p>
            <p className="text-[10px] text-blue-500 mt-0.5 flex items-center gap-1">
              <Clock className="w-3 h-3" /> 请在今日24:00前完成 · 约2分钟
            </p>
          </div>
        </div>

        {/* 问题列表 */}
        {questions.map((q, qi) => (
          <div key={q.id} className="bg-white rounded-2xl border border-gray-100 p-4 shadow-sm">
            <p className="text-sm font-bold text-gray-900 mb-3">
              {qi + 1}. {q.text}
            </p>
            <div className="space-y-2">
              {q.options.map(opt => (
                <button
                  key={opt}
                  onClick={() => setAnswers(prev => ({ ...prev, [q.id]: opt }))}
                  className={`w-full text-left px-4 py-3 rounded-xl text-sm transition-all border ${
                    answers[q.id] === opt
                      ? 'bg-blue-600 text-white border-blue-600 font-bold'
                      : 'bg-gray-50 text-gray-700 border-gray-100 active:bg-gray-100'
                  }`}
                >
                  {opt}
                </button>
              ))}
            </div>
          </div>
        ))}

        <p className="text-[10px] text-gray-400 text-center pb-2">
          已回答 {Object.keys(answers).length} / {questions.length} 题
        </p>
      </div>

      <div className="bg-white border-t border-gray-100 p-4 shrink-0 space-y-2">
        {error && <p className="text-xs text-red-500 font-bold text-center">{error}</p>}
        <button
          onClick={handleSubmit}
          disabled={!allAnswered || submitting}
          className={`w-full py-3.5 rounded-xl font-bold text-sm transition-all flex items-center justify-center gap-2 ${
            allAnswered && !submitting
              ? 'bg-blue-600 text-white shadow-lg shadow-blue-100 active:scale-[0.98]'
              : 'bg-gray-100 text-gray-400'
          }`}
        >
          {submitting ? <><Loader2 className="w-4 h-4 animate-spin" /> 提交中…</> : '提交问卷'}
        </button>
      </div>
    </div>
  );
};

export default FollowupTaskPage;
