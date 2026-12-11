import React, { useEffect, useMemo, useState } from 'react';
import { Check, Download, Layers, Printer, X } from 'lucide-react';
import { CADProjectDocument, PDFOrientation, PDFPaperSize } from '../types/cad';
import {
  ARCHITECTURAL_DETAIL_PRESETS,
  ArchitecturalDetailPresetId,
  exportArchitecturalDetailPDF,
  generateArchitecturalDetailSVG,
  printDetailViaIframe,
} from '../engine/detailGenerator';

interface ArchitecturalDetailModalProps {
  isOpen: boolean;
  doc: CADProjectDocument;
  onClose: () => void;
}

const PAPER_LABELS: { id: PDFPaperSize; label: string }[] = [
  { id: 'A4', label: 'A4 (210×297mm)' },
  { id: 'A3', label: 'A3 (297×420mm)' },
  { id: 'LETTER', label: 'Carta (US Letter)' },
  { id: 'TABLOID', label: 'Tabloide (11×17")' },
];

export const ArchitecturalDetailModal: React.FC<ArchitecturalDetailModalProps> = ({
  isOpen,
  doc,
  onClose,
}) => {
  const [selectedPresetId, setSelectedPresetId] = useState<ArchitecturalDetailPresetId>(
    'foundation_wall'
  );
  const [paperSize, setPaperSize] = useState<PDFPaperSize>('A4');
  const [orientation, setOrientation] = useState<PDFOrientation>('landscape');
  const [author, setAuthor] = useState('Arq. Franklin R. Peña');
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setSavedNotice(false);
    }
  }, [isOpen]);

  const svg = useMemo(() => {
    if (!isOpen) return '';
    return generateArchitecturalDetailSVG(
      selectedPresetId,
      paperSize,
      orientation,
      doc.name || 'Proyecto Arquitectónico',
      author
    );
  }, [isOpen, selectedPresetId, paperSize, orientation, doc.name, author]);

  const svgDataUrl = useMemo(() => {
    if (!svg) return '';
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  }, [svg]);

  if (!isOpen) return null;

  const handleSavePDF = () => {
    exportArchitecturalDetailPDF(
      selectedPresetId,
      paperSize,
      orientation,
      doc.name || 'Proyecto Arquitectónico',
      author
    );
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2600);
  };

  const handlePrint = () => {
    printDetailViaIframe(
      selectedPresetId,
      paperSize,
      orientation,
      doc.name || 'Proyecto Arquitectónico',
      author
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Generador de Detalles Constructivos 1:20"
    >
      <div className="w-full max-w-5xl h-[88vh] bg-white dark:bg-[#161B22] border border-[#E2E6EC] dark:border-[#2A313D] rounded-xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <header className="px-4 py-3 border-b border-[#E2E6EC] dark:border-[#2A313D] bg-[#F8F9FB] dark:bg-[#1C212B] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-md bg-[var(--ui-accent)] text-white flex items-center justify-center shrink-0">
              <Layers className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-[#181B20] dark:text-[#F1F5F9] truncate">
                Generador de Detalles Constructivos (Escala 1:20 / 1:10)
              </h2>
              <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] truncate">
                Planos constructivos con materialidades, rayados técnicos, niveles y notas en PDF
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handlePrint}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#CBD5E1] dark:border-[#334155] bg-white dark:bg-[#0E1117] hover:bg-[#F1F5F9] dark:hover:bg-[#262E3B] text-xs font-semibold text-[#181B20] dark:text-[#F1F5F9] transition-colors"
            >
              <Printer className="w-3.5 h-3.5 text-[var(--ui-icon)]" />
              <span>Imprimir Detalle</span>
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
                  <span>Guardar Detalle PDF</span>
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
          {/* Left Preset Picker & Settings */}
          <aside className="w-full md:w-80 shrink-0 border-b md:border-b-0 md:border-r border-[#E2E6EC] dark:border-[#2A313D] bg-[#F8F9FB] dark:bg-[#1C212B] p-3.5 overflow-y-auto cad-scroll space-y-4">
            <div>
              <h3 className="text-[11px] font-bold text-[#475569] dark:text-[#CBD5E1] mb-2 uppercase tracking-wide">
                Seleccionar Detalle Constructivo
              </h3>
              <div className="space-y-1.5">
                {ARCHITECTURAL_DETAIL_PRESETS.map((p) => {
                  const active = selectedPresetId === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setSelectedPresetId(p.id)}
                      className={`w-full text-left p-2.5 rounded-md border transition-colors ${
                        active
                          ? 'bg-[var(--ui-accent-soft)] border-[var(--ui-accent)] text-[var(--ui-accent-text)]'
                          : 'bg-white dark:bg-[#0E1117] border-[#E2E6EC] dark:border-[#2A313D] text-[#181B20] dark:text-[#F1F5F9] hover:border-[#94A3B8]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold leading-tight">{p.name}</span>
                        <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-black/5 dark:bg-white/10 shrink-0">
                          {p.scaleText}
                        </span>
                      </div>
                      <p className="text-[10px] text-[#64748B] dark:text-[#94A3B8] mt-1 leading-snug">
                        {p.subtitle}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2 pt-3 border-t border-[#E2E6EC] dark:border-[#2A313D]">
              <label className="block text-[11px] font-semibold text-[#475569] dark:text-[#CBD5E1]">
                Formato de Papel
                <select
                  value={paperSize}
                  onChange={(e) => setPaperSize(e.target.value as PDFPaperSize)}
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
                      onClick={() => setOrientation(o.id)}
                      className={`py-1.5 rounded-md text-xs font-medium border transition-colors ${
                        orientation === o.id
                          ? 'bg-[var(--ui-accent-soft)] border-[var(--ui-accent)] text-[var(--ui-accent-text)]'
                          : 'bg-white dark:bg-[#0E1117] border-[#E2E6EC] dark:border-[#2A313D] text-[#475569] dark:text-[#CBD5E1]'
                      }`}
                    >
                      {o.label}
                    </button>
                  ))}
                </div>
              </div>

              <label className="block text-[11px] font-semibold text-[#475569] dark:text-[#CBD5E1] pt-1">
                Autor en Cajetín
                <input
                  type="text"
                  value={author}
                  onChange={(e) => setAuthor(e.target.value)}
                  className="mt-1 w-full px-2.5 py-1.5 rounded-md bg-white dark:bg-[#0E1117] border border-[#E2E6EC] dark:border-[#2A313D] text-xs text-[#181B20] dark:text-[#F1F5F9] outline-none focus:border-[var(--ui-accent)]"
                />
              </label>
            </div>
          </aside>

          {/* Right Live Preview */}
          <div className="flex-1 bg-[#E5E9F0] dark:bg-[#0B0E14] p-4 sm:p-6 flex items-center justify-center overflow-auto">
            <div className="bg-white rounded-sm shadow-2xl border border-[#CBD5E1] max-w-full max-h-full flex items-center justify-center p-2">
              {svgDataUrl && (
                <img
                  src={svgDataUrl}
                  alt="Vista previa del detalle constructivo"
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
