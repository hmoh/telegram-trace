import {
  AlertTriangle,
  CheckCircle2,
  GitCompare,
  Search,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type {
  LogAnalyticsSummary,
  LogSpan,
  TransactionTrace,
} from '../types/logTrace.ts';
import type { EncodingType, MessageModel } from '../types/telegram.ts';
import { ResponseModelParserPanel } from './ResponseModelParserPanel.tsx';

interface GuidTimelineViewProps {
  summary: LogAnalyticsSummary | null;
  models: MessageModel[];
  encoding: EncodingType;
  selectedGuid: string;
  rspFilter: string;
  onSelectGuid: (guid: string) => void;
  onChangeRspFilter: (code: string) => void;
  onSendToDiff: (trace: TransactionTrace) => void;
}

type TraceFilter = 'ALL' | 'ERROR' | 'SLOW' | 'PAYLOAD';

export function GuidTimelineView({
  summary,
  models,
  encoding,
  selectedGuid,
  rspFilter,
  onSelectGuid,
  onChangeRspFilter,
  onSendToDiff,
}: GuidTimelineViewProps) {
  const [filterMode, setFilterMode] = useState<TraceFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSpanId, setSelectedSpanId] = useState('');
  const [parseModelId, setParseModelId] = useState<string>(
    models[0]?.id || ''
  );

  const filteredTraces = useMemo(() => {
    if (!summary) return [];
    const q = searchQuery.trim().toLowerCase();
    return summary.traces.filter((tr) => {
      if (filterMode === 'ERROR' && !tr.hasError) return false;
      if (filterMode === 'SLOW' && tr.totalDurationMs < 500) return false;
      if (filterMode === 'PAYLOAD' && !tr.hasPayload) return false;
      if (rspFilter && !tr.spans.some((s) => s.rspCode === rspFilter)) {
        return false;
      }
      if (!q) return true;
      return (
        tr.guid.toLowerCase().includes(q) ||
        tr.trCode.toLowerCase().includes(q) ||
        tr.finalRspCode.toLowerCase().includes(q)
      );
    });
  }, [summary, filterMode, searchQuery, rspFilter]);

  const activeTrace = useMemo(
    () =>
      filteredTraces.find((t) => t.guid === selectedGuid) || filteredTraces[0],
    [filteredTraces, selectedGuid]
  );

  useEffect(() => {
    if (!activeTrace) {
      setSelectedSpanId('');
      return;
    }
    const payloadSpan =
      activeTrace.spans.find((s) => Boolean(s.extractedPayload)) ||
      activeTrace.spans[0];
    setSelectedSpanId(payloadSpan?.id || '');

    // Auto-select matching model by trCode if available
    const matchedModel = models.find(
      (m) => m.code === activeTrace.trCode
    );
    if (matchedModel) {
      setParseModelId(matchedModel.id);
    }
  }, [activeTrace, models]);

  const activeSpan: LogSpan | undefined = useMemo(
    () =>
      activeTrace?.spans.find((s) => s.id === selectedSpanId) ||
      activeTrace?.spans[0],
    [activeTrace, selectedSpanId]
  );

  if (!summary) {
    return (
      <div className="flex-1 flex items-center justify-center bg-[#0B1120] text-sm text-[#94A3B8]">
        분석할 로그를 먼저 로드해 주세요.
      </div>
    );
  }

  return (
    <div className="flex-1 flex min-h-0 overflow-hidden bg-[#0B1120]">
      {/* Left GUID List */}
      <div className="w-80 shrink-0 border-r border-[#293548] bg-[#0F172A]/70 flex flex-col">
        <div className="p-3 border-b border-[#293548] space-y-2.5">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="GUID, 거래코드, 응답코드..."
              className="w-full bg-[#162032] border border-[#293548] rounded pl-8 pr-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-[#38BDF8]"
            />
          </div>

          <div className="flex items-center gap-1">
            {(
              [
                { id: 'ALL', label: '전체' },
                { id: 'ERROR', label: '오류' },
                { id: 'SLOW', label: '지연 500ms+' },
                { id: 'PAYLOAD', label: '전문포함' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilterMode(f.id)}
                className={`px-2 py-1 rounded text-[11px] font-medium whitespace-nowrap ${
                  filterMode === f.id
                    ? 'bg-[#38BDF8] text-[#0B1120] font-semibold'
                    : 'bg-[#162032] text-[#94A3B8] hover:text-white'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {rspFilter && (
            <div className="flex items-center justify-between text-[11px] text-[#38BDF8]">
              <span>응답코드 필터: {rspFilter}</span>
              <button
                type="button"
                onClick={() => onChangeRspFilter('')}
                className="underline"
              >
                해제
              </button>
            </div>
          )}
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-[#1E293B]">
          {filteredTraces.length === 0 ? (
            <div className="p-6 text-center text-xs text-[#94A3B8]">
              조건에 맞는 거래가 없습니다.
            </div>
          ) : (
            filteredTraces.map((tr) => {
              const isSel = activeTrace?.guid === tr.guid;
              return (
                <button
                  key={tr.guid}
                  type="button"
                  onClick={() => onSelectGuid(tr.guid)}
                  className={`w-full text-left px-3.5 py-2.5 transition-colors ${
                    isSel ? 'bg-[#162032]' : 'hover:bg-[#162032]/50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-white truncate">
                      {tr.guid}
                    </span>
                    <span
                      className={`font-mono tabular-nums text-[11px] shrink-0 ${
                        tr.hasError ? 'text-[#F87171]' : 'text-[#4ADE80]'
                      }`}
                    >
                      {tr.finalRspCode}
                    </span>
                  </div>
                  <div className="mt-1 flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums text-[#94A3B8]">
                    <span className="truncate">
                      {tr.systems.join(' → ')}
                    </span>
                    <span
                      className={
                        tr.totalDurationMs >= 500
                          ? 'text-[#FBBF24]'
                          : 'text-[#CBD5E1]'
                      }
                    >
                      {tr.totalDurationMs}ms
                    </span>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Right E2E Waterfall & Payload Model Inspector */}
      <div className="flex-1 flex flex-col min-h-0 overflow-y-auto p-6 space-y-6">
        {activeTrace ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#293548] pb-4">
              <div>
                <div className="flex items-center gap-2.5">
                  <h2 className="text-base font-semibold font-mono text-white">
                    {activeTrace.guid}
                  </h2>
                  {activeTrace.hasError ? (
                    <span className="inline-flex items-center gap-1 text-xs text-[#F87171]">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      <span>오류 포함</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs text-[#4ADE80]">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>정상 완료</span>
                    </span>
                  )}
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-xs font-mono tabular-nums text-[#94A3B8]">
                  <span>경로 {activeTrace.systems.join(' → ')}</span>
                  <span aria-hidden="true">·</span>
                  <span>총 소요 {activeTrace.totalDurationMs}ms</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    최대 병목 {activeTrace.bottleneckSystem} (
                    {activeTrace.bottleneckMs}ms)
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onSendToDiff(activeTrace)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-[#293548] bg-[#162032] text-xs text-[#E2E8F0] hover:border-[#38BDF8] whitespace-nowrap"
              >
                <GitCompare className="w-3.5 h-3.5 text-[#38BDF8]" />
                <span>스마트 Diff 비교로 보내기</span>
              </button>
            </div>

            {/* Waterfall Timeline */}
            <div className="border border-[#293548] rounded-md bg-[#0F172A] divide-y divide-[#1E293B]">
              {activeTrace.spans.map((sp) => {
                const isSel = activeSpan?.id === sp.id;
                const totalSpanWindow = Math.max(1, activeTrace.totalDurationMs);
                const offsetPct = Math.min(
                  92,
                  Math.max(
                    0,
                    Math.round(
                      ((sp.timestampMs - activeTrace.startTimeMs) /
                        totalSpanWindow) *
                        100
                    )
                  )
                );
                const widthPct = Math.max(
                  4,
                  Math.min(
                    100 - offsetPct,
                    Math.round(((sp.elapsedMs || 15) / totalSpanWindow) * 100)
                  )
                );

                return (
                  <div
                    key={sp.id}
                    onClick={() => setSelectedSpanId(sp.id)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedSpanId(sp.id);
                      }
                    }}
                    className={`p-3.5 cursor-pointer transition-colors space-y-2 ${
                      isSel ? 'bg-[#162032]' : 'hover:bg-[#162032]/50'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2 font-mono">
                        <span className="text-[#38BDF8] font-semibold">
                          [{sp.system}]
                        </span>
                        <span
                          className={
                            sp.isError ? 'text-[#F87171]' : 'text-[#4ADE80]'
                          }
                        >
                          {sp.level}
                        </span>
                        <span className="text-[#94A3B8]">
                          {sp.timestampRaw}
                        </span>
                        <span className="text-[#64748B]">
                          ({sp.sourceFile}:{sp.lineNumber})
                        </span>
                      </div>

                      <div className="flex items-center gap-2 font-mono tabular-nums text-[#CBD5E1]">
                        {sp.payloadFormat && (
                          <span className="text-[#38BDF8]">
                            {sp.payloadFormat} 전문
                          </span>
                        )}
                        <span>RSP {sp.rspCode || '-'}</span>
                        <span>{sp.elapsedMs ?? '-'}ms</span>
                      </div>
                    </div>

                    {/* Waterfall Bar */}
                    <div className="h-2 rounded-full bg-[#0B1120] relative overflow-hidden">
                      <div
                        className={`absolute top-0 bottom-0 rounded-full ${
                          sp.isError
                            ? 'bg-[#DC2626]'
                            : (sp.elapsedMs || 0) >= 500
                              ? 'bg-[#D97706]'
                              : 'bg-[#38BDF8]'
                        }`}
                        style={{
                          left: `${offsetPct}%`,
                          width: `${widthPct}%`,
                        }}
                      />
                    </div>

                    <div className="font-mono text-[11px] text-[#94A3B8] truncate">
                      {sp.rawLine}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Selected Span Detail & Extracted Payload Parser */}
            {activeSpan && (
              <div className="border border-[#293548] rounded-md bg-[#0F172A] p-4 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-white">
                    선택 스팬 상세 · 전문 추출 파싱
                  </h3>
                  <span className="text-xs font-mono text-[#94A3B8]">
                    {activeSpan.sourceFile} · {activeSpan.lineNumber}행
                  </span>
                </div>

                <pre className="p-3 rounded border border-[#293548] bg-[#0B1120] font-mono text-xs text-[#CBD5E1] whitespace-pre-wrap break-all">
                  {activeSpan.rawLine}
                </pre>

                {activeSpan.hexRaw && (
                  <div className="space-y-1">
                    <div className="text-xs font-mono text-[#94A3B8]">
                      추출된 Hex 덤프 ({encoding.toUpperCase()} 디코딩 적용됨)
                    </div>
                    <pre className="p-2.5 rounded border border-[#293548] bg-[#0B1120] font-mono text-[11px] text-[#94A3B8] whitespace-pre-wrap break-all">
                      {activeSpan.hexRaw}
                    </pre>
                  </div>
                )}

                {activeSpan.extractedPayload ? (
                  <ResponseModelParserPanel
                    rawResponse={activeSpan.extractedPayload}
                    encoding={encoding}
                    modelId={parseModelId}
                    allModels={models}
                    onChangeModelId={setParseModelId}
                  />
                ) : (
                  <div className="text-xs text-[#94A3B8]">
                    이 로그 라인에서는 Flat 또는 Hex 전문 페이로드가 감지되지
                    않았습니다. (`REQ=`, `RES=`, `MSG=`, `HEX=` 패턴이 있는
                    스팬을 선택하세요.)
                  </div>
                )}
              </div>
            )}
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center text-xs text-[#94A3B8]">
            좌측 목록에서 추적할 거래 GUID를 선택하세요.
          </div>
        )}
      </div>
    </div>
  );
}
