import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Download,
  Globe2,
  Images,
  Loader2,
  Pause,
  Play,
  Sparkles,
  SplitSquareHorizontal,
  Trash2,
  Video,
  X,
} from 'lucide-react';
import {
  AiRenderFidelity,
  AiRenderStylePreset,
  RenderGalleryItem,
  RenderKind,
} from '../types/cad';
import type { AiRenderProgress } from '../engine/aiRenderClient';

interface RenderGalleryModalProps {
  isOpen: boolean;
  items: RenderGalleryItem[];
  selectedId: string | null;
  aiRendering: boolean;
  aiProgress: AiRenderProgress | null;
  aiError: string | null;
  onSelectId: (id: string) => void;
  onDeleteItem: (id: string) => void;
  onEnhanceItemWithAi: (
    itemId: string,
    stylePreset: AiRenderStylePreset,
    fidelity: AiRenderFidelity
  ) => void;
  onCancelAiRender: () => void;
  onClearAiError: () => void;
  onClose: () => void;
}

const Panorama360Viewer: React.FC<{ imageUrl: string }> = ({ imageUrl }) => {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(72, width / height, 0.1, 100);
    camera.position.set(0, 0, 0);

    const geo = new THREE.SphereGeometry(20, 48, 32);
    geo.scale(-1, 1, 1);

    const loader = new THREE.TextureLoader();
    const tex = loader.load(imageUrl);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.MeshBasicMaterial({ map: tex });
    const sphere = new THREE.Mesh(geo, mat);
    scene.add(sphere);

    let lon = 0;
    let lat = 0;
    let dragging = false;
    let startX = 0;
    let startY = 0;
    let startLon = 0;
    let startLat = 0;
    let frameId = 0;

    const onDown = (e: PointerEvent) => {
      dragging = true;
      startX = e.clientX;
      startY = e.clientY;
      startLon = lon;
      startLat = lat;
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      lon = startLon + (startX - e.clientX) * 0.18;
      lat = Math.max(-80, Math.min(80, startLat + (e.clientY - startY) * 0.18));
    };
    const onUp = () => {
      dragging = false;
    };

    const dom = renderer.domElement;
    dom.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);

    const animate = () => {
      frameId = requestAnimationFrame(animate);
      if (!dragging) lon += 0.08;
      const phi = THREE.MathUtils.degToRad(90 - lat);
      const theta = THREE.MathUtils.degToRad(lon);
      const target = new THREE.Vector3(
        Math.sin(phi) * Math.cos(theta),
        Math.cos(phi),
        Math.sin(phi) * Math.sin(theta)
      );
      camera.lookAt(target);
      renderer.render(scene, camera);
    };
    animate();

    const ro = new ResizeObserver(() => {
      if (!container) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    ro.observe(container);

    return () => {
      cancelAnimationFrame(frameId);
      ro.disconnect();
      dom.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      geo.dispose();
      mat.dispose();
      tex.dispose();
      renderer.dispose();
      if (dom.parentNode === container) container.removeChild(dom);
    };
  }, [imageUrl]);

  return (
    <div ref={containerRef} className="w-full h-full relative cursor-grab active:cursor-grabbing">
      <div className="pointer-events-none absolute top-3 left-3 z-10 px-2.5 py-1 rounded bg-[#181B20]/80 text-white text-[11px] font-medium">
        Arrastra para explorar en 360°
      </div>
    </div>
  );
};

export const RenderGalleryModal: React.FC<RenderGalleryModalProps> = ({
  isOpen,
  items,
  selectedId,
  aiRendering,
  aiProgress,
  aiError,
  onSelectId,
  onDeleteItem,
  onEnhanceItemWithAi,
  onCancelAiRender,
  onClearAiError,
  onClose,
}) => {
  const [filterKind, setFilterKind] = useState<'all' | 'ai' | RenderKind>('all');
  const [tourFrameIdx, setTourFrameIdx] = useState(0);
  const [tourPlaying, setTourPlaying] = useState(true);
  const [showOriginalCompare, setShowOriginalCompare] = useState(false);
  const [enhanceStyle, setEnhanceStyle] = useState<AiRenderStylePreset>('photoreal');
  const [enhanceFidelity, setEnhanceFidelity] = useState<AiRenderFidelity>('balanced');

  const filtered = useMemo(() => {
    if (filterKind === 'all') return items;
    if (filterKind === 'ai') return items.filter((i) => i.isAiEnhanced);
    return items.filter((i) => i.kind === filterKind);
  }, [items, filterKind]);

  const activeItem =
    filtered.find((i) => i.id === selectedId) ?? filtered[0] ?? null;

  useEffect(() => {
    setTourFrameIdx(0);
    setTourPlaying(true);
    setShowOriginalCompare(false);
  }, [activeItem?.id]);

  useEffect(() => {
    if (!isOpen || !activeItem || activeItem.kind !== 'virtual_tour' || !tourPlaying) return;
    const total = activeItem.tourFrames?.length ?? 0;
    if (total <= 1) return;
    const timer = window.setInterval(() => {
      setTourFrameIdx((prev) => (prev + 1) % total);
    }, 650);
    return () => clearInterval(timer);
  }, [isOpen, activeItem, tourPlaying]);

  if (!isOpen) return null;

  const downloadImage = (url: string, filename: string) => {
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const kindLabel = (k: RenderKind) =>
    k === 'panorama_360' ? '360°' : k === 'virtual_tour' ? 'Recorrido' : 'Render';

  const currentTourUrl =
    activeItem?.kind === 'virtual_tour' && activeItem.tourFrames?.length
      ? activeItem.tourFrames[tourFrameIdx % activeItem.tourFrames.length]
      : activeItem?.dataUrl ?? '';

  return (
    <div className="fixed inset-0 z-50 bg-[#0F172A]/65 flex items-center justify-center p-4">
      <div className="w-full max-w-6xl h-[84vh] bg-white dark:bg-[#161B22] rounded-xl border border-[#E2E6EC] dark:border-[#2A313D] shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-4 py-3 border-b border-[#E2E6EC] dark:border-[#2A313D] bg-[#F8F9FB] dark:bg-[#1C212B] flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-2.5">
            <Images className="w-4 h-4 text-[var(--ui-icon-colored)]" />
            <h2 className="text-sm font-bold text-[#181B20] dark:text-[#F1F5F9]">
              Galería de Renders, 360° y Recorridos
            </h2>
          </div>

          <div className="flex items-center gap-1 bg-white dark:bg-[#0E1117] border border-[#E2E6EC] dark:border-[#2A313D] p-0.5 rounded-md overflow-x-auto">
            {(
              [
                { id: 'all', label: 'Todos' },
                { id: 'ai', label: 'Mejoradas con IA' },
                { id: 'render', label: 'Renders' },
                { id: 'panorama_360', label: '360°' },
                { id: 'virtual_tour', label: 'Recorridos' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterKind(tab.id)}
                className={`px-2.5 py-1 rounded text-xs font-medium transition-colors whitespace-nowrap flex items-center gap-1 ${
                  filterKind === tab.id
                    ? tab.id === 'ai'
                      ? 'bg-[#059669] text-white'
                      : 'bg-[var(--ui-accent)] text-white'
                    : 'text-[#475569] dark:text-[#CBD5E1] hover:text-[#181B20] dark:hover:text-white hover:bg-[#F1F5F9] dark:hover:bg-[#262E3B]'
                }`}
              >
                {tab.id === 'ai' && <Sparkles className="w-3 h-3" />}
                {tab.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded text-[var(--ui-icon)] hover:text-[#181B20] dark:hover:text-white hover:bg-[#E2E6EC]/60 dark:hover:bg-[#262E3B]"
            aria-label="Cerrar galería"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Live AI Progress / Error Banner */}
        {aiRendering && aiProgress && (
          <div className="px-4 py-2.5 bg-[#ECFDF5] dark:bg-[#064E3B]/50 border-b border-[#A7F3D0] dark:border-[#065F46] flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <Loader2 className="w-4 h-4 text-[#059669] dark:text-[#34D399] animate-spin shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-bold text-[#065F46] dark:text-[#6EE7B7] truncate">
                  {aiProgress.message}
                </div>
                {aiProgress.models && aiProgress.models.length > 0 && (
                  <div className="text-[10px] font-mono text-[#047857] dark:text-[#A7F3D0] truncate">
                    Motores gratuitos activos: {aiProgress.models.slice(0, 3).join(', ')} · Escalado RealESRGAN 2×
                  </div>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={onCancelAiRender}
              className="px-2.5 py-1 rounded border border-[#059669]/40 bg-white dark:bg-[#161B22] text-[11px] font-semibold text-[#065F46] dark:text-[#6EE7B7] hover:bg-[#D1FAE5] shrink-0"
            >
              Cancelar
            </button>
          </div>
        )}

        {aiError && (
          <div className="px-4 py-2 bg-red-50 dark:bg-red-950/40 border-b border-red-200 dark:border-red-900 flex items-center justify-between gap-3 shrink-0">
            <span className="text-xs font-medium text-red-700 dark:text-red-300">
              {aiError}
            </span>
            <button
              type="button"
              onClick={onClearAiError}
              className="p-1 text-red-600 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-900/40 rounded"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Body */}
        {filtered.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center p-8 text-[#64748B] dark:text-[#94A3B8]">
            <Camera className="w-10 h-10 text-[#CBD5E1] dark:text-[#334155] mb-3" />
            <p className="text-sm font-semibold text-[#181B20] dark:text-[#F1F5F9]">
              {filterKind === 'ai'
                ? 'Aún no hay renders mejorados con IA'
                : 'Aún no hay imágenes generadas en la galería'}
            </p>
            <p className="text-xs mt-1 max-w-md">
              Usa el botón <strong>Render → Renderizar con IA Gratuita</strong> en la barra
              superior o mejora cualquier render existente con un clic.
            </p>
          </div>
        ) : (
          <div className="flex-1 flex min-h-0 overflow-hidden">
            {/* Left List */}
            <aside className="w-64 border-r border-[#E2E6EC] dark:border-[#2A313D] bg-[#F8F9FB] dark:bg-[#1C212B] overflow-y-auto cad-scroll p-2.5 space-y-2 shrink-0">
              {filtered.map((item) => {
                const isSel = activeItem?.id === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectId(item.id)}
                    className={`w-full text-left rounded-md border overflow-hidden transition-all ${
                      isSel
                        ? 'border-[var(--ui-accent)] ring-1 ring-[var(--ui-accent)] bg-white dark:bg-[#0E1117]'
                        : 'border-[#E2E6EC] dark:border-[#2A313D] bg-white dark:bg-[#161B22] hover:border-[#94A3B8]'
                    }`}
                  >
                    <div className="relative aspect-video bg-[#E2E8F0] dark:bg-[#0E1117] overflow-hidden">
                      <img
                        src={item.dataUrl}
                        alt={item.title}
                        className="w-full h-full object-cover"
                      />
                      <span
                        className={`absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded text-white text-[10px] font-semibold flex items-center gap-1 ${
                          item.isAiEnhanced ? 'bg-[#059669]/95' : 'bg-[#181B20]/85'
                        }`}
                      >
                        {item.isAiEnhanced ? (
                          <Sparkles className="w-2.5 h-2.5" />
                        ) : item.kind === 'panorama_360' ? (
                          <Globe2 className="w-2.5 h-2.5" />
                        ) : item.kind === 'virtual_tour' ? (
                          <Video className="w-2.5 h-2.5" />
                        ) : (
                          <Camera className="w-2.5 h-2.5" />
                        )}
                        {item.isAiEnhanced ? 'IA Foto' : kindLabel(item.kind)}
                      </span>
                    </div>
                    <div className="p-2">
                      <div className="text-xs font-semibold text-[#181B20] dark:text-[#F1F5F9] truncate">
                        {item.title}
                      </div>
                      <div className="text-[10px] font-mono text-[#64748B] dark:text-[#94A3B8] mt-0.5 truncate">
                        {item.aiModel ? `${item.aiModel} · ` : ''}
                        {item.resolution} · {item.createdAt}
                      </div>
                    </div>
                  </button>
                );
              })}
            </aside>

            {/* Stage Preview */}
            {activeItem && (
              <div className="flex-1 flex flex-col min-w-0 bg-[#141820]">
                <div className="flex-1 relative min-h-0 flex items-center justify-center p-3 overflow-hidden">
                  {activeItem.kind === 'panorama_360' ? (
                    <Panorama360Viewer imageUrl={activeItem.dataUrl} />
                  ) : activeItem.kind === 'virtual_tour' ? (
                    <div className="w-full h-full relative flex items-center justify-center">
                      <img
                        src={currentTourUrl}
                        alt={activeItem.title}
                        className="max-w-full max-h-full object-contain rounded-md shadow-xl"
                      />
                      {activeItem.tourFrames && activeItem.tourFrames.length > 1 && (
                        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-2 bg-[#181B20]/90 text-white px-3 py-1.5 rounded-md border border-white/15">
                          <button
                            type="button"
                            onClick={() =>
                              setTourFrameIdx(
                                (p) =>
                                  (p - 1 + activeItem.tourFrames!.length) %
                                  activeItem.tourFrames!.length
                              )
                            }
                            className="p-1 rounded hover:bg-white/15"
                          >
                            <ChevronLeft className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setTourPlaying((v) => !v)}
                            className="p-1 rounded hover:bg-white/15"
                          >
                            {tourPlaying ? (
                              <Pause className="w-4 h-4" />
                            ) : (
                              <Play className="w-4 h-4" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setTourFrameIdx((p) => (p + 1) % activeItem.tourFrames!.length)
                            }
                            className="p-1 rounded hover:bg-white/15"
                          >
                            <ChevronRight className="w-4 h-4" />
                          </button>
                          <span className="font-mono text-[11px] px-1">
                            {(tourFrameIdx % activeItem.tourFrames.length) + 1} /{' '}
                            {activeItem.tourFrames.length}
                          </span>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="relative w-full h-full flex items-center justify-center">
                      <img
                        src={
                          showOriginalCompare && activeItem.originalDataUrl
                            ? activeItem.originalDataUrl
                            : activeItem.dataUrl
                        }
                        alt={activeItem.title}
                        className="max-w-full max-h-full object-contain rounded-md shadow-xl"
                      />
                      {activeItem.isAiEnhanced && activeItem.originalDataUrl && (
                        <button
                          type="button"
                          onClick={() => setShowOriginalCompare((v) => !v)}
                          className="absolute top-2 left-2 flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-[#181B20]/85 hover:bg-[#181B20] text-white text-xs font-semibold border border-white/20 shadow-md transition-colors"
                        >
                          <SplitSquareHorizontal className="w-3.5 h-3.5 text-[#34D399]" />
                          <span>
                            {showOriginalCompare ? 'Viendo: 3D Original (Clic para IA)' : 'Viendo: Mejorado IA (Comparar 3D)'}
                          </span>
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* Bottom Action Strip */}
                <div className="px-4 py-2.5 bg-white dark:bg-[#161B22] border-t border-[#E2E6EC] dark:border-[#2A313D] flex flex-wrap items-center justify-between gap-3 shrink-0">
                  <div>
                    <div className="text-xs font-bold text-[#181B20] dark:text-[#F1F5F9] flex items-center gap-1.5">
                      <span>{activeItem.title}</span>
                      {activeItem.isAiEnhanced && (
                        <span className="px-1.5 py-0.5 rounded bg-[#ECFDF5] dark:bg-[#064E3B] text-[#059669] dark:text-[#6EE7B7] text-[10px] font-semibold">
                          IA Gratuita
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] font-mono text-[#64748B] dark:text-[#94A3B8]">
                      {activeItem.aiModel ? `${activeItem.aiModel} · ` : `${kindLabel(activeItem.kind)} · `}
                      {activeItem.resolution} · {activeItem.createdAt}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {activeItem.kind === 'render' && (
                      <div className="flex items-center gap-1.5 bg-[#F8F9FB] dark:bg-[#1C212B] p-1 rounded border border-[#E2E6EC] dark:border-[#2A313D]">
                        <select
                          value={enhanceStyle}
                          onChange={(e) => setEnhanceStyle(e.target.value as AiRenderStylePreset)}
                          disabled={aiRendering}
                          aria-label="Estilo de mejora IA"
                          className="text-[11px] bg-white dark:bg-[#0E1117] border border-[#E2E6EC] dark:border-[#2A313D] rounded px-1.5 py-1 text-[#181B20] dark:text-[#F1F5F9] outline-none"
                        >
                          <option value="photoreal">Fotorealista</option>
                          <option value="interior_warm">Interior Cálido</option>
                          <option value="architectural_editorial">Editorial Arq.</option>
                          <option value="cinematic">Cinematográfico</option>
                        </select>
                        <select
                          value={enhanceFidelity}
                          onChange={(e) => setEnhanceFidelity(e.target.value as AiRenderFidelity)}
                          disabled={aiRendering}
                          aria-label="Fidelidad al modelo 3D"
                          className="text-[11px] bg-white dark:bg-[#0E1117] border border-[#E2E6EC] dark:border-[#2A313D] rounded px-1.5 py-1 text-[#181B20] dark:text-[#F1F5F9] outline-none"
                        >
                          <option value="strict">Fiel al 3D</option>
                          <option value="balanced">Equilibrado</option>
                          <option value="creative">Ultra Detalle</option>
                        </select>
                        <button
                          type="button"
                          disabled={aiRendering}
                          onClick={() =>
                            onEnhanceItemWithAi(activeItem.id, enhanceStyle, enhanceFidelity)
                          }
                          className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#059669] hover:bg-[#047857] disabled:opacity-50 text-white text-xs font-semibold transition-colors whitespace-nowrap"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>
                            {activeItem.isAiEnhanced ? 'Re-renderizar con IA' : 'Mejorar con IA (Gratis)'}
                          </span>
                        </button>
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        downloadImage(
                          activeItem.kind === 'virtual_tour' ? currentTourUrl : activeItem.dataUrl,
                          `${activeItem.title.toLowerCase().replace(/[^a-z0-9]+/gi, '_')}.png`
                        )
                      }
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-[var(--ui-accent)] hover:bg-[var(--ui-accent-hover)] text-white text-xs font-semibold transition-colors whitespace-nowrap"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Descargar PNG</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteItem(activeItem.id)}
                      className="flex items-center gap-1 px-2.5 py-1.5 rounded border border-[#E2E6EC] dark:border-[#2A313D] text-[#DC2626] dark:text-[#F87171] hover:bg-red-50 dark:hover:bg-red-950/40 text-xs font-medium transition-colors whitespace-nowrap"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Eliminar</span>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
