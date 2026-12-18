import { Download, Plus, RotateCcw, Trash2, Upload } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import type { LogFormatPreset } from '../types/logTrace.ts';
import type { MessageModel } from '../types/telegram.ts';

interface FormatAndModelsViewProps {
  presets: LogFormatPreset[];
  activePresetId: string;
  models: MessageModel[];
  onSavePreset: (preset: LogFormatPreset) => void;
  onDeletePreset: (id: string) => void;
  onSelectPreset: (id: string) => void;
  onResetPresets: () => void;
  onChangeModels: (next: MessageModel[]) => void;
  onResetModels: () => void;
}

export function FormatAndModelsView({
  presets,
  activePresetId,
  models,
  onSavePreset,
  onDeletePreset,
  onSelectPreset,
  onResetPresets,
  onChangeModels,
  onResetModels,
}: FormatAndModelsViewProps) {
  const [subTab, setSubTab] = useState<'presets' | 'models'>('presets');
  const currentPreset = useMemo(
    () => presets.find((p) => p.id === activePresetId) || presets[0],
    [presets, activePresetId]
  );

  const [draft, setDraft] = useState<LogFormatPreset>(currentPreset);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const syncDraft = (p: LogFormatPreset) => {
    onSelectPreset(p.id);
    setDraft(structuredClone(p));
  };

  const livePreview = useMemo<
    {
      line: string;
      matched: boolean;
      error?: string;
      groups?: Record<string, string>;
    }[]
  >(() => {
    if (!draft) return [];
    let re: RegExp;
    try {
      re = new RegExp(draft.lineRegex);
    } catch (err) {
      return [
        {
          line: '정규식 구문 오류',
          matched: false,
          error: err instanceof Error ? err.message : '잘못된 정규식',
        },
      ];
    }

    return draft.sampleLines
      .split(/\r?\n/)
      .filter((l) => l.trim())
      .slice(0, 3)
      .map((line) => {
        const m = re.exec(line);
        return {
          line,
          matched: Boolean(m?.groups),
          groups: m?.groups || {},
        };
      });
  }, [draft]);

  const handleImportModels = async (file: File) => {
    setImportError(null);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const list = Array.isArray(parsed)
        ? (parsed as MessageModel[])
        : Array.isArray(parsed?.models)
          ? (parsed.models as MessageModel[])
          : [parsed as MessageModel];
      const valid = list.filter(
        (m) => m && typeof m.id === 'string' && Array.isArray(m.fields)
      );
      if (valid.length === 0) {
        setImportError('올바른 전문 모델 JSON 형식이 아닙니다.');
        return;
      }
      const merged = [...models];
      for (const item of valid) {
        const idx = merged.findIndex((m) => m.id === item.id);
        if (idx >= 0) merged[idx] = item;
        else merged.push(item);
      }
      onChangeModels(merged);
    } catch {
      setImportError('JSON 파일을 읽는 중 오류가 발생했습니다.');
    }
  };

  const handleExportModels = () => {
    const blob = new Blob([JSON.stringify(models, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'telegram_trace_models.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 overflow-hidden bg-[#0B1120]">
      <div className="shrink-0 px-6 border-b border-[#293548] bg-[#0F172A] flex items-center gap-4">
        <button
          type="button"
          onClick={() => setSubTab('presets')}
          className={`py-3 text-xs font-medium border-b-2 transition-colors ${
            subTab === 'presets'
              ? 'border-[#38BDF8] text-white'
              : 'border-transparent text-[#94A3B8] hover:text-white'
          }`}
        >
          로그 정규식 포맷 편집기
        </button>
        <button
          type="button"
          onClick={() => setSubTab('models')}
          className={`py-3 text-xs font-medium border-b-2 transition-colors ${
            subTab === 'models'
              ? 'border-[#38BDF8] text-white'
              : 'border-transparent text-[#94A3B8] hover:text-white'
          }`}
        >
          전문 모델 관리 ({models.length})
        </button>
      </div>

      {subTab === 'presets' && draft ? (
        <div className="flex-1 flex min-h-0 overflow-hidden">
          <div className="w-72 shrink-0 border-r border-[#293548] bg-[#0F172A]/60 flex flex-col">
            <div className="px-4 py-3 border-b border-[#293548] flex items-center justify-between">
              <span className="text-xs font-semibold text-[#CBD5E1]">
                포맷 프리셋 ({presets.length})
              </span>
              <button
                type="button"
                onClick={() => {
                  const newP: LogFormatPreset = {
                    ...draft,
                    id: `preset_${Date.now()}`,
                    name: `사용자 정의 포맷 #${presets.length + 1}`,
                  };
                  onSavePreset(newP);
                  syncDraft(newP);
                }}
                className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[#293548] bg-[#162032] text-[11px] text-white hover:border-[#38BDF8]"
              >
                <Plus className="w-3 h-3" />
                <span>추가</span>
              </button>
            </div>
            <div className="flex-1 overflow-y-auto divide-y divide-[#1E293B]">
              {presets.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => syncDraft(p)}
                  className={`w-full text-left px-4 py-3 transition-colors ${
                    draft.id === p.id
                      ? 'bg-[#162032]'
                      : 'hover:bg-[#162032]/50'
                  }`}
                >
                  <div className="text-xs font-semibold text-white truncate">
                    {p.name}
                  </div>
                  <div className="mt-1 text-[11px] text-[#94A3B8] truncate">
                    {p.description}
                  </div>
                </button>
              ))}
            </div>
            <div className="p-3 border-t border-[#293548]">
              <button
                type="button"
                onClick={() => {
                  onResetPresets();
                  if (presets[0]) setDraft(structuredClone(presets[0]));
                }}
                className="w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded border border-[#293548] text-xs text-[#94A3B8] hover:text-white"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>기본 포맷 복원</span>
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-6 space-y-5 text-xs">
            <div className="flex items-center justify-between gap-3">
              <div className="flex-1 space-y-1">
                <input
                  type="text"
                  value={draft.name}
                  onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                  className="w-full bg-transparent text-base font-semibold text-white focus:outline-none border-b border-transparent focus:border-[#38BDF8]"
                />
                <input
                  type="text"
                  value={draft.description}
                  onChange={(e) =>
                    setDraft({ ...draft, description: e.target.value })
                  }
                  className="w-full bg-transparent text-xs text-[#94A3B8] focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {savedNotice && (
                  <span className="text-[#4ADE80]">{savedNotice}</span>
                )}
                {presets.length > 1 && (
                  <button
                    type="button"
                    onClick={() => onDeletePreset(draft.id)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded border border-[#293548] text-[#F87171] hover:bg-[#7F1D1D]/20"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>삭제</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    onSavePreset(draft);
                    setSavedNotice('포맷 저장됨');
                    setTimeout(() => setSavedNotice(null), 2000);
                  }}
                  className="px-4 py-1.5 rounded bg-[#38BDF8] text-[#0B1120] font-semibold hover:bg-[#7DD3FC]"
                >
                  포맷 저장
                </button>
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-[#CBD5E1] font-medium mb-1">
                  로그 라인 정규식 (Named Groups:{' '}
                  <code className="text-[#38BDF8]">
                    timestamp, level, system, guid, trCode, rspCode, elapsedMs,
                    message
                  </code>
                  )
                </label>
                <textarea
                  rows={3}
                  value={draft.lineRegex}
                  onChange={(e) =>
                    setDraft({ ...draft, lineRegex: e.target.value })
                  }
                  className="w-full bg-[#0F172A] border border-[#293548] rounded p-2.5 font-mono text-white focus:outline-none focus:border-[#38BDF8]"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[#CBD5E1] font-medium mb-1">
                    Flat 전문 추출 정규식 (캡처 그룹 1)
                  </label>
                  <input
                    type="text"
                    value={draft.payloadExtractRegex}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        payloadExtractRegex: e.target.value,
                      })
                    }
                    className="w-full bg-[#0F172A] border border-[#293548] rounded px-2.5 py-1.5 font-mono text-white"
                  />
                </div>
                <div>
                  <label className="block text-[#CBD5E1] font-medium mb-1">
                    Hex 덤프 추출 정규식 (캡처 그룹 1)
                  </label>
                  <input
                    type="text"
                    value={draft.hexExtractRegex}
                    onChange={(e) =>
                      setDraft({ ...draft, hexExtractRegex: e.target.value })
                    }
                    className="w-full bg-[#0F172A] border border-[#293548] rounded px-2.5 py-1.5 font-mono text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[#CBD5E1] font-medium mb-1">
                  실시간 테스트용 샘플 로그 라인 (최대 3행 미리보기)
                </label>
                <textarea
                  rows={4}
                  value={draft.sampleLines}
                  onChange={(e) =>
                    setDraft({ ...draft, sampleLines: e.target.value })
                  }
                  className="w-full bg-[#0F172A] border border-[#293548] rounded p-2.5 font-mono text-white"
                />
              </div>

              <div className="border border-[#293548] rounded-md bg-[#0F172A] p-4 space-y-2.5">
                <div className="font-semibold text-white">
                  정규식 매칭 실시간 미리보기
                </div>
                {livePreview.map((item, idx) => (
                  <div
                    key={idx}
                    className="p-2.5 rounded border border-[#293548] bg-[#0B1120] space-y-1.5"
                  >
                    <div className="font-mono text-[11px] text-[#CBD5E1] truncate">
                      {item.line}
                    </div>
                    {'error' in item && item.error ? (
                      <div className="text-[#F87171]">{item.error}</div>
                    ) : item.matched ? (
                      <div className="flex flex-wrap gap-3 font-mono text-[11px] text-[#4ADE80]">
                        {Object.entries(item.groups || {}).map(([k, v]) => (
                          <span key={k}>
                            <strong className="text-[#94A3B8]">{k}:</strong>{' '}
                            {String(v || '-')}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <div className="text-[#F87171]">
                        정규식과 일치하지 않는 행입니다.
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-[#94A3B8]">
              `TelegramLens`에서 내보낸 전문 모델 JSON 파일을 가져오면 로그
              속에서 추출된 Flat/Hex 전문을 필드 단위로 즉시 해독할 수
              있습니다.
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-[#293548] bg-[#162032] text-xs text-white hover:border-[#38BDF8]"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>JSON 가져오기</span>
              </button>
              <input
                ref={fileRef}
                type="file"
                accept=".json,application/json"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handleImportModels(f);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                onClick={handleExportModels}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-[#293548] bg-[#162032] text-xs text-[#CBD5E1] hover:text-white"
              >
                <Download className="w-3.5 h-3.5" />
                <span>내보내기</span>
              </button>
              <button
                type="button"
                onClick={onResetModels}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-[#293548] text-xs text-[#94A3B8] hover:text-white"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>초기화</span>
              </button>
            </div>
          </div>

          {importError && (
            <div className="p-3 rounded border border-[#F87171]/40 bg-[#7F1D1D]/20 text-xs text-[#FCA5A5]">
              {importError}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {models.map((m) => (
              <div
                key={m.id}
                className="p-4 border border-[#293548] rounded-md bg-[#0F172A] space-y-2"
              >
                <div className="text-sm font-semibold text-white">{m.name}</div>
                <div className="text-xs font-mono text-[#94A3B8]">
                  {m.code} · {m.category} · {m.fields.length}개 필드
                </div>
                <div className="text-[11px] font-mono text-[#64748B]">
                  기본 인코딩 {m.defaultEncoding.toUpperCase()}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
