import { Mic, PowerOff, Radio, Square, Volume2 } from 'lucide-react';
import { ControlAvailability } from '../audio/recorderLogic';

interface ControlDeckProps {
  availability: ControlAvailability;
  onInitMic: () => void;
  onToggleRec: () => void;
  onKillAll: () => void;
  onSpeakReader: () => void;
}

export function ControlDeck({
  availability,
  onInitMic,
  onToggleRec,
  onKillAll,
  onSpeakReader,
}: ControlDeckProps) {
  const { canInit, canToggleRec, canKillAll, isRecording, recButtonLabel } =
    availability;

  return (
    <section
      aria-label="Commandes audio manuelles"
      className="border border-slate-800 bg-[#0D1117] rounded-lg p-4"
    >
      <div className="flex items-center justify-between gap-2 mb-3">
        <h2 className="text-xs font-semibold tracking-wide text-slate-300 uppercase">
          Panneau de Contrôle Manuel
        </h2>
        <span className="text-xs font-mono text-slate-400">
          0 AUTO · 1 clic = 1 action
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <button
          type="button"
          id="initBtn"
          onClick={onInitMic}
          disabled={!canInit}
          className="inline-flex items-center justify-center gap-2.5 min-h-[48px] px-4 py-3 rounded-md border border-[#00D2FF]/60 bg-[#101923] text-[#00D2FF] font-mono text-sm font-semibold tracking-wide hover:bg-[#00D2FF]/12 hover:border-[#00D2FF] transition-colors disabled:opacity-35 disabled:cursor-not-allowed disabled:hover:bg-[#101923] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00D2FF] whitespace-nowrap"
        >
          <Mic className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>1. INITIALISER MICRO</span>
        </button>

        <button
          type="button"
          id="recBtn"
          onClick={onToggleRec}
          disabled={!canToggleRec}
          aria-pressed={isRecording}
          className={`inline-flex items-center justify-center gap-2.5 min-h-[48px] px-4 py-3 rounded-md border font-mono text-sm font-semibold tracking-wide transition-colors disabled:opacity-35 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 whitespace-nowrap ${
            isRecording
              ? 'border-[#FF2A4B] bg-[#2A0E16] text-[#FF4D6D] hover:bg-[#3A121D] focus-visible:ring-[#FF2A4B]'
              : 'border-[#00D2FF]/60 bg-[#101923] text-[#00D2FF] hover:bg-[#00D2FF]/12 hover:border-[#00D2FF] disabled:hover:bg-[#101923] focus-visible:ring-[#00D2FF]'
          }`}
        >
          {isRecording ? (
            <Square className="w-4 h-4 shrink-0 fill-current" aria-hidden="true" />
          ) : (
            <Radio className="w-4 h-4 shrink-0" aria-hidden="true" />
          )}
          <span>{recButtonLabel}</span>
        </button>

        <button
          type="button"
          id="stopBtn"
          onClick={onKillAll}
          disabled={!canKillAll}
          className="inline-flex items-center justify-center gap-2.5 min-h-[48px] px-4 py-3 rounded-md border border-slate-700 bg-[#12161E] text-slate-200 font-mono text-sm font-semibold tracking-wide hover:border-amber-400/70 hover:text-amber-300 hover:bg-amber-950/20 transition-colors disabled:opacity-35 disabled:cursor-not-allowed disabled:hover:bg-[#12161E] disabled:hover:border-slate-700 disabled:hover:text-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 whitespace-nowrap"
        >
          <PowerOff className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>3. TOUT COUPER</span>
        </button>

        <button
          type="button"
          id="readerBtn"
          onClick={onSpeakReader}
          className="inline-flex items-center justify-center gap-2.5 min-h-[48px] px-4 py-3 rounded-md border border-slate-700 bg-[#12161E] text-slate-200 font-mono text-sm font-semibold tracking-wide hover:border-[#00D2FF]/70 hover:text-[#00D2FF] hover:bg-[#101923] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00D2FF] whitespace-nowrap"
        >
          <Volume2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>READER 1 FOIS</span>
        </button>
      </div>
    </section>
  );
}
