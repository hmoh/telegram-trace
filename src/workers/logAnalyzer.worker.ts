import type {
  LoadedLogSource,
  LogAnalyticsSummary,
  LogFormatPreset,
  LogSpan,
  ResponseCodeStat,
  SystemStat,
  TimeBucketStat,
  TransactionTrace,
} from '../types/logTrace.ts';
import type { EncodingType } from '../types/telegram.ts';

export interface WorkerInputItem {
  id: string;
  name: string;
  file?: File;
  rawText?: string;
}

export interface AnalyzeWorkerRequest {
  type: 'ANALYZE';
  sources: WorkerInputItem[];
  preset: LogFormatPreset;
  encoding: EncodingType;
}

export type AnalyzeWorkerMessage =
  | {
      type: 'PROGRESS';
      fileName: string;
      processedBytes: number;
      totalBytes: number;
      percent: number;
    }
  | {
      type: 'COMPLETE';
      summary: LogAnalyticsSummary;
      loadedSources: LoadedLogSource[];
    }
  | {
      type: 'ERROR';
      message: string;
    };

const CHUNK_SIZE_BYTES = 2 * 1024 * 1024;
const MAX_STORED_TRACES = 2000;

function parseTimestampMs(raw: string): number {
  if (!raw) return 0;
  const normalized = raw.trim().replace(' ', 'T');
  const ms = Date.parse(normalized);
  return Number.isNaN(ms) ? 0 : ms;
}

function formatBucketLabel(ms: number): string {
  if (!ms) return '00:00:00';
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

function decodeHexString(hexStr: string, encoding: EncodingType): string {
  const clean = hexStr.replace(/[^0-9a-fA-F]/g, '');
  if (clean.length < 2) return '';
  const byteCount = Math.floor(clean.length / 2);
  const bytes = new Uint8Array(byteCount);
  for (let i = 0; i < byteCount; i++) {
    bytes[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  try {
    return new TextDecoder(encoding, { fatal: false }).decode(bytes);
  } catch {
    return new TextDecoder('utf-8', { fatal: false }).decode(bytes);
  }
}

self.onmessage = async (event: MessageEvent<AnalyzeWorkerRequest>) => {
  const msg = event.data;
  if (!msg || msg.type !== 'ANALYZE') return;

  try {
    const lineRegex = new RegExp(msg.preset.lineRegex);
    const payloadRegex = msg.preset.payloadExtractRegex
      ? new RegExp(msg.preset.payloadExtractRegex)
      : null;
    const hexRegex = msg.preset.hexExtractRegex
      ? new RegExp(msg.preset.hexExtractRegex)
      : null;
    const errorLevelRegex = new RegExp(
      msg.preset.errorLevelPattern || '^(ERROR|FATAL|ERR)$',
      'i'
    );
    const successRspRegex = new RegExp(
      msg.preset.successRspCodePattern || '^(00|0000|A0000|OK)$',
      'i'
    );

    const totalBytes = msg.sources.reduce((sum, s) => {
      if (s.file) return sum + s.file.size;
      if (s.rawText) return sum + s.rawText.length;
      return sum;
    }, 0);

    let processedBytesGlobal = 0;
    let totalLines = 0;
    let matchedLines = 0;
    let unmatchedLines = 0;

    const traceMap = new Map<string, LogSpan[]>();
    const loadedSources: LoadedLogSource[] = [];
    const rspStatsMap = new Map<string, ResponseCodeStat>();
    const systemStatsMap = new Map<
      string,
      { count: number; errorCount: number; elapsedSum: number; elapsedCount: number; maxElapsed: number }
    >();

    const processLine = (
      rawLine: string,
      sourceName: string,
      lineNum: number
    ): boolean => {
      const trimmed = rawLine.replace(/\r$/, '');
      if (!trimmed.trim()) return false;
      totalLines++;

      const match = lineRegex.exec(trimmed);
      if (!match || !match.groups) {
        unmatchedLines++;
        return false;
      }

      matchedLines++;
      const g = match.groups;
      const timestampRaw = g.timestamp || '';
      const timestampMs = parseTimestampMs(timestampRaw);
      const level = (g.level || 'INFO').toUpperCase();
      const system = (g.system || 'UNKNOWN').toUpperCase();
      const guid = (g.guid || `LINE_${sourceName}_${lineNum}`).trim();
      const trCode = (g.trCode || '').trim();
      const rspCode = (g.rspCode || '').trim();
      const elapsedMs =
        g.elapsedMs !== undefined && g.elapsedMs !== ''
          ? parseInt(g.elapsedMs, 10)
          : undefined;
      const message = g.message || '';

      const isErr =
        errorLevelRegex.test(level) ||
        (rspCode !== '' && !successRspRegex.test(rspCode));

      let extractedPayload: string | undefined;
      let payloadFormat: 'FLAT' | 'HEX' | undefined;
      let hexRaw: string | undefined;
      let decodedFromHex: string | undefined;

      if (hexRegex) {
        const hm = hexRegex.exec(trimmed);
        if (hm && hm[1]) {
          hexRaw = hm[1].trim();
          decodedFromHex = decodeHexString(hexRaw, msg.encoding);
          extractedPayload = decodedFromHex;
          payloadFormat = 'HEX';
        }
      }
      if (!extractedPayload && payloadRegex) {
        const pm = payloadRegex.exec(trimmed);
        if (pm && pm[1]) {
          extractedPayload = pm[1];
          payloadFormat = 'FLAT';
        }
      }

      const span: LogSpan = {
        id: `${sourceName}:${lineNum}`,
        sourceFile: sourceName,
        lineNumber: lineNum,
        timestampMs,
        timestampRaw,
        level,
        system,
        guid,
        trCode,
        rspCode,
        elapsedMs,
        isError: isErr,
        rawLine: trimmed,
        extractedPayload,
        payloadFormat,
        hexRaw,
        decodedFromHex,
        message,
      };

      const existing = traceMap.get(guid);
      if (existing) {
        existing.push(span);
      } else {
        traceMap.set(guid, [span]);
      }

      if (rspCode) {
        const prev = rspStatsMap.get(rspCode);
        if (prev) {
          prev.count += 1;
        } else {
          rspStatsMap.set(rspCode, {
            code: rspCode,
            count: 1,
            isError: !successRspRegex.test(rspCode),
            sampleGuid: guid,
          });
        }
      }

      const sysStat = systemStatsMap.get(system) || {
        count: 0,
        errorCount: 0,
        elapsedSum: 0,
        elapsedCount: 0,
        maxElapsed: 0,
      };
      sysStat.count += 1;
      if (isErr) sysStat.errorCount += 1;
      if (elapsedMs !== undefined && !Number.isNaN(elapsedMs)) {
        sysStat.elapsedSum += elapsedMs;
        sysStat.elapsedCount += 1;
        if (elapsedMs > sysStat.maxElapsed) sysStat.maxElapsed = elapsedMs;
      }
      systemStatsMap.set(system, sysStat);

      return true;
    };

    for (const src of msg.sources) {
      let srcLineCount = 0;
      let srcParsedCount = 0;

      if (src.file) {
        const decoder = new TextDecoder(msg.encoding, { fatal: false });
        let offset = 0;
        let carry = '';

        while (offset < src.file.size) {
          const slice = src.file.slice(offset, offset + CHUNK_SIZE_BYTES);
          const buf = await slice.arrayBuffer();
          const isLast = offset + CHUNK_SIZE_BYTES >= src.file.size;
          const text = carry + decoder.decode(buf, { stream: !isLast });
          const lines = text.split('\n');
          carry = isLast ? '' : (lines.pop() ?? '');

          for (const line of lines) {
            srcLineCount++;
            if (processLine(line, src.name, srcLineCount)) {
              srcParsedCount++;
            }
          }

          offset += buf.byteLength;
          processedBytesGlobal += buf.byteLength;
          const pct =
            totalBytes > 0
              ? Math.min(99, Math.round((processedBytesGlobal / totalBytes) * 100))
              : 50;

          self.postMessage({
            type: 'PROGRESS',
            fileName: src.name,
            processedBytes: processedBytesGlobal,
            totalBytes,
            percent: pct,
          } satisfies AnalyzeWorkerMessage);
        }

        if (carry.trim()) {
          srcLineCount++;
          if (processLine(carry, src.name, srcLineCount)) {
            srcParsedCount++;
          }
        }

        loadedSources.push({
          id: src.id,
          name: src.name,
          sizeBytes: src.file.size,
          lineCount: srcLineCount,
          parsedCount: srcParsedCount,
          encoding: msg.encoding,
        });
      } else if (src.rawText !== undefined) {
        const lines = src.rawText.split('\n');
        for (const line of lines) {
          srcLineCount++;
          if (processLine(line, src.name, srcLineCount)) {
            srcParsedCount++;
          }
        }
        processedBytesGlobal += src.rawText.length;
        loadedSources.push({
          id: src.id,
          name: src.name,
          sizeBytes: src.rawText.length,
          lineCount: srcLineCount,
          parsedCount: srcParsedCount,
          encoding: msg.encoding,
        });
      }
    }

    // Build Transaction Traces sorted chronologically
    const allTraces: TransactionTrace[] = [];
    const durations: number[] = [];
    let minTimeMs = Infinity;
    let maxTimeMs = -Infinity;
    let errorTxCount = 0;
    let firstFailureGuid: string | undefined;
    let firstFailureTimeRaw: string | undefined;
    let firstFailureTimeMs = Infinity;

    for (const [guid, spans] of traceMap.entries()) {
      spans.sort((a, b) => a.timestampMs - b.timestampMs || a.lineNumber - b.lineNumber);
      const validTimes = spans.map((s) => s.timestampMs).filter((t) => t > 0);
      const startMs = validTimes.length > 0 ? Math.min(...validTimes) : 0;
      const endMs = validTimes.length > 0 ? Math.max(...validTimes) : 0;

      if (startMs > 0 && startMs < minTimeMs) minTimeMs = startMs;
      if (endMs > 0 && endMs > maxTimeMs) maxTimeMs = endMs;

      const spanElapsedMax = spans.reduce(
        (max, s) => Math.max(max, s.elapsedMs || 0),
        0
      );
      const totalDurationMs = Math.max(endMs - startMs, spanElapsedMax);
      durations.push(totalDurationMs);

      const systems = Array.from(new Set(spans.map((s) => s.system)));
      const trCode = spans.find((s) => s.trCode)?.trCode || '-';
      const rspSpans = spans.filter((s) => s.rspCode);
      const finalRspCode =
        rspSpans.length > 0 ? rspSpans[rspSpans.length - 1].rspCode : '-';
      const hasError = spans.some((s) => s.isError);
      const hasPayload = spans.some((s) => Boolean(s.extractedPayload));

      let bottleneckSystem = spans[0]?.system || '-';
      let bottleneckMs = 0;
      for (const sp of spans) {
        if ((sp.elapsedMs || 0) >= bottleneckMs) {
          bottleneckMs = sp.elapsedMs || 0;
          bottleneckSystem = sp.system;
        }
      }

      if (hasError) {
        errorTxCount++;
        if (startMs > 0 && startMs < firstFailureTimeMs) {
          firstFailureTimeMs = startMs;
          firstFailureGuid = guid;
          firstFailureTimeRaw = spans[0]?.timestampRaw;
        } else if (!firstFailureGuid) {
          firstFailureGuid = guid;
          firstFailureTimeRaw = spans[0]?.timestampRaw;
        }
      }

      allTraces.push({
        guid,
        startTimeMs: startMs,
        endTimeMs: endMs,
        totalDurationMs,
        systems,
        trCode,
        finalRspCode,
        hasError,
        hasPayload,
        bottleneckSystem,
        bottleneckMs,
        spans,
      });
    }

    allTraces.sort((a, b) => a.startTimeMs - b.startTimeMs);

    // P95 & Max Latency
    durations.sort((a, b) => a - b);
    const p95DurationMs =
      durations.length > 0
        ? durations[Math.min(durations.length - 1, Math.floor(durations.length * 0.95))]
        : 0;
    const maxDurationMs =
      durations.length > 0 ? durations[durations.length - 1] : 0;

    // Build 24 time buckets across observed range
    const buckets: TimeBucketStat[] = [];
    if (Number.isFinite(minTimeMs) && Number.isFinite(maxTimeMs) && maxTimeMs >= minTimeMs) {
      const bucketCount = 24;
      const spanMs = Math.max(1000, maxTimeMs - minTimeMs + 1);
      const stepMs = spanMs / bucketCount;
      const rawBuckets = Array.from({ length: bucketCount }, (_, idx) => ({
        bucketStartMs: Math.round(minTimeMs + idx * stepMs),
        bucketLabel: formatBucketLabel(Math.round(minTimeMs + idx * stepMs)),
        totalCount: 0,
        errorCount: 0,
        latSum: 0,
      }));

      for (const tr of allTraces) {
        const bIdx = Math.min(
          bucketCount - 1,
          Math.max(0, Math.floor((tr.startTimeMs - minTimeMs) / stepMs))
        );
        const b = rawBuckets[bIdx];
        b.totalCount += 1;
        if (tr.hasError) b.errorCount += 1;
        b.latSum += tr.totalDurationMs;
      }

      for (const b of rawBuckets) {
        buckets.push({
          bucketLabel: b.bucketLabel,
          bucketStartMs: b.bucketStartMs,
          totalCount: b.totalCount,
          errorCount: b.errorCount,
          avgLatencyMs:
            b.totalCount > 0 ? Math.round(b.latSum / b.totalCount) : 0,
        });
      }
    }

    const rspCodeStats = Array.from(rspStatsMap.values()).sort(
      (a, b) => b.count - a.count
    );

    const systemStats: SystemStat[] = Array.from(systemStatsMap.entries()).map(
      ([system, st]) => ({
        system,
        count: st.count,
        errorCount: st.errorCount,
        avgElapsedMs:
          st.elapsedCount > 0 ? Math.round(st.elapsedSum / st.elapsedCount) : 0,
        maxElapsedMs: st.maxElapsed,
      })
    );

    const summary: LogAnalyticsSummary = {
      totalLines,
      matchedLines,
      unmatchedLines,
      totalTransactions: allTraces.length,
      errorTransactions: errorTxCount,
      errorRatePercent:
        allTraces.length > 0
          ? Number(((errorTxCount / allTraces.length) * 100).toFixed(1))
          : 0,
      p95DurationMs,
      maxDurationMs,
      firstFailureGuid,
      firstFailureTimeRaw,
      timeRangeStart: Number.isFinite(minTimeMs)
        ? formatBucketLabel(minTimeMs)
        : undefined,
      timeRangeEnd: Number.isFinite(maxTimeMs)
        ? formatBucketLabel(maxTimeMs)
        : undefined,
      buckets,
      rspCodeStats,
      systemStats,
      traces: allTraces.slice(0, MAX_STORED_TRACES),
    };

    self.postMessage({
      type: 'COMPLETE',
      summary,
      loadedSources,
    } satisfies AnalyzeWorkerMessage);
  } catch (err) {
    self.postMessage({
      type: 'ERROR',
      message:
        err instanceof Error
          ? err.message
          : '로그 분석 워커 실행 중 오류가 발생했습니다.',
    } satisfies AnalyzeWorkerMessage);
  }
};
