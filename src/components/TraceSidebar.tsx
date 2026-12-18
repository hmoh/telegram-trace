import { ClipboardPaste, FileText, Trash2, Upload } from 'lucide-react';
import { useRef, useState } from 'react';
import type { LoadedLogSource, LogFormatPreset } from '../types/logTrace.ts';
import type { EncodingType } from '../types/telegram.ts';

interface TraceSidebarProps {
  sources: LoadedLogSource[];
  presets: LogFormatPreset[];
  activePresetId: string;
  encoding: EncodingType;
  isAnalyzing: boolean;
  progressPercent: number;
  progressFileName: string;
  onChangePreset: (id: string) => void;
  onChangeEncoding: (enc: EncodingType) => void;
  onAddFiles: (files: File[]) => void;
  onPasteRawLog: (name: string, rawText: string) => void;
  onClearSources: () => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes}B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)}KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)}MB`;
}

export function TraceSidebar({
  sources,
  presets,
  activePresetId,
  encoding,
  isAnalyzing,
  progressPercent,
  progressFileName,
  onChangePreset,
  onChangeEncoding,
  onAddFiles,
  onPasteRawLog,
  onClearSources,
}: TraceSidebarProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [showPaste, setShowPaste] = useState(false);
  const [pasteText, setPasteText] = useState('');

  return (
    <aside className="w-[272px] shrink-0 border-r border-[#293548] bg-[#0F172A] flex flex-col justify-between overflow-hidden">
      <div className="flex flex-col min-h-0 flex-1 overflow-y-auto p-4 space-y-5">
        {/* Format & Encoding Controls */}
        <div className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-[#CBD5E1] mb-1">
              로그 정규식 포맷
            </label>
            <select
              value={activePresetId}
              onChange={(e) => onChangePreset(e.target.value)}
              className="w-full bg-[#162032] border border-[#293548] rounded px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-[#38BDF8]"
            >
              {presets.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#CBD5E1] mb-1">
              파일 · 전문 인코딩
            </label>
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded bg-[#0B1120] border border-[#293548]">
              {(['euc-kr', 'utf-8'] as const).map((enc) => (
                <button
                  key={enc}
                  type="button"
                  onClick={() => onChangeEncoding(enc)}
                  className={`py-1 rounded text-xs font-mono transition-colors ${
                    encoding === enc
                      ? 'bg-[#38BDF8] text-[#0B1120] font-semibold'
                      : 'text-[#94A3B8] hover:text-white'
                  }`}
                >
                  {enc.toUpperCase()}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Drag & Drop File Loader */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            const dropped = Array.from(e.dataTransfer.files);
            if (dropped.length > 0) onAddFiles(dropped);
          }}
          className={`border border-dashed rounded-md p-4 text-center space-y-2 transition-colors ${
            dragging
              ? 'border-[#38BDF8] bg-[#38BDF8]/10'
              : 'border-[#293548] bg-[#162032]/50'
          }`}
        >
          <Upload className="w-5 h-5 text-[#38BDF8] mx-auto" />
          <p className="text-xs text-[#E2E8F0] font-medium">
            MCA · FEP 로그 파일 드롭
          </p>
          <p className="text-[11px] text-[#94A3B8]">
            서버 업로드 없이 브라우저 Web Worker가 2MB 단위로 로컬 스트리밍
            분석합니다.
          </p>
          <div className="flex items-center justify-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="px-3 py-1.5 rounded bg-[#162032] border border-[#293548] text-xs text-white hover:border-[#38BDF8]"
            >
              파일 선택
            </button>
            <button
              type="button"
              onClick={() => setShowPaste((v) => !v)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-[#293548] text-xs text-[#CBD5E1] hover:text-white"
            >
              <ClipboardPaste className="w-3.5 h-3.5" />
              <span>붙여넣기</span>
            </button>
          </div>
          <input
            ref={fileRef}
            type="file"
            multiple
            accept=".log,.txt,.out,.json"
            className="hidden"
            onChange={(e) => {
              const list = Array.from(e.target.files || []);
              if (list.length > 0) onAddFiles(list);
              e.target.value = '';
            }}
          />
        </div>

        {showPaste && (
          <div className="space-y-2 p-3 border border-[#293548] rounded-md bg-[#0B1120]">
            <textarea
              rows={5}
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              placeholder="분석할 로그 라인을 붙여넣으세요..."
              className="w-full bg-[#162032] border border-[#293548] rounded p-2 font-mono text-[11px] text-white focus:outline-none focus:border-[#38BDF8]"
            />
            <div className="flex justify-end gap-1.5">
              <button
                type="button"
                onClick={() => setShowPaste(false)}
                className="px-2.5 py-1 rounded text-xs text-[#94A3B8] hover:text-white"
              >
                취소
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!pasteText.trim()) return;
                  onPasteRawLog(
                    `pasted_${new Date().toTimeString().slice(0, 8).replace(/:/g, '')}.log`,
                    pasteText
                  );
                  setPasteText('');
                  setShowPaste(false);
                }}
                className="px-3 py-1 rounded bg-[#38BDF8] text-[#0B1120] text-xs font-semibold"
              >
                추가 분석
              </button>
            </div>
          </div>
        )}

        {isAnalyzing && (
          <div className="p-3 border border-[#293548] rounded-md bg-[#162032] space-y-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-[#CBD5E1] truncate max-w-[170px]">
                {progressFileName || '분석 중...'}
              </span>
              <span className="font-mono tabular-nums text-[#38BDF8]">
                {progressPercent}%
              </span>
            </div>
            <div className="h-1.5 rounded-full bg-[#0B1120] overflow-hidden">
              <div
                className="h-full bg-[#38BDF8] transition-all duration-150"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>
        )}

        {/* Loaded Sources List */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#CBD5E1]">
              로드된 로그 ({sources.length})
            </span>
            {sources.length > 0 && (
              <button
                type="button"
                onClick={onClearSources}
                className="inline-flex items-center gap-1 text-[11px] text-[#94A3B8] hover:text-[#F87171]"
              >
                <Trash2 className="w-3 h-3" />
                <span>비우기</span>
              </button>
            )}
          </div>

          {sources.length === 0 ? (
            <p className="text-[11px] text-[#64748B]">
              로드된 파일이 없습니다.
            </p>
          ) : (
            <div className="divide-y divide-[#1E293B] border border-[#293548] rounded-md bg-[#0B1120]">
              {sources.map((src) => (
                <div key={src.id} className="px-3 py-2 space-y-0.5">
                  <div className="flex items-center gap-1.5 text-xs text-white font-medium truncate">
                    <FileText className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" />
                    <span className="truncate">{src.name}</span>
                  </div>
                  <div className="text-[11px] font-mono tabular-nums text-[#94A3B8]">
                    {formatBytes(src.sizeBytes)} · {src.parsedCount}/
                    {src.lineCount}행
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}
