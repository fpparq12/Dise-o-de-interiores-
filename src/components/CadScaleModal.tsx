import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Compass,
  FileCode2,
  Maximize2,
  Minimize2,
  Ruler,
  Sparkles,
  X,
} from 'lucide-react';
import { CadReference, CadUnit } from '../types/cad';
import { analyzeDXFFile, getUnitScaleFactor } from '../engine/cadImporter';

interface CadScaleModalProps {
  isOpen: boolean;
  cadRef: CadReference | null;
  onApply: (patch: {
    unit: CadUnit;
    customMultiplier: number;
    widthMeters: number;
    depthMeters: number;
  }) => void;
  onClose: () => void;
}

const UNIT_LABELS: { id: CadUnit; label: string; desc: string }[] = [
  { id: 'm', label: 'Metros (m)', desc: '1 unidad CAD = 1 metro (Estándar arquitectura)' },
  { id: 'cm', label: 'Centímetros (cm)', desc: '1 unidad CAD = 1 cm (Muros en 300, 400...)' },
  { id: 'mm', label: 'Milímetros (mm)', desc: '1 unidad CAD = 1 mm (Muros en 3000, 4000...)' },
  { id: 'in', label: 'Pulgadas (in)', desc: '1 unidad CAD = 1 pulgada (Imperial)' },
  { id: 'ft', label: 'Pies (ft)', desc: '1 unidad CAD = 1 pie (Imperial)' },
];

export const CadScaleModal: React.FC<CadScaleModalProps> = ({
  isOpen,
  cadRef,
  onApply,
  onClose,
}) => {
  const analysis = useMemo(() => {
    if (!cadRef?.rawContent) return null;
    return analyzeDXFFile(cadRef.rawContent);
  }, [cadRef?.rawContent]);

  const [selectedUnit, setSelectedUnit] = useState<CadUnit>('m');
  const [multiplier, setMultiplier] = useState<number>(1.0);
  const [desiredWidth, setDesiredWidth] = useState<string>('');

  useEffect(() => {
    if (isOpen && cadRef && analysis) {
      let initialUnit =
        cadRef.unit && cadRef.unit !== 'auto' ? cadRef.unit : analysis.detectedUnit;
      let initialMult = cadRef.customMultiplier > 0 ? cadRef.customMultiplier : 1.0;

      let estW = analysis.rawSpanX * getUnitScaleFactor(initialUnit) * initialMult;
      if (estW < 1.5) {
        initialUnit = analysis.detectedUnit;
        initialMult = analysis.suggestedMultiplier;
        estW = analysis.rawSpanX * getUnitScaleFactor(initialUnit) * initialMult;
      }

      setSelectedUnit(initialUnit);
      setMultiplier(initialMult);
      setDesiredWidth(estW.toFixed(2));
    }
  }, [isOpen, cadRef, analysis]);

  if (!isOpen || !cadRef || !analysis) return null;

  const baseScale = getUnitScaleFactor(selectedUnit);
  const currentCalculatedWidth = analysis.rawSpanX * baseScale * multiplier;
  const currentCalculatedDepth = analysis.rawSpanZ * baseScale * multiplier;

  const handleUnitChange = (newUnit: CadUnit) => {
    setSelectedUnit(newUnit);
    const newBase = getUnitScaleFactor(newUnit);
    const newW = analysis.rawSpanX * newBase * multiplier;
    setDesiredWidth(newW.toFixed(2));
  };

  const handleMultiplierChange = (newMult: number) => {
    const safeMult = Math.max(0.0001, Number(newMult));
    setMultiplier(safeMult);
    const newW = analysis.rawSpanX * baseScale * safeMult;
    setDesiredWidth(newW.toFixed(2));
  };

  const handleDesiredWidthChange = (valStr: string) => {
    setDesiredWidth(valStr);
    const parsed = parseFloat(valStr);
    if (!Number.isNaN(parsed) && parsed > 0.05 && analysis.rawSpanX > 0) {
      const neededMult = parsed / (analysis.rawSpanX * baseScale);
      setMultiplier(Number(neededMult.toFixed(4)));
    }
  };

  const handleApply = () => {
    onApply({
      unit: selectedUnit,
      customMultiplier: multiplier,
      widthMeters: Number(currentCalculatedWidth.toFixed(2)),
      depthMeters: Number(currentCalculatedDepth.toFixed(2)),
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Calibración y Escala de Plano CAD"
    >
      <div className="w-full max-w-4xl bg-white dark:bg-[#161B22] border border-[#E2E6EC] dark:border-[#2A313D] rounded-xl shadow-2xl flex flex-col max-h-[90vh] overflow-hidden">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-[#E2E6EC] dark:border-[#2A313D] flex items-center justify-between gap-3 bg-[#F8F9FB] dark:bg-[#1C212B] shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#0284C7] text-white flex items-center justify-center shrink-0">
              <FileCode2 className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-[#181B20] dark:text-[#F1F5F9] flex items-center gap-2">
                <span>Calibración y Escala del Plano CAD</span>
                <span className="px-2 py-0.5 rounded bg-[#0284C7]/15 text-[#0284C7] dark:text-[#38BDF8] text-[10px] font-mono font-semibold">
                  {cadRef.name}
                </span>
              </h2>
              <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                Asegura que tu plano importado coincida exactamente con las medidas reales en metros (1:1).
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded text-[var(--ui-icon)] hover:text-[#181B20] dark:hover:text-white hover:bg-[#E2E6EC] dark:hover:bg-[#262E3B] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto cad-scroll p-5 grid grid-cols-1 md:grid-cols-12 gap-5">
          {/* Left: Interactive Mini CAD Visual Preview */}
          <div className="md:col-span-5 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#181B20] dark:text-[#F1F5F9] flex items-center gap-1.5">
                <Compass className="w-3.5 h-3.5 text-[#0284C7]" />
                <span>Vista Previa del Trazado CAD</span>
              </span>
              <span className="text-[10px] font-mono text-[#64748B] dark:text-[#94A3B8]">
                {analysis.entityCount} trazos
              </span>
            </div>

            <div className="relative aspect-square w-full rounded-lg border border-[#CBD5E1] dark:border-[#334155] bg-[#0F172A] p-2 flex items-center justify-center overflow-hidden shadow-inner">
              <svg viewBox="0 0 100 100" className="w-full h-full stroke-[#38BDF8] fill-none">
                {analysis.previewPolylines.map((poly, idx) => (
                  <polyline
                    key={idx}
                    points={poly.map(([x, y]) => `${x},${y}`).join(' ')}
                    strokeWidth="0.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                ))}
              </svg>
              <div className="absolute bottom-2 left-2 px-2 py-0.5 rounded bg-black/75 text-[10px] font-mono text-white">
                {currentCalculatedWidth.toFixed(2)} m × {currentCalculatedDepth.toFixed(2)} m
              </div>
            </div>

            <div className="p-3 rounded-lg bg-[#F0F9FF] dark:bg-[#075985]/20 border border-[#0284C7]/30 text-xs space-y-1">
              <div className="font-semibold text-[#0369A1] dark:text-[#38BDF8] flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Análisis del archivo CAD</span>
              </div>
              <div className="text-[11px] text-[#334155] dark:text-[#CBD5E1]">
                {analysis.insunitsCode ? (
                  <span>
                    El archivo contiene cabecera de unidades nativa (código {analysis.insunitsCode}).
                  </span>
                ) : (
                  <span>
                    Longitud media de muros: <strong>{analysis.medianSegmentLength.toFixed(2)} unidades</strong>.
                  </span>
                )}
              </div>
              <div className="text-[11px] text-[#0369A1] dark:text-[#7DD3FC]">
                Unidad recomendada: <strong>{UNIT_LABELS.find((u) => u.id === analysis.detectedUnit)?.label}</strong>.
              </div>
            </div>
          </div>

          {/* Right: Scale & Calibration Controls */}
          <div className="md:col-span-7 flex flex-col justify-between space-y-4">
            {/* 1. Unidades */}
            <div className="space-y-2">
              <label className="block text-xs font-bold text-[#181B20] dark:text-[#F1F5F9]">
                1. ¿En qué unidad fue dibujado tu archivo en AutoCAD?
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {UNIT_LABELS.slice(0, 3).map((u) => {
                  const isSel = selectedUnit === u.id;
                  const isRec = analysis.detectedUnit === u.id;
                  return (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => handleUnitChange(u.id)}
                      className={`p-2.5 rounded-lg border text-left transition-colors relative flex flex-col justify-between ${
                        isSel
                          ? 'border-[#0284C7] bg-[#F0F9FF] dark:bg-[#075985]/30 ring-1 ring-[#0284C7]'
                          : 'border-[#E2E6EC] dark:border-[#2A313D] bg-white dark:bg-[#161B22] hover:bg-[#F8F9FB] dark:hover:bg-[#262E3B]'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-xs text-[#181B20] dark:text-[#F1F5F9]">
                          {u.label}
                        </span>
                        {isSel && <Check className="w-3.5 h-3.5 text-[#0284C7]" />}
                      </div>
                      <span className="text-[10px] text-[#64748B] dark:text-[#94A3B8] mt-1 leading-tight">
                        {u.desc}
                      </span>
                      {isRec && (
                        <span className="mt-1.5 self-start px-1.5 py-0.2 rounded bg-[#0284C7]/20 text-[#0284C7] dark:text-[#38BDF8] text-[9px] font-semibold">
                          Recomendado
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
              <div className="grid grid-cols-2 gap-2 pt-1">
                {UNIT_LABELS.slice(3).map((u) => {
                  const isSel = selectedUnit === u.id;
                  return (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => handleUnitChange(u.id)}
                      className={`px-3 py-1.5 rounded-md border text-left text-xs transition-colors flex items-center justify-between ${
                        isSel
                          ? 'border-[#0284C7] bg-[#F0F9FF] dark:bg-[#075985]/30 text-[#0284C7] font-semibold'
                          : 'border-[#E2E6EC] dark:border-[#2A313D] text-[#475569] dark:text-[#CBD5E1] hover:bg-[#F8F9FB]'
                      }`}
                    >
                      <span>{u.label}</span>
                      {isSel && <Check className="w-3.5 h-3.5" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Warning banner if dimensions are abnormally small */}
            {currentCalculatedWidth < 1.5 && (
              <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700/60 text-xs text-amber-800 dark:text-amber-200 flex items-start gap-2.5">
                <span className="text-base shrink-0">⚠️</span>
                <div className="space-y-1.5 flex-1">
                  <div className="font-bold">
                    El plano se detectó muy pequeño ({currentCalculatedWidth.toFixed(2)} m).
                  </div>
                  <div className="text-[11px] leading-relaxed">
                    AutoCAD a menudo guarda la plantilla en milímetros aunque hayas dibujado en metros. Haz clic en una corrección rápida:
                  </div>
                  <div className="flex flex-wrap gap-2 pt-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        handleUnitChange('m');
                        handleMultiplierChange(1.0);
                      }}
                      className="px-2.5 py-1 rounded bg-[#0284C7] hover:bg-[#0369A1] text-white font-semibold text-xs transition-colors"
                    >
                      ⚡ Forzar a Metros (1:1)
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMultiplierChange(multiplier * 1000)}
                      className="px-2.5 py-1 rounded bg-amber-600 hover:bg-amber-700 text-white font-semibold text-xs transition-colors"
                    >
                      ⚡ Multiplicar ×1000
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMultiplierChange(multiplier * 100)}
                      className="px-2.5 py-1 rounded bg-amber-600 hover:bg-amber-700 text-white font-semibold text-xs transition-colors"
                    >
                      ⚡ Multiplicar ×100
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* 2. Calibración por Medida Real Conocida */}
            <div className="p-3.5 rounded-lg border border-[#CBD5E1] dark:border-[#334155] bg-[#F8F9FB] dark:bg-[#1C212B] space-y-2.5">
              <div className="flex items-center gap-1.5">
                <Ruler className="w-4 h-4 text-[#0284C7]" />
                <span className="text-xs font-bold text-[#181B20] dark:text-[#F1F5F9]">
                  2. Calibrar con Medida Real Conocida (Ajuste Rápido)
                </span>
              </div>
              <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                Si conoces el ancho real de la fachada, terreno o casa, escríbelo aquí y el plano se ajustará exactamente a escala:
              </p>
              <div className="grid grid-cols-2 gap-3 items-center">
                <div>
                  <label className="block text-[11px] font-semibold text-[#334155] dark:text-[#CBD5E1] mb-1">
                    Ancho total deseado (metros)
                  </label>
                  <div className="flex items-center">
                    <input
                      type="number"
                      step="0.5"
                      min="0.5"
                      max="1000"
                      value={desiredWidth}
                      onChange={(e) => handleDesiredWidthChange(e.target.value)}
                      className="w-full px-2.5 py-1.5 bg-white dark:bg-[#0E1117] border border-[#CBD5E1] dark:border-[#334155] rounded-l-md font-mono text-sm font-bold text-[#181B20] dark:text-[#F1F5F9] outline-none focus:border-[#0284C7]"
                    />
                    <span className="px-2.5 py-1.5 bg-[#E2E8F0] dark:bg-[#2A313D] border border-l-0 border-[#CBD5E1] dark:border-[#334155] rounded-r-md text-xs font-semibold text-[#475569] dark:text-[#CBD5E1]">
                      m
                    </span>
                  </div>
                </div>

                <div>
                  <div className="text-[11px] font-semibold text-[#64748B] dark:text-[#94A3B8] mb-1">
                    Fondo resultante proporcional
                  </div>
                  <div className="px-2.5 py-1.5 rounded-md bg-white dark:bg-[#0E1117] border border-[#E2E6EC] dark:border-[#2A313D] font-mono text-sm font-semibold text-[#181B20] dark:text-[#F1F5F9]">
                    {currentCalculatedDepth.toFixed(2)} m
                  </div>
                </div>
              </div>

              {/* Standard presets for quick click */}
              <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-[#E2E6EC] dark:border-[#2A313D]">
                <span className="text-[10px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
                  Anchos típicos:
                </span>
                {[8, 10, 12, 15, 20, 25].map((presetM) => (
                  <button
                    key={presetM}
                    type="button"
                    onClick={() => handleDesiredWidthChange(String(presetM))}
                    className="px-2 py-0.5 rounded border border-[#CBD5E1] dark:border-[#334155] bg-white dark:bg-[#0E1117] hover:border-[#0284C7] hover:text-[#0284C7] font-mono text-[11px] font-semibold text-[#334155] dark:text-[#CBD5E1] transition-colors"
                  >
                    {presetM} m
                  </button>
                ))}
              </div>
            </div>

            {/* 3. Multiplicadores directos si sale muy pequeño o muy grande */}
            <div className="space-y-2">
              <label className="block text-xs font-bold text-[#181B20] dark:text-[#F1F5F9]">
                3. O ajusta el factor de escala directamente:
              </label>
              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  { label: '÷100', val: multiplier / 100 },
                  { label: '÷10', val: multiplier / 10 },
                  { label: '1.0× (Normal)', val: 1.0 },
                  { label: '×10', val: multiplier * 10 },
                  { label: '×100', val: multiplier * 100 },
                  { label: '×1000', val: multiplier * 1000 },
                ].map((btn, bIdx) => (
                  <button
                    key={bIdx}
                    type="button"
                    onClick={() => handleMultiplierChange(btn.val)}
                    className="px-2.5 py-1 rounded border border-[#E2E6EC] dark:border-[#2A313D] bg-[#F8F9FB] dark:bg-[#161B22] hover:bg-[#F0F9FF] hover:border-[#0284C7] font-mono text-xs font-semibold text-[#181B20] dark:text-[#F1F5F9] transition-colors"
                  >
                    {btn.label}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2 pt-1">
                <span className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                  Multiplicador exacto:
                </span>
                <input
                  type="number"
                  step="0.1"
                  min="0.0001"
                  max="10000"
                  value={multiplier}
                  onChange={(e) => handleMultiplierChange(parseFloat(e.target.value) || 1)}
                  className="w-24 px-2 py-0.5 bg-white dark:bg-[#0E1117] border border-[#CBD5E1] dark:border-[#334155] rounded font-mono text-xs font-semibold text-[#181B20] dark:text-[#F1F5F9]"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-[#E2E6EC] dark:border-[#2A313D] bg-[#F8F9FB] dark:bg-[#1C212B] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 font-mono text-xs text-[#0369A1] dark:text-[#38BDF8]">
            <span className="font-bold">Resultado final:</span>
            <span>
              {currentCalculatedWidth.toFixed(2)} m ancho × {currentCalculatedDepth.toFixed(2)} m fondo
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 rounded-md border border-[#E2E6EC] dark:border-[#2A313D] text-xs font-medium text-[#475569] dark:text-[#CBD5E1] hover:bg-[#F1F5F9] dark:hover:bg-[#262E3B] transition-colors"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleApply}
              className="flex items-center gap-1.5 px-4 py-1.5 rounded-md bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-bold shadow-xs transition-colors"
            >
              <Check className="w-4 h-4" />
              <span>Aplicar Escala al Proyecto</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
