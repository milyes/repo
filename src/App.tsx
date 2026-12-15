import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle, ShieldCheck } from 'lucide-react';
import {
  LocalCapture,
  LogEntry,
  LogTone,
  PRIVACY_WARNING_TEXT,
  READER_PHRASE,
  RecorderStatus,
  STATUS_LABELS,
  buildRecordingFilename,
  createLogEntry,
  formatClockTime,
  formatDurationSeconds,
  formatFileSizeKb,
  formatStopwatch,
  getControlAvailability,
  getInitialLogEntries,
  selectSupportedMimeType,
} from './audio/recorderLogic';
import { ConsoleJournal } from './components/ConsoleJournal';
import { ControlDeck } from './components/ControlDeck';
import { LocalCapturesList } from './components/LocalCapturesList';
import { OscilloscopeCanvas } from './components/OscilloscopeCanvas';

const STATUS_BADGE_TEXT_COLORS: Record<RecorderStatus, string> = {
  IDLE: 'text-slate-300 border-slate-700 bg-[#12161E]',
  MIC_READY: 'text-emerald-400 border-emerald-500/40 bg-emerald-950/25',
  RECORDING: 'text-[#FF4D6D] border-[#FF2A4B]/70 bg-[#2A0E16]',
  STOPPED: 'text-[#00D2FF] border-[#00D2FF]/50 bg-[#0D1B26]',
  KILLED: 'text-amber-300 border-amber-500/40 bg-amber-950/20',
  ERROR: 'text-[#FF4D6D] border-[#FF2A4B]/50 bg-[#2A0E16]',
};

export default function App() {
  const [status, setStatus] = useState<RecorderStatus>('IDLE');
  const [logs, setLogs] = useState<LogEntry[]>(() => getInitialLogEntries());
  const [analyser, setAnalyser] = useState<AnalyserNode | null>(null);
  const [sampleRate, setSampleRate] = useState<number | null>(null);
  const [mimeType, setMimeType] = useState<string>('audio/webm');
  const [elapsedMs, setElapsedMs] = useState<number>(0);
  const [captures, setCaptures] = useState<LocalCapture[]>([]);

  const recRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const startTimeRef = useRef<number>(0);
  const timerRef = useRef<number | null>(null);
  const captureUrlsRef = useRef<Set<string>>(new Set());

  const appendLog = useCallback((message: string, tone: LogTone = 'info') => {
    setLogs((prev) => [...prev, createLogEntry(message, tone)]);
  }, []);

  const stopTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const releaseHardware = useCallback(() => {
    stopTimer();
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => {
        track.onended = null;
        track.stop();
      });
      streamRef.current = null;
    }
    if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
      void audioCtxRef.current.close().catch(() => undefined);
    }
    audioCtxRef.current = null;
    recRef.current = null;
    setAnalyser(null);
    setSampleRate(null);
  }, [stopTimer]);

  useEffect(() => {
    const urls = captureUrlsRef.current;
    return () => {
      releaseHardware();
      urls.forEach((url) => URL.revokeObjectURL(url));
      urls.clear();
    };
  }, [releaseHardware]);

  const handleInitMic = useCallback(async () => {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setStatus('ERROR');
      appendLog(
        'ERREUR micro refusé: API MediaDevices indisponible dans ce navigateur.',
        'danger'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;

      const ctx = new AudioCtx();
      const src = ctx.createMediaStreamSource(stream);
      const analyserNode = ctx.createAnalyser();
      analyserNode.fftSize = 2048;
      src.connect(analyserNode);

      const chosenMime = selectSupportedMimeType(
        typeof MediaRecorder !== 'undefined' &&
          typeof MediaRecorder.isTypeSupported === 'function'
          ? MediaRecorder.isTypeSupported.bind(MediaRecorder)
          : undefined
      );

      let recorder: MediaRecorder;
      try {
        recorder = new MediaRecorder(stream, { mimeType: chosenMime });
      } catch {
        recorder = new MediaRecorder(stream);
      }

      const activeMime = recorder.mimeType || chosenMime;
      chunksRef.current = [];

      recorder.ondataavailable = (event: BlobEvent) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        const durationMs = Math.max(0, Date.now() - startTimeRef.current);
        const blob = new Blob(chunksRef.current, { type: activeMime });
        const url = URL.createObjectURL(blob);
        captureUrlsRef.current.add(url);

        const nowMs = Date.now();
        const filename = buildRecordingFilename(nowMs);

        // Local download only (0 network transmission)
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = filename;
        document.body.appendChild(anchor);
        anchor.click();
        document.body.removeChild(anchor);

        const durationLabel = formatDurationSeconds(durationMs);
        const sizeLabel = formatFileSizeKb(blob.size);
        appendLog(
          `Fichier local sauvé .webm (vrai format, pas .wav) | durée ${durationLabel} | ${sizeLabel}`,
          'info'
        );

        setCaptures((prev) => [
          {
            id: `cap-${nowMs}`,
            filename,
            url,
            durationSec: durationMs / 1000,
            sizeBytes: blob.size,
            mimeType: activeMime,
            createdAt: formatClockTime(new Date(nowMs)),
          },
          ...prev,
        ]);
      };

      stream.getTracks().forEach((track) => {
        track.onended = () => {
          if (recRef.current && recRef.current.state !== 'inactive') {
            recRef.current.stop();
          }
          releaseHardware();
          setStatus('KILLED');
          appendLog('Piste micro interrompue par le système.', 'warn');
        };
      });

      streamRef.current = stream;
      audioCtxRef.current = ctx;
      recRef.current = recorder;

      setMimeType(activeMime);
      setSampleRate(ctx.sampleRate);
      setAnalyser(analyserNode);
      setElapsedMs(0);
      setStatus('MIC_READY');
      appendLog('Micro actif. REC pas encore lancé.', 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setStatus('ERROR');
      appendLog(`ERREUR micro refusé: ${msg}`, 'danger');
    }
  }, [appendLog, releaseHardware]);

  const handleToggleRec = useCallback(() => {
    const rec = recRef.current;
    if (!rec) return;

    if (rec.state === 'inactive') {
      chunksRef.current = [];
      startTimeRef.current = Date.now();
      setElapsedMs(0);
      stopTimer();
      timerRef.current = window.setInterval(() => {
        setElapsedMs(Date.now() - startTimeRef.current);
      }, 100);

      rec.start(1000);
      setStatus('RECORDING');
      appendLog('REC manuel en cours…', 'danger');
    } else {
      stopTimer();
      setElapsedMs(Date.now() - startTimeRef.current);
      rec.stop();
      setStatus('STOPPED');
    }
  }, [appendLog, stopTimer]);

  const handleKillAll = useCallback(() => {
    const rec = recRef.current;
    if (rec && rec.state !== 'inactive') {
      rec.stop();
    }
    releaseHardware();
    setElapsedMs(0);
    setStatus('KILLED');
    appendLog('Tout coupé par toi.', 'info');
  }, [appendLog, releaseHardware]);

  const handleSpeakReader = useCallback(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      appendLog('Synthèse vocale indisponible dans ce navigateur.', 'warn');
      return;
    }

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(READER_PHRASE);
    utterance.lang = 'fr-FR';
    window.speechSynthesis.speak(utterance);
    appendLog(`Lecture vocale manuelle : « ${READER_PHRASE} »`, 'info');
  }, [appendLog]);

  const handleResetJournal = useCallback(() => {
    setLogs(getInitialLogEntries());
  }, []);

  const handleRemoveCapture = useCallback((id: string) => {
    setCaptures((prev) => {
      const target = prev.find((c) => c.id === id);
      if (target) {
        URL.revokeObjectURL(target.url);
        captureUrlsRef.current.delete(target.url);
      }
      return prev.filter((c) => c.id !== id);
    });
  }, []);

  const handleClearCaptures = useCallback(() => {
    setCaptures((prev) => {
      prev.forEach((c) => {
        URL.revokeObjectURL(c.url);
        captureUrlsRef.current.delete(c.url);
      });
      return [];
    });
  }, []);

  const availability = getControlAvailability(status);

  return (
    <div
      data-recorder-state={status}
      className="min-h-screen bg-[#080B0F] text-[#E6EDF5] flex flex-col"
    >
      {/* Top Instrument Header */}
      <header className="border-b border-slate-800/90 bg-[#0B0F15]">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <h1 className="font-mono text-sm sm:text-base font-bold tracking-wider text-[#00D2FF] whitespace-nowrap">
              IA22 RECO V7 — AUDIO MANUEL
            </h1>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <div className="hidden sm:flex items-center gap-2 font-mono text-xs tabular-nums text-slate-400">
              <span>DURÉE</span>
              <span className="text-slate-100 font-semibold">
                {formatStopwatch(elapsedMs)}
              </span>
            </div>

            <div
              id="state"
              data-testid="recorder-status"
              className={`px-3 py-1 rounded border font-mono text-xs font-semibold tracking-wide whitespace-nowrap ${STATUS_BADGE_TEXT_COLORS[status]}`}
            >
              {STATUS_LABELS[status]}
            </div>
          </div>
        </div>
      </header>

      {/* Main Workspace */}
      <main className="flex-1 w-full max-w-[1360px] mx-auto px-4 sm:px-6 py-5 flex flex-col gap-5">
        {/* Privacy & Legal Notice Banner */}
        <div
          role="note"
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 rounded-lg border border-amber-500/35 bg-amber-950/20"
        >
          <div className="flex items-start sm:items-center gap-3">
            <AlertTriangle
              className="w-4 h-4 text-amber-400 shrink-0 mt-0.5 sm:mt-0"
              aria-hidden="true"
            />
            <p className="text-xs sm:text-sm font-medium text-amber-200 leading-snug">
              {PRIVACY_WARNING_TEXT}
            </p>
          </div>
          <div className="flex items-center gap-1.5 text-xs font-mono text-emerald-400 shrink-0 whitespace-nowrap">
            <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>LOCAL STRICT · 0 ENVOI</span>
          </div>
        </div>

        {/* Asymmetric Split Console */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {/* Left Stage: Oscilloscope + Metrics + Manual Control Deck */}
          <div className="lg:col-span-7 flex flex-col gap-5">
            <OscilloscopeCanvas
              analyser={analyser}
              status={status}
              sampleRate={sampleRate}
              mimeType={mimeType}
            />

            {/* Precision Metrics Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="border border-slate-800 bg-[#0D1117] rounded-lg px-4 py-3">
                <p className="text-[11px] font-mono uppercase tracking-wider text-slate-400 whitespace-nowrap">
                  Chronomètre REC
                </p>
                <p
                  data-testid="stopwatch-display"
                  className="mt-1 font-mono text-xl sm:text-2xl font-bold tabular-nums text-slate-100 whitespace-nowrap"
                >
                  {formatStopwatch(elapsedMs)}
                </p>
              </div>

              <div className="border border-slate-800 bg-[#0D1117] rounded-lg px-4 py-3">
                <p className="text-[11px] font-mono uppercase tracking-wider text-slate-400 whitespace-nowrap">
                  Format Sortie
                </p>
                <p className="mt-1 font-mono text-xl sm:text-2xl font-bold text-[#00D2FF] whitespace-nowrap">
                  .webm
                </p>
              </div>

              <div className="border border-slate-800 bg-[#0D1117] rounded-lg px-4 py-3">
                <p className="text-[11px] font-mono uppercase tracking-wider text-slate-400 whitespace-nowrap">
                  Déclenchement
                </p>
                <p className="mt-1 font-mono text-xl sm:text-2xl font-bold text-slate-100 whitespace-nowrap">
                  100% Manuel
                </p>
              </div>
            </div>

            <ControlDeck
              availability={availability}
              onInitMic={handleInitMic}
              onToggleRec={handleToggleRec}
              onKillAll={handleKillAll}
              onSpeakReader={handleSpeakReader}
            />
          </div>

          {/* Right Column: Live Execution Console & Local Session Captures */}
          <div className="lg:col-span-5 flex flex-col gap-5">
            <ConsoleJournal
              entries={logs}
              onResetJournal={handleResetJournal}
            />

            <LocalCapturesList
              captures={captures}
              onRemoveCapture={handleRemoveCapture}
              onClearAll={handleClearCaptures}
            />
          </div>
        </div>
      </main>
    </div>
  );
}
