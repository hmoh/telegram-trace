import type {
  DiffIgnoreRule,
  FieldDiffRow,
  SmartDiffLine,
} from '../types/logTrace.ts';
import type { EncodingType, MessageModel } from '../types/telegram.ts';
import { parseFlatTelegram } from './telegramParser.ts';

export function normalizeWithIgnoreRules(
  text: string,
  rules: DiffIgnoreRule[]
): string {
  let out = text;
  for (const rule of rules) {
    if (!rule.enabled || !rule.pattern.trim()) continue;
    try {
      const re = new RegExp(rule.pattern, 'g');
      out = out.replace(re, rule.replacement);
    } catch {
      // skip invalid user regex
    }
  }
  return out;
}

export function computeSmartLineDiff(
  leftRaw: string,
  rightRaw: string,
  rules: DiffIgnoreRule[]
): SmartDiffLine[] {
  const leftLines = leftRaw.split(/\r?\n/);
  const rightLines = rightRaw.split(/\r?\n/);
  const leftNorm = leftLines.map((l) => normalizeWithIgnoreRules(l, rules));
  const rightNorm = rightLines.map((l) => normalizeWithIgnoreRules(l, rules));

  const m = leftNorm.length;
  const n = rightNorm.length;

  // Standard LCS DP table (capped cleanly for log blocks)
  const dp: number[][] = Array.from({ length: m + 1 }, () =>
    Array<number>(n + 1).fill(0)
  );
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      if (leftNorm[i] === rightNorm[j]) {
        dp[i][j] = dp[i + 1][j + 1] + 1;
      } else {
        dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
  }

  const result: SmartDiffLine[] = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (leftNorm[i] === rightNorm[j]) {
      result.push({
        type: 'SAME',
        leftLine: leftLines[i],
        rightLine: rightLines[j],
        leftNormalized: leftNorm[i],
        rightNormalized: rightNorm[j],
      });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      result.push({
        type: 'LEFT_ONLY',
        leftLine: leftLines[i],
        leftNormalized: leftNorm[i],
      });
      i++;
    } else {
      result.push({
        type: 'RIGHT_ONLY',
        rightLine: rightLines[j],
        rightNormalized: rightNorm[j],
      });
      j++;
    }
  }
  while (i < m) {
    result.push({
      type: 'LEFT_ONLY',
      leftLine: leftLines[i],
      leftNormalized: leftNorm[i],
    });
    i++;
  }
  while (j < n) {
    result.push({
      type: 'RIGHT_ONLY',
      rightLine: rightLines[j],
      rightNormalized: rightNorm[j],
    });
    j++;
  }
  return result;
}

export function computeFieldLevelDiff(
  normalPayload: string,
  errorPayload: string,
  model: MessageModel,
  allModels: MessageModel[],
  encoding: EncodingType
): FieldDiffRow[] {
  const leftSummary = parseFlatTelegram(
    normalPayload,
    model,
    allModels,
    encoding
  );
  const rightSummary = parseFlatTelegram(
    errorPayload,
    model,
    allModels,
    encoding
  );

  const count = Math.max(leftSummary.results.length, rightSummary.results.length);
  const rows: FieldDiffRow[] = [];

  for (let idx = 0; idx < count; idx++) {
    const l = leftSummary.results[idx];
    const r = rightSummary.results[idx];
    const base = l || r;
    if (!base) continue;

    const normalVal = l ? l.trimmedValue : '(없음)';
    const errorVal = r ? r.trimmedValue : '(없음)';
    rows.push({
      seq: base.seq,
      fieldId: base.fieldDef.fieldId,
      label: base.fieldDef.label,
      byteStart: base.byteStart,
      byteEnd: base.byteEnd,
      normalValue: normalVal,
      errorValue: errorVal,
      changed: normalVal !== errorVal,
    });
  }

  return rows;
}
