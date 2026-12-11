import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Circle,
  Download,
  GraduationCap,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  renderTutorialVideoFrame,
  TUTORIAL_LESSONS,
  TutorialLesson,
} from '../engine/videoTutorials';
import { ToolId, ViewMode } from '../types/cad';

interface VideoTutorialModalProps {
  isOpen: boolean;
  onClose: () => void;
  onPracticeLesson: (opts: { tool?: ToolId; viewMode?: ViewMode }) => void;
}

const COMPLETED_STORAGE_KEY = 'franksketch_tutorials_completed_v1';

const CATEGORIES: ('Todos' | TutorialLesson['category'])[] = [
  'Todos',
  'Fundamentos',
  'Modelado',
  'Aberturas',
  'Niveles y Vista',
  'Presentación',
];

function formatSeconds(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export const VideoTutorialModal: React.FC<VideoTutorialModalProps> = ({
  isOpen,
  onClose,
  onPracticeLesson,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastFrameTsRef = useRef<number | null>(null);
  const lastSpokenChapterRef = useRef<string | null>(null);

  const [categoryFilter, setCategoryFilter] =
    useState<'Todos' | TutorialLesson['category']>('Todos');
  const [selectedId, setSelectedId] = useState<string>(TUTORIAL_LESSONS[0].id);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [voiceEnabled, setVoiceEnabled] = useState<boolean>(false);
  const [exportingVideo, setExportingVideo] = useState<boolean>(false);
  const [exportProgress, setExportProgress] = useState<number>(0);

  const [completedIds, setCompletedIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(COMPLETED_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // Ignore storage error
    }
    return [];
  });

  useEffect(() => {
    try {
      localStorage.setItem(COMPLETED_STORAGE_KEY, JSON.stringify(completedIds));
    } catch {
      // Ignore storage error
    }
  }, [completedIds]);

  const filteredLessons = useMemo(() => {
    if (categoryFilter === 'Todos') return TUTORIAL_LESSONS;
    return TUTORIAL_LESSONS.filter((l) => l.category === categoryFilter);
  }, [categoryFilter]);

  const activeLesson = useMemo(
    () => TUTORIAL_LESSONS.find((l) => l.id === selectedId) ?? TUTORIAL_LESSONS[0],
    [selectedId]
  );

  const activeChapterIndex = useMemo(() => {
    let idx = 0;
    for (let i = 0; i < activeLesson.chapters.length; i++) {
      if (currentTime >= activeLesson.chapters[i].timeSec) {
        idx = i;
      }
    }
    return idx;
  }, [activeLesson, currentTime]);

  const markCompleted = useCallback((lessonId: string) => {
    setCompletedIds((prev) => (prev.includes(lessonId) ? prev : [...prev, lessonId]));
  }, []);

  const toggleCompleted = useCallback((lessonId: string) => {
    setCompletedIds((prev) =>
      prev.includes(lessonId)
        ? prev.filter((id) => id !== lessonId)
        : [...prev, lessonId]
    );
  }, []);

  const stopSpeech = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }, []);

  // Stop speech & reset when closing modal
  useEffect(() => {
    if (!isOpen) {
      stopSpeech();
      lastSpokenChapterRef.current = null;
      return;
    }
    setCurrentTime(0);
    setIsPlaying(true);
    lastFrameTsRef.current = null;
  }, [isOpen, stopSpeech]);

  // Speak active chapter narration when voiceEnabled & isPlaying
  useEffect(() => {
    if (!isOpen || !voiceEnabled || !isPlaying) {
      stopSpeech();
      return;
    }
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;

    const chapterKey = `${activeLesson.id}:${activeChapterIndex}`;
    if (lastSpokenChapterRef.current === chapterKey) return;
    lastSpokenChapterRef.current = chapterKey;

    const chapter = activeLesson.chapters[activeChapterIndex];
    if (!chapter) return;

    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(chapter.voiceScript);
    utter.lang = 'es-ES';
    utter.rate = Math.min(1.5, Math.max(0.85, playbackRate));
    window.speechSynthesis.speak(utter);
  }, [isOpen, voiceEnabled, isPlaying, activeLesson, activeChapterIndex, playbackRate, stopSpeech]);

  // Render current video frame whenever time or lesson updates
  useEffect(() => {
    if (!isOpen) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    renderTutorialVideoFrame(ctx, canvas.width, canvas.height, activeLesson, currentTime);
  }, [isOpen, activeLesson, currentTime]);

  // Playback animation loop
  useEffect(() => {
    if (!isOpen || !isPlaying || exportingVideo) {
      lastFrameTsRef.current = null;
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      return;
    }

    const tick = (ts: number) => {
      if (lastFrameTsRef.current === null) {
        lastFrameTsRef.current = ts;
      }
      const dt = Math.min(0.1, (ts - lastFrameTsRef.current) / 1000) * playbackRate;
      lastFrameTsRef.current = ts;

      setCurrentTime((prev) => {
        const next = prev + dt;
        if (next >= activeLesson.durationSec) {
          markCompleted(activeLesson.id);
          setIsPlaying(false);
          return activeLesson.durationSec;
        }
        return next;
      });

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      lastFrameTsRef.current = null;
    };
  }, [isOpen, isPlaying, playbackRate, activeLesson, exportingVideo, markCompleted]);

  const handleSelectLesson = (lessonId: string) => {
    stopSpeech();
    lastSpokenChapterRef.current = null;
    setSelectedId(lessonId);
    setCurrentTime(0);
    setIsPlaying(true);
  };

  const handleTogglePlay = () => {
    if (currentTime >= activeLesson.durationSec - 0.05) {
      lastSpokenChapterRef.current = null;
      setCurrentTime(0);
      setIsPlaying(true);
    } else {
      setIsPlaying((v) => !v);
    }
  };

  const handleSeek = (t: number) => {
    lastSpokenChapterRef.current = null;
    setCurrentTime(Math.max(0, Math.min(activeLesson.durationSec, t)));
  };

  const handleDownloadWebM = async () => {
    const canvas = canvasRef.current;
    if (!canvas || exportingVideo) return;
    const streamFn = (
      canvas as HTMLCanvasElement & { captureStream?: (fps?: number) => MediaStream }
    ).captureStream;
    if (!streamFn || typeof MediaRecorder === 'undefined') return;

    setExportingVideo(true);
    setExportProgress(0);
    setIsPlaying(false);
    stopSpeech();

    try {
      const stream = streamFn.call(canvas, 30);
      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
        ? 'video/webm;codecs=vp9'
        : 'video/webm';
      const recorder = new MediaRecorder(stream, {
        mimeType,
        videoBitsPerSecond: 2_500_000,
      });
      const chunks: Blob[] = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };

      const donePromise = new Promise<void>((resolve) => {
        recorder.onstop = () => resolve();
      });

      recorder.start();
      const ctx = canvas.getContext('2d');
      const fps = 30;
      const totalFrames = Math.ceil(activeLesson.durationSec * fps);

      for (let f = 0; f <= totalFrames; f++) {
        const t = (f / totalFrames) * activeLesson.durationSec;
        if (ctx) {
          renderTutorialVideoFrame(ctx, canvas.width, canvas.height, activeLesson, t);
        }
        setCurrentTime(t);
        setExportProgress(Math.round((f / totalFrames) * 100));
        await new Promise((r) => window.setTimeout(r, 14));
      }

      recorder.stop();
      await donePromise;
      stream.getTracks().forEach((tr) => tr.stop());

      const blob = new Blob(chunks, { type: 'video/webm' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `franksketch_tutorial_${activeLesson.number}_${activeLesson.id}.webm`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch {
      // Fail gracefully if MediaRecorder is unavailable
    } finally {
      setExportingVideo(false);
      setExportProgress(0);
    }
  };

  if (!isOpen) return null;

  const canRecordWebM =
    typeof document !== 'undefined' &&
    typeof MediaRecorder !== 'undefined' &&
    'captureStream' in document.createElement('canvas');

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0F172A]/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Centro de Tutoriales en Video de FRANKSKETCH STUDIO 3D"
    >
      <div
        className="w-full max-w-6xl h-[90vh] bg-white dark:bg-[#161B22] rounded-xl border border-[#E2E6EC] dark:border-[#2A313D] shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <header className="px-5 py-3.5 border-b border-[#E2E6EC] dark:border-[#2A313D] bg-[#F8F9FB] dark:bg-[#1C212B] flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[var(--ui-accent)] text-white flex items-center justify-center shrink-0">
              <GraduationCap className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-[#181B20] dark:text-[#F1F5F9] truncate">
                Tutoriales en Video — FRANKSKETCH STUDIO 3D
              </h2>
              <div className="flex items-center gap-2 text-xs text-[#64748B] dark:text-[#94A3B8]">
                <span className="tabular-nums">
                  {completedIds.length} de {TUTORIAL_LESSONS.length} lecciones completadas
                </span>
                <span aria-hidden="true">·</span>
                <span>Guía práctica paso a paso</span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar tutoriales en video"
            className="p-1.5 rounded text-[var(--ui-icon)] hover:text-[#181B20] dark:hover:text-white hover:bg-[#E2E6EC]/60 dark:hover:bg-[#262E3B] transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </header>

        {/* Body: Two-Zone Layout */}
        <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
          {/* Left Zone: Lesson Curriculum & Filters */}
          <aside className="w-full lg:w-80 border-b lg:border-b-0 lg:border-r border-[#E2E6EC] dark:border-[#2A313D] bg-[#F8F9FB] dark:bg-[#12161D] flex flex-col shrink-0 max-h-56 lg:max-h-none">
            <div className="p-3 border-b border-[#E2E6EC] dark:border-[#2A313D] flex items-center gap-1 overflow-x-auto cad-scroll shrink-0">
              {CATEGORIES.map((cat) => {
                const active = categoryFilter === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategoryFilter(cat)}
                    className={`px-2.5 py-1 rounded text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-[var(--ui-accent)] text-white'
                        : 'bg-white dark:bg-[#1C212B] text-[#475569] dark:text-[#CBD5E1] border border-[#E2E6EC] dark:border-[#2A313D] hover:text-[#181B20] dark:hover:text-white'
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>

            <div className="flex-1 overflow-y-auto cad-scroll p-2.5 space-y-1.5">
              {filteredLessons.map((lesson) => {
                const isSelected = lesson.id === activeLesson.id;
                const isDone = completedIds.includes(lesson.id);
                return (
                  <button
                    key={lesson.id}
                    type="button"
                    onClick={() => handleSelectLesson(lesson.id)}
                    className={`w-full text-left p-2.5 rounded-lg border transition-colors flex items-start gap-2.5 ${
                      isSelected
                        ? 'bg-white dark:bg-[#1C212B] border-[var(--ui-accent)] shadow-xs'
                        : 'bg-transparent border-transparent hover:bg-white/70 dark:hover:bg-[#1C212B]/60 hover:border-[#E2E6EC] dark:hover:border-[#2A313D]'
                    }`}
                  >
                    <span
                      className={`font-mono text-[11px] font-semibold tabular-nums mt-0.5 shrink-0 ${
                        isSelected
                          ? 'text-[var(--ui-accent-text)]'
                          : 'text-[#64748B] dark:text-[#94A3B8]'
                      }`}
                    >
                      {lesson.number}.
                    </span>
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-semibold text-[#181B20] dark:text-[#F1F5F9] leading-snug">
                        {lesson.title}
                      </div>
                      <div className="flex items-center gap-1.5 text-[11px] text-[#64748B] dark:text-[#94A3B8] mt-1">
                        <span>{lesson.category}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {formatSeconds(lesson.durationSec)}
                        </span>
                      </div>
                    </div>
                    {isDone ? (
                      <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0 mt-0.5" />
                    ) : (
                      <Circle className="w-4 h-4 text-[#CBD5E1] dark:text-[#475569] shrink-0 mt-0.5" />
                    )}
                  </button>
                );
              })}
            </div>
          </aside>

          {/* Right Zone: Video Player + Chapters + Practice CTA */}
          <div className="flex-1 min-w-0 overflow-y-auto cad-scroll p-4 sm:p-5 space-y-4 bg-white dark:bg-[#161B22]">
            {/* Lesson Header Row */}
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-2 text-xs text-[#64748B] dark:text-[#94A3B8]">
                  <span className="font-mono tabular-nums">Lección {activeLesson.number}</span>
                  <span aria-hidden="true">·</span>
                  <span>{activeLesson.category}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    {formatSeconds(activeLesson.durationSec)}
                  </span>
                </div>
                <h3 className="text-base sm:text-lg font-bold text-[#181B20] dark:text-[#F1F5F9]">
                  {activeLesson.title}
                </h3>
                <p className="text-xs text-[#475569] dark:text-[#CBD5E1] max-w-3xl leading-relaxed">
                  {activeLesson.summary}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => toggleCompleted(activeLesson.id)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                    completedIds.includes(activeLesson.id)
                      ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500 text-emerald-700 dark:text-emerald-300'
                      : 'bg-white dark:bg-[#1C212B] border-[#E2E6EC] dark:border-[#2A313D] text-[#475569] dark:text-[#CBD5E1] hover:border-[#94A3B8]'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>
                    {completedIds.includes(activeLesson.id)
                      ? 'Completada'
                      : 'Marcar completada'}
                  </span>
                </button>

                {activeLesson.practiceAction && (
                  <button
                    type="button"
                    onClick={() => {
                      onPracticeLesson({
                        tool: activeLesson.practiceAction?.tool,
                        viewMode: activeLesson.practiceAction?.viewMode,
                      });
                      onClose();
                    }}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold bg-[var(--ui-accent)] hover:bg-[var(--ui-accent-hover)] text-white transition-colors whitespace-nowrap shrink-0"
                  >
                    <span>{activeLesson.practiceAction.label}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* Video Player Stage */}
            <div className="rounded-xl border border-[#E2E6EC] dark:border-[#2A313D] bg-[#0F172A] overflow-hidden shadow-md">
              <div
                className="relative aspect-video w-full cursor-pointer select-none"
                onClick={handleTogglePlay}
              >
                <canvas
                  ref={canvasRef}
                  width={1280}
                  height={720}
                  className="w-full h-full object-contain block"
                />

                {!isPlaying && !exportingVideo && (
                  <div className="absolute inset-0 bg-black/25 flex items-center justify-center transition-opacity">
                    <div className="w-16 h-16 rounded-full bg-[var(--ui-accent)] text-white flex items-center justify-center shadow-xl border-2 border-white/80 hover:scale-105 transition-transform">
                      <Play className="w-7 h-7 ml-1" />
                    </div>
                  </div>
                )}

                {exportingVideo && (
                  <div className="absolute inset-0 bg-[#0F172A]/80 flex flex-col items-center justify-center gap-2 text-white">
                    <div className="text-sm font-semibold">
                      Generando video descargable (.webm)...
                    </div>
                    <div className="font-mono text-xs tabular-nums text-sky-300">
                      {exportProgress}%
                    </div>
                  </div>
                )}
              </div>

              {/* Player Controls Bar */}
              <div className="px-3.5 py-2.5 bg-[#0F172A] border-t border-white/10 text-white space-y-2">
                {/* Timeline Scrubber with Chapter Markers */}
                <div className="relative flex items-center">
                  <input
                    type="range"
                    min={0}
                    max={activeLesson.durationSec}
                    step={0.05}
                    value={currentTime}
                    onChange={(e) => handleSeek(Number(e.target.value))}
                    aria-label="Línea de tiempo del video tutorial"
                    className="w-full accent-blue-500 cursor-pointer h-1.5"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleTogglePlay}
                      disabled={exportingVideo}
                      aria-label={isPlaying ? 'Pausar video' : 'Reproducir video'}
                      className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-white/10 hover:bg-white/20 text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                    >
                      {isPlaying ? (
                        <>
                          <Pause className="w-3.5 h-3.5" />
                          <span>Pausar</span>
                        </>
                      ) : (
                        <>
                          <Play className="w-3.5 h-3.5" />
                          <span>Reproducir</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        handleSeek(0);
                        setIsPlaying(true);
                      }}
                      title="Reiniciar lección"
                      className="p-1.5 rounded bg-white/10 hover:bg-white/20 transition-colors"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>

                    <span className="font-mono text-xs tabular-nums text-slate-300 ml-1">
                      {formatSeconds(currentTime)} / {formatSeconds(activeLesson.durationSec)}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    {/* Playback Speed */}
                    <div className="flex items-center gap-0.5 bg-white/10 p-0.5 rounded">
                      {[0.75, 1, 1.5, 2].map((spd) => (
                        <button
                          key={spd}
                          type="button"
                          onClick={() => setPlaybackRate(spd)}
                          className={`px-1.5 py-0.5 rounded font-mono text-[11px] font-medium transition-colors ${
                            playbackRate === spd
                              ? 'bg-blue-600 text-white'
                              : 'text-slate-300 hover:text-white'
                          }`}
                        >
                          {spd}x
                        </button>
                      ))}
                    </div>

                    {/* Spanish Voice Narration Toggle */}
                    <button
                      type="button"
                      onClick={() => setVoiceEnabled((v) => !v)}
                      title="Activar o silenciar narración de voz en español"
                      className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        voiceEnabled
                          ? 'bg-blue-600 text-white'
                          : 'bg-white/10 hover:bg-white/20 text-slate-200'
                      }`}
                    >
                      {voiceEnabled ? (
                        <Volume2 className="w-3.5 h-3.5" />
                      ) : (
                        <VolumeX className="w-3.5 h-3.5" />
                      )}
                      <span>{voiceEnabled ? 'Voz activa' : 'Voz guía'}</span>
                    </button>

                    {canRecordWebM && (
                      <button
                        type="button"
                        onClick={handleDownloadWebM}
                        disabled={exportingVideo}
                        title="Descargar este tutorial como video .WEBM"
                        className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-white/10 hover:bg-white/20 text-xs font-medium transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">Descargar video</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom Split: Chapters & Key Shortcuts */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
              <div className="space-y-2">
                <h4 className="text-xs font-bold text-[#181B20] dark:text-[#F1F5F9]">
                  Capítulos del video
                </h4>
                <div className="space-y-1.5">
                  {activeLesson.chapters.map((ch, idx) => {
                    const isCurrent = idx === activeChapterIndex;
                    return (
                      <button
                        key={ch.title}
                        type="button"
                        onClick={() => {
                          handleSeek(ch.timeSec);
                          setIsPlaying(true);
                        }}
                        className={`w-full text-left p-2.5 rounded-lg border transition-colors flex items-start gap-2.5 ${
                          isCurrent
                            ? 'bg-[var(--ui-accent-soft)] border-[var(--ui-accent)]'
                            : 'bg-[#F8F9FB] dark:bg-[#1C212B] border-[#E2E6EC] dark:border-[#2A313D] hover:border-[#94A3B8]'
                        }`}
                      >
                        <span className="font-mono text-[11px] font-semibold tabular-nums text-[var(--ui-accent-text)] mt-0.5 shrink-0">
                          {formatSeconds(ch.timeSec)}
                        </span>
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-[#181B20] dark:text-[#F1F5F9]">
                            {ch.title}
                          </div>
                          <div className="text-[11px] text-[#475569] dark:text-[#94A3B8] leading-snug mt-0.5">
                            {ch.subtitle}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <h4 className="text-xs font-bold text-[#181B20] dark:text-[#F1F5F9]">
                  Atajos y controles clave
                </h4>
                <div className="rounded-lg border border-[#E2E6EC] dark:border-[#2A313D] bg-[#F8F9FB] dark:bg-[#1C212B] divide-y divide-[#E2E6EC] dark:divide-[#2A313D]">
                  {activeLesson.shortcuts.map((sc) => (
                    <div
                      key={sc.keys}
                      className="px-3 py-2.5 flex items-center justify-between gap-3 text-xs"
                    >
                      <span className="text-[#334155] dark:text-[#CBD5E1]">{sc.action}</span>
                      <kbd className="px-2 py-0.5 rounded bg-white dark:bg-[#0E1117] border border-[#CBD5E1] dark:border-[#334155] font-mono text-[11px] font-semibold text-[#181B20] dark:text-[#F1F5F9] whitespace-nowrap shrink-0">
                        {sc.keys}
                      </kbd>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
