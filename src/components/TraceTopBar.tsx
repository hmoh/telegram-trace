import { FileSearch } from 'lucide-react';

export type TraceNavTab = 'overview' | 'timeline' | 'diff' | 'formats';

interface TraceTopBarProps {
  activeTab: TraceNavTab;
  onSelectTab: (tab: TraceNavTab) => void;
  onLoadSampleLogs: () => void;
}

const NAV_ITEMS: { id: TraceNavTab; label: string }[] = [
  { id: 'overview', label: '오버뷰 · 스파이크' },
  { id: 'timeline', label: 'GUID 타임라인' },
  { id: 'diff', label: '스마트 Diff' },
  { id: 'formats', label: '포맷 · 전문모델' },
];

export function TraceTopBar({
  activeTab,
  onSelectTab,
  onLoadSampleLogs,
}: TraceTopBarProps) {
  return (
    <header className="h-14 shrink-0 border-b border-[#293548] bg-[#0F172A] px-6 flex items-center justify-between gap-8">
      <div className="shrink-0">
        <span className="text-base font-bold tracking-tight text-white whitespace-nowrap shrink-0">
          TelegramTrace
        </span>
      </div>

      <nav className="flex items-center gap-6 overflow-x-auto">
        {NAV_ITEMS.map((item) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`relative py-4 text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:text-white ${
                active
                  ? 'text-white'
                  : 'text-[#94A3B8] hover:text-[#E2E8F0]'
              }`}
            >
              <span>{item.label}</span>
              {active && (
                <span className="absolute inset-x-0 bottom-0 h-0.5 bg-[#38BDF8]" />
              )}
            </button>
          );
        })}
      </nav>

      <div className="shrink-0">
        <button
          type="button"
          onClick={onLoadSampleLogs}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-[#38BDF8] text-[#0B1120] text-xs font-semibold hover:bg-[#7DD3FC] transition-colors whitespace-nowrap shrink-0"
        >
          <FileSearch className="w-3.5 h-3.5" />
          <span>샘플 로그 분석</span>
        </button>
      </div>
    </header>
  );
}
