import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FormatAndModelsView } from './components/FormatAndModelsView.tsx';
import { GuidTimelineView } from './components/GuidTimelineView.tsx';
import { OverviewSpikeView } from './components/OverviewSpikeView.tsx';
import { SmartDiffView } from './components/SmartDiffView.tsx';
import { TraceSidebar } from './components/TraceSidebar.tsx';
import { TraceTopBar, type TraceNavTab } from './components/TraceTopBar.tsx';
import {
  DEFAULT_DIFF_IGNORE_RULES,
  SAMPLE_LOG_PRESETS,
} from './data/sampleLogPresets.ts';
import { generateRealisticSampleLogFiles } from './data/sampleLogs.ts';
import { SAMPLE_MODELS } from './data/sampleModels.ts';
import type {
  DiffIgnoreRule,
  LoadedLogSource,
  LogAnalyticsSummary,
  LogFormatPreset,
  TransactionTrace,
} from './types/logTrace.ts';
import type { EncodingType, MessageModel } from './types/telegram.ts';
import {
  loadActiveFormatId,
  loadStoredIgnoreRules,
  loadStoredLogPresets,
  loadStoredTraceModels,
  saveActiveFormatId,
  saveStoredIgnoreRules,
  saveStoredLogPresets,
  saveStoredTraceModels,
} from './utils/traceStorage.ts';
import type {
  AnalyzeWorkerMessage,
  WorkerInputItem,
} from './workers/logAnalyzer.worker.ts';

export function App() {
  const [activeTab, setActiveTab] = useState<TraceNavTab>('overview');
  const [presets, setPresets] = useState<LogFormatPreset[]>(() =>
    loadStoredLogPresets()
  );
  const [activePresetId, setActivePresetId] = useState<string>(() =>
    loadActiveFormatId(loadStoredLogPresets())
  );
  const [encoding, setEncoding] = useState<EncodingType>('euc-kr');
  const [models, setModels] = useState<MessageModel[]>(() =>
    loadStoredTraceModels()
  );
  const [ignoreRules, setIgnoreRules] = useState<DiffIgnoreRule[]>(() =>
    loadStoredIgnoreRules()
  );

  const [rawSources, setRawSources] = useState<WorkerInputItem[]>([]);
  const [loadedSources, setLoadedSources] = useState<LoadedLogSource[]>([]);
  const [summary, setSummary] = useState<LogAnalyticsSummary | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [progressPercent, setProgressPercent] = useState(0);
  const [progressFileName, setProgressFileName] = useState('');
  const [workerError, setWorkerError] = useState<string | null>(null);

  const [selectedGuid, setSelectedGuid] = useState('');
  const [rspFilter, setRspFilter] = useState('');
  const [diffErrorGuid, setDiffErrorGuid] = useState<string | undefined>(
    undefined
  );

  const workerRef = useRef<Worker | null>(null);

  const activePreset = useMemo(
    () => presets.find((p) => p.id === activePresetId) || presets[0],
    [presets, activePresetId]
  );

  const runAnalysis = useCallback(
    (
      sourcesToRun: WorkerInputItem[],
      presetToUse: LogFormatPreset,
      encToUse: EncodingType
    ) => {
      if (sourcesToRun.length === 0) {
        setSummary(null);
        setLoadedSources([]);
        return;
      }

      workerRef.current?.terminate();
      const worker = new Worker(
        new URL('./workers/logAnalyzer.worker.ts', import.meta.url),
        { type: 'module' }
      );
      workerRef.current = worker;
      setIsAnalyzing(true);
      setProgressPercent(0);
      setWorkerError(null);

      worker.onmessage = (event: MessageEvent<AnalyzeWorkerMessage>) => {
        const msg = event.data;
        if (msg.type === 'PROGRESS') {
          setProgressPercent(msg.percent);
          setProgressFileName(msg.fileName);
        } else if (msg.type === 'COMPLETE') {
          setSummary(msg.summary);
          setLoadedSources(msg.loadedSources);
          setIsAnalyzing(false);
          setProgressPercent(100);
          if (msg.summary.firstFailureGuid) {
            setSelectedGuid(msg.summary.firstFailureGuid);
          } else if (msg.summary.traces[0]) {
            setSelectedGuid(msg.summary.traces[0].guid);
          }
        } else if (msg.type === 'ERROR') {
          setWorkerError(msg.message);
          setIsAnalyzing(false);
        }
      };

      worker.postMessage({
        type: 'ANALYZE',
        sources: sourcesToRun,
        preset: presetToUse,
        encoding: encToUse,
      });
    },
    []
  );

  const handleLoadSampleLogs = useCallback(() => {
    const bracketPreset =
      presets.find((p) => p.id === 'preset_bracket_std') || presets[0];
    setActivePresetId(bracketPreset.id);
    saveActiveFormatId(bracketPreset.id);
    const sampleFiles = generateRealisticSampleLogFiles().map((f, idx) => ({
      id: `sample_${idx}_${Date.now()}`,
      name: f.name,
      rawText: f.content,
    }));
    setRawSources(sampleFiles);
    runAnalysis(sampleFiles, bracketPreset, encoding);
  }, [presets, encoding, runAnalysis]);

  useEffect(() => {
    handleLoadSampleLogs();
    return () => {
      workerRef.current?.terminate();
    };
    // Run once on initial mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleAddFiles = useCallback(
    (files: File[]) => {
      const additions: WorkerInputItem[] = files.map((f, idx) => ({
        id: `file_${Date.now()}_${idx}`,
        name: f.name,
        file: f,
      }));
      const next = [...rawSources, ...additions];
      setRawSources(next);
      runAnalysis(next, activePreset, encoding);
    },
    [rawSources, activePreset, encoding, runAnalysis]
  );

  const handlePasteRawLog = useCallback(
    (name: string, rawText: string) => {
      const next: WorkerInputItem[] = [
        ...rawSources,
        { id: `paste_${Date.now()}`, name, rawText },
      ];
      setRawSources(next);
      runAnalysis(next, activePreset, encoding);
    },
    [rawSources, activePreset, encoding, runAnalysis]
  );

  const handleClearSources = useCallback(() => {
    setRawSources([]);
    setLoadedSources([]);
    setSummary(null);
    setSelectedGuid('');
    setRspFilter('');
  }, []);

  return (
    <div className="h-screen w-screen flex flex-col overflow-hidden bg-[#0B1120] text-[#E2E8F0]">
      <TraceTopBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onLoadSampleLogs={handleLoadSampleLogs}
      />

      {workerError && (
        <div className="shrink-0 px-6 py-2 bg-[#7F1D1D]/40 border-b border-[#F87171]/40 text-xs text-[#FCA5A5]">
          로그 분석 오류: {workerError}
        </div>
      )}

      <div className="flex-1 flex min-h-0 overflow-hidden">
        <TraceSidebar
          sources={loadedSources}
          presets={presets}
          activePresetId={activePreset.id}
          encoding={encoding}
          isAnalyzing={isAnalyzing}
          progressPercent={progressPercent}
          progressFileName={progressFileName}
          onChangePreset={(id) => {
            setActivePresetId(id);
            saveActiveFormatId(id);
            const found = presets.find((p) => p.id === id);
            if (found && rawSources.length > 0) {
              runAnalysis(rawSources, found, encoding);
            }
          }}
          onChangeEncoding={(enc) => {
            setEncoding(enc);
            if (rawSources.length > 0) {
              runAnalysis(rawSources, activePreset, enc);
            }
          }}
          onAddFiles={handleAddFiles}
          onPasteRawLog={handlePasteRawLog}
          onClearSources={handleClearSources}
        />

        {activeTab === 'overview' && (
          <OverviewSpikeView
            summary={summary}
            onJumpToGuid={(guid) => {
              setSelectedGuid(guid);
              setRspFilter('');
              setActiveTab('timeline');
            }}
            onFilterByRspCode={(code) => {
              setRspFilter(code);
              setActiveTab('timeline');
            }}
          />
        )}

        {activeTab === 'timeline' && (
          <GuidTimelineView
            summary={summary}
            models={models}
            encoding={encoding}
            selectedGuid={selectedGuid}
            rspFilter={rspFilter}
            onSelectGuid={setSelectedGuid}
            onChangeRspFilter={setRspFilter}
            onSendToDiff={(tr: TransactionTrace) => {
              setDiffErrorGuid(tr.guid);
              setActiveTab('diff');
            }}
          />
        )}

        {activeTab === 'diff' && (
          <SmartDiffView
            summary={summary}
            models={models}
            encoding={encoding}
            ignoreRules={ignoreRules}
            preselectedErrorGuid={diffErrorGuid}
            onChangeIgnoreRules={(next) => {
              setIgnoreRules(next);
              saveStoredIgnoreRules(next);
            }}
            onResetIgnoreRules={() => {
              const def = structuredClone(DEFAULT_DIFF_IGNORE_RULES);
              setIgnoreRules(def);
              saveStoredIgnoreRules(def);
            }}
          />
        )}

        {activeTab === 'formats' && (
          <FormatAndModelsView
            presets={presets}
            activePresetId={activePreset.id}
            models={models}
            onSavePreset={(saved) => {
              const exists = presets.some((p) => p.id === saved.id);
              const next = exists
                ? presets.map((p) => (p.id === saved.id ? saved : p))
                : [...presets, saved];
              setPresets(next);
              saveStoredLogPresets(next);
              if (saved.id === activePreset.id && rawSources.length > 0) {
                runAnalysis(rawSources, saved, encoding);
              }
            }}
            onDeletePreset={(id) => {
              const next = presets.filter((p) => p.id !== id);
              if (next.length === 0) return;
              setPresets(next);
              saveStoredLogPresets(next);
              if (activePresetId === id) {
                setActivePresetId(next[0].id);
                saveActiveFormatId(next[0].id);
              }
            }}
            onSelectPreset={(id) => {
              setActivePresetId(id);
              saveActiveFormatId(id);
            }}
            onResetPresets={() => {
              const def = structuredClone(SAMPLE_LOG_PRESETS);
              setPresets(def);
              saveStoredLogPresets(def);
              setActivePresetId(def[0].id);
              saveActiveFormatId(def[0].id);
            }}
            onChangeModels={(next) => {
              setModels(next);
              saveStoredTraceModels(next);
            }}
            onResetModels={() => {
              const def = structuredClone(SAMPLE_MODELS);
              setModels(def);
              saveStoredTraceModels(def);
            }}
          />
        )}
      </div>
    </div>
  );
}

export default App;
