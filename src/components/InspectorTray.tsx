import React, { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Crosshair,
  Eye,
  EyeOff,
  Lock,
  Plus,
  Sun,
  Unlock,
} from 'lucide-react';
import {
  CADEntity,
  CADTag,
  ModelSettings,
  RenderStyle,
  SectionPlaneState,
  ShadowSettings,
  StyleSettings,
  UnitSystem,
  WorkingScale,
} from '../types/cad';
import { computeEntityMetrics, getWallDimensions } from '../engine/geometry';
import { ARCHITECTURAL_SCALES, formatMeasurement, getScaleMeta } from '../engine/inference';
import { getMaterialDef, MATERIAL_LIBRARY } from '../engine/materials';

interface InspectorTrayProps {
  entities: CADEntity[];
  selectedIds: string[];
  tags: CADTag[];
  activeMaterialId: string;
  styleSettings: StyleSettings;
  shadowSettings: ShadowSettings;
  sectionPlane: SectionPlaneState;
  modelSettings: ModelSettings;
  onSelectIds: (ids: string[]) => void;
  onFocusEntity: (id: string) => void;
  onUpdateEntity: (entity: CADEntity, pushHistory?: boolean) => void;
  onSelectMaterial: (materialId: string) => void;
  onApplyMaterialToSelection: (materialId: string) => void;
  onUpdateStyle: (patch: Partial<StyleSettings>) => void;
  onUpdateShadows: (patch: Partial<ShadowSettings>) => void;
  onUpdateSection: (patch: Partial<SectionPlaneState>) => void;
  onUpdateModelSettings: (patch: Partial<ModelSettings>) => void;
  onToggleTag: (tagId: string) => void;
  onAddTag: (name: string) => void;
}

type SectionKey =
  | 'entity'
  | 'materials'
  | 'styles'
  | 'shadows'
  | 'section'
  | 'tags'
  | 'model';

const AccordionSection: React.FC<{
  title: string;
  isOpen: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}> = ({ title, isOpen, onToggle, children }) => (
  <div className="border-b border-[#E2E6EC] dark:border-[#2A313D]">
    <button
      type="button"
      onClick={onToggle}
      className="w-full px-3 py-2.5 flex items-center justify-between text-xs font-semibold text-[#181B20] dark:text-[#F1F5F9] hover:bg-[#F8F9FB] dark:hover:bg-[#1C212B] transition-colors"
    >
      <span>{title}</span>
      {isOpen ? (
        <ChevronDown className="w-3.5 h-3.5 text-[var(--ui-icon)]" />
      ) : (
        <ChevronRight className="w-3.5 h-3.5 text-[var(--ui-icon)]" />
      )}
    </button>
    {isOpen && <div className="px-3 pb-3 pt-1 space-y-2.5">{children}</div>}
  </div>
);

export const InspectorTray: React.FC<InspectorTrayProps> = ({
  entities,
  selectedIds,
  tags,
  activeMaterialId,
  styleSettings,
  shadowSettings,
  sectionPlane,
  modelSettings,
  onSelectIds,
  onFocusEntity,
  onUpdateEntity,
  onSelectMaterial,
  onApplyMaterialToSelection,
  onUpdateStyle,
  onUpdateShadows,
  onUpdateSection,
  onUpdateModelSettings,
  onToggleTag,
  onAddTag,
}) => {
  const [openSections, setOpenSections] = useState<Record<SectionKey, boolean>>({
    entity: true,
    materials: true,
    styles: false,
    shadows: false,
    section: false,
    tags: true,
    model: false,
  });
  const [matFilter, setMatFilter] = useState<string>('Todos');
  const [newTagName, setNewTagName] = useState('');

  const toggleSection = (key: SectionKey) =>
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));

  const selectedEntity =
    selectedIds.length === 1
      ? entities.find((e) => e.id === selectedIds[0]) ?? null
      : null;

  const selectedMetrics = useMemo(() => {
    if (!selectedEntity) return null;
    return computeEntityMetrics(selectedEntity);
  }, [selectedEntity]);

  const extrusionDims = useMemo(() => {
    if (!selectedEntity || selectedEntity.kind !== 'extrusion') {
      return null;
    }
    return getWallDimensions(selectedEntity);
  }, [selectedEntity]);

  const isSelectedWall = Boolean(
    selectedEntity &&
      selectedEntity.kind === 'extrusion' &&
      (selectedEntity.archRole === 'wall' || selectedEntity.tagId === 'tag_walls')
  );

  const modelTotals = useMemo(() => {
    let area = 0;
    let volume = 0;
    for (const e of entities) {
      const m = computeEntityMetrics(e);
      area += m.area;
      volume += m.volume;
    }
    return { count: entities.length, area, volume };
  }, [entities]);

  const filteredMaterials = useMemo(() => {
    if (matFilter === 'Todos') return MATERIAL_LIBRARY;
    return MATERIAL_LIBRARY.filter((m) => m.category.startsWith(matFilter));
  }, [matFilter]);

  const formatTime = (hours: number) => {
    const h = Math.floor(hours);
    const m = Math.round((hours - h) * 60);
    return `${String(h).padStart(2, '0')}:${String(m === 60 ? 0 : m).padStart(2, '0')}`;
  };

  const styleOptions: { id: RenderStyle; label: string }[] = [
    { id: 'architectural', label: 'Arquitectónico' },
    { id: 'shaded', label: 'Sombreado' },
    { id: 'monochrome', label: 'Monocromo' },
    { id: 'hidden_line', label: 'Línea Oculta' },
    { id: 'wireframe', label: 'Alambre' },
    { id: 'xray', label: 'Rayos X' },
  ];

  return (
    <aside className="w-80 bg-white dark:bg-[#161B22] border-l border-[#E2E6EC] dark:border-[#2A313D] flex flex-col shrink-0 z-20 overflow-hidden transition-colors">
      <div className="px-3 py-2 border-b border-[#E2E6EC] dark:border-[#2A313D] bg-[#F8F9FB] dark:bg-[#1C212B] flex items-center justify-between">
        <span className="text-xs font-bold text-[#181B20] dark:text-[#F1F5F9]">
          Bandeja de Propiedades
        </span>
        <span className="text-[11px] font-mono text-[#64748B] dark:text-[#94A3B8]">
          {selectedIds.length > 0 ? `${selectedIds.length} sel.` : `${entities.length} elem.`}
        </span>
      </div>

      <div className="flex-1 overflow-y-auto cad-scroll">
        {/* 1. Entity Info */}
        <AccordionSection
          title="Información de la entidad"
          isOpen={openSections.entity}
          onToggle={() => toggleSection('entity')}
        >
          {selectedEntity && selectedMetrics ? (
            <div className="space-y-2.5 text-xs">
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={selectedEntity.name}
                  onChange={(e) =>
                    onUpdateEntity({ ...selectedEntity, name: e.target.value }, true)
                  }
                  className="flex-1 px-2 py-1 bg-[#F8F9FB] dark:bg-[#0E1117] border border-[#E2E6EC] dark:border-[#2A313D] focus:border-[var(--ui-accent)] rounded text-xs font-medium text-[#181B20] dark:text-[#F1F5F9] outline-none"
                />
                <button
                  type="button"
                  onClick={() =>
                    onUpdateEntity(
                      { ...selectedEntity, locked: !selectedEntity.locked },
                      true
                    )
                  }
                  title={selectedEntity.locked ? 'Desbloquear' : 'Bloquear'}
                  className={`p-1.5 rounded border ${
                    selectedEntity.locked
                      ? 'bg-[#FEF3C7] dark:bg-[#78350F]/40 border-[#F59E0B] text-[#B45309] dark:text-[#FCD34D]'
                      : 'bg-white dark:bg-[#1C212B] border-[#E2E6EC] dark:border-[#2A313D] text-[var(--ui-icon)] hover:bg-[#F8F9FB] dark:hover:bg-[#262E3B]'
                  }`}
                >
                  {selectedEntity.locked ? (
                    <Lock className="w-3.5 h-3.5" />
                  ) : (
                    <Unlock className="w-3.5 h-3.5" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateEntity(
                      { ...selectedEntity, visible: !selectedEntity.visible },
                      true
                    )
                  }
                  title={selectedEntity.visible ? 'Ocultar' : 'Mostrar'}
                  className="p-1.5 rounded border border-[#E2E6EC] dark:border-[#2A313D] bg-white dark:bg-[#1C212B] text-[var(--ui-icon)] hover:bg-[#F8F9FB] dark:hover:bg-[#262E3B]"
                >
                  {selectedEntity.visible ? (
                    <Eye className="w-3.5 h-3.5" />
                  ) : (
                    <EyeOff className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>

              {/* Tag Selector */}
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#5A6475] dark:text-[#94A3B8]">Etiqueta</span>
                <select
                  value={selectedEntity.tagId}
                  onChange={(e) =>
                    onUpdateEntity({ ...selectedEntity, tagId: e.target.value }, true)
                  }
                  className="w-44 px-2 py-1 bg-[#F8F9FB] dark:bg-[#0E1117] border border-[#E2E6EC] dark:border-[#2A313D] rounded text-xs text-[#181B20] dark:text-[#F1F5F9] outline-none"
                >
                  {tags.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Real Geometric Metrics */}
              <div className="grid grid-cols-2 gap-1.5 pt-1">
                <div className="p-2 rounded bg-[#F8F9FB] dark:bg-[#1C212B] border border-[#E2E6EC] dark:border-[#2A313D]">
                  <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                    Área superficial
                  </div>
                  <div className="font-mono text-xs font-semibold text-[#181B20] dark:text-[#F1F5F9] mt-0.5">
                    {selectedMetrics.area.toFixed(2)} m²
                  </div>
                </div>
                <div className="p-2 rounded bg-[#F8F9FB] dark:bg-[#1C212B] border border-[#E2E6EC] dark:border-[#2A313D]">
                  <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                    Volumen sólido
                  </div>
                  <div className="font-mono text-xs font-semibold text-[#181B20] dark:text-[#F1F5F9] mt-0.5">
                    {selectedMetrics.volume.toFixed(2)} m³
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between text-[11px] text-[#64748B] dark:text-[#94A3B8] font-mono px-0.5">
                <span>
                  {formatMeasurement(selectedMetrics.width, modelSettings.units)} ×{' '}
                  {formatMeasurement(selectedMetrics.depth, modelSettings.units)} ×{' '}
                  {formatMeasurement(selectedMetrics.height, modelSettings.units)}
                </span>
                <span>
                  {selectedMetrics.facesCount} caras · {selectedMetrics.edgesCount} aristas
                </span>
              </div>

              {isSelectedWall && extrusionDims && (
                <div className="p-2 rounded bg-[#EFF6FF] dark:bg-[#1E293B] border border-[#BFDBFE] dark:border-[#334155] flex items-center justify-between">
                  <span className="text-[11px] font-medium text-[#1E40AF] dark:text-[#93C5FD]">
                    Espesor del muro
                  </span>
                  <span className="font-mono text-xs font-bold text-[#1E3A8A] dark:text-[#DBEAFE]">
                    {formatMeasurement(extrusionDims.thickness, modelSettings.units)}
                  </span>
                </div>
              )}

              {/* Direct Parametric Dimensions & Elevation for Extrusion / Walls */}
              {selectedEntity.kind === 'extrusion' && extrusionDims && (
                <div className="space-y-2 pt-1 border-t border-[#E2E6EC] dark:border-[#2A313D]">
                  <div className="grid grid-cols-3 gap-1.5">
                    <label className="block">
                      <span className="text-[10px] text-[#5A6475] dark:text-[#94A3B8]">
                        Largo (m)
                      </span>
                      <input
                        type="number"
                        step="0.05"
                        min="0.1"
                        disabled={selectedEntity.locked}
                        value={Number(extrusionDims.length.toFixed(3))}
                        onChange={(e) => {
                          const newLen = Math.max(0.1, parseFloat(e.target.value) || 0.1);
                          const curLen = Math.max(0.01, extrusionDims.length);
                          const factor = newLen / curLen;
                          const cx = (extrusionDims.minX + extrusionDims.maxX) * 0.5;
                          const cz = (extrusionDims.minZ + extrusionDims.maxZ) * 0.5;
                          const newProfile: [number, number][] = selectedEntity.profile.map(([px, pz]) =>
                            extrusionDims.wallAlongX
                              ? [Number((cx + (px - cx) * factor).toFixed(4)), pz]
                              : [px, Number((cz + (pz - cz) * factor).toFixed(4))]
                          );
                          onUpdateEntity({ ...selectedEntity, profile: newProfile }, true);
                        }}
                        className="mt-1 w-full px-1.5 py-1 bg-[#F8F9FB] dark:bg-[#0E1117] border border-[#E2E6EC] dark:border-[#2A313D] rounded font-mono text-xs text-[#181B20] dark:text-[#F1F5F9]"
                      />
                    </label>
                    <label className="block">
                      <span className="text-[10px] text-[#5A6475] dark:text-[#94A3B8]">
                        {isSelectedWall ? 'Espesor (m)' : 'Ancho (m)'}
                      </span>
                      <input
                        type="number"
                        step="0.01"
                        min="0.05"
                        disabled={selectedEntity.locked}
                        value={Number(extrusionDims.thickness.toFixed(3))}
                        onChange={(e) => {
                          const newThick = Math.max(0.05, parseFloat(e.target.value) || 0.05);
                          const curThick = Math.max(0.01, extrusionDims.thickness);
                          const factor = newThick / curThick;
                          const cx = (extrusionDims.minX + extrusionDims.maxX) * 0.5;
                          const cz = (extrusionDims.minZ + extrusionDims.maxZ) * 0.5;
                          const newProfile: [number, number][] = selectedEntity.profile.map(([px, pz]) =>
                            extrusionDims.wallAlongX
                              ? [px, Number((cz + (pz - cz) * factor).toFixed(4))]
                              : [Number((cx + (px - cx) * factor).toFixed(4)), pz]
                          );
                          onUpdateEntity({ ...selectedEntity, profile: newProfile }, true);
                        }}
                        className="mt-1 w-full px-1.5 py-1 bg-[#F8F9FB] dark:bg-[#0E1117] border border-[#E2E6EC] dark:border-[#2A313D] rounded font-mono text-xs text-[#181B20] dark:text-[#F1F5F9]"
                      />
                    </label>
                    <label className="block">
                      <span className="text-[10px] text-[#5A6475] dark:text-[#94A3B8]">
                        {isSelectedWall ? 'Altura (m)' : 'Espesor / Alto'}
                      </span>
                      <input
                        type="number"
                        step="0.05"
                        min="0.02"
                        disabled={selectedEntity.locked}
                        value={Number(extrusionDims.height.toFixed(3))}
                        onChange={(e) => {
                          const v = Math.max(0, parseFloat(e.target.value) || 0);
                          const sy = selectedEntity.scale.y || 1;
                          onUpdateEntity({ ...selectedEntity, height: Number((v / sy).toFixed(4)) }, true);
                        }}
                        className="mt-1 w-full px-1.5 py-1 bg-[#F8F9FB] dark:bg-[#0E1117] border border-[#E2E6EC] dark:border-[#2A313D] rounded font-mono text-xs text-[#181B20] dark:text-[#F1F5F9]"
                      />
                    </label>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="block">
                      <span className="text-[11px] text-[#5A6475] dark:text-[#94A3B8]">
                        Cota base Z (m)
                      </span>
                      <input
                        type="number"
                        step="0.1"
                        disabled={selectedEntity.locked}
                        value={Number(selectedEntity.position.y.toFixed(3))}
                        onChange={(e) => {
                          const v = parseFloat(e.target.value) || 0;
                          onUpdateEntity(
                            {
                              ...selectedEntity,
                              position: { ...selectedEntity.position, y: v },
                            },
                            true
                          );
                        }}
                        className="mt-1 w-full px-2 py-1 bg-[#F8F9FB] dark:bg-[#0E1117] border border-[#E2E6EC] dark:border-[#2A313D] rounded font-mono text-xs text-[#181B20] dark:text-[#F1F5F9]"
                      />
                    </label>
                  </div>
                </div>
              )}

              {/* Shadow checkboxes */}
              {selectedEntity.kind !== 'line' && (
                <div className="flex items-center gap-4 pt-1">
                  <label className="flex items-center gap-1.5 text-[11px] text-[#334155] dark:text-[#CBD5E1] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={selectedEntity.castShadow}
                      onChange={(e) =>
                        onUpdateEntity(
                          { ...selectedEntity, castShadow: e.target.checked },
                          true
                        )
                      }
                      className="accent-[var(--ui-accent)]"
                    />
                    <span>Proyectar sombra</span>
                  </label>
                  <label className="flex items-center gap-1.5 text-[11px] text-[#334155] dark:text-[#CBD5E1] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={selectedEntity.receiveShadow}
                      onChange={(e) =>
                        onUpdateEntity(
                          { ...selectedEntity, receiveShadow: e.target.checked },
                          true
                        )
                      }
                      className="accent-[var(--ui-accent)]"
                    />
                    <span>Recibir sombra</span>
                  </label>
                </div>
              )}
            </div>
          ) : (
            <div className="text-xs text-[#5A6475] dark:text-[#94A3B8] space-y-2">
              <p>
                {selectedIds.length > 1
                  ? `${selectedIds.length} entidades seleccionadas.`
                  : 'Selecciona cualquier sólido o arista en el visor 3D para editar sus propiedades.'}
              </p>
              <div className="grid grid-cols-2 gap-1.5">
                <div className="p-2 rounded bg-[#F8F9FB] dark:bg-[#1C212B] border border-[#E2E6EC] dark:border-[#2A313D]">
                  <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">Área total</div>
                  <div className="font-mono text-xs font-semibold text-[#181B20] dark:text-[#F1F5F9]">
                    {modelTotals.area.toFixed(1)} m²
                  </div>
                </div>
                <div className="p-2 rounded bg-[#F8F9FB] dark:bg-[#1C212B] border border-[#E2E6EC] dark:border-[#2A313D]">
                  <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                    Volumen total
                  </div>
                  <div className="font-mono text-xs font-semibold text-[#181B20] dark:text-[#F1F5F9]">
                    {modelTotals.volume.toFixed(1)} m³
                  </div>
                </div>
              </div>
            </div>
          )}
        </AccordionSection>

        {/* 2. Materials */}
        <AccordionSection
          title="Materiales PBR"
          isOpen={openSections.materials}
          onToggle={() => toggleSection('materials')}
        >
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-1">
            {['Todos', 'Hormigón', 'Maderas', 'Metales', 'Vidrios', 'Paisaje'].map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setMatFilter(cat)}
                className={`px-2 py-0.5 rounded text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors ${
                  matFilter === cat
                    ? 'bg-[#181B20] dark:bg-[var(--ui-accent)] text-white'
                    : 'bg-[#F4F5F7] dark:bg-[#1C212B] text-[#475569] dark:text-[#CBD5E1] hover:text-[#181B20] dark:hover:text-white'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-5 gap-1.5">
            {filteredMaterials.map((mat) => {
              const isCurrent = activeMaterialId === mat.id;
              return (
                <button
                  key={mat.id}
                  type="button"
                  title={mat.name}
                  onClick={() => {
                    onSelectMaterial(mat.id);
                    if (selectedIds.length > 0) {
                      onApplyMaterialToSelection(mat.id);
                    }
                  }}
                  className={`group relative h-9 rounded border transition-transform ${
                    isCurrent
                      ? 'border-[var(--ui-accent)] ring-2 ring-[var(--ui-accent)]/35 scale-105'
                      : 'border-[#CBD5E1] dark:border-[#334155] hover:border-[#64748B]'
                  }`}
                  style={{
                    backgroundColor: mat.color,
                    opacity: mat.opacity ? Math.max(0.55, mat.opacity) : 1,
                  }}
                >
                  {mat.metalness > 0.5 && (
                    <span className="absolute inset-0 bg-gradient-to-tr from-black/15 via-transparent to-white/30 rounded" />
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between text-[11px] text-[#475569] dark:text-[#94A3B8]">
            <span>Activo: {getMaterialDef(activeMaterialId).name}</span>
          </div>

          {selectedEntity && selectedEntity.kind === 'extrusion' && (
            <div className="pt-2 border-t border-[#E2E6EC] dark:border-[#2A313D] space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#5A6475] dark:text-[#94A3B8]">Color personalizado</span>
                <input
                  type="color"
                  value={
                    selectedEntity.customColor ??
                    getMaterialDef(selectedEntity.materialId).color
                  }
                  onChange={(e) =>
                    onUpdateEntity(
                      { ...selectedEntity, customColor: e.target.value },
                      true
                    )
                  }
                  className="w-7 h-6 rounded border border-[#CBD5E1] dark:border-[#334155] cursor-pointer"
                />
              </div>

              <label className="block">
                <div className="flex justify-between text-[11px] text-[#5A6475] dark:text-[#94A3B8] mb-0.5">
                  <span>Rugosidad</span>
                  <span className="font-mono">
                    {(
                      selectedEntity.customRoughness ??
                      getMaterialDef(selectedEntity.materialId).roughness
                    ).toFixed(2)}
                  </span>
                </div>
                <input
                  type="range"
                  min="0.05"
                  max="1"
                  step="0.05"
                  value={
                    selectedEntity.customRoughness ??
                    getMaterialDef(selectedEntity.materialId).roughness
                  }
                  onChange={(e) =>
                    onUpdateEntity(
                      {
                        ...selectedEntity,
                        customRoughness: parseFloat(e.target.value),
                      },
                      false
                    )
                  }
                  className="w-full accent-[var(--ui-accent)]"
                />
              </label>

              <label className="block">
                <div className="flex justify-between text-[11px] text-[#5A6475] dark:text-[#94A3B8] mb-0.5">
                  <span>Metalizado</span>
                  <span className="font-mono">
                    {(
                      selectedEntity.customMetalness ??
                      getMaterialDef(selectedEntity.materialId).metalness
                    ).toFixed(2)}
                  </span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.05"
                  value={
                    selectedEntity.customMetalness ??
                    getMaterialDef(selectedEntity.materialId).metalness
                  }
                  onChange={(e) =>
                    onUpdateEntity(
                      {
                        ...selectedEntity,
                        customMetalness: parseFloat(e.target.value),
                      },
                      false
                    )
                  }
                  className="w-full accent-[var(--ui-accent)]"
                />
              </label>
            </div>
          )}
        </AccordionSection>

        {/* 3. Visual Styles */}
        <AccordionSection
          title="Estilos Visuales"
          isOpen={openSections.styles}
          onToggle={() => toggleSection('styles')}
        >
          <div className="grid grid-cols-2 gap-1.5">
            {styleOptions.map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={() => onUpdateStyle({ renderStyle: st.id })}
                className={`px-2 py-1.5 rounded text-xs font-medium border text-left transition-colors ${
                  styleSettings.renderStyle === st.id
                    ? 'bg-[var(--ui-accent)] text-white border-[var(--ui-accent)]'
                    : 'bg-[#F8F9FB] dark:bg-[#1C212B] text-[#334155] dark:text-[#CBD5E1] border-[#E2E6EC] dark:border-[#2A313D] hover:bg-[#F1F5F9] dark:hover:bg-[#262E3B]'
                }`}
              >
                {st.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-y-1.5 pt-1 text-xs text-[#334155] dark:text-[#CBD5E1]">
            {[
              { key: 'showEdges', label: 'Aristas' },
              { key: 'showProfiles', label: 'Perfiles' },
              { key: 'showAxes', label: 'Ejes R/V/A' },
              { key: 'showGrid', label: 'Rejilla suelo' },
              { key: 'showGuides', label: 'Guías' },
              { key: 'showDimensions', label: 'Cotas 3D' },
            ].map((item) => (
              <label key={item.key} className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={styleSettings[item.key as keyof StyleSettings] as boolean}
                  onChange={(e) =>
                    onUpdateStyle({ [item.key]: e.target.checked } as Partial<StyleSettings>)
                  }
                  className="accent-[var(--ui-accent)]"
                />
                <span>{item.label}</span>
              </label>
            ))}
          </div>
        </AccordionSection>

        {/* 4. Sun & Shadows */}
        <AccordionSection
          title="Sombras y Estudio Solar"
          isOpen={openSections.shadows}
          onToggle={() => toggleSection('shadows')}
        >
          <label className="flex items-center justify-between text-xs text-[#181B20] dark:text-[#F1F5F9] cursor-pointer">
            <span className="flex items-center gap-1.5 font-medium">
              <Sun className="w-3.5 h-3.5 text-[#D97706] dark:text-[#FBBF24]" />
              <span>Activar sombras solares</span>
            </span>
            <input
              type="checkbox"
              checked={shadowSettings.enabled}
              onChange={(e) => onUpdateShadows({ enabled: e.target.checked })}
              className="accent-[var(--ui-accent)]"
            />
          </label>

          <label className="block">
            <div className="flex justify-between text-[11px] text-[#5A6475] dark:text-[#94A3B8] mb-0.5">
              <span>Hora solar</span>
              <span className="font-mono font-semibold text-[#181B20] dark:text-[#F1F5F9]">
                {formatTime(shadowSettings.timeOfDay)} h
              </span>
            </div>
            <input
              type="range"
              min="6"
              max="20"
              step="0.25"
              value={shadowSettings.timeOfDay}
              onChange={(e) =>
                onUpdateShadows({ timeOfDay: parseFloat(e.target.value) })
              }
              className="w-full accent-[var(--ui-accent)]"
            />
          </label>

          <label className="block">
            <div className="flex justify-between text-[11px] text-[#5A6475] dark:text-[#94A3B8] mb-0.5">
              <span>Estación / Azimut</span>
              <span className="font-mono">Día {shadowSettings.dayOfYear}</span>
            </div>
            <input
              type="range"
              min="1"
              max="365"
              step="5"
              value={shadowSettings.dayOfYear}
              onChange={(e) =>
                onUpdateShadows({ dayOfYear: parseInt(e.target.value, 10) })
              }
              className="w-full accent-[var(--ui-accent)]"
            />
          </label>
        </AccordionSection>

        {/* 5. Section Plane */}
        <AccordionSection
          title="Plano de Sección"
          isOpen={openSections.section}
          onToggle={() => toggleSection('section')}
        >
          <label className="flex items-center justify-between text-xs text-[#181B20] dark:text-[#F1F5F9] cursor-pointer">
            <span className="font-medium">Corte arquitectónico activo</span>
            <input
              type="checkbox"
              checked={sectionPlane.enabled}
              onChange={(e) => onUpdateSection({ enabled: e.target.checked })}
              className="accent-[#D97706]"
            />
          </label>

          <div className="grid grid-cols-3 gap-1">
            {[
              { id: 'y', label: 'Planta (Z)' },
              { id: 'z', label: 'Alzado (Y)' },
              { id: 'x', label: 'Perfil (X)' },
            ].map((ax) => (
              <button
                key={ax.id}
                type="button"
                onClick={() =>
                  onUpdateSection({
                    axis: ax.id as 'x' | 'y' | 'z',
                    enabled: true,
                  })
                }
                className={`py-1 rounded text-[11px] font-medium border ${
                  sectionPlane.axis === ax.id
                    ? 'bg-[#FEF3C7] dark:bg-[#78350F]/40 text-[#B45309] dark:text-[#FCD34D] border-[#F59E0B]'
                    : 'bg-[#F8F9FB] dark:bg-[#1C212B] text-[#475569] dark:text-[#CBD5E1] border-[#E2E6EC] dark:border-[#2A313D]'
                }`}
              >
                {ax.label}
              </button>
            ))}
          </div>

          <label className="block">
            <div className="flex justify-between text-[11px] text-[#5A6475] dark:text-[#94A3B8] mb-0.5">
              <span>Posición de corte</span>
              <span className="font-mono">{sectionPlane.offset.toFixed(2)} m</span>
            </div>
            <input
              type="range"
              min="-6"
              max="6"
              step="0.1"
              value={sectionPlane.offset}
              onChange={(e) =>
                onUpdateSection({
                  offset: parseFloat(e.target.value),
                  enabled: true,
                })
              }
              className="w-full accent-[#D97706]"
            />
          </label>

          <div className="flex items-center justify-between gap-2 text-xs">
            <label className="flex items-center gap-1.5 cursor-pointer text-[#334155] dark:text-[#CBD5E1]">
              <input
                type="checkbox"
                checked={sectionPlane.flipped}
                onChange={(e) => onUpdateSection({ flipped: e.target.checked })}
                className="accent-[#D97706]"
              />
              <span>Invertir corte</span>
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer text-[#334155] dark:text-[#CBD5E1]">
              <input
                type="checkbox"
                checked={sectionPlane.showPlane}
                onChange={(e) => onUpdateSection({ showPlane: e.target.checked })}
                className="accent-[#D97706]"
              />
              <span>Ver marco</span>
            </label>
          </div>
        </AccordionSection>

        {/* 6. Tags & Outliner */}
        <AccordionSection
          title="Etiquetas y Esquema"
          isOpen={openSections.tags}
          onToggle={() => toggleSection('tags')}
        >
          {/* Tags */}
          <div className="space-y-1">
            {tags.map((tag) => (
              <div
                key={tag.id}
                className="flex items-center justify-between px-2 py-1 rounded hover:bg-[#F8F9FB] dark:hover:bg-[#1C212B] text-xs"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-xs shrink-0"
                    style={{ backgroundColor: tag.color }}
                  />
                  <span className="truncate text-[#181B20] dark:text-[#F1F5F9]">{tag.name}</span>
                </div>
                <button
                  type="button"
                  onClick={() => onToggleTag(tag.id)}
                  className="text-[var(--ui-icon)] hover:text-[#181B20] dark:hover:text-white"
                  aria-label={`Alternar visibilidad ${tag.name}`}
                >
                  {tag.visible ? (
                    <Eye className="w-3.5 h-3.5" />
                  ) : (
                    <EyeOff className="w-3.5 h-3.5 text-[#94A3B8]" />
                  )}
                </button>
              </div>
            ))}
          </div>

          <div className="flex items-center gap-1 pt-1">
            <input
              type="text"
              value={newTagName}
              onChange={(e) => setNewTagName(e.target.value)}
              placeholder="Nueva etiqueta..."
              className="flex-1 px-2 py-1 bg-[#F8F9FB] dark:bg-[#0E1117] border border-[#E2E6EC] dark:border-[#2A313D] rounded text-xs text-[#181B20] dark:text-[#F1F5F9] outline-none focus:border-[var(--ui-accent)]"
            />
            <button
              type="button"
              onClick={() => {
                if (newTagName.trim()) {
                  onAddTag(newTagName.trim());
                  setNewTagName('');
                }
              }}
              className="p-1.5 rounded bg-[#F1F5F9] dark:bg-[#262E3B] hover:bg-[#E2E6EC] dark:hover:bg-[#334155] text-[var(--ui-icon)]"
              title="Añadir etiqueta"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Entity Outliner */}
          <div className="pt-2 border-t border-[#E2E6EC] dark:border-[#2A313D]">
            <div className="text-[11px] font-semibold text-[#64748B] dark:text-[#94A3B8] mb-1">
              Esquema del modelo ({entities.length})
            </div>
            <div className="max-h-40 overflow-y-auto cad-scroll space-y-0.5">
              {entities.map((ent) => {
                const isSel = selectedIds.includes(ent.id);
                return (
                  <div
                    key={ent.id}
                    className={`flex items-center justify-between px-2 py-1 rounded text-xs cursor-pointer ${
                      isSel
                        ? 'bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] font-medium'
                        : 'hover:bg-[#F8F9FB] dark:hover:bg-[#1C212B] text-[#334155] dark:text-[#CBD5E1]'
                    }`}
                    onClick={() => onSelectIds([ent.id])}
                  >
                    <span className="truncate">{ent.name}</span>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onFocusEntity(ent.id);
                        }}
                        title="Enfocar"
                        className="p-0.5 text-[var(--ui-icon)] hover:text-[var(--ui-accent-text)]"
                      >
                        <Crosshair className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </AccordionSection>

        {/* 7. Model Info */}
        <AccordionSection
          title="Información del Modelo"
          isOpen={openSections.model}
          onToggle={() => toggleSection('model')}
        >
          <div className="flex items-center justify-between text-xs">
            <span className="text-[#5A6475] dark:text-[#94A3B8]">Escala de trabajo</span>
            <select
              value={modelSettings.workingScale ?? '1:100'}
              onChange={(e) => {
                const nextScale = e.target.value as WorkingScale;
                onUpdateModelSettings({
                  workingScale: nextScale,
                  gridStep: getScaleMeta(nextScale).suggestedGridStep,
                });
              }}
              className="px-2 py-1 bg-[#F8F9FB] dark:bg-[#0E1117] border border-[#E2E6EC] dark:border-[#2A313D] rounded font-mono text-xs text-[#181B20] dark:text-[#F1F5F9]"
            >
              {ARCHITECTURAL_SCALES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.id} ({s.category})
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center justify-between text-xs">
            <span className="text-[#5A6475] dark:text-[#94A3B8]">Unidades</span>
            <select
              value={modelSettings.units}
              onChange={(e) =>
                onUpdateModelSettings({ units: e.target.value as UnitSystem })
              }
              className="px-2 py-1 bg-[#F8F9FB] dark:bg-[#0E1117] border border-[#E2E6EC] dark:border-[#2A313D] rounded text-xs text-[#181B20] dark:text-[#F1F5F9]"
            >
              <option value="m">Metros (m)</option>
              <option value="cm">Centímetros (cm)</option>
              <option value="mm">Milímetros (mm)</option>
              <option value="ft">Pies (ft)</option>
            </select>
          </div>

          <label className="flex items-center justify-between text-xs text-[#334155] dark:text-[#CBD5E1] cursor-pointer">
            <span>Ajuste / Inferencia activa</span>
            <input
              type="checkbox"
              checked={modelSettings.snapEnabled}
              onChange={(e) =>
                onUpdateModelSettings({ snapEnabled: e.target.checked })
              }
              className="accent-[var(--ui-accent)]"
            />
          </label>

          <div className="flex items-center justify-between text-xs">
            <span className="text-[#5A6475] dark:text-[#94A3B8]">Paso de rejilla</span>
            <select
              value={modelSettings.gridStep}
              onChange={(e) =>
                onUpdateModelSettings({ gridStep: parseFloat(e.target.value) })
              }
              className="px-2 py-1 bg-[#F8F9FB] dark:bg-[#0E1117] border border-[#E2E6EC] dark:border-[#2A313D] rounded font-mono text-xs text-[#181B20] dark:text-[#F1F5F9]"
            >
              <option value={0.05}>0.05 m</option>
              <option value={0.1}>0.10 m</option>
              <option value={0.25}>0.25 m</option>
              <option value={0.5}>0.50 m</option>
              <option value={1}>1.00 m</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-1">
            <label className="block">
              <span className="text-[11px] text-[#5A6475] dark:text-[#94A3B8]">
                Lados círculo
              </span>
              <input
                type="number"
                min={8}
                max={64}
                value={modelSettings.circleSegments}
                onChange={(e) =>
                  onUpdateModelSettings({
                    circleSegments: Math.max(8, Math.min(64, parseInt(e.target.value, 10) || 24)),
                  })
                }
                className="mt-1 w-full px-2 py-1 bg-[#F8F9FB] dark:bg-[#0E1117] border border-[#E2E6EC] dark:border-[#2A313D] rounded font-mono text-xs text-[#181B20] dark:text-[#F1F5F9]"
              />
            </label>
            <label className="block">
              <span className="text-[11px] text-[#5A6475] dark:text-[#94A3B8]">
                Lados polígono
              </span>
              <input
                type="number"
                min={3}
                max={24}
                value={modelSettings.polygonSides}
                onChange={(e) =>
                  onUpdateModelSettings({
                    polygonSides: Math.max(3, Math.min(24, parseInt(e.target.value, 10) || 6)),
                  })
                }
                className="mt-1 w-full px-2 py-1 bg-[#F8F9FB] dark:bg-[#0E1117] border border-[#E2E6EC] dark:border-[#2A313D] rounded font-mono text-xs text-[#181B20] dark:text-[#F1F5F9]"
              />
            </label>
          </div>
        </AccordionSection>
      </div>
    </aside>
  );
};
