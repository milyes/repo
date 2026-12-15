export type RecorderStatus =
  | 'IDLE'
  | 'MIC_READY'
  | 'RECORDING'
  | 'STOPPED'
  | 'KILLED'
  | 'ERROR';

export type LogTone = 'info' | 'success' | 'danger' | 'warn' | 'muted';

export interface LogEntry {
  id: string;
  time: string;
  message: string;
  tone: LogTone;
}

export interface LocalCapture {
  id: string;
  filename: string;
  url: string;
  durationSec: number;
  sizeBytes: number;
  mimeType: string;
  createdAt: string;
}

export interface AudioLevelMetrics {
  peak: number;
  rms: number;
  db: number;
}

export interface ControlAvailability {
  canInit: boolean;
  canToggleRec: boolean;
  canKillAll: boolean;
  isRecording: boolean;
  recButtonLabel: string;
}

export const STATUS_LABELS: Record<RecorderStatus, string> = {
  IDLE: 'EN ATTENTE',
  MIC_READY: 'MICRO ACTIF — PAS DE REC',
  RECORDING: '● REC EN COURS',
  STOPPED: 'REC ARRÊTÉ',
  KILLED: 'TOUT COUPÉ',
  ERROR: 'ERREUR MICRO',
};

export const READER_PHRASE = 'Mode manuel. Rien ne démarre seul.';

export const PRIVACY_WARNING_TEXT =
  'REC = enregistrement réel du micro. Informe les personnes autour de toi. Le fichier reste local, 0 envoi.';

export function formatClockTime(date: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

let logSeq = 0;

export function createLogEntry(
  message: string,
  tone: LogTone = 'info',
  date: Date = new Date()
): LogEntry {
  logSeq += 1;
  return {
    id: `log-${date.getTime()}-${logSeq}`,
    time: formatClockTime(date),
    message,
    tone,
  };
}

export function getInitialLogEntries(date: Date = new Date()): LogEntry[] {
  return [
    createLogEntry('0 AUTO. 1 clic = 1 action.', 'info', date),
    createLogEntry(
      'Aucun identifiant, aucun modèle, aucune localisation dans ce fichier.',
      'muted',
      date
    ),
  ];
}

export function getControlAvailability(status: RecorderStatus): ControlAvailability {
  const isRecording = status === 'RECORDING';
  const hasActiveMic =
    status === 'MIC_READY' || status === 'RECORDING' || status === 'STOPPED';

  return {
    canInit: !hasActiveMic,
    canToggleRec: hasActiveMic,
    canKillAll: hasActiveMic,
    isRecording,
    recButtonLabel: isRecording ? 'STOP ET SAUVEGARDE' : '2. REC / STOP',
  };
}

export function selectSupportedMimeType(
  isTypeSupported?: (mimeType: string) => boolean
): string {
  if (typeof isTypeSupported === 'function') {
    if (isTypeSupported('audio/webm;codecs=opus')) {
      return 'audio/webm;codecs=opus';
    }
    if (isTypeSupported('audio/webm')) {
      return 'audio/webm';
    }
  }
  return 'audio/webm';
}

export function buildRecordingFilename(timestampMs: number): string {
  return `IA22_REC_${timestampMs}.webm`;
}

export function formatDurationSeconds(ms: number): string {
  const clamped = Math.max(0, ms);
  return `${(clamped / 1000).toFixed(1)}s`;
}

export function formatStopwatch(ms: number): string {
  const clamped = Math.max(0, ms);
  const totalTenths = Math.floor(clamped / 100);
  const tenths = totalTenths % 10;
  const totalSeconds = Math.floor(totalTenths / 10);
  const seconds = totalSeconds % 60;
  const minutes = Math.floor(totalSeconds / 60);
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}.${tenths}`;
}

export function formatFileSizeKb(bytes: number): string {
  const clamped = Math.max(0, bytes);
  return `${(clamped / 1024).toFixed(1)} Ko`;
}

export function computeAudioLevels(samples: Uint8Array): AudioLevelMetrics {
  if (samples.length === 0) {
    return { peak: 0, rms: 0, db: -60 };
  }

  let peak = 0;
  let sumSq = 0;

  for (let i = 0; i < samples.length; i += 1) {
    const normalized = (samples[i] - 128) / 128;
    const abs = Math.abs(normalized);
    if (abs > peak) {
      peak = abs;
    }
    sumSq += normalized * normalized;
  }

  const rms = Math.sqrt(sumSq / samples.length);
  const db = rms > 0.001 ? Math.max(-60, Math.min(0, 20 * Math.log10(rms))) : -60;

  return { peak, rms, db };
}
