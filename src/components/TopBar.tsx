import React, { useRef, useState } from 'react';
import {
  Box,
  Camera,
  Check,
  ChevronDown,
  Copy,
  Download,
  FilePlus2,
  FileText,
  FolderOpen,
  Globe2,
  GraduationCap,
  Heart,
  Images,
  Layers,
  Maximize2,
  Moon,
  Palette,
  PanelRightClose,
  PanelRightOpen,
  Play,
  Printer,
  Redo2,
  RotateCcw,
  Save,
  Scissors,
  Sparkles,
  Sun,
  Trash2,
  Undo2,
  Video,
} from 'lucide-react';
import {
  AiRenderFidelity,
  AiRenderStylePreset,
  CameraPreset,
  RenderAtmosphere,
  RenderQuality,
  UIIconPaletteId,
  UIThemeSettings,
} from '../types/cad';

interface TopBarProps {
  projectName: string;
  onProjectNameChange: (name: string) => void;
  canUndo: boolean;
  canRedo: boolean;
  hasSelection: boolean;
  orthographic: boolean;
  sectionEnabled: boolean;
  trayOpen: boolean;
  galleryCount: number;
  tourActive: boolean;
  uiTheme: UIThemeSettings;
  onUpdateUiTheme: (patch: Partial<UIThemeSettings>) => void;
  onUndo: () => void;
  onRedo: () => void;
  onDuplicate: () => void;
  onDeleteSelected: () => void;
  onNewProject: () => void;
  onOpenJSON: (file: File) => void;
  onSaveJSON: () => void;
  onExportOBJ: () => void;
  onExportSTL: () => void;
  onExportPNG: () => void;
  onOpenPdfPrint: () => void;
  onOpenDetails: () => void;
  onCameraPreset: (preset: CameraPreset) => void;
  onZoomExtents: () => void;
  onToggleOrthographic: () => void;
  onToggleSection: () => void;
  onToggleTray: () => void;
  onRenderImage: (atmosphere: RenderAtmosphere, quality: RenderQuality) => void;
  onRenderAiImage: (
    atmosphere: RenderAtmosphere,
    stylePreset: AiRenderStylePreset,
    fidelity: AiRenderFidelity,
    customPrompt?: string
  ) => void;
  onRender360: (atmosphere: RenderAtmosphere) => void;
  onStartLiveTour: () => void;
  onCaptureTour: (atmosphere: RenderAtmosphere) => void;
  onOpenGallery: () => void;
  onOpenTutorials: () => void;
  onOpenSupport: () => void;
}

const ICON_PALETTES: { id: UIIconPaletteId; label: string; swatch: string }[] = [
  { id: 'blue', label: 'Azul CAD', swatch: '#2563EB' },
  { id: 'emerald', label: 'Esmeralda', swatch: '#059669' },
  { id: 'amber', label: 'Ámbar', swatch: '#D97706' },
  { id: 'cyan', label: 'Cian', swatch: '#0891B2' },
  { id: 'violet', label: 'Violeta', swatch: '#7C3AED' },
  { id: 'rose', label: 'Carmesí', swatch: '#E11D48' },
  { id: 'slate', label: 'Grafito', swatch: '#475569' },
];

export const TopBar: React.FC<TopBarProps> = ({
  projectName,
  onProjectNameChange,
  canUndo,
  canRedo,
  hasSelection,
  orthographic,
  sectionEnabled,
  trayOpen,
  galleryCount,
  tourActive,
  uiTheme,
  onUpdateUiTheme,
  onUndo,
  onRedo,
  onDuplicate,
  onDeleteSelected,
  onNewProject,
  onOpenJSON,
  onSaveJSON,
  onExportOBJ,
  onExportSTL,
  onExportPNG,
  onOpenPdfPrint,
  onOpenDetails,
  onCameraPreset,
  onZoomExtents,
  onToggleOrthographic,
  onToggleSection,
  onToggleTray,
  onRenderImage,
  onRenderAiImage,
  onRender360,
  onStartLiveTour,
  onCaptureTour,
  onOpenGallery,
  onOpenTutorials,
  onOpenSupport,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [renderMenuOpen, setRenderMenuOpen] = useState(false);
  const [themeMenuOpen, setThemeMenuOpen] = useState(false);
  const [atmosphere, setAtmosphere] = useState<RenderAtmosphere>('daylight');
  const [quality, setQuality] = useState<RenderQuality>('fhd');
  const [aiStylePreset, setAiStylePreset] = useState<AiRenderStylePreset>('photoreal');
  const [aiFidelity, setAiFidelity] = useState<AiRenderFidelity>('balanced');
  const [aiCustomPrompt, setAiCustomPrompt] = useState<string>('');

  const views: { id: CameraPreset; label: string }[] = [
    { id: 'iso', label: 'Iso' },
    { id: 'top', label: 'Planta' },
    { id: 'front', label: 'Frontal' },
    { id: 'right', label: 'Derecha' },
    { id: 'back', label: 'Post.' },
    { id: 'left', label: 'Izq.' },
  ];

  return (
    <header className="h-12 bg-white dark:bg-[#161B22] border-b border-[#E2E6EC] dark:border-[#2A313D] px-2.5 flex items-center justify-between gap-2 shrink-0 z-30 transition-colors">
      {/* Left: Brand & Project Title */}
      <div className="flex items-center gap-2 shrink-0">
        <div className="flex items-center gap-2 shrink-0">
          <div className="w-7 h-7 rounded bg-[var(--ui-accent)] flex items-center justify-center text-white shrink-0">
            <Box className="w-4 h-4" />
          </div>
          <span className="text-[13px] font-bold tracking-tight text-[#181B20] dark:text-[#F1F5F9] whitespace-nowrap shrink-0">
            FRANKSKETCH STUDIO 3D
          </span>
        </div>

        <span className="text-[#CBD5E1] dark:text-[#334155]" aria-hidden="true">
          /
        </span>

        <input
          type="text"
          value={projectName}
          onChange={(e) => onProjectNameChange(e.target.value)}
          aria-label="Nombre del proyecto"
          className="text-xs font-medium text-[#334155] dark:text-[#E2E8F0] bg-[#F8F9FB] dark:bg-[#1F2631] hover:bg-[#F1F5F9] dark:hover:bg-[#262E3B] focus:bg-white dark:focus:bg-[#0E1117] border border-transparent focus:border-[var(--ui-accent)] rounded px-2 py-1 w-24 xl:w-32 outline-none transition-colors"
        />
      </div>

      {/* Center: File, History & Standard Camera Views */}
      <div className="flex items-center gap-1.5 min-w-0">
        {/* File Actions */}
        <div className="flex items-center gap-0.5 pr-1.5 border-r border-[#E2E6EC] dark:border-[#2A313D] shrink-0">
          <button
            type="button"
            onClick={onNewProject}
            title="Nuevo proyecto"
            className="p-1.5 rounded text-[var(--ui-icon)] hover:text-[#181B20] dark:hover:text-white hover:bg-[#F1F5F9] dark:hover:bg-[#262E3B] transition-colors"
          >
            <FilePlus2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            title="Abrir proyecto (.json)"
            className="p-1.5 rounded text-[var(--ui-icon)] hover:text-[#181B20] dark:hover:text-white hover:bg-[#F1F5F9] dark:hover:bg-[#262E3B] transition-colors"
          >
            <FolderOpen className="w-4 h-4" />
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,.archisketch.json,.franksketch.json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onOpenJSON(f);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={onSaveJSON}
            title="Guardar proyecto (.json)"
            className="p-1.5 rounded text-[var(--ui-icon)] hover:text-[#181B20] dark:hover:text-white hover:bg-[#F1F5F9] dark:hover:bg-[#262E3B] transition-colors"
          >
            <Save className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onOpenPdfPrint}
            title="Guardar e imprimir plano arquitectónico en PDF"
            className="flex items-center gap-1 px-1.5 py-1 rounded text-xs font-medium text-[#181B20] dark:text-[#F1F5F9] hover:bg-[#F1F5F9] dark:hover:bg-[#262E3B] transition-colors whitespace-nowrap shrink-0"
          >
            <Printer className="w-3.5 h-3.5 text-[var(--ui-icon-colored)]" />
            <span className="hidden 2xl:inline">Plano PDF</span>
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setExportMenuOpen((v) => !v);
                setRenderMenuOpen(false);
                setThemeMenuOpen(false);
              }}
              title="Exportar modelo, plano PDF o imagen"
              className="flex items-center gap-1 px-1.5 py-1 rounded text-xs font-medium text-[#475569] dark:text-[#CBD5E1] hover:text-[#181B20] dark:hover:text-white hover:bg-[#F1F5F9] dark:hover:bg-[#262E3B] transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5 text-[var(--ui-icon)]" />
              <span className="hidden 2xl:inline">Exportar</span>
            </button>
            {exportMenuOpen && (
              <div
                onMouseLeave={() => setExportMenuOpen(false)}
                className="absolute left-0 top-full mt-1 w-52 bg-white dark:bg-[#1C212B] border border-[#E2E6EC] dark:border-[#2A313D] rounded-md shadow-lg py-1 z-50"
              >
                <button
                  type="button"
                  onClick={() => {
                    onOpenPdfPrint();
                    setExportMenuOpen(false);
                  }}
                  className="w-full text-left px-3 py-1.5 text-xs font-semibold text-[var(--ui-accent-text)] hover:bg-[#F1F5F9] dark:hover:bg-[#262E3B] flex items-center gap-1.5 border-b border-[#E2E6EC] dark:border-[#2A313D]"
                >
                  <FileText className="w-3.5 h-3.5 shrink-0" />
                  <span>Guardar / Imprimir Plano .PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onOpenDetails();
                    setExportMenuOpen(false);
                  }}
                  className="w-full text-left px-3 py-1.5 text-xs font-semibold text-[#181B20] dark:text-[#F1F5F9] hover:bg-[#F1F5F9] dark:hover:bg-[#262E3B] flex items-center gap-1.5 border-b border-[#E2E6EC] dark:border-[#2A313D]"
                >
                  <Layers className="w-3.5 h-3.5 text-[var(--ui-icon-colored)] shrink-0" />
                  <span>Detalles Constructivos 1:20</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onExportOBJ();
                    setExportMenuOpen(false);
                  }}
                  className="w-full text-left px-3 py-1.5 text-xs text-[#181B20] dark:text-[#F1F5F9] hover:bg-[#F1F5F9] dark:hover:bg-[#262E3B]"
                >
                  Exportar malla .OBJ
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onExportSTL();
                    setExportMenuOpen(false);
                  }}
                  className="w-full text-left px-3 py-1.5 text-xs text-[#181B20] dark:text-[#F1F5F9] hover:bg-[#F1F5F9] dark:hover:bg-[#262E3B]"
                >
                  Exportar impresión .STL
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onExportPNG();
                    setExportMenuOpen(false);
                  }}
                  className="w-full text-left px-3 py-1.5 text-xs text-[#181B20] dark:text-[#F1F5F9] hover:bg-[#F1F5F9] dark:hover:bg-[#262E3B]"
                >
                  Capturar vista .PNG
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Undo / Redo / Selection actions */}
        <div className="flex items-center gap-0.5 pr-1.5 border-r border-[#E2E6EC] dark:border-[#2A313D] shrink-0">
          <button
            type="button"
            disabled={!canUndo}
            onClick={onUndo}
            title="Deshacer (Ctrl+Z)"
            className="p-1.5 rounded text-[var(--ui-icon)] hover:text-[#181B20] dark:hover:text-white hover:bg-[#F1F5F9] dark:hover:bg-[#262E3B] disabled:opacity-35 disabled:pointer-events-none transition-colors"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            disabled={!canRedo}
            onClick={onRedo}
            title="Rehacer (Ctrl+Y)"
            className="p-1.5 rounded text-[var(--ui-icon)] hover:text-[#181B20] dark:hover:text-white hover:bg-[#F1F5F9] dark:hover:bg-[#262E3B] disabled:opacity-35 disabled:pointer-events-none transition-colors"
          >
            <Redo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            disabled={!hasSelection}
            onClick={onDuplicate}
            title="Duplicar selección (Ctrl+D)"
            className="p-1.5 rounded text-[var(--ui-icon)] hover:text-[#181B20] dark:hover:text-white hover:bg-[#F1F5F9] dark:hover:bg-[#262E3B] disabled:opacity-35 disabled:pointer-events-none transition-colors"
          >
            <Copy className="w-4 h-4" />
          </button>
          <button
            type="button"
            disabled={!hasSelection}
            onClick={onDeleteSelected}
            title="Eliminar selección (Supr)"
            className="p-1.5 rounded text-[#DC2626] dark:text-[#F87171] hover:bg-red-50 dark:hover:bg-red-950/40 disabled:opacity-35 disabled:pointer-events-none transition-colors"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>

        {/* Standard SketchUp Camera Views */}
        <div className="hidden xl:flex items-center gap-0.5 bg-[#F4F5F7] dark:bg-[#0E1117] p-0.5 rounded-md border border-[#E2E6EC] dark:border-[#2A313D] shrink-0">
          {views.map((v) => (
            <button
              key={v.id}
              type="button"
              onClick={() => onCameraPreset(v.id)}
              className="px-1.5 py-1 text-[11px] font-medium text-[#475569] dark:text-[#CBD5E1] hover:text-[#181B20] dark:hover:text-white hover:bg-white dark:hover:bg-[#1F2631] rounded transition-colors whitespace-nowrap shrink-0"
            >
              {v.label}
            </button>
          ))}
        </div>

        {/* Projection & Zoom Extents */}
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onToggleOrthographic}
            title="Alternar Perspectiva / Proyección Paralela"
            className={`flex items-center gap-1 px-2 py-1 rounded text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
              orthographic
                ? 'bg-[var(--ui-accent)] text-white border-[var(--ui-accent)]'
                : 'bg-white dark:bg-[#1C212B] text-[#475569] dark:text-[#CBD5E1] border-[#E2E6EC] dark:border-[#2A313D] hover:bg-[#F8F9FB] dark:hover:bg-[#262E3B]'
            }`}
          >
            <Camera className={`w-3.5 h-3.5 ${orthographic ? 'text-white' : 'text-[var(--ui-icon)]'}`} />
            <span className="hidden 2xl:inline">
              {orthographic ? 'Paralela' : 'Perspectiva'}
            </span>
            <span className="2xl:hidden">{orthographic ? 'Paral.' : 'Persp.'}</span>
          </button>
          <button
            type="button"
            onClick={onZoomExtents}
            title="Zoom Extensión (encuadrar modelo)"
            className="p-1.5 rounded text-[var(--ui-icon)] hover:text-[#181B20] dark:hover:text-white hover:bg-[#F1F5F9] dark:hover:bg-[#262E3B] transition-colors"
          >
            <Maximize2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Right: Render, Gallery, Theme Customizer, Donations/Sponsors, Section & Tray */}
      <div className="flex items-center gap-1.5 shrink-0">
        {/* Render Button + Studio Popover */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setRenderMenuOpen((v) => !v);
              setThemeMenuOpen(false);
              setExportMenuOpen(false);
            }}
            title="Opciones de Renderizado, 360° y Recorrido Virtual"
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded text-xs font-semibold bg-[var(--ui-accent)] hover:bg-[var(--ui-accent-hover)] text-white shadow-xs transition-colors whitespace-nowrap shrink-0"
          >
            <Camera className="w-3.5 h-3.5" />
            <span>Render</span>
            <ChevronDown className="w-3 h-3 opacity-85" />
          </button>

          {renderMenuOpen && (
            <div className="absolute right-0 top-full mt-1.5 w-[340px] max-h-[82vh] overflow-y-auto cad-scroll bg-white dark:bg-[#1C212B] border border-[#E2E6EC] dark:border-[#2A313D] rounded-lg shadow-xl p-3 z-50 space-y-3">
              <div className="flex items-center justify-between border-b border-[#E2E6EC] dark:border-[#2A313D] pb-2">
                <div className="flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-[var(--ui-accent-text)]" />
                  <span className="text-xs font-bold text-[#181B20] dark:text-[#F1F5F9]">
                    Estudio de Renderizado
                  </span>
                </div>
                <span className="text-[10px] font-medium text-[#059669] dark:text-[#34D399]">
                  IA Gratuita + PBR
                </span>
              </div>

              {/* Atmosphere & Quality Controls */}
              <div className="space-y-2">
                <div>
                  <div className="text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8] mb-1">
                    Iluminación
                  </div>
                  <div className="grid grid-cols-4 gap-1">
                    {(
                      [
                        { id: 'daylight', label: 'Día' },
                        { id: 'sunset', label: 'Ocaso' },
                        { id: 'studio', label: 'Estudio' },
                        { id: 'night', label: 'Noche' },
                      ] as const
                    ).map((atm) => (
                      <button
                        key={atm.id}
                        type="button"
                        onClick={() => setAtmosphere(atm.id)}
                        className={`py-1 rounded text-[11px] font-medium border transition-colors ${
                          atmosphere === atm.id
                            ? 'bg-[var(--ui-accent-soft)] border-[var(--ui-accent)] text-[var(--ui-accent-text)]'
                            : 'bg-[#F8F9FB] dark:bg-[#161B22] border-[#E2E6EC] dark:border-[#2A313D] text-[#475569] dark:text-[#CBD5E1] hover:bg-white dark:hover:bg-[#262E3B]'
                        }`}
                      >
                        {atm.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8] mb-1">
                    Resolución Local
                  </div>
                  <div className="grid grid-cols-4 gap-1">
                    {(
                      [
                        { id: 'fast', label: 'HD' },
                        { id: 'fhd', label: '1080p' },
                        { id: 'uhd', label: '2K' },
                        { id: '4k', label: '4K UHD' },
                      ] as const
                    ).map((q) => (
                      <button
                        key={q.id}
                        type="button"
                        onClick={() => setQuality(q.id)}
                        className={`py-1 rounded font-mono text-[10px] font-medium border transition-colors ${
                          quality === q.id
                            ? 'bg-[var(--ui-accent-soft)] border-[var(--ui-accent)] text-[var(--ui-accent-text)]'
                            : 'bg-[#F8F9FB] dark:bg-[#161B22] border-[#E2E6EC] dark:border-[#2A313D] text-[#475569] dark:text-[#CBD5E1] hover:bg-white dark:hover:bg-[#262E3B]'
                        }`}
                      >
                        {q.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Free AI Photorealistic Render Engine Section */}
              <div className="p-2.5 rounded-md border border-[#A7F3D0] dark:border-[#065F46] bg-[#ECFDF5]/60 dark:bg-[#064E3B]/25 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-[#065F46] dark:text-[#6EE7B7] flex items-center gap-1">
                    <Sparkles className="w-3 h-3" />
                    <span>Motor Render IA (Gratis)</span>
                  </span>
                  <span className="text-[10px] font-mono text-[#047857] dark:text-[#A7F3D0]">
                    2× Upscale HD
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-1">
                  {(
                    [
                      { id: 'photoreal', label: 'Fotorealista' },
                      { id: 'interior_warm', label: 'Interior Cálido' },
                      { id: 'architectural_editorial', label: 'Editorial Arq.' },
                      { id: 'cinematic', label: 'Cinematográfico' },
                    ] as const
                  ).map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setAiStylePreset(st.id)}
                      className={`py-1 px-1.5 rounded text-[10px] font-medium border transition-colors ${
                        aiStylePreset === st.id
                          ? 'bg-[#059669] text-white border-[#059669]'
                          : 'bg-white/80 dark:bg-[#161B22] border-[#E2E6EC] dark:border-[#2A313D] text-[#334155] dark:text-[#CBD5E1] hover:border-[#10B981]'
                      }`}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-3 gap-1">
                  {(
                    [
                      { id: 'strict', label: 'Fiel al 3D' },
                      { id: 'balanced', label: 'Equilibrado' },
                      { id: 'creative', label: 'Ultra Detalle' },
                    ] as const
                  ).map((fid) => (
                    <button
                      key={fid.id}
                      type="button"
                      onClick={() => setAiFidelity(fid.id)}
                      className={`py-1 rounded text-[10px] font-medium border transition-colors ${
                        aiFidelity === fid.id
                          ? 'bg-[#181B20] dark:bg-[#E2E8F0] text-white dark:text-[#0E1117] border-transparent'
                          : 'bg-white/80 dark:bg-[#161B22] border-[#E2E6EC] dark:border-[#2A313D] text-[#475569] dark:text-[#94A3B8]'
                      }`}
                    >
                      {fid.label}
                    </button>
                  ))}
                </div>

                <input
                  type="text"
                  value={aiCustomPrompt}
                  onChange={(e) => setAiCustomPrompt(e.target.value)}
                  placeholder="Opcional: ej. mármol brillante, luz cálida..."
                  className="w-full px-2 py-1 text-[11px] rounded border border-[#CBD5E1] dark:border-[#334155] bg-white dark:bg-[#0E1117] text-[#181B20] dark:text-[#F1F5F9] placeholder:text-[#94A3B8] outline-none focus:border-[#059669]"
                />

                <button
                  type="button"
                  onClick={() => {
                    onRenderAiImage(atmosphere, aiStylePreset, aiFidelity, aiCustomPrompt);
                    setRenderMenuOpen(false);
                  }}
                  className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-md bg-[#059669] hover:bg-[#047857] text-white text-xs font-bold shadow-xs transition-colors"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Renderizar con IA Gratuita</span>
                </button>
              </div>

              {/* 3 Main Render Actions */}
              <div className="space-y-1.5 pt-1 border-t border-[#E2E6EC] dark:border-[#2A313D]">
                <button
                  type="button"
                  onClick={() => {
                    onRenderImage(atmosphere, quality);
                    setRenderMenuOpen(false);
                  }}
                  className="w-full flex items-center gap-2.5 p-2 rounded-md border border-[#E2E6EC] dark:border-[#2A313D] bg-[#F8F9FB] dark:bg-[#161B22] hover:bg-[var(--ui-accent-soft)] hover:border-[var(--ui-accent)] text-left transition-colors"
                >
                  <div className="w-8 h-8 rounded bg-[var(--ui-accent)] text-white flex items-center justify-center shrink-0">
                    <Camera className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[#181B20] dark:text-[#F1F5F9]">
                      Render PBR Local (Instantáneo)
                    </div>
                    <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                      Captura 3D alta definición hasta 4K
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onRender360(atmosphere);
                    setRenderMenuOpen(false);
                  }}
                  className="w-full flex items-center gap-2.5 p-2 rounded-md border border-[#E2E6EC] dark:border-[#2A313D] bg-[#F8F9FB] dark:bg-[#161B22] hover:bg-[var(--ui-accent-soft)] hover:border-[var(--ui-accent)] text-left transition-colors"
                >
                  <div className="w-8 h-8 rounded bg-[#0EA5E9] text-white flex items-center justify-center shrink-0">
                    <Globe2 className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[#181B20] dark:text-[#F1F5F9]">
                      Panorama 360° Interactivo
                    </div>
                    <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                      Vista esférica 360° explorable en Galería
                    </div>
                  </div>
                </button>

                <div className="p-2 rounded-md border border-[#E2E6EC] dark:border-[#2A313D] bg-[#F8F9FB] dark:bg-[#161B22] space-y-2">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded bg-[#181B20] dark:bg-[#334155] text-white flex items-center justify-center shrink-0">
                      <Video className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[#181B20] dark:text-[#F1F5F9]">
                        Recorrido Virtual
                      </div>
                      <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                        Paseo animado por escenas y estancias
                      </div>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        onStartLiveTour();
                        setRenderMenuOpen(false);
                      }}
                      className="flex items-center justify-center gap-1 py-1.5 px-2 rounded bg-[#181B20] dark:bg-[#334155] hover:bg-[#334155] dark:hover:bg-[#475569] text-white text-[11px] font-semibold transition-colors whitespace-nowrap"
                    >
                      <Play className="w-3 h-3" />
                      <span>{tourActive ? 'Reiniciar' : 'Ver en visor'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onCaptureTour(atmosphere);
                        setRenderMenuOpen(false);
                      }}
                      className="flex items-center justify-center gap-1 py-1.5 px-2 rounded bg-white dark:bg-[#1C212B] border border-[#CBD5E1] dark:border-[#334155] hover:border-[var(--ui-accent)] hover:text-[var(--ui-accent-text)] text-[#181B20] dark:text-[#F1F5F9] text-[11px] font-semibold transition-colors whitespace-nowrap"
                    >
                      <Images className="w-3 h-3" />
                      <span>Crear en Galería</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Galería Button */}
        <button
          type="button"
          onClick={onOpenGallery}
          title="Abrir Galería de imágenes, 360° y recorridos creados"
          className="flex items-center gap-1.5 px-2 py-1.5 rounded text-xs font-medium border border-[#E2E6EC] dark:border-[#2A313D] bg-white dark:bg-[#1C212B] text-[#181B20] dark:text-[#F1F5F9] hover:bg-[#F8F9FB] dark:hover:bg-[#262E3B] hover:border-[#94A3B8] transition-colors whitespace-nowrap shrink-0"
        >
          <Images className="w-3.5 h-3.5 text-[var(--ui-icon)]" />
          <span className="hidden sm:inline">Galería</span>
          {galleryCount > 0 && (
            <span className="px-1.5 py-0.2 rounded bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] font-mono text-[10px] font-bold">
              {galleryCount}
            </span>
          )}
        </button>

        {/* Tutoriales con Videos Button */}
        <button
          type="button"
          onClick={onOpenTutorials}
          title="Abrir Tutoriales en Video para aprender FRANKSKETCH STUDIO 3D"
          className="flex items-center gap-1.5 px-2 py-1.5 rounded text-xs font-medium border border-[#E2E6EC] dark:border-[#2A313D] bg-white dark:bg-[#1C212B] text-[#181B20] dark:text-[#F1F5F9] hover:bg-[#F8F9FB] dark:hover:bg-[#262E3B] hover:border-[var(--ui-accent)] transition-colors whitespace-nowrap shrink-0"
        >
          <GraduationCap className="w-3.5 h-3.5 text-[var(--ui-icon-colored)]" />
          <span className="hidden lg:inline">Tutoriales</span>
        </button>

        {/* Personalizar Interfaz (Claro/Oscuro + Color de Iconos) */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setThemeMenuOpen((v) => !v);
              setRenderMenuOpen(false);
              setExportMenuOpen(false);
            }}
            title="Personalizar interfaz: Modo Claro/Oscuro y colores para iconos"
            aria-label="Personalizar interfaz"
            className={`flex items-center gap-1.5 px-2 py-1.5 rounded text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
              themeMenuOpen
                ? 'bg-[var(--ui-accent-soft)] border-[var(--ui-accent)] text-[var(--ui-accent-text)]'
                : 'bg-white dark:bg-[#1C212B] text-[#181B20] dark:text-[#F1F5F9] border-[#E2E6EC] dark:border-[#2A313D] hover:bg-[#F8F9FB] dark:hover:bg-[#262E3B]'
            }`}
          >
            <Palette className="w-3.5 h-3.5 text-[var(--ui-icon-colored)]" />
            <span className="hidden lg:inline">Interfaz</span>
          </button>

          {themeMenuOpen && (
            <div className="absolute right-0 top-full mt-1.5 w-76 bg-white dark:bg-[#1C212B] border border-[#E2E6EC] dark:border-[#2A313D] rounded-lg shadow-xl p-3.5 z-50 space-y-3.5">
              <div className="flex items-center justify-between border-b border-[#E2E6EC] dark:border-[#2A313D] pb-2">
                <div className="flex items-center gap-1.5">
                  <Palette className="w-3.5 h-3.5 text-[var(--ui-icon-colored)]" />
                  <span className="text-xs font-bold text-[#181B20] dark:text-[#F1F5F9]">
                    Personalizar Interfaz
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateUiTheme({
                      mode: 'light',
                      iconPalette: 'blue',
                      colorizeIcons: false,
                      syncViewportBg: true,
                    })
                  }
                  title="Restablecer apariencia original"
                  className="flex items-center gap-1 text-[11px] text-[#64748B] dark:text-[#94A3B8] hover:text-[#181B20] dark:hover:text-white"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Restablecer</span>
                </button>
              </div>

              {/* Light / Dark Mode Switch */}
              <div>
                <div className="text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8] mb-1.5">
                  Tema de la aplicación
                </div>
                <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#F4F5F7] dark:bg-[#0E1117] rounded-md border border-[#E2E6EC] dark:border-[#2A313D]">
                  <button
                    type="button"
                    onClick={() => onUpdateUiTheme({ mode: 'light' })}
                    className={`flex items-center justify-center gap-1.5 py-1.5 rounded text-xs font-semibold transition-colors ${
                      uiTheme.mode === 'light'
                        ? 'bg-white text-[#181B20] shadow-xs'
                        : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#181B20] dark:hover:text-white'
                    }`}
                  >
                    <Sun className="w-3.5 h-3.5 text-[#D97706]" />
                    <span>Claro</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateUiTheme({ mode: 'dark' })}
                    className={`flex items-center justify-center gap-1.5 py-1.5 rounded text-xs font-semibold transition-colors ${
                      uiTheme.mode === 'dark'
                        ? 'bg-[#262E3B] text-white shadow-xs'
                        : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#181B20] dark:hover:text-white'
                    }`}
                  >
                    <Moon className="w-3.5 h-3.5 text-[#60A5FA]" />
                    <span>Oscuro</span>
                  </button>
                </div>
              </div>

              {/* Icon & Accent Color Swatches */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8]">
                    Color de iconos y acentos
                  </span>
                  <span className="text-[11px] font-medium text-[#181B20] dark:text-[#E2E8F0]">
                    {ICON_PALETTES.find((p) => p.id === uiTheme.iconPalette)?.label}
                  </span>
                </div>
                <div className="grid grid-cols-7 gap-1.5">
                  {ICON_PALETTES.map((pal) => {
                    const selected = uiTheme.iconPalette === pal.id;
                    return (
                      <button
                        key={pal.id}
                        type="button"
                        onClick={() =>
                          onUpdateUiTheme({
                            iconPalette: pal.id,
                            colorizeIcons: true,
                          })
                        }
                        title={pal.label}
                        aria-label={`Color ${pal.label}`}
                        className={`h-8 rounded-md flex items-center justify-center border transition-transform ${
                          selected
                            ? 'border-[#181B20] dark:border-white scale-105 ring-2 ring-offset-1 ring-[var(--ui-accent)] dark:ring-offset-[#1C212B]'
                            : 'border-black/10 dark:border-white/15 hover:scale-105'
                        }`}
                        style={{ backgroundColor: pal.swatch }}
                      >
                        {selected && <Check className="w-3.5 h-3.5 text-white" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Icon Coloring Behavior & 3D Backdrop Sync */}
              <div className="space-y-2 pt-2 border-t border-[#E2E6EC] dark:border-[#2A313D]">
                <label className="flex items-center justify-between gap-2 text-xs text-[#334155] dark:text-[#CBD5E1] cursor-pointer">
                  <span>Aplicar color a todos los iconos</span>
                  <input
                    type="checkbox"
                    checked={uiTheme.colorizeIcons}
                    onChange={(e) => onUpdateUiTheme({ colorizeIcons: e.target.checked })}
                    className="accent-[var(--ui-accent)]"
                  />
                </label>

                <label className="flex items-center justify-between gap-2 text-xs text-[#334155] dark:text-[#CBD5E1] cursor-pointer">
                  <span>Sincronizar fondo 3D con el tema</span>
                  <input
                    type="checkbox"
                    checked={uiTheme.syncViewportBg}
                    onChange={(e) => onUpdateUiTheme({ syncViewportBg: e.target.checked })}
                    className="accent-[var(--ui-accent)]"
                  />
                </label>
              </div>
            </div>
          )}
        </div>

        {/* Donación y Patrocinadores Button */}
        <button
          type="button"
          onClick={onOpenSupport}
          title="Apoyar este proyecto gratuito · Donaciones y Patrocinadores · Arq. Franklin R. Peña"
          className="flex items-center gap-1.5 px-2 py-1.5 rounded text-xs font-semibold border border-[#FECDD3] dark:border-[#881337] bg-[#FFF1F2] dark:bg-[#4C0519]/50 text-[#BE123C] dark:text-[#FDA4AF] hover:bg-[#FFE4E6] dark:hover:bg-[#881337]/50 transition-colors whitespace-nowrap shrink-0"
        >
          <Heart className="w-3.5 h-3.5 text-[#E11D48] dark:text-[#FB7185] shrink-0" />
          <span className="hidden 2xl:inline">Donación y Patrocinadores</span>
          <span className="hidden sm:inline 2xl:hidden">Donar · Patrocinar</span>
        </button>

        <button
          type="button"
          onClick={onToggleSection}
          title="Activar / desactivar Plano de Sección"
          className={`flex items-center gap-1.5 px-2 py-1.5 rounded text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
            sectionEnabled
              ? 'bg-[#FEF3C7] dark:bg-[#78350F]/40 text-[#B45309] dark:text-[#FCD34D] border-[#F59E0B]'
              : 'bg-white dark:bg-[#1C212B] text-[#475569] dark:text-[#CBD5E1] border-[#E2E6EC] dark:border-[#2A313D] hover:bg-[#F8F9FB] dark:hover:bg-[#262E3B]'
          }`}
        >
          <Scissors className={`w-3.5 h-3.5 ${sectionEnabled ? '' : 'text-[var(--ui-icon)]'}`} />
          <span className="hidden 2xl:inline">Sección</span>
        </button>

        <button
          type="button"
          onClick={onToggleTray}
          title="Mostrar / ocultar Bandeja de Propiedades"
          className={`flex items-center gap-1.5 px-2 py-1.5 rounded text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
            trayOpen
              ? 'bg-[#181B20] dark:bg-[var(--ui-accent)] text-white border-[#181B20] dark:border-[var(--ui-accent)]'
              : 'bg-white dark:bg-[#1C212B] text-[#475569] dark:text-[#CBD5E1] border-[#E2E6EC] dark:border-[#2A313D] hover:bg-[#F8F9FB] dark:hover:bg-[#262E3B]'
          }`}
        >
          {trayOpen ? (
            <PanelRightClose className="w-3.5 h-3.5" />
          ) : (
            <PanelRightOpen className="w-3.5 h-3.5 text-[var(--ui-icon)]" />
          )}
          <Layers className="w-3.5 h-3.5 sm:hidden" />
          <span className="hidden sm:inline">Bandeja</span>
        </button>
      </div>
    </header>
  );
};
