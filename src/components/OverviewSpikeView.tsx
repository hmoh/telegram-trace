import { AlertTriangle, ArrowRight } from 'lucide-react';
import type { LogAnalyticsSummary } from '../types/logTrace.ts';

interface OverviewSpikeViewProps {
  summary: LogAnalyticsSummary | null;
  onJumpToGuid: (guid: string) => void;
  onFilterByRspCode: (code: string) => void;
}

export function OverviewSpikeView({
  summary,
  onJumpToGuid,
  onFilterByRspCode,
}: OverviewSpikeViewProps) {
  if (!summary) {
    return (
      <div className="flex-1 flex items-center justify-center bg-[#0B1120] text-sm text-[#94A3B8]">
        좌측에서 로그 파일을 열거나 상단의 &ldquo;샘플 로그 분석&rdquo;을
        실행하세요.
      </div>
    );
  }

  const maxBucketTotal = Math.max(
    1,
    ...summary.buckets.map((b) => b.totalCount)
  );

  return (
    <div className="flex-1 overflow-y-auto bg-[#0B1120] p-6 space-y-6">
      {/* 4-Column KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 border border-[#293548] rounded-md bg-[#0F172A]">
          <div className="text-xs text-[#94A3B8]">추적된 E2E 거래</div>
          <div className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-white">
            {summary.totalTransactions.toLocaleString()}건
          </div>
          <div className="mt-1 text-[11px] font-mono tabular-nums text-[#64748B]">
            파싱 {summary.matchedLines.toLocaleString()} / 전체{' '}
            {summary.totalLines.toLocaleString()}행
          </div>
        </div>

        <div className="p-4 border border-[#293548] rounded-md bg-[#0F172A]">
          <div className="text-xs text-[#94A3B8]">오류 거래 · 오류율</div>
          <div className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-[#F87171]">
            {summary.errorTransactions.toLocaleString()}건 (
            {summary.errorRatePercent}%)
          </div>
          <div className="mt-1 text-[11px] font-mono tabular-nums text-[#64748B]">
            집계 구간 {summary.timeRangeStart || '-'} ~{' '}
            {summary.timeRangeEnd || '-'}
          </div>
        </div>

        <div className="p-4 border border-[#293548] rounded-md bg-[#0F172A]">
          <div className="text-xs text-[#94A3B8]">P95 · 최대 E2E 지연</div>
          <div className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-[#38BDF8]">
            {summary.p95DurationMs.toLocaleString()}ms
          </div>
          <div className="mt-1 text-[11px] font-mono tabular-nums text-[#64748B]">
            최대 지연 {summary.maxDurationMs.toLocaleString()}ms
          </div>
        </div>

        <div className="p-4 border border-[#293548] rounded-md bg-[#0F172A] flex flex-col justify-between">
          <div>
            <div className="text-xs text-[#94A3B8]">최초 장애 발생 GUID</div>
            <div className="mt-1.5 text-sm font-semibold font-mono text-[#FBBF24] truncate">
              {summary.firstFailureGuid || '장애 없음'}
            </div>
            <div className="mt-0.5 text-[11px] font-mono text-[#64748B]">
              {summary.firstFailureTimeRaw || '-'}
            </div>
          </div>
          {summary.firstFailureGuid && (
            <button
              type="button"
              onClick={() => onJumpToGuid(summary.firstFailureGuid!)}
              className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-[#38BDF8] hover:underline self-start"
            >
              <span>최초 장애 타임라인으로 이동</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Time-Bucketed Error Spike & Throughput Chart */}
      <section className="border border-[#293548] rounded-md bg-[#0F172A] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-white">
              시간대별 거래량 · 오류 스파이크 추이
            </h2>
            <p className="text-xs text-[#94A3B8] mt-0.5">
              전체 구간의 정상/오류 집중 시점을 한눈에 확인하고 장애 구간을
              추적합니다.
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs text-[#CBD5E1]">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-[#38BDF8]/70" />
              <span>전체 거래</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-[#DC2626]" />
              <span>오류 발생</span>
            </span>
          </div>
        </div>

        {summary.buckets.length === 0 ? (
          <div className="h-44 flex items-center justify-center text-xs text-[#94A3B8]">
            시간대별 집계를 생성할 타임스탬프 데이터가 부족합니다.
          </div>
        ) : (
          <div className="space-y-2">
            <div className="h-48 w-full flex items-end gap-1.5 pt-4 border-b border-[#293548] pb-2">
              {summary.buckets.map((b, idx) => {
                const totalHeightPct = Math.max(
                  4,
                  Math.round((b.totalCount / maxBucketTotal) * 100)
                );
                const errHeightPct =
                  b.totalCount > 0
                    ? Math.round((b.errorCount / b.totalCount) * 100)
                    : 0;
                return (
                  <div
                    key={idx}
                    title={`${b.bucketLabel} | 전체 ${b.totalCount}건 · 오류 ${b.errorCount}건 · 평균 ${b.avgLatencyMs}ms`}
                    className="flex-1 h-full flex flex-col justify-end group cursor-pointer"
                    onClick={() => {
                      if (b.errorCount > 0 && summary.firstFailureGuid) {
                        onJumpToGuid(summary.firstFailureGuid);
                      }
                    }}
                  >
                    <div
                      className="w-full rounded-t-xs bg-[#38BDF8]/65 group-hover:bg-[#38BDF8] transition-colors relative overflow-hidden"
                      style={{ height: `${totalHeightPct}%` }}
                    >
                      {b.errorCount > 0 && (
                        <div
                          className="absolute inset-x-0 bottom-0 bg-[#DC2626]"
                          style={{ height: `${Math.max(18, errHeightPct)}%` }}
                        />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-[#64748B]">
              <span>{summary.buckets[0]?.bucketLabel}</span>
              <span>
                {
                  summary.buckets[Math.floor(summary.buckets.length / 2)]
                    ?.bucketLabel
                }
              </span>
              <span>
                {summary.buckets[summary.buckets.length - 1]?.bucketLabel}
              </span>
            </div>
          </div>
        )}
      </section>

      {/* Bottom 2-Column Breakdown: Response Codes & System Stats */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="border border-[#293548] rounded-md bg-[#0F172A] overflow-hidden">
          <div className="px-4 py-3 border-b border-[#293548]">
            <h3 className="text-sm font-semibold text-white">
              응답코드별 발생 분포 (Top 10)
            </h3>
          </div>
          <table className="w-full border-collapse text-left text-xs">
            <thead className="bg-[#162032] border-b border-[#293548] text-[11px] font-semibold text-[#94A3B8]">
              <tr>
                <th className="py-2 px-4">응답코드</th>
                <th className="py-2 px-4">구분</th>
                <th className="py-2 px-4 text-right">건수</th>
                <th className="py-2 px-4 text-right">대표 GUID</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E293B]">
              {summary.rspCodeStats.slice(0, 10).map((r) => (
                <tr
                  key={r.code}
                  onClick={() => onFilterByRspCode(r.code)}
                  className="h-9 hover:bg-[#162032]/60 cursor-pointer"
                >
                  <td className="px-4 font-mono text-white">{r.code}</td>
                  <td className="px-4">
                    {r.isError ? (
                      <span className="inline-flex items-center gap-1 text-[#F87171]">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        <span>오류</span>
                      </span>
                    ) : (
                      <span className="text-[#4ADE80]">정상</span>
                    )}
                  </td>
                  <td className="px-4 text-right font-mono tabular-nums text-[#E2E8F0]">
                    {r.count.toLocaleString()}
                  </td>
                  <td className="px-4 text-right font-mono text-[#38BDF8]">
                    {r.sampleGuid}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className="border border-[#293548] rounded-md bg-[#0F172A] overflow-hidden">
          <div className="px-4 py-3 border-b border-[#293548]">
            <h3 className="text-sm font-semibold text-white">
              구간(시스템)별 처리 및 지연 통계
            </h3>
          </div>
          <table className="w-full border-collapse text-left text-xs">
            <thead className="bg-[#162032] border-b border-[#293548] text-[11px] font-semibold text-[#94A3B8]">
              <tr>
                <th className="py-2 px-4">시스템</th>
                <th className="py-2 px-4 text-right">로그 수</th>
                <th className="py-2 px-4 text-right">오류 수</th>
                <th className="py-2 px-4 text-right">평균 지연</th>
                <th className="py-2 px-4 text-right">최대 지연</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E293B]">
              {summary.systemStats.map((s) => (
                <tr key={s.system} className="h-9 hover:bg-[#162032]/40">
                  <td className="px-4 font-mono text-white">{s.system}</td>
                  <td className="px-4 text-right font-mono tabular-nums text-[#E2E8F0]">
                    {s.count.toLocaleString()}
                  </td>
                  <td className="px-4 text-right font-mono tabular-nums text-[#F87171]">
                    {s.errorCount.toLocaleString()}
                  </td>
                  <td className="px-4 text-right font-mono tabular-nums text-[#CBD5E1]">
                    {s.avgElapsedMs}ms
                  </td>
                  <td className="px-4 text-right font-mono tabular-nums text-[#FBBF24]">
                    {s.maxElapsedMs}ms
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>
    </div>
  );
}
