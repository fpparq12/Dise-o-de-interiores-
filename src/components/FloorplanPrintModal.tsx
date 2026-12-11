import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Download,
  FileText,
  Printer,
  Ruler,
  X,
} from 'lucide-react';
import {
  CADProjectDocument,
  FloorplanPrintConfig,
  PDFOrientation,
  PDFPaperSize,
  PDFScaleOption,
} from '../types/cad';
import {
  exportFloorplanPDF,
  generateBlueprintSVG,
  printBlueprintViaIframe,
} from '../engine/pdfFloorplan';

interface FloorplanPrintModalProps {
  isOpen: boolean;
  doc: CADProjectDocument;
  onAutoDimension: () => void;
  onClose: () => void;
}

const PAPER_LABELS: { id: PDFPaperSize; label: string }[] = [
  { id: 'A4', label: 'A4 (210×297mm)' },
  { id: 'A3', label: 'A3 (297×420mm)' },
  { id: 'LETTER', label: 'Carta (US Letter)' },
  { id: 'TABLOID', label: 'Tabloide (11×17")' },
];

const SCALE_OPTIONS: { id: PDFScaleOption; label: string }[] = [
  { id: 'auto', label: 'Auto' },
  { id: '1:10', label: '1:10' },
  { id: '1:20', label: '1:20' },
  { id: '1:25', label: '1:25' },
  { id: '1:50', label: '1:50' },
  { id: '1:75', label: '1:75' },
  { id: '1:100', label: '1:100' },
  { id: '1:125', label: '1:125' },
  { id: '1:200', label: '1:200' },
  { id: '1:250', label: '1:250' },
  { id: '1:500', label: '1:500' },
];

export const FloorplanPrintModal: React.FC<FloorplanPrintModalProps> = ({
  isOpen,
  doc,
  onAutoDimension,
  onClose,
}) => {
  const [config, setConfig] = useState<FloorplanPrintConfig>({
    paperSize: 'A3',
    orientation: 'landscape',
    scale: doc.modelSettings.workingScale ?? 'auto',
    planTitle: doc.name || 'Planta Arquitectónica',
    planSubtitle: 'Planta de Distribución Amueblada y Acotada',
    authorName: 'Arq. Franklin R. Peña',
    sheetCode: 'A-01',
    showDimensions: true,
    showFurniture: true,
    showRoomLabels: true,
    showGrid: true,
    showNorthArrow: true,
    showTitleBlock: true,
  });
  const [savedNotice, setSavedNotice] = useState(false);

  // Sync project title and active working scale whenever modal opens
  useEffect(() => {
    if (isOpen) {
      setConfig((prev) => ({
        ...prev,
        planTitle: doc.name || prev.planTitle,
        scale: doc.modelSettings.workingScale ?? prev.scale,
      }));
      setSavedNotice(false);
    }
  }, [isOpen, doc.name, doc.modelSettings.workingScale]);

  const { svg, stats } = useMemo(() => {
    if (!isOpen) {
      return {
        svg: '',
        stats: {
          paperWidthMm: 420,
          paperHeightMm: 297,
          computedScaleDenominator: 100,
          totalAreaM2: 0,
          fitsOnPaper: true,
        },
      };
    }
    return generateBlueprintSVG(doc, config);
  }, [isOpen, doc, config]);

  const svgDataUrl = useMemo(() => {
    if (!svg) return '';
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  }, [svg]);

  if (!isOpen) return null;

  const update = (patch: Partial<FloorplanPrintConfig>) =>
    setConfig((prev) => ({ ...prev, ...patch }));

  const handleSavePDF = () => {
    exportFloorplanPDF(doc, config);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2600);
  };

  const handlePrint = () => {
    printBlueprintViaIframe(
      svg,
      config.paperSize,
      config.orientation,
      `${config.planTitle} - ${config.sheetCode}`
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Exportar e Imprimir Plano en PDF"
    >
      <div className="w-full max-w-6xl h-[90vh] bg-white dark:bg-[#161B22] border border-[#E2E6EC] dark:border-[#2A313D] rounded-xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <header className="px-4 py-3 border-b border-[#E2E6EC] dark:border-[#2A313D] bg-[#F8F9FB] dark:bg-[#1C212B] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-md bg-[var(--ui-accent)] text-white flex items-center justify-center shrink-0">
              <FileText className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-[#181B20] dark:text-[#F1F5F9] truncate">
                Planos Arquitectónicos · Guardar e Imprimir PDF
              </h2>
              <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] truncate">
                Formato vectorial 1:{stats.computedScaleDenominator} · {config.paperSize}{' '}
                {config.orientation === 'landscape' ? 'Horizontal' : 'Vertical'} ·{' '}
                {doc.dimensions.length} cotas activas
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onAutoDimension}
              title="Generar cotas perimetrales e interiores automáticamente"
              className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-[#E2E6EC] dark:border-[#2A313D] bg-white dark:bg-[#0E1117] hover:border-[var(--ui-accent)] text-xs font-medium text-[#181B20] dark:text-[#F1F5F9] transition-colors"
            >
              <Ruler className="w-3.5 h-3.5 text-[var(--ui-icon-colored)]" />
              <span>Auto-acotar</span>
            </button>

            <button
              type="button"
              onClick={handlePrint}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#CBD5E1] dark:border-[#334155] bg-white dark:bg-[#0E1117] hover:bg-[#F1F5F9] dark:hover:bg-[#262E3B] text-xs font-semibold text-[#181B20] dark:text-[#F1F5F9] transition-colors"
            >
              <Printer className="w-3.5 h-3.5 text-[var(--ui-icon)]" />
              <span>Imprimir</span>
            </button>

            <button
              type="button"
              onClick={handleSavePDF}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-[var(--ui-accent)] hover:bg-[var(--ui-accent-hover)] text-white text-xs font-semibold shadow-xs transition-colors"
            >
              {savedNotice ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>PDF Guardado</span>
                </>
              ) : (
                <>
                  <Download className="w-3.5 h-3.5" />
                  <span>Guardar PDF</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-md text-[#64748B] hover:text-[#181B20] dark:text-[#94A3B8] dark:hover:text-white hover:bg-[#E2E6EC]/60 dark:hover:bg-[#262E3B]"
              aria-label="Cerrar"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Body */}
        <div className="flex-1 flex flex-col md:flex-row min-h-0 overflow-hidden">
          {/* Left Settings Column */}
          <aside className="w-full md:w-76 shrink-0 border-b md:border-b-0 md:border-r border-[#E2E6EC] dark:border-[#2A313D] bg-[#F8F9FB] dark:bg-[#1C212B] p-3.5 overflow-y-auto cad-scroll space-y-4">
            {/* Paper & Orientation */}
            <div className="space-y-2">
              <label className="block text-[11px] font-semibold text-[#475569] dark:text-[#CBD5E1]">
                Tamaño de papel
                <select
                  value={config.paperSize}
                  onChange={(e) => update({ paperSize: e.target.value as PDFPaperSize })}
                  className="mt-1 w-full px-2.5 py-1.5 rounded-md bg-white dark:bg-[#0E1117] border border-[#E2E6EC] dark:border-[#2A313D] text-xs text-[#181B20] dark:text-[#F1F5F9] outline-none focus:border-[var(--ui-accent)]"
                >
                  {PAPER_LABELS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </label>

              <div>
                <span className="block text-[11px] font-semibold text-[#475569] dark:text-[#CBD5E1] mb-1">
                  Orientación
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  {(
                    [
                      { id: 'landscape', label: 'Horizontal' },
                      { id: 'portrait', label: 'Vertical' },
                    ] as { id: PDFOrientation; label: string }[]
                  ).map((o) => (
                    <button
                      key={o.id}
                      type="button"
                      onClick={() => update({ orientation: o.id })}
                      className={`py-1.5 rounded-md text-xs font-medium border transition-colors ${
                        config.orientation === o.id
                          ? 'bg-[var(--ui-accent-soft)] border-[var(--ui-accent)] text-[var(--ui-accent-text)]'
                          : 'bg-white dark:bg-[#0E1117] border-[#E2E6EC] dark:border-[#2A313D] text-[#475569] dark:text-[#CBD5E1]'
                      }`}
                    >
                      {o.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="block text-[11px] font-semibold text-[#475569] dark:text-[#CBD5E1] mb-1">
                  Escala del plano
                </span>
                <div className="grid grid-cols-3 gap-1">
                  {SCALE_OPTIONS.map((sc) => (
                    <button
                      key={sc.id}
                      type="button"
                      onClick={() => update({ scale: sc.id })}
                      className={`py-1 rounded font-mono text-[11px] font-semibold border transition-colors ${
                        config.scale === sc.id
                          ? 'bg-[var(--ui-accent-soft)] border-[var(--ui-accent)] text-[var(--ui-accent-text)]'
                          : 'bg-white dark:bg-[#0E1117] border-[#E2E6EC] dark:border-[#2A313D] text-[#475569] dark:text-[#CBD5E1]'
                      }`}
                    >
                      {sc.label}
                    </button>
                  ))}
                </div>
              </div>

              {!stats.fitsOnPaper && (
                <div className="flex items-start gap-1.5 p-2 rounded-md bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-[11px] text-amber-800 dark:text-amber-200">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>
                    El dibujo excede el área útil a escala {config.scale}. Usa papel A3 o escala Auto.
                  </span>
                </div>
              )}
            </div>

            {/* Cajetín / Title Block Inputs */}
            <div className="space-y-2 pt-3 border-t border-[#E2E6EC] dark:border-[#2A313D]">
              <h3 className="text-[11px] font-bold text-[#181B20] dark:text-[#F1F5F9]">
                Cajetín Técnico (Pie de Plano)
              </h3>
              <label className="block text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                Título del proyecto
                <input
                  type="text"
                  value={config.planTitle}
                  onChange={(e) => update({ planTitle: e.target.value })}
                  className="mt-0.5 w-full px-2 py-1 rounded bg-white dark:bg-[#0E1117] border border-[#E2E6EC] dark:border-[#2A313D] text-xs text-[#181B20] dark:text-[#F1F5F9] outline-none focus:border-[var(--ui-accent)]"
                />
              </label>
              <label className="block text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                Subtítulo / Descripción
                <input
                  type="text"
                  value={config.planSubtitle}
                  onChange={(e) => update({ planSubtitle: e.target.value })}
                  className="mt-0.5 w-full px-2 py-1 rounded bg-white dark:bg-[#0E1117] border border-[#E2E6EC] dark:border-[#2A313D] text-xs text-[#181B20] dark:text-[#F1F5F9] outline-none focus:border-[var(--ui-accent)]"
                />
              </label>
              <div className="grid grid-cols-3 gap-2">
                <label className="col-span-2 block text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                  Arquitecto / Autor
                  <input
                    type="text"
                    value={config.authorName}
                    onChange={(e) => update({ authorName: e.target.value })}
                    className="mt-0.5 w-full px-2 py-1 rounded bg-white dark:bg-[#0E1117] border border-[#E2E6EC] dark:border-[#2A313D] text-xs text-[#181B20] dark:text-[#F1F5F9] outline-none focus:border-[var(--ui-accent)]"
                  />
                </label>
                <label className="block text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                  Lámina
                  <input
                    type="text"
                    value={config.sheetCode}
                    onChange={(e) => update({ sheetCode: e.target.value })}
                    className="mt-0.5 w-full px-2 py-1 rounded bg-white dark:bg-[#0E1117] border border-[#E2E6EC] dark:border-[#2A313D] font-mono text-xs text-[#181B20] dark:text-[#F1F5F9] outline-none focus:border-[var(--ui-accent)]"
                  />
                </label>
              </div>
            </div>

            {/* Layer Toggles */}
            <div className="space-y-1.5 pt-3 border-t border-[#E2E6EC] dark:border-[#2A313D]">
              <h3 className="text-[11px] font-bold text-[#181B20] dark:text-[#F1F5F9] mb-1">
                Elementos visibles en plano
              </h3>
              {(
                [
                  { key: 'showDimensions', label: 'Cotas dimensionadas' },
                  { key: 'showFurniture', label: 'Mobiliario y equipamiento' },
                  { key: 'showRoomLabels', label: 'Nombres y áreas (m²)' },
                  { key: 'showGrid', label: 'Retícula métrica (1m)' },
                  { key: 'showNorthArrow', label: 'Norte y escala gráfica' },
                  { key: 'showTitleBlock', label: 'Cajetín técnico inferior' },
                ] as { key: keyof FloorplanPrintConfig; label: string }[]
              ).map((item) => (
                <label
                  key={item.key}
                  className="flex items-center justify-between gap-2 text-xs text-[#334155] dark:text-[#CBD5E1] cursor-pointer py-0.5"
                >
                  <span>{item.label}</span>
                  <input
                    type="checkbox"
                    checked={Boolean(config[item.key])}
                    onChange={(e) => update({ [item.key]: e.target.checked })}
                    className="accent-[var(--ui-accent)]"
                  />
                </label>
              ))}
            </div>
          </aside>

          {/* Right Live Blueprint Sheet Preview */}
          <div className="flex-1 bg-[#E5E9F0] dark:bg-[#0B0E14] p-4 sm:p-6 flex items-center justify-center overflow-auto">
            <div className="bg-white rounded-sm shadow-2xl border border-[#CBD5E1] max-w-full max-h-full flex items-center justify-center p-2">
              {svgDataUrl && (
                <img
                  src={svgDataUrl}
                  alt="Vista previa del plano arquitectónico"
                  className="max-w-full max-h-[74vh] object-contain select-none"
                />
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
