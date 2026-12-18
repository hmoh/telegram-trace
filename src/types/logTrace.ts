import type { EncodingType } from './telegram.ts';

export interface LogFormatPreset {
  id: string;
  name: string;
  description: string;
  lineRegex: string;
  payloadExtractRegex: string;
  hexExtractRegex: string;
  errorLevelPattern: string;
  successRspCodePattern: string;
  sampleLines: string;
}

export interface LogSpan {
  id: string;
  sourceFile: string;
  lineNumber: number;
  timestampMs: number;
  timestampRaw: string;
  level: string;
  system: string;
  guid: string;
  trCode: string;
  rspCode: string;
  elapsedMs?: number;
  isError: boolean;
  rawLine: string;
  extractedPayload?: string;
  payloadFormat?: 'FLAT' | 'HEX';
  hexRaw?: string;
  decodedFromHex?: string;
  message?: string;
}

export interface TransactionTrace {
  guid: string;
  startTimeMs: number;
  endTimeMs: number;
  totalDurationMs: number;
  systems: string[];
  trCode: string;
  finalRspCode: string;
  hasError: boolean;
  hasPayload: boolean;
  bottleneckSystem: string;
  bottleneckMs: number;
  spans: LogSpan[];
}

export interface TimeBucketStat {
  bucketLabel: string;
  bucketStartMs: number;
  totalCount: number;
  errorCount: number;
  avgLatencyMs: number;
}

export interface ResponseCodeStat {
  code: string;
  count: number;
  isError: boolean;
  sampleGuid: string;
}

export interface SystemStat {
  system: string;
  count: number;
  errorCount: number;
  avgElapsedMs: number;
  maxElapsedMs: number;
}

export interface LoadedLogSource {
  id: string;
  name: string;
  sizeBytes: number;
  lineCount: number;
  parsedCount: number;
  encoding: EncodingType;
}

export interface LogAnalyticsSummary {
  totalLines: number;
  matchedLines: number;
  unmatchedLines: number;
  totalTransactions: number;
  errorTransactions: number;
  errorRatePercent: number;
  p95DurationMs: number;
  maxDurationMs: number;
  firstFailureGuid?: string;
  firstFailureTimeRaw?: string;
  timeRangeStart?: string;
  timeRangeEnd?: string;
  buckets: TimeBucketStat[];
  rspCodeStats: ResponseCodeStat[];
  systemStats: SystemStat[];
  traces: TransactionTrace[];
}

export interface DiffIgnoreRule {
  id: string;
  label: string;
  enabled: boolean;
  pattern: string;
  replacement: string;
}

export interface SmartDiffLine {
  type: 'SAME' | 'LEFT_ONLY' | 'RIGHT_ONLY';
  leftLine?: string;
  rightLine?: string;
  leftNormalized?: string;
  rightNormalized?: string;
}

export interface FieldDiffRow {
  seq: number;
  fieldId: string;
  label: string;
  byteStart: number;
  byteEnd: number;
  normalValue: string;
  errorValue: string;
  changed: boolean;
}
