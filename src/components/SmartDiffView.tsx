import { Plus, RotateCcw, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type {
  DiffIgnoreRule,
  LogAnalyticsSummary,
  TransactionTrace,
} from '../types/logTrace.ts';
import type { EncodingType, MessageModel } from '../types/telegram.ts';
import {
  computeFieldLevelDiff,
  computeSmartLineDiff,
} from '../utils/logDiff.ts';

interface SmartDiffViewProps {
  summary: LogAnalyticsSummary | null;
  models: MessageModel[];
  encoding: EncodingType;
  ignoreRules: DiffIgnoreRule[];
  preselectedErrorGuid?: string;
  onChangeIgnoreRules: (rules: DiffIgnoreRule[]) => void;
  onResetIgnoreRules: () => void;
}

export function SmartDiffView({
  summary,
  models,
  encoding,
  ignoreRules,
  preselectedErrorGuid,
  onChangeIgnoreRules,
  onResetIgnoreRules,
}: SmartDiffViewProps) {
  const normalTraces = useMemo(
    () => (summary?.traces || []).filter((t) => !t.hasError),
    [summary]
  );
  const errorTraces = useMemo(
    () => (summary?.traces || []).filter((t) => t.hasError),
    [summary]
  );

  const [leftGuid, setLeftGuid] = useState<string>('');
  const [rightGuid, setRightGuid] = useState<string>('');
  const [diffMode, setDiffMode] = useState<'line' | 'field'>('line');
  const [hideIdentical, setHideIdentical] = useState(true);
  const [selectedModelId, setSelectedModelId] = useState<string>(
    models[0]?.id || ''
  );
  const [newPattern, setNewPattern] = useState('');
  const [newLabel, setNewLabel] = useState('');

  useEffect(() => {
    if (!leftGuid && normalTraces[0]) {
      setLeftGuid(normalTraces[0].guid);
    }
  }, [normalTraces, leftGuid]);

  useEffect(() => {
    if (preselectedErrorGuid) {
      setRightGuid(preselectedErrorGuid);
    } else if (!rightGuid && errorTraces[0]) {
      setRightGuid(errorTraces[0].guid);
    }
  }, [preselectedErrorGuid, errorTraces, rightGuid]);

  const allTraces: TransactionTrace[] = summary?.traces || [];
  const leftTrace = useMemo(
    () => allTraces.find((t) => t.guid === leftGuid) || normalTraces[0],
    [allTraces, leftGuid, normalTraces]
  );
  const rightTrace = useMemo(
    () => allTraces.find((t) => t.guid === rightGuid) || errorTraces[0],
    [allTraces, rightGuid, errorTraces]
  );

  const leftRawText = useMemo(
    () => (leftTrace ? leftTrace.spans.map((s) => s.rawLine).join('\n') : ''),
    [leftTrace]
  );
  const rightRawText = useMemo(
    () => (rightTrace ? rightTrace.spans.map((s) => s.rawLine).join('\n') : ''),
    [rightTrace]
  );

  const lineDiffs = useMemo(
    () => computeSmartLineDiff(leftRawText, rightRawText, ignoreRules),
    [leftRawText, rightRawText, ignoreRules]
  );

  const visibleLineDiffs = useMemo(
    () =>
      hideIdentical ? lineDiffs.filter((d) => d.type !== 'SAME') : lineDiffs,
    [lineDiffs, hideIdentical]
  );

  const leftPayload = useMemo(
    () =>
      leftTrace?.spans.find((s) => Boolean(s.extractedPayload))
        ?.extractedPayload || '',
    [leftTrace]
  );
  const rightPayload = useMemo(
    () =>
      rightTrace?.spans.find((s) => Boolean(s.extractedPayload))
        ?.extractedPayload || '',
    [rightTrace]
  );

  const selectedModel = useMemo(
    () => models.find((m) => m.id === selectedModelId) || models[0],
    [models, selectedModelId]
  );

  const fieldDiffs = useMemo(() => {
    if (!selectedModel || (!leftPayload && !rightPayload)) return [];
    return computeFieldLevelDiff(
      leftPayload,
      rightPayload,
      selectedModel,
      models,
      encoding
    );
  }, [selectedModel, leftPayload, rightPayload, models, encoding]);

  if (!summary) {
    return (
      <div className="flex-1 flex items-center justify-center bg-[#0B1120] text-sm text-[#94A3B8]">
        분석할 로그를 먼저 로드해 주세요.
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto bg-[#0B1120] p-6 space-y-6">
      {/* Comparison Selectors */}
      <div className="p-4 border border-[#293548] rounded-md bg-[#0F172A] grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
        <div>
          <label className="block text-[#4ADE80] font-medium mb-1">
            기준 거래 (정상)
          </label>
          <select
            value={leftTrace?.guid || ''}
            onChange={(e) => setLeftGuid(e.target.value)}
            className="w-full bg-[#162032] border border-[#293548] rounded px-2.5 py-1.5 font-mono text-white"
          >
            {allTraces.map((t) => (
              <option key={t.guid} value={t.guid}>
                {t.guid} ({t.hasError ? '오류' : '정상'} · {t.finalRspCode} ·{' '}
                {t.totalDurationMs}ms)
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[#F87171] font-medium mb-1">
            비교 거래 (오류 · 이상)
          </label>
          <select
            value={rightTrace?.guid || ''}
            onChange={(e) => setRightGuid(e.target.value)}
            className="w-full bg-[#162032] border border-[#293548] rounded px-2.5 py-1.5 font-mono text-white"
          >
            {allTraces.map((t) => (
              <option key={t.guid} value={t.guid}>
                {t.guid} ({t.hasError ? '오류' : '정상'} · {t.finalRspCode} ·{' '}
                {t.totalDurationMs}ms)
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-end justify-between gap-2">
          <div className="flex items-center gap-1 p-1 rounded bg-[#0B1120] border border-[#293548]">
            <button
              type="button"
              onClick={() => setDiffMode('line')}
              className={`px-3 py-1 rounded text-xs font-medium ${
                diffMode === 'line'
                  ? 'bg-[#38BDF8] text-[#0B1120] font-semibold'
                  : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              로그 라인 Diff
            </button>
            <button
              type="button"
              onClick={() => setDiffMode('field')}
              className={`px-3 py-1 rounded text-xs font-medium ${
                diffMode === 'field'
                  ? 'bg-[#38BDF8] text-[#0B1120] font-semibold'
                  : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              전문 필드 Diff
            </button>
          </div>

          <label className="inline-flex items-center gap-1.5 text-[#CBD5E1] cursor-pointer pb-1.5">
            <input
              type="checkbox"
              checked={hideIdentical}
              onChange={(e) => setHideIdentical(e.target.checked)}
            />
            <span>차이 있는 행만</span>
          </label>
        </div>
      </div>

      {/* Noise Ignore Rules */}
      <div className="p-4 border border-[#293548] rounded-md bg-[#0F172A] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-semibold text-white">
              노이즈 마스킹 규칙 (Diff 비교 시 무시)
            </h3>
            <p className="text-[11px] text-[#94A3B8]">
              매 거래마다 달라지는 시각, GUID, UUID, 소요시간, IP를 자동
              치환하여 본질적 차이만 부각합니다.
            </p>
          </div>
          <button
            type="button"
            onClick={onResetIgnoreRules}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#293548] text-xs text-[#94A3B8] hover:text-white"
          >
            <RotateCcw className="w-3 h-3" />
            <span>기본 규칙 복원</span>
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          {ignoreRules.map((rule) => (
            <div
              key={rule.id}
              className="inline-flex items-center gap-2 px-2.5 py-1 rounded border border-[#293548] bg-[#162032] text-xs"
            >
              <label className="inline-flex items-center gap-1.5 cursor-pointer text-[#E2E8F0]">
                <input
                  type="checkbox"
                  checked={rule.enabled}
                  onChange={(e) =>
                    onChangeIgnoreRules(
                      ignoreRules.map((r) =>
                        r.id === rule.id
                          ? { ...r, enabled: e.target.checked }
                          : r
                      )
                    )
                  }
                />
                <span>{rule.label}</span>
              </label>
              <button
                type="button"
                onClick={() =>
                  onChangeIgnoreRules(
                    ignoreRules.filter((r) => r.id !== rule.id)
                  )
                }
                className="text-[#64748B] hover:text-[#F87171]"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <input
            type="text"
            value={newLabel}
            onChange={(e) => setNewLabel(e.target.value)}
            placeholder="규칙 이름 (예: 세션ID)"
            className="w-44 bg-[#162032] border border-[#293548] rounded px-2.5 py-1.5 text-white"
          />
          <input
            type="text"
            value={newPattern}
            onChange={(e) => setNewPattern(e.target.value)}
            placeholder="무시할 정규식 패턴 (예: SID=[A-Z0-9]+)"
            className="flex-1 min-w-[220px] bg-[#162032] border border-[#293548] rounded px-2.5 py-1.5 font-mono text-white"
          />
          <button
            type="button"
            onClick={() => {
              if (!newPattern.trim()) return;
              onChangeIgnoreRules([
                ...ignoreRules,
                {
                  id: `ign_${Date.now()}`,
                  label: newLabel.trim() || newPattern.trim(),
                  enabled: true,
                  pattern: newPattern.trim(),
                  replacement: '<MASKED>',
                },
              ]);
              setNewLabel('');
              setNewPattern('');
            }}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-[#162032] border border-[#293548] text-white hover:border-[#38BDF8]"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>규칙 추가</span>
          </button>
        </div>
      </div>

      {/* Diff Output */}
      {diffMode === 'line' ? (
        <div className="border border-[#293548] rounded-md bg-[#0F172A] overflow-hidden">
          <div className="px-4 py-2.5 bg-[#162032] border-b border-[#293548] flex items-center justify-between text-xs">
            <span className="font-semibold text-white">
              노이즈 제거 라인 Diff ({visibleLineDiffs.length}행 표시)
            </span>
            <div className="flex items-center gap-3 font-mono text-[11px]">
              <span className="text-[#4ADE80]">기준(정상) 전용</span>
              <span className="text-[#F87171]">비교(오류) 전용</span>
            </div>
          </div>

          {visibleLineDiffs.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#94A3B8]">
              노이즈(시각·GUID·소요시간 등)를 제외하면 두 거래의 로그 흐름이
              동일합니다.
            </div>
          ) : (
            <div className="divide-y divide-[#1E293B] font-mono text-xs">
              {visibleLineDiffs.map((d, idx) => (
                <div
                  key={idx}
                  className={`px-4 py-2 whitespace-pre-wrap break-all ${
                    d.type === 'LEFT_ONLY'
                      ? 'bg-[#14532D]/20 text-[#86EFAC]'
                      : d.type === 'RIGHT_ONLY'
                        ? 'bg-[#7F1D1D]/25 text-[#FCA5A5]'
                        : 'text-[#94A3B8]'
                  }`}
                >
                  <span className="inline-block w-6 font-bold select-none">
                    {d.type === 'LEFT_ONLY'
                      ? '-'
                      : d.type === 'RIGHT_ONLY'
                        ? '+'
                        : ' '}
                  </span>
                  <span>
                    {d.type === 'RIGHT_ONLY' ? d.rightLine : d.leftLine}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="border border-[#293548] rounded-md bg-[#0F172A] overflow-hidden">
          <div className="px-4 py-2.5 bg-[#162032] border-b border-[#293548] flex flex-wrap items-center justify-between gap-3 text-xs">
            <span className="font-semibold text-white">
              전문 모델 기준 필드 단위 Diff
            </span>
            <select
              value={selectedModel?.id || ''}
              onChange={(e) => setSelectedModelId(e.target.value)}
              className="bg-[#0F172A] border border-[#293548] rounded px-2.5 py-1 text-white"
            >
              {models.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} ({m.code})
                </option>
              ))}
            </select>
          </div>

          {!leftPayload && !rightPayload ? (
            <div className="p-8 text-center text-xs text-[#94A3B8]">
              선택한 두 거래에 추출된 Flat/Hex 전문 페이로드가 없습니다.
            </div>
          ) : (
            <table className="w-full border-collapse text-left text-xs">
              <thead className="bg-[#162032] border-b border-[#293548] text-[11px] font-semibold text-[#94A3B8]">
                <tr>
                  <th className="py-2 px-3 w-10 text-right">#</th>
                  <th className="py-2 px-3 w-36">필드 ID</th>
                  <th className="py-2 px-3 w-36">필드명</th>
                  <th className="py-2 px-3 w-24 text-right">오프셋</th>
                  <th className="py-2 px-3">정상 거래 값</th>
                  <th className="py-2 px-3">오류 거래 값</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E293B]">
                {fieldDiffs
                  .filter((r) => !hideIdentical || r.changed)
                  .map((row) => (
                    <tr
                      key={`${row.seq}_${row.fieldId}`}
                      className={`h-9 ${
                        row.changed ? 'bg-[#7F1D1D]/15' : 'hover:bg-[#162032]/40'
                      }`}
                    >
                      <td className="px-3 text-right font-mono tabular-nums text-[#64748B]">
                        {row.seq}
                      </td>
                      <td className="px-3 font-mono text-white">
                        {row.fieldId}
                      </td>
                      <td className="px-3 text-[#CBD5E1]">{row.label}</td>
                      <td className="px-3 text-right font-mono tabular-nums text-[#94A3B8]">
                        {row.byteStart}~{row.byteEnd}
                      </td>
                      <td className="px-3 font-mono text-[#4ADE80]">
                        {row.normalValue}
                      </td>
                      <td
                        className={`px-3 font-mono ${
                          row.changed ? 'text-[#F87171] font-semibold' : 'text-[#CBD5E1]'
                        }`}
                      >
                        {row.errorValue}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
}
