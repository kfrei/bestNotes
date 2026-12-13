import React, { useEffect, useRef, useState } from 'react';
import { Mic, RotateCcw, Square, Trash2 } from 'lucide-react';

const MAX_VOICE_SECONDS = 60;

export interface StudentVoiceRecorderProps {
  locale: 'el' | 'en';
  audioUrl?: string;
  durationSec?: number;
  onRecorded: (audioUrl: string, durationSec: number) => void;
  onClear: () => void;
}

export const StudentVoiceRecorder: React.FC<StudentVoiceRecorderProps> = ({
  locale,
  audioUrl,
  durationSec,
  onRecorded,
  onClear,
}) => {
  const isEl = locale === 'el';
  const [isRecording, setIsRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const startTimeRef = useRef<number>(0);

  const stopRecording = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setIsRecording(false);
  };

  useEffect(() => {
    return () => {
      stopRecording();
    };
  }, []);

  const startRecording = async () => {
    setErrorMsg(null);
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setErrorMsg(isEl ? 'Δεν υποστηρίζεται μικρόφωνο σε αυτόν τον browser.' : 'Microphone is not supported in this browser.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];
      const mimeType =
        typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported('audio/webm')
          ? 'audio/webm'
          : typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported('audio/mp4')
          ? 'audio/mp4'
          : '';
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      recorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        if (blob.size > 0) {
          const url = URL.createObjectURL(blob);
          const dur = Math.max(1, Math.round((Date.now() - startTimeRef.current) / 1000));
          onRecorded(url, Math.min(MAX_VOICE_SECONDS, dur));
        }
      };

      startTimeRef.current = Date.now();
      setElapsed(0);
      setIsRecording(true);
      recorder.start();

      timerRef.current = window.setInterval(() => {
        const sec = Math.floor((Date.now() - startTimeRef.current) / 1000);
        setElapsed(sec);
        if (sec >= MAX_VOICE_SECONDS) {
          stopRecording();
        }
      }, 250);
    } catch {
      setErrorMsg(isEl ? 'Δεν δόθηκε άδεια πρόσβασης στο μικρόφωνο.' : 'Microphone permission was denied.');
    }
  };

  const fmt = (s: number) =>
    `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

  return (
    <div className="rounded-lg bg-white/85 border border-[#cfc8ba] p-2 space-y-1.5 text-xs">
      {!audioUrl ? (
        <div className="flex items-center justify-between gap-2">
          {!isRecording ? (
            <button
              type="button"
              onClick={() => void startRecording()}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#7f1d2d] hover:bg-[#691725] text-white text-[11px] font-bold transition cursor-pointer"
            >
              <Mic className="w-3.5 h-3.5" />
              <span>{isEl ? 'Έναρξη ηχογράφησης (έως 60")' : 'Start recording (up to 60s)'}</span>
            </button>
          ) : (
            <div className="flex items-center gap-2 flex-1">
              <button
                type="button"
                onClick={stopRecording}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#1b2a4a] hover:bg-[#234978] text-white text-[11px] font-bold transition cursor-pointer"
              >
                <Square className="w-3 h-3 fill-current" />
                <span>{isEl ? 'Διακοπή' : 'Stop'}</span>
              </button>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#7f1d2d] tabular-nums">
                <span className="w-2 h-2 rounded-full bg-[#7f1d2d] animate-pulse" />
                {fmt(elapsed)} / 01:00
              </span>
            </div>
          )}
        </div>
      ) : (
        <div className="flex items-center gap-2">
          <audio controls src={audioUrl} className="h-8 flex-1 min-w-0" />
          {durationSec ? (
            <span className="text-[10px] font-bold text-[#5c768d] shrink-0 tabular-nums">
              {fmt(durationSec)}
            </span>
          ) : null}
          <button
            type="button"
            onClick={onClear}
            className="p-1 rounded-md text-[#5c768d] hover:text-[#7f1d2d] hover:bg-[#f8ecee] transition cursor-pointer shrink-0"
            title={isEl ? 'Διαγραφή ηχογράφησης' : 'Delete recording'}
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
      {errorMsg && <div className="text-[10.5px] font-semibold text-[#7f1d2d]">{errorMsg}</div>}
    </div>
  );
};

interface SketchStroke {
  color: string;
  pts: Array<{ x: number; y: number }>;
}

const SKETCH_COLORS = ['#1b2a4a', '#234978', '#7f1d2d'];

export interface StudentMiniSketchPadProps {
  locale: 'el' | 'en';
  onChangeSketchDataUrl: (dataUrl: string | undefined) => void;
}

export const StudentMiniSketchPad: React.FC<StudentMiniSketchPadProps> = ({
  locale,
  onChangeSketchDataUrl,
}) => {
  const isEl = locale === 'el';
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const strokesRef = useRef<SketchStroke[]>([]);
  const activeStrokeRef = useRef<SketchStroke | null>(null);
  const [inkColor, setInkColor] = useState<string>(SKETCH_COLORS[0]);
  const [strokeCount, setStrokeCount] = useState(0);

  const redraw = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const drawList = activeStrokeRef.current
      ? [...strokesRef.current, activeStrokeRef.current]
      : strokesRef.current;

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 3.2;

    drawList.forEach((st) => {
      if (st.pts.length === 0) return;
      ctx.strokeStyle = st.color;
      ctx.beginPath();
      ctx.moveTo(st.pts[0].x, st.pts[0].y);
      if (st.pts.length === 1) {
        ctx.lineTo(st.pts[0].x + 0.5, st.pts[0].y + 0.5);
      } else {
        for (let i = 1; i < st.pts.length; i++) {
          ctx.lineTo(st.pts[i].x, st.pts[i].y);
        }
      }
      ctx.stroke();
    });
  };

  const getCanvasPoint = (ev: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((ev.clientX - rect.left) / Math.max(1, rect.width)) * canvas.width,
      y: ((ev.clientY - rect.top) / Math.max(1, rect.height)) * canvas.height,
    };
  };

  const emitSnapshot = () => {
    const canvas = canvasRef.current;
    if (!canvas || strokesRef.current.length === 0) {
      onChangeSketchDataUrl(undefined);
      return;
    }
    onChangeSketchDataUrl(canvas.toDataURL('image/png'));
  };

  return (
    <div className="rounded-lg bg-[#fdfbf7]/90 border border-[#cfc8ba] overflow-hidden">
      <div className="flex items-center justify-between gap-2 px-2 py-1 border-b border-[#dfd8cb] bg-[#ece9e1]/60 text-[10.5px]">
        <div className="flex items-center gap-1.5">
          <span className="font-bold text-[#5c768d]">
            {isEl ? 'Χειρόγραφο (Apple Pencil / δάχτυλο)' : 'Handwriting (Apple Pencil / touch)'}
          </span>
          <div className="flex items-center gap-1 ml-1">
            {SKETCH_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setInkColor(c)}
                style={{ backgroundColor: c }}
                className={`w-3.5 h-3.5 rounded-full border-2 cursor-pointer transition ${
                  inkColor === c ? 'border-[#1b2a4a] scale-110' : 'border-white'
                }`}
              />
            ))}
          </div>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={strokeCount === 0}
            onClick={() => {
              strokesRef.current = strokesRef.current.slice(0, -1);
              setStrokeCount(strokesRef.current.length);
              redraw();
              emitSnapshot();
            }}
            className="p-0.5 rounded text-[#4a6278] hover:text-[#1b2a4a] disabled:opacity-35 cursor-pointer"
            title={isEl ? 'Αναίρεση τελευταίας γραμμής' : 'Undo last stroke'}
          >
            <RotateCcw className="w-3 h-3" />
          </button>
          <button
            type="button"
            disabled={strokeCount === 0}
            onClick={() => {
              strokesRef.current = [];
              setStrokeCount(0);
              redraw();
              emitSnapshot();
            }}
            className="p-0.5 rounded text-[#5c768d] hover:text-[#7f1d2d] disabled:opacity-35 cursor-pointer"
            title={isEl ? 'Καθαρισμός καμβά' : 'Clear pad'}
          >
            <Trash2 className="w-3 h-3" />
          </button>
        </div>
      </div>

      <canvas
        ref={canvasRef}
        width={840}
        height={280}
        style={{
          touchAction: 'none',
          backgroundImage:
            'linear-gradient(to right, rgba(185,196,206,0.22) 1px, transparent 1px), linear-gradient(to bottom, rgba(185,196,206,0.22) 1px, transparent 1px)',
          backgroundSize: '20px 20px',
        }}
        className="w-full h-[140px] block cursor-crosshair bg-[#fcfaf4]"
        onPointerDown={(e) => {
          e.stopPropagation();
          e.currentTarget.setPointerCapture?.(e.pointerId);
          activeStrokeRef.current = { color: inkColor, pts: [getCanvasPoint(e)] };
          redraw();
        }}
        onPointerMove={(e) => {
          if (!activeStrokeRef.current) return;
          e.stopPropagation();
          activeStrokeRef.current.pts.push(getCanvasPoint(e));
          redraw();
        }}
        onPointerUp={(e) => {
          if (!activeStrokeRef.current) return;
          e.stopPropagation();
          strokesRef.current.push(activeStrokeRef.current);
          activeStrokeRef.current = null;
          setStrokeCount(strokesRef.current.length);
          redraw();
          emitSnapshot();
        }}
        onPointerCancel={() => {
          activeStrokeRef.current = null;
          redraw();
        }}
      />
    </div>
  );
};
