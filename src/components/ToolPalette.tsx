import React, { useState } from 'react';
import {
  ArrowUpFromLine,
  BrickWall,
  Circle,
  Compass,
  DoorOpen,
  Eraser,
  Expand,
  Grid2x2,
  Hand,
  Hexagon,
  LayoutGrid,
  MousePointer2,
  Move,
  PaintBucket,
  Pencil,
  PlusSquare,
  RotateCw,
  Ruler,
  Search,
  Spline,
  Square,
  SquareDashed,
  Trees,
  User,
} from 'lucide-react';
import { ComponentPresetId, ToolId } from '../types/cad';

interface ToolPaletteProps {
  activeTool: ToolId;
  catalogOpen: boolean;
  onToggleCatalog: () => void;
  onSelectTool: (tool: ToolId) => void;
  onInsertComponent: (presetId: ComponentPresetId) => void;
}

interface ToolDef {
  id: ToolId;
  label: string;
  shortcut: string;
  icon: React.ComponentType<{ className?: string }>;
}

const TOOL_GROUPS: ToolDef[][] = [
  [
    { id: 'select', label: 'Seleccionar', shortcut: 'Espacio', icon: MousePointer2 },
    { id: 'eraser', label: 'Borrar', shortcut: 'E', icon: Eraser },
  ],
  [
    { id: 'wall', label: 'Dibujar Pared', shortcut: 'W', icon: BrickWall },
    { id: 'room', label: 'Habitación', shortcut: 'K', icon: Grid2x2 },
    { id: 'line', label: 'Línea', shortcut: 'L', icon: Pencil },
    { id: 'rectangle', label: 'Rectángulo', shortcut: 'R', icon: Square },
    { id: 'circle', label: 'Círculo', shortcut: 'C', icon: Circle },
    { id: 'polygon', label: 'Polígono', shortcut: 'G', icon: Hexagon },
    { id: 'arc', label: 'Arco 2 puntos', shortcut: 'A', icon: Spline },
  ],
  [
    { id: 'pushpull', label: 'Empujar / Tirar', shortcut: 'P', icon: ArrowUpFromLine },
    { id: 'offset', label: 'Equidistancia', shortcut: 'F', icon: SquareDashed },
    { id: 'move', label: 'Mover', shortcut: 'M', icon: Move },
    { id: 'rotate', label: 'Rotar', shortcut: 'Q', icon: RotateCw },
    { id: 'scale', label: 'Escalar', shortcut: 'S', icon: Expand },
  ],
  [
    { id: 'paint', label: 'Pintar', shortcut: 'B', icon: PaintBucket },
    { id: 'tape', label: 'Cinta Métrica / Guía', shortcut: 'T', icon: Ruler },
    { id: 'dimension', label: 'Acotación 3D', shortcut: 'D', icon: Compass },
  ],
  [
    { id: 'orbit', label: 'Orbitar', shortcut: 'O', icon: RotateCw },
    { id: 'pan', label: 'Desplazar', shortcut: 'H', icon: Hand },
    { id: 'zoom', label: 'Zoom', shortcut: 'Z', icon: Search },
  ],
];

const COMPONENT_PRESETS: {
  id: ComponentPresetId;
  name: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'scale_figure', name: 'Figura Escala (Mateo)', desc: '1.75 m altura', icon: User },
  { id: 'door', name: 'Puerta Simple', desc: '1.00 × 2.15 m', icon: DoorOpen },
  { id: 'window', name: 'Ventana de División', desc: '1.80 × 1.30 m', icon: Square },
  { id: 'stairs', name: 'Escalera 8 Peldaños', desc: '1.20 × 2.80 m', icon: ArrowUpFromLine },
  { id: 'table_set', name: 'Mesa y Sillas', desc: '1.60 × 1.10 m', icon: SquareDashed },
  { id: 'tree', name: 'Árbol Maqueta', desc: '3.80 m altura', icon: Trees },
];

export const ToolPalette: React.FC<ToolPaletteProps> = ({
  activeTool,
  catalogOpen,
  onToggleCatalog,
  onSelectTool,
  onInsertComponent,
}) => {
  const [compMenuOpen, setCompMenuOpen] = useState(false);

  return (
    <aside className="w-12 bg-white dark:bg-[#161B22] border-r border-[#E2E6EC] dark:border-[#2A313D] py-2 flex flex-col items-center justify-between shrink-0 z-20 relative transition-colors">
      <div className="flex flex-col items-center gap-1.5 overflow-y-auto cad-scroll w-full px-1.5">
        <button
          type="button"
          onClick={onToggleCatalog}
          title="Plano de planta y estudio"
          aria-label="Plano de planta y estudio"
          className={`w-9 h-9 rounded flex items-center justify-center transition-colors shrink-0 ${
            catalogOpen
              ? 'bg-[#181B20] dark:bg-[var(--ui-accent)] text-white shadow-xs'
              : 'text-[var(--ui-icon)] hover:text-[#181B20] dark:hover:text-white hover:bg-[#F1F5F9] dark:hover:bg-[#262E3B]'
          }`}
        >
          <LayoutGrid className="w-4 h-4" />
        </button>

        <div className="w-6 h-px bg-[#E2E6EC] dark:bg-[#2A313D] my-0.5 shrink-0" />

        {TOOL_GROUPS.map((group, gIdx) => (
          <React.Fragment key={gIdx}>
            {gIdx > 0 && <div className="w-6 h-px bg-[#E2E6EC] dark:bg-[#2A313D] my-0.5 shrink-0" />}
            {group.map((tool) => {
              const Icon = tool.icon;
              const isActive = activeTool === tool.id;
              return (
                <button
                  key={tool.id}
                  type="button"
                  onClick={() => onSelectTool(tool.id)}
                  title={`${tool.label} (${tool.shortcut})`}
                  aria-label={`${tool.label} (${tool.shortcut})`}
                  className={`w-9 h-9 rounded flex items-center justify-center transition-colors shrink-0 ${
                    isActive
                      ? 'bg-[var(--ui-accent)] text-white shadow-xs'
                      : 'text-[var(--ui-icon)] hover:text-[#181B20] dark:hover:text-white hover:bg-[#F1F5F9] dark:hover:bg-[#262E3B]'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </button>
              );
            })}
          </React.Fragment>
        ))}
      </div>

      {/* Architectural Components Library Popover */}
      <div className="pt-2 border-t border-[#E2E6EC] dark:border-[#2A313D] w-full flex justify-center relative">
        <button
          type="button"
          onClick={() => setCompMenuOpen((v) => !v)}
          title="Insertar Componentes Arquitectónicos"
          className={`w-9 h-9 rounded flex items-center justify-center transition-colors ${
            compMenuOpen
              ? 'bg-[#181B20] dark:bg-[var(--ui-accent)] text-white'
              : 'text-[var(--ui-icon)] hover:text-[#181B20] dark:hover:text-white hover:bg-[#F1F5F9] dark:hover:bg-[#262E3B]'
          }`}
        >
          <PlusSquare className="w-4 h-4" />
        </button>

        {compMenuOpen && (
          <div className="absolute left-12 bottom-0 ml-1 w-64 bg-white dark:bg-[#1C212B] border border-[#E2E6EC] dark:border-[#2A313D] rounded-md shadow-xl p-2 z-50">
            <div className="px-2 py-1 text-xs font-semibold text-[#181B20] dark:text-[#F1F5F9] border-b border-[#E2E6EC] dark:border-[#2A313D] mb-1">
              Componentes 3D
            </div>
            <div className="flex flex-col gap-0.5">
              {COMPONENT_PRESETS.map((preset) => {
                const Icon = preset.icon;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      onInsertComponent(preset.id);
                      setCompMenuOpen(false);
                    }}
                    className="flex items-center gap-2.5 px-2 py-1.5 rounded hover:bg-[#F1F5F9] dark:hover:bg-[#262E3B] text-left transition-colors"
                  >
                    <div className="w-7 h-7 rounded bg-[#F4F5F7] dark:bg-[#161B22] border border-[#E2E6EC] dark:border-[#2A313D] flex items-center justify-center text-[var(--ui-icon)] shrink-0">
                      <Icon className="w-3.5 h-3.5" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-[#181B20] dark:text-[#F1F5F9] truncate">
                        {preset.name}
                      </div>
                      <div className="text-[11px] font-mono text-[#64748B] dark:text-[#94A3B8]">
                        {preset.desc}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};
