import { useEffect, useRef } from 'react';
import {
  RecorderStatus,
  computeAudioLevels,
} from '../audio/recorderLogic';

interface OscilloscopeCanvasProps {
  analyser: AnalyserNode | null;
  status: RecorderStatus;
  sampleRate: number | null;
  mimeType: string;
}

export function OscilloscopeCanvas({
  analyser,
  status,
  sampleRate,
  mimeType,
}: OscilloscopeCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const dbReadoutRef = useRef<HTMLSpanElement | null>(null);
  const meterFillRef = useRef<HTMLDivElement | null>(null);
  const statusRef = useRef<RecorderStatus>(status);

  statusRef.current = status;

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId: number | null = null;
    let lastMeterUpdate = 0;

    const syncDimensions = () => {
      const rect = container.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = Math.max(300, Math.floor(rect.width));
      const height = Math.max(180, Math.floor(rect.height));
      if (canvas.width !== width * dpr || canvas.height !== height * dpr) {
        canvas.width = width * dpr;
        canvas.height = height * dpr;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      return { width, height };
    };

    const drawGrid = (width: number, height: number) => {
      ctx.fillStyle = '#090C11';
      ctx.fillRect(0, 0, width, height);

      // Subtle calibration graticule (8 vertical, 4 horizontal divisions)
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
      ctx.lineWidth = 1;
      ctx.beginPath();

      for (let i = 1; i < 8; i += 1) {
        const x = Math.round((width / 8) * i) + 0.5;
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
      }

      for (let j = 1; j < 4; j += 1) {
        const y = Math.round((height / 4) * j) + 0.5;
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
      }
      ctx.stroke();

      // Zero-crossing center reference axis
      const midY = Math.round(height / 2) + 0.5;
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(0, midY);
      ctx.lineTo(width, midY);
      ctx.stroke();
      ctx.setLineDash([]);
    };

    const renderFrame = (timestamp: number) => {
      const { width, height } = syncDimensions();
      drawGrid(width, height);

      const currentStatus = statusRef.current;
      const isRecording = currentStatus === 'RECORDING';
      const isActive =
        Boolean(analyser) &&
        (currentStatus === 'MIC_READY' ||
          currentStatus === 'RECORDING' ||
          currentStatus === 'STOPPED');

      if (analyser && isActive) {
        const bufferLength = analyser.frequencyBinCount;
        const dataArray = new Uint8Array(bufferLength);
        analyser.getByteTimeDomainData(dataArray);

        ctx.lineWidth = 2;
        ctx.strokeStyle = isRecording ? '#FF2A4B' : '#00D2FF';
        ctx.beginPath();

        const sliceWidth = width / bufferLength;
        for (let i = 0; i < bufferLength; i += 1) {
          const v = dataArray[i] / 128.0;
          const y = (v * height) / 2;
          const x = i * sliceWidth;
          if (i === 0) {
            ctx.moveTo(x, y);
          } else {
            ctx.lineTo(x, y);
          }
        }
        ctx.stroke();

        // Update numeric dB & meter bar smoothly (~15Hz) without React re-renders
        if (timestamp - lastMeterUpdate >= 66) {
          lastMeterUpdate = timestamp;
          const levels = computeAudioLevels(dataArray);
          if (dbReadoutRef.current) {
            dbReadoutRef.current.textContent = `${levels.db.toFixed(1)} dBFS`;
          }
          if (meterFillRef.current) {
            const pct = Math.min(1, Math.max(0.02, levels.peak));
            meterFillRef.current.style.transform = `scaleX(${pct})`;
          }
        }

        rafId = requestAnimationFrame(renderFrame);
      } else {
        // Static baseline trace when microphone is off
        const midY = height / 2;
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = 'rgba(0, 210, 255, 0.35)';
        ctx.beginPath();
        ctx.moveTo(0, midY);
        ctx.lineTo(width, midY);
        ctx.stroke();

        if (dbReadoutRef.current) {
          dbReadoutRef.current.textContent = '-60.0 dBFS';
        }
        if (meterFillRef.current) {
          meterFillRef.current.style.transform = 'scaleX(0)';
        }
      }
    };

    const resizeObserver = new ResizeObserver(() => {
      if (!analyser) {
        renderFrame(performance.now());
      }
    });
    resizeObserver.observe(container);

    rafId = requestAnimationFrame(renderFrame);

    return () => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
      }
      resizeObserver.disconnect();
    };
  }, [analyser, status]);

  const isRec = status === 'RECORDING';
  const isArmed =
    status === 'MIC_READY' || status === 'RECORDING' || status === 'STOPPED';

  return (
    <section
      aria-label="Oscilloscope audio temps réel"
      className="flex flex-col border border-slate-800 bg-[#0D1117] rounded-lg overflow-hidden"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-4 py-2.5 border-b border-slate-800/90 bg-[#10151D]">
        <div className="flex items-center gap-2.5 min-w-0">
          <h2 className="text-xs font-semibold tracking-wide text-slate-200 uppercase whitespace-nowrap shrink-0">
            Oscilloscope Temporel
          </h2>
          <span className="text-xs font-mono text-slate-400 truncate">
            {sampleRate ? `${(sampleRate / 1000).toFixed(1)} kHz` : '— kHz'}
            {' · '}
            {isArmed ? mimeType : 'Signal inactif'}
          </span>
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
          <div
            aria-hidden="true"
            className="w-24 h-2 bg-slate-900 border border-slate-800 rounded-sm overflow-hidden"
          >
            <div
              ref={meterFillRef}
              className={`h-full w-full origin-left transition-transform duration-75 ${
                isRec ? 'bg-[#FF2A4B]' : 'bg-[#00D2FF]'
              }`}
              style={{ transform: 'scaleX(0)' }}
            />
          </div>
          <span
            ref={dbReadoutRef}
            className="font-mono text-xs tabular-nums text-slate-300 w-[76px] text-right"
          >
            -60.0 dBFS
          </span>
        </div>
      </div>

      <div
        ref={containerRef}
        className="relative w-full h-[210px] sm:h-[240px] bg-[#090C11]"
      >
        <canvas
          ref={canvasRef}
          data-testid="oscilloscope-canvas"
          className="block w-full h-full"
        />
        <div className="pointer-events-none absolute bottom-2 left-3 right-3 flex items-center justify-between text-[11px] font-mono text-slate-500">
          <span>DOMAINE TEMPOREL · ANALYSER NODE</span>
          <span>{isRec ? 'CAPTURE ACTIVE' : isArmed ? 'VEILLE MICRO' : 'ENTRÉE COUPÉE'}</span>
        </div>
      </div>
    </section>
  );
}
