import {
  DEFAULT_DIFF_IGNORE_RULES,
  SAMPLE_LOG_PRESETS,
} from '../data/sampleLogPresets.ts';
import { SAMPLE_MODELS } from '../data/sampleModels.ts';
import type { DiffIgnoreRule, LogFormatPreset } from '../types/logTrace.ts';
import type { MessageModel } from '../types/telegram.ts';

const FORMATS_KEY = 'telegram_trace_formats_v1';
const ACTIVE_FORMAT_KEY = 'telegram_trace_active_format_v1';
const IGNORE_RULES_KEY = 'telegram_trace_ignore_rules_v1';
const MODELS_KEY = 'telegram_trace_models_v1';

export function loadStoredLogPresets(): LogFormatPreset[] {
  try {
    const raw = localStorage.getItem(FORMATS_KEY);
    if (!raw) return structuredClone(SAMPLE_LOG_PRESETS);
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed as LogFormatPreset[];
    }
  } catch {
    // ignore corrupted storage
  }
  return structuredClone(SAMPLE_LOG_PRESETS);
}

export function saveStoredLogPresets(presets: LogFormatPreset[]): void {
  try {
    localStorage.setItem(FORMATS_KEY, JSON.stringify(presets));
  } catch {
    // ignore quota error
  }
}

export function loadActiveFormatId(presets: LogFormatPreset[]): string {
  try {
    const saved = localStorage.getItem(ACTIVE_FORMAT_KEY);
    if (saved && presets.some((p) => p.id === saved)) return saved;
  } catch {
    // ignore
  }
  return presets[0]?.id || '';
}

export function saveActiveFormatId(id: string): void {
  try {
    localStorage.setItem(ACTIVE_FORMAT_KEY, id);
  } catch {
    // ignore
  }
}

export function loadStoredIgnoreRules(): DiffIgnoreRule[] {
  try {
    const raw = localStorage.getItem(IGNORE_RULES_KEY);
    if (!raw) return structuredClone(DEFAULT_DIFF_IGNORE_RULES);
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed as DiffIgnoreRule[];
    }
  } catch {
    // ignore
  }
  return structuredClone(DEFAULT_DIFF_IGNORE_RULES);
}

export function saveStoredIgnoreRules(rules: DiffIgnoreRule[]): void {
  try {
    localStorage.setItem(IGNORE_RULES_KEY, JSON.stringify(rules));
  } catch {
    // ignore
  }
}

export function loadStoredTraceModels(): MessageModel[] {
  try {
    const raw = localStorage.getItem(MODELS_KEY);
    if (!raw) return structuredClone(SAMPLE_MODELS);
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed as MessageModel[];
    }
  } catch {
    // ignore
  }
  return structuredClone(SAMPLE_MODELS);
}

export function saveStoredTraceModels(models: MessageModel[]): void {
  try {
    localStorage.setItem(MODELS_KEY, JSON.stringify(models));
  } catch {
    // ignore
  }
}
