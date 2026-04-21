import React, { useState } from 'react';
import { Play, Eye, AlertTriangle, CheckCircle2, Loader2, Zap, Database, FileSearch, RotateCcw } from 'lucide-react';
import {
  adminOrchestrateDryRun,
  adminOrchestrateExecute,
  type WorkflowDryRunPreviewDto,
  type WorkflowOrchestrateResultDto,
} from '../api';

const DEMO_PERSONAS: Array<{ key: string; label: string; disease: string }> = [
  { key: 'li_father', label: '李长护', disease: '脑卒中 + HTN (R3)' },
  { key: 'li_mother', label: '王双控', disease: '2 型糖尿病 + HTN (R2)' },
  { key: 'li_main', label: '李健', disease: '健康人群' },
  { key: 'li_wife', label: '张安康', disease: '健康人群' },
  { key: 'liu_h3', label: '刘三高', disease: 'HTN+DM+LIPID (R2)' },
  { key: 'zhao_ascvd', label: '赵四病', disease: 'CHD+HTN+DM+LIPID (R3)' },
  { key: 'bf01_wu', label: '吴糖控', disease: 'DM (R2)' },
  { key: 'bf01_zhao', label: '赵冠心', disease: 'CHD (R2-R3)' },
  { key: 'chen_lipid', label: '陈一脂', disease: 'LIPID (R0-R1)' },
];

type Stage = 'idle' | 'drafted' | 'executed';

const OrchestrateToolboxPage: React.FC = () => {
  const [personaKey, setPersonaKey] = useState('li_mother');
  const [customPersona, setCustomPersona] = useState('');
  const [realtime, setRealtime] = useState(false);
  const [stage, setStage] = useState<Stage>('idle');
  const [preview, setPreview] = useState<WorkflowDryRunPreviewDto | null>(null);
  const [result, setResult] = useState<WorkflowOrchestrateResultDto | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const effectivePersona = customPersona.trim() || personaKey;

  const onDryRun = async () => {
    if (!effectivePersona) {
      setError('请选择或输入 personaKey');
      return;
    }
    setBusy(true);
    setError(null);
    setPreview(null);
    setResult(null);
    try {
      const data = await adminOrchestrateDryRun(effectivePersona, realtime);
      setPreview(data);
      setStage('drafted');
    } catch (e: any) {
      setError(e?.message ?? 'Dry-run 失败');
      setStage('idle');
    } finally {
      setBusy(false);
    }
  };

  const onExecute = async () => {
    if (stage !== 'drafted') return;
    if (!window.confirm(`确认对 ${effectivePersona} 执行 orchestrate?\n\n这会创建真实的 Plan / Bundle / Step 记录,不可撤销(只能通过 Plan close 级联关闭)。`)) {
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const data = await adminOrchestrateExecute(effectivePersona, realtime);
      setResult(data);
      setStage('executed');
    } catch (e: any) {
      setError(e?.message ?? '执行失败');
    } finally {
      setBusy(false);
    }
  };

  const reset = () => {
    setStage('idle');
    setPreview(null);
    setResult(null);
    setError(null);
  };

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-bold text-gray-900 flex items-center gap-2">
            <Zap className="w-5 h-5 text-amber-500" />
            Orchestrate 工具台
          </h1>
          <p className="text-xs text-gray-500 mt-1">
            手动触发综合管理计划编排 · 必须先 Dry-run 预览才可执行 · signals 后端内部按 personaKey 自动捞(防伪造)
          </p>
        </div>
      </div>

      {/* Step 1 · 配置 */}
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden mb-4">
        <div className="px-5 py-3 border-b border-gray-100 bg-gray-50/60">
          <h2 className="text-sm font-bold text-gray-800">1. 选择 Persona</h2>
        </div>
        <div className="p-5 space-y-4">
          <div>
            <label className="block text-xs font-bold text-gray-600 mb-2">Demo Persona</label>
            <div className="grid grid-cols-3 gap-2">
              {DEMO_PERSONAS.map((p) => {
                const selected = personaKey === p.key && !customPersona.trim();
                return (
                  <button
                    key={p.key}
                    onClick={() => {
                      setPersonaKey(p.key);
                      setCustomPersona('');
                      reset();
                    }}
                    className={`text-left p-3 rounded-lg border transition-colors ${
                      selected
                        ? 'border-indigo-500 bg-indigo-50 ring-2 ring-indigo-200'
                        : 'border-gray-200 hover:bg-gray-50'
                    }`}
                  >
                    <div className="text-sm font-bold text-gray-900">{p.label}</div>
                    <div className="text-[10px] font-mono text-gray-400">{p.key}</div>
                    <div className="text-[10px] text-gray-500 mt-0.5">{p.disease}</div>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-600 mb-2">或自定义 personaKey</label>
            <input
              type="text"
              placeholder="比如 li_child(将覆盖上方选择)"
              value={customPersona}
              onChange={(e) => {
                setCustomPersona(e.target.value);
                reset();
              }}
              className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 font-mono"
            />
          </div>

          <div className="flex items-center gap-3">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={realtime}
                onChange={(e) => {
                  setRealtime(e.target.checked);
                  reset();
                }}
                className="w-4 h-4"
              />
              <span className="text-xs font-bold text-gray-700">
                实时重算 CFE feature (realtime=true)
              </span>
            </label>
            <span className="text-[10px] text-gray-400">
              {realtime
                ? '慢 · 排查用:跑 CfeEvaluationEngine 现场评估'
                : '快 · 常规:读 cfe_feature_result 缓存'}
            </span>
          </div>
        </div>
      </div>

      {/* Step 2 · Dry-run */}
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden mb-4">
        <div className="px-5 py-3 border-b border-gray-100 bg-gray-50/60 flex items-center justify-between">
          <h2 className="text-sm font-bold text-gray-800">2. Dry-run 预览(必须先跑)</h2>
          <div className="flex items-center gap-2">
            <button
              onClick={onDryRun}
              disabled={busy || !effectivePersona}
              className="bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-bold px-4 py-2 rounded-lg flex items-center gap-2"
            >
              {busy && stage === 'idle' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Eye className="w-4 h-4" />
              )}
              Dry-run
            </button>
            {(stage !== 'idle' || preview) && (
              <button
                onClick={reset}
                className="text-xs bg-gray-100 hover:bg-gray-200 px-3 py-2 rounded-lg text-gray-600 flex items-center gap-1"
              >
                <RotateCcw className="w-3 h-3" />
                清空
              </button>
            )}
          </div>
        </div>
        {preview && (
          <div className="p-5">
            <PreviewPanel preview={preview} />
          </div>
        )}
      </div>

      {/* Step 3 · 确认执行 */}
      {preview && stage === 'drafted' && (
        <div className="bg-white rounded-xl border-2 border-red-200 overflow-hidden mb-4">
          <div className="px-5 py-3 border-b border-red-100 bg-red-50/60 flex items-center justify-between">
            <h2 className="text-sm font-bold text-red-700 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4" />
              3. 确认执行(不可撤销)
            </h2>
          </div>
          <div className="p-5 space-y-3">
            <p className="text-xs text-gray-600">
              以上预览结果符合预期后,点下方按钮执行真实 orchestrate:
              <br />
              · 会创建 {preview.proposedBundles.length} 个 Bundle instance(持久化到 DB)
              <br />
              · 会创建或复用 {preview.planDecisions.length} 个 Plan
              <br />
              · 发布 BundleActivated / PlanActivated 事件,落 health_event_log + plan_change_log 审计
            </p>
            <button
              onClick={onExecute}
              disabled={busy}
              className="bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white text-sm font-bold px-4 py-2 rounded-lg flex items-center gap-2"
            >
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
              确认执行 Orchestrate
            </button>
          </div>
        </div>
      )}

      {/* Step 4 · 结果 */}
      {result && stage === 'executed' && (
        <div className="bg-white rounded-xl border-2 border-emerald-200 overflow-hidden mb-4">
          <div className="px-5 py-3 border-b border-emerald-100 bg-emerald-50/60">
            <h2 className="text-sm font-bold text-emerald-700 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4" />
              执行成功
            </h2>
          </div>
          <div className="p-5 space-y-3">
            <div className="grid grid-cols-3 gap-3">
              <Stat label="executionId" value={result.executionId} mono />
              <Stat label="激活 Bundle 数" value={String(result.activatedBundleInstanceIds.length)} />
              <Stat label="Plan 决策数" value={String(result.planDecisions.length)} />
            </div>
            {result.activatedBundleInstanceIds.length > 0 && (
              <div>
                <div className="text-[10px] font-bold text-gray-600 uppercase tracking-wider mb-1">
                  Activated Bundle IDs
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {result.activatedBundleInstanceIds.map((id) => (
                    <span
                      key={id}
                      className="font-mono text-xs bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded"
                    >
                      #{id}
                    </span>
                  ))}
                </div>
              </div>
            )}
            <p className="text-xs text-gray-500">
              可到 "Workflow 管理" 页查看新建的 Plan 详情。
            </p>
          </div>
        </div>
      )}

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-sm text-red-700 flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <div>
            <div className="font-bold">操作失败</div>
            <div className="text-xs mt-0.5">{error}</div>
          </div>
        </div>
      )}
    </div>
  );
};

export default OrchestrateToolboxPage;

// ── 子组件 ──────────────────────────────────────────────────────────

const PreviewPanel: React.FC<{ preview: WorkflowDryRunPreviewDto }> = ({ preview }) => {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <Stat label="executionId" value={preview.executionId} mono />
        <Stat label="suppressedExisting" value={String(preview.suppressedExisting)} />
      </div>

      <div>
        <div className="flex items-center gap-2 mb-2">
          <Database className="w-4 h-4 text-indigo-600" />
          <h3 className="text-sm font-bold text-gray-800">触发的 Signals(TRUE feature)</h3>
          <span className="text-xs text-gray-400">{preview.signalsTriggered.length} 条</span>
        </div>
        {preview.signalsTriggered.length === 0 ? (
          <p className="text-xs text-gray-400 text-center py-3">无 TRUE feature · 无法触发任何 bundle</p>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {preview.signalsTriggered.map((s) => (
              <span
                key={s}
                className="font-mono text-[11px] bg-indigo-50 text-indigo-700 border border-indigo-100 px-2 py-0.5 rounded"
              >
                {s}
              </span>
            ))}
          </div>
        )}
      </div>

      <div>
        <div className="flex items-center gap-2 mb-2">
          <FileSearch className="w-4 h-4 text-blue-600" />
          <h3 className="text-sm font-bold text-gray-800">仲裁产出的 Bundle</h3>
          <span className="text-xs text-gray-400">{preview.proposedBundles.length} 个</span>
        </div>
        {preview.proposedBundles.length === 0 ? (
          <p className="text-xs text-gray-400 text-center py-3">无 bundle · 所有 trigger_map 均不满足</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {preview.proposedBundles.map((b, i) => (
              <span
                key={`${b}-${i}`}
                className="text-xs font-bold bg-blue-50 text-blue-700 border border-blue-100 px-2.5 py-1 rounded-md"
              >
                {b}
              </span>
            ))}
          </div>
        )}
      </div>

      <div>
        <div className="flex items-center gap-2 mb-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          <h3 className="text-sm font-bold text-gray-800">Plan 决策</h3>
          <span className="text-xs text-gray-400">{preview.planDecisions.length} 条</span>
        </div>
        {preview.planDecisions.length === 0 ? (
          <p className="text-xs text-gray-400 text-center py-3">无 plan 决策</p>
        ) : (
          <div className="space-y-1.5">
            {preview.planDecisions.map((d, i) => (
              <div
                key={i}
                className="flex items-center gap-3 bg-white border border-gray-200 rounded-md p-2.5"
              >
                <span
                  className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                    d.decisionType === 'NEW_PLAN'
                      ? 'bg-emerald-50 text-emerald-600 border border-emerald-100'
                      : d.decisionType === 'ATTACH_TO_EXISTING'
                        ? 'bg-blue-50 text-blue-600 border border-blue-100'
                        : 'bg-gray-50 text-gray-600 border border-gray-100'
                  }`}
                >
                  {d.decisionType}
                </span>
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-mono text-gray-700">
                    {d.planCode ?? '—'}
                    {d.targetPlanId && (
                      <span className="text-gray-400"> · 挂到 Plan #{d.targetPlanId}</span>
                    )}
                  </div>
                  {d.reasonCode && (
                    <div className="text-[10px] text-gray-400 font-mono mt-0.5">{d.reasonCode}</div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

const Stat: React.FC<{ label: string; value: string; mono?: boolean }> = ({ label, value, mono }) => (
  <div className="bg-gray-50 rounded-lg p-3">
    <div className="text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-0.5">{label}</div>
    <div className={`text-sm text-gray-800 ${mono ? 'font-mono' : 'font-bold'} break-all`}>{value}</div>
  </div>
);
