import React, { useEffect, useRef, useState } from 'react';
import { ChevronUp, Ruler } from 'lucide-react';
import {
  AxisLock,
  ModelSettings,
  ToolId,
  UnitSystem,
  Vec3,
  WorkingScale,
} from '../types/cad';
import { ARCHITECTURAL_SCALES, formatMeasurement, getScaleMeta } from '../engine/inference';

interface StatusVCBBarProps {
  activeTool: ToolId;
  vcbLabel: string;
  vcbValue: string;
  cursorPos: Vec3 | null;
  inferenceLabel: string;
  axisLock: AxisLock;
  units: UnitSystem;
  workingScale: WorkingScale;
  onUpdateModelSettings: (patch: Partial<ModelSettings>) => void;
  onSubmitVcb: (val: string) => boolean;
  onOpenSupport: () => void;
}

const TOOL_HINTS: Record<ToolId, string> = {
  select: 'Seleccionar: Haz clic en un objeto · Shift+Clic para selección múltiple · Botón central para orbitar.',
  line: 'Línea: Haz clic para iniciar · Flechas (→ Rojo, ← Verde, ↑ Azul) bloquean eje · Cierra el bucle para crear cara.',
  wall: 'Pared (W): Clic para trazar muro continuo · Doble clic o Esc para finalizar · Escribe longitud en Medidas.',
  room: 'Habitación: Clic en esquina 1 y clic en esquina 2 para generar 4 muros y suelo con superficie m².',
  hole: 'Agujero: Traza rectángulo sobre un suelo o losa existente para perforar un hueco arquitectónico.',
  place_component: 'Colocar elemento: Haz clic en el plano o muro (se alinea solo) · Pulsa R para rotar 90° · Esc para salir.',
  rectangle: 'Rectángulo: Clic en esquina 1 y arrastra · O escribe "ancho, fondo" en Medidas y pulsa Enter.',
  circle: 'Círculo: Clic en centro y define radio · O escribe el radio en Medidas y pulsa Enter.',
  polygon: 'Polígono: Clic en centro y define radio · Configura el nº de lados en Info del Modelo.',
  arc: 'Arco: Clic en punto inicial, clic en punto final y clic para definir curvatura.',
  pushpull: 'Empujar / Tirar: Haz clic en cualquier cara y arrastra · O escribe distancia exacta y pulsa Enter.',
  offset: 'Equidistancia: Haz clic en un sólido o cara y arrastra hacia dentro/fuera para crear marco o hueco.',
  move: 'Mover: Arrastra directamente cualquier muro o mobiliario, usa las flechas 3D o escribe distancia en Medidas.',
  rotate: 'Rotar: Selecciona una entidad y gira en el manipulador · O escribe grados en Medidas.',
  scale: 'Escalar: Selecciona una entidad y ajusta proporción · O escribe factor en Medidas.',
  paint: 'Pintar: Elige un material en la Bandeja y haz clic sobre cualquier sólido o componente.',
  eraser: 'Borrar: Haz clic sobre cualquier sólido, arista, línea guía o cota para eliminarlo.',
  tape: 'Cinta Métrica: Clic en origen y destino para medir y crear una línea guía discontinua.',
  dimension: 'Acotación: Clic entre dos vértices para fijar una cota arquitectónica 3D.',
  section: 'Sección: Ajusta la posición y eje del corte arquitectónico en la Bandeja.',
  orbit: 'Orbitar: Arrastra con clic izquierdo para girar alrededor del modelo.',
  pan: 'Desplazar: Arrastra para mover la vista lateralmente.',
  zoom: 'Zoom: Arrastra verticalmente o usa la rueda del ratón.',
};

const UNIT_OPTIONS: { id: UnitSystem; label: string }[] = [
  { id: 'm', label: 'm' },
  { id: 'cm', label: 'cm' },
  { id: 'mm', label: 'mm' },
  { id: 'ft', label: 'ft' },
];

export const StatusVCBBar: React.FC<StatusVCBBarProps> = ({
  activeTool,
  vcbLabel,
  vcbValue,
  cursorPos,
  axisLock,
  units,
  workingScale,
  onUpdateModelSettings,
  onSubmitVcb,
  onOpenSupport,
}) => {
  const [inputVal, setInputVal] = useState('');
  const [focused, setFocused] = useState(false);
  const [scaleMenuOpen, setScaleMenuOpen] = useState(false);
  const scalePopoverRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!focused) {
      setInputVal(vcbValue);
    }
  }, [vcbValue, focused]);

  useEffect(() => {
    if (!scaleMenuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (scalePopoverRef.current && !scalePopoverRef.current.contains(e.target as Node)) {
        setScaleMenuOpen(false);
      }
    };
    window.addEventListener('mousedown', onDown);
    return () => window.removeEventListener('mousedown', onDown);
  }, [scaleMenuOpen]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const ok = onSubmitVcb(inputVal);
      if (ok) {
        setInputVal('');
        e.currentTarget.blur();
      }
    } else if (e.key === 'Escape') {
      setInputVal('');
      e.currentTarget.blur();
    }
  };

  const scaleMeta = getScaleMeta(workingScale);
  const realMetersPerPaperCm = scaleMeta.denominator / 100;

  return (
    <footer className="h-9 bg-white dark:bg-[#161B22] border-t border-[#E2E6EC] dark:border-[#2A313D] px-3 flex items-center justify-between gap-3 shrink-0 z-30 text-xs transition-colors">
      {/* Left: Tool instructions */}
      <div className="flex items-center gap-2 min-w-0">
        <span className="text-[#475569] dark:text-[#94A3B8] truncate">{TOOL_HINTS[activeTool]}</span>
        {axisLock !== 'none' && (
          <span
            className="font-mono text-[11px] font-semibold shrink-0"
            style={{
              color:
                axisLock === 'x' ? '#DC2626' : axisLock === 'z' ? '#16A34A' : '#2563EB',
            }}
          >
            · Eje {axisLock === 'x' ? 'Rojo (X)' : axisLock === 'z' ? 'Verde (Y)' : 'Azul (Z)'}
          </span>
        )}
      </div>

      {/* Right: Creator Attribution + Coordinates + Working Scale Selector + Iconic SketchUp VCB Input */}
      <div className="flex items-center gap-2.5 shrink-0">
        <button
          type="button"
          onClick={onOpenSupport}
          title="Información del creador, donaciones y patrocinadores"
          className="hidden 2xl:inline-flex items-center gap-1.5 text-[11px] text-[#475569] dark:text-[#94A3B8] hover:text-[var(--ui-accent-text)] transition-colors whitespace-nowrap shrink-0"
        >
          <span>App gratuita</span>
          <span aria-hidden="true">·</span>
          <span className="font-semibold text-[#181B20] dark:text-[#F1F5F9] hover:text-[var(--ui-accent-text)]">
            Creado por Arq. Franklin R. Peña
          </span>
        </button>

        {cursorPos && (
          <div className="hidden xl:flex items-center gap-2 font-mono text-[11px] text-[#64748B] dark:text-[#94A3B8] pl-2.5 border-l border-[#E2E6EC] dark:border-[#2A313D]">
            <span>X {formatMeasurement(cursorPos.x, units)}</span>
            <span aria-hidden="true">·</span>
            <span>Y {formatMeasurement(cursorPos.z, units)}</span>
            <span aria-hidden="true">·</span>
            <span>Z {formatMeasurement(cursorPos.y, units)}</span>
          </div>
        )}

        {/* Working Scale & Units Selector */}
        <div
          ref={scalePopoverRef}
          className="relative pl-2.5 border-l border-[#E2E6EC] dark:border-[#2A313D]"
        >
          <button
            type="button"
            onClick={() => setScaleMenuOpen((v) => !v)}
            title={`Escala de trabajo activa (${workingScale}) y unidades (${units})`}
            className={`flex items-center gap-1.5 h-6 px-2 rounded border font-mono text-[11px] font-semibold transition-colors whitespace-nowrap ${
              scaleMenuOpen
                ? 'bg-[var(--ui-accent)] text-white border-[var(--ui-accent)]'
                : 'bg-[#F8F9FB] dark:bg-[#0E1117] text-[#181B20] dark:text-[#F1F5F9] border-[#CBD5E1] dark:border-[#334155] hover:border-[var(--ui-accent)]'
            }`}
          >
            <Ruler
              className={`w-3 h-3 ${
                scaleMenuOpen ? 'text-white' : 'text-[var(--ui-icon-colored)]'
              }`}
            />
            <span>Escala {workingScale}</span>
            <span className="opacity-65">·</span>
            <span className="uppercase">{units}</span>
            <ChevronUp
              className={`w-3 h-3 transition-transform ${scaleMenuOpen ? 'rotate-180' : ''}`}
            />
          </button>

          {scaleMenuOpen && (
            <div className="absolute bottom-full right-0 mb-2 w-72 bg-white dark:bg-[#1C212B] border border-[#E2E6EC] dark:border-[#2A313D] rounded-lg shadow-2xl p-2.5 z-50 space-y-2.5">
              <div className="flex items-center justify-between pb-1.5 border-b border-[#E2E6EC] dark:border-[#2A313D]">
                <span className="text-xs font-bold text-[#181B20] dark:text-[#F1F5F9]">
                  Escala de Trabajo
                </span>
                <span className="font-mono text-[10px] font-semibold text-[var(--ui-accent-text)]">
                  1 cm = {realMetersPerPaperCm.toFixed(2)} m
                </span>
              </div>

              <div className="grid grid-cols-2 gap-1 max-h-56 overflow-y-auto cad-scroll">
                {ARCHITECTURAL_SCALES.map((s) => {
                  const isAct = s.id === workingScale;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => {
                        onUpdateModelSettings({
                          workingScale: s.id,
                          gridStep: s.suggestedGridStep,
                        });
                        setScaleMenuOpen(false);
                      }}
                      className={`flex flex-col items-start px-2 py-1.5 rounded border text-left transition-colors ${
                        isAct
                          ? 'bg-[var(--ui-accent-soft)] border-[var(--ui-accent)] text-[var(--ui-accent-text)]'
                          : 'bg-[#F8F9FB] dark:bg-[#161B22] border-[#E2E6EC] dark:border-[#2A313D] text-[#334155] dark:text-[#CBD5E1] hover:bg-white dark:hover:bg-[#262E3B]'
                      }`}
                    >
                      <span className="font-mono text-xs font-bold">{s.id}</span>
                      <span className="text-[10px] opacity-80 truncate w-full">
                        {s.category}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="pt-1.5 border-t border-[#E2E6EC] dark:border-[#2A313D] flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8]">
                  Unidades
                </span>
                <div className="flex items-center gap-1 bg-[#F1F5F9] dark:bg-[#0E1117] p-0.5 rounded">
                  {UNIT_OPTIONS.map((u) => (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => onUpdateModelSettings({ units: u.id })}
                      className={`px-2 py-0.5 rounded font-mono text-[11px] font-semibold transition-colors ${
                        units === u.id
                          ? 'bg-[var(--ui-accent)] text-white'
                          : 'text-[#475569] dark:text-[#CBD5E1] hover:text-[#181B20] dark:hover:text-white'
                      }`}
                    >
                      {u.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center gap-1.5 pl-2.5 border-l border-[#E2E6EC] dark:border-[#2A313D]">
          <label
            htmlFor="vcb-input"
            className="text-[11px] font-semibold text-[#334155] dark:text-[#E2E8F0] whitespace-nowrap"
          >
            {vcbLabel || 'Medidas'}
          </label>
          <input
            id="vcb-input"
            type="text"
            value={inputVal}
            onFocus={() => {
              setFocused(true);
              setInputVal('');
            }}
            onBlur={() => setFocused(false)}
            onChange={(e) => setInputVal(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={`ej. 3.5 (${units})`}
            className="w-28 sm:w-32 h-6 px-2 bg-[#F8F9FB] dark:bg-[#0E1117] focus:bg-white dark:focus:bg-[#1C212B] border border-[#CBD5E1] dark:border-[#334155] focus:border-[var(--ui-accent)] rounded font-mono text-xs text-[#181B20] dark:text-[#F1F5F9] outline-none"
          />
        </div>
      </div>
    </footer>
  );
};
