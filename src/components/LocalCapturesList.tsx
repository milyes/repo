import { Download, Trash2 } from 'lucide-react';
import { LocalCapture, formatFileSizeKb } from '../audio/recorderLogic';

interface LocalCapturesListProps {
  captures: LocalCapture[];
  onRemoveCapture: (id: string) => void;
  onClearAll: () => void;
}

export function LocalCapturesList({
  captures,
  onRemoveCapture,
  onClearAll,
}: LocalCapturesListProps) {
  return (
    <section
      aria-label="Fichiers audio locaux de la session"
      className="flex flex-col border border-slate-800 bg-[#0D1117] rounded-lg overflow-hidden"
    >
      <div className="flex items-center justify-between gap-3 px-4 py-2.5 border-b border-slate-800/90 bg-[#10151D]">
        <div className="flex items-center gap-2 min-w-0">
          <h2 className="text-xs font-semibold tracking-wide text-slate-200 uppercase truncate">
            Captures Locales
          </h2>
          <span className="text-xs font-mono tabular-nums text-slate-400 whitespace-nowrap shrink-0">
            · {captures.length}
          </span>
        </div>

        {captures.length > 0 && (
          <button
            type="button"
            onClick={onClearAll}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-300 border border-slate-700/80 rounded bg-[#141A23] hover:bg-slate-800 hover:text-[#FF4D6D] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00D2FF] whitespace-nowrap shrink-0"
          >
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            Tout purger
          </button>
        )}
      </div>

      {captures.length === 0 ? (
        <div className="px-4 py-5 text-xs font-mono text-slate-500 bg-[#090C11]">
          Aucun enregistrement .webm pour cette session. Chaque arrêt de REC
          sauve un fichier local directement sur votre appareil.
        </div>
      ) : (
        <ul className="divide-y divide-slate-800/80 bg-[#090C11] lg:max-h-[240px] overflow-y-auto console-scroll">
          {captures.map((cap) => (
            <li key={cap.id} className="p-4 flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-mono text-xs font-medium text-slate-200 truncate">
                    {cap.filename}
                  </p>
                  <p className="font-mono text-[11px] tabular-nums text-slate-400 mt-0.5">
                    {cap.durationSec.toFixed(1)}s · {formatFileSizeKb(cap.sizeBytes)} ·{' '}
                    {cap.createdAt} · 0 envoi
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <a
                    href={cap.url}
                    download={cap.filename}
                    aria-label={`Télécharger ${cap.filename}`}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-mono font-medium text-[#00D2FF] border border-[#00D2FF]/50 rounded bg-[#101923] hover:bg-[#00D2FF]/15 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00D2FF] whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    .webm
                  </a>
                  <button
                    type="button"
                    onClick={() => onRemoveCapture(cap.id)}
                    aria-label={`Supprimer ${cap.filename}`}
                    className="inline-flex items-center justify-center p-1.5 text-slate-400 border border-slate-800 rounded bg-[#12161E] hover:text-[#FF4D6D] hover:border-[#FF2A4B]/50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF2A4B]"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <audio
                controls
                src={cap.url}
                preload="metadata"
                className="w-full h-8 accent-[#00D2FF]"
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
