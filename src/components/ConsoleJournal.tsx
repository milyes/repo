import { useEffect, useRef } from 'react';
import { RotateCcw } from 'lucide-react';
import { LogEntry, LogTone } from '../audio/recorderLogic';

interface ConsoleJournalProps {
  entries: LogEntry[];
  onResetJournal: () => void;
}

const TONE_CLASSES: Record<LogTone, string> = {
  info: 'text-[#00D2FF]',
  success: 'text-emerald-400',
  danger: 'text-[#FF4D6D]',
  warn: 'text-amber-300',
  muted: 'text-slate-400',
};

export function ConsoleJournal({ entries, onResetJournal }: ConsoleJournalProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [entries]);

  return (
    <section
      aria-label="Journal d'exécution manuel"
      className="flex flex-col border border-slate-800 bg-[#090C11] rounded-lg overflow-hidden flex-1 min-h-[260px] lg:max-h-[470px]"
    >
      <div className="flex items-center justify-between gap-3 px-4 py-2.5 border-b border-slate-800/90 bg-[#10151D] shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <h2 className="text-xs font-semibold tracking-wide text-slate-200 uppercase whitespace-nowrap">
            Journal Console
          </h2>
          <span className="text-xs font-mono tabular-nums text-slate-400 whitespace-nowrap shrink-0">
            · {entries.length} {entries.length > 1 ? 'lignes' : 'ligne'}
          </span>
        </div>

        <button
          type="button"
          onClick={onResetJournal}
          disabled={entries.length <= 2}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-300 border border-slate-700/80 rounded bg-[#141A23] hover:bg-slate-800 hover:text-white transition-colors disabled:opacity-35 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00D2FF] whitespace-nowrap shrink-0"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          Réinitialiser
        </button>
      </div>

      <div
        ref={scrollRef}
        data-testid="console-journal"
        role="log"
        aria-live="polite"
        className="console-scroll flex-1 min-h-0 overflow-y-auto p-4 space-y-2 font-mono text-[13px] leading-relaxed bg-[#090C11]"
      >
        {entries.map((entry) => (
          <div key={entry.id} className="flex items-start gap-2.5">
            <span className="text-slate-600 tabular-nums shrink-0 select-none">
              [{entry.time}]
            </span>
            <span className="text-slate-500 shrink-0 select-none" aria-hidden="true">
              &gt;
            </span>
            <span className={`${TONE_CLASSES[entry.tone]} break-words`}>
              {entry.message}
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}
