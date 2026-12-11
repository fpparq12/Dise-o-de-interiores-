import { jsPDF } from 'jspdf';
import { CADProjectDocument, PDFPaperSize } from '../types/cad';
import { printBlueprintViaIframe } from './pdfFloorplan';

export type ArchitecturalDetailPresetId =
  | 'foundation_wall'
  | 'window_jamb'
  | 'roof_parapet'
  | 'stair_connection';

export interface DetailPresetMeta {
  id: ArchitecturalDetailPresetId;
  name: string;
  subtitle: string;
  scaleText: string;
  code: string;
}

export const ARCHITECTURAL_DETAIL_PRESETS: DetailPresetMeta[] = [
  {
    id: 'foundation_wall',
    name: 'Detalle Constructivo: Cimentación y Muro',
    subtitle: 'Zapata corrida de hormigón armado, impermeabilización y solera',
    scaleText: '1:20',
    code: 'DET-01',
  },
  {
    id: 'window_jamb',
    name: 'Detalle Constructivo: Dintel y Antepecho de Ventana',
    subtitle: 'Sección vertical por carpintería exterior, vierteaguas y aislamiento',
    scaleText: '1:10',
    code: 'DET-02',
  },
  {
    id: 'roof_parapet',
    name: 'Detalle Constructivo: Peto de Cubierta Plana',
    subtitle: 'Encuentro cubierta-peto, aislamiento térmico y babero de plomo',
    scaleText: '1:20',
    code: 'DET-03',
  },
  {
    id: 'stair_connection',
    name: 'Detalle Constructivo: Arranque de Escalera',
    subtitle: 'Losas de hormigón armado, anclaje y acabado de peldaños',
    scaleText: '1:20',
    code: 'DET-04',
  },
];

const PAPER_DIMS_MM: Record<PDFPaperSize, [number, number]> = {
  A4: [210, 297],
  A3: [297, 420],
  LETTER: [215.9, 279.4],
  TABLOID: [279.4, 431.8],
};

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

interface DetailDrawBackend {
  line: (x: number, y: number, x2: number, y2: number, stroke: string, lw: number, dash?: [number, number]) => void;
  rect: (x: number, y: number, w: number, h: number, fill: string | null, stroke: string | null, lw?: number) => void;
  polygon: (pts: [number, number][], fill: string | null, stroke: string | null, lw?: number) => void;
  circle: (cx: number, cy: number, r: number, fill: string | null, stroke: string | null, lw?: number) => void;
  text: (x: number, y: number, txt: string, opts: { sizePt: number; color: string; bold?: boolean; align?: 'left' | 'center' | 'right'; mono?: boolean }) => void;
  hatchConcrete: (x: number, y: number, w: number, h: number) => void;
  hatchBrick: (x: number, y: number, w: number, h: number) => void;
  hatchInsulation: (x: number, y: number, w: number, h: number) => void;
  levelMark: (x: number, y: number, levelStr: string) => void;
  callout: (x1: number, y1: number, x2: number, y2: number, text: string) => void;
}

function renderDetailCanvas(
  presetId: ArchitecturalDetailPresetId,
  paperW: number,
  paperH: number,
  be: DetailDrawBackend,
  projectName: string,
  author: string
) {
  const margin = 12;
  const titleH = 26;
  const frameW = paperW - margin * 2;
  const frameH = paperH - margin * 2;

  // Outer border
  be.rect(margin, margin, frameW, frameH, '#FFFFFF', '#0F172A', 0.5);
  be.rect(margin + 1.2, margin + 1.2, frameW - 2.4, frameH - 2.4, null, '#334155', 0.18);

  const meta = ARCHITECTURAL_DETAIL_PRESETS.find((p) => p.id === presetId) || ARCHITECTURAL_DETAIL_PRESETS[0];

  // Drawing viewport box
  const drawX = margin + 12;
  const drawY = margin + 10;
  const drawW = frameW - 24;
  const drawH = frameH - titleH - 18;

  // Center coordinate inside viewport
  const cx = drawX + drawW * 0.5;
  const cy = drawY + drawH * 0.55;

  // Render specific construction detail
  if (presetId === 'foundation_wall') {
    // 1. Foundation Footing (Zapata corrida)
    be.hatchConcrete(cx - 35, cy + 20, 70, 25);
    be.rect(cx - 35, cy + 20, 70, 25, null, '#0F172A', 0.35);

    // 2. Foundation Wall Stem (Muro de sótano H.A.)
    be.hatchConcrete(cx - 18, cy - 30, 36, 50);
    be.rect(cx - 18, cy - 30, 36, 50, null, '#0F172A', 0.35);

    // 3. Floor Slab & Sub-base (Solera + grava)
    be.rect(cx + 18, cy - 10, 45, 12, '#F1F5F9', '#0F172A', 0.28);
    be.rect(cx + 18, cy + 2, 45, 12, null, '#64748B', 0.25); // Grava base

    // 4. Waterproofing membrane (Lámina impermeable bituminosa)
    be.line(cx - 18.5, cy - 30, cx - 18.5, cy + 45, '#DC2626', 0.6);

    // 5. Drainage pipe + gravel fill
    be.circle(cx - 45, cy + 35, 6, '#E2E8F0', '#0F172A', 0.25);
    be.hatchInsulation(cx - 52, cy + 22, 16, 23);

    // Callouts & levels
    be.levelMark(cx - 38, cy + 45, '±0.00 N.P.T.');
    be.levelMark(cx - 38, cy + 20, '-0.45 N.S.');
    be.levelMark(cx - 38, cy - 5, '-1.20 N.F.');

    be.callout(cx - 18, cy - 20, cx - 55, cy - 25, 'Muro de contención H.A. e=18cm');
    be.callout(cx + 18, cy - 4, cx + 60, cy - 8, 'Solera de hormigón 15cm + aislante');
    be.callout(cx - 35, cy + 32, cx - 65, cy + 18, 'Zapata corrida 70x25cm');
    be.callout(cx - 18.5, cy + 8, cx - 58, cy + 8, 'Lámina impermeabilizante + Dren');
  } else if (presetId === 'window_jamb') {
    // 1. Concrete Lintel (Dintel superior)
    be.hatchConcrete(cx - 30, cy - 45, 60, 18);
    be.rect(cx - 30, cy - 45, 60, 18, null, '#0F172A', 0.35);

    // 2. Brick masonry wall above & below
    be.hatchBrick(cx - 30, cy - 75, 60, 30);
    be.rect(cx - 30, cy - 75, 60, 30, null, '#0F172A', 0.3);

    be.hatchBrick(cx - 30, cy + 15, 60, 35);
    be.rect(cx - 30, cy + 15, 60, 35, null, '#0F172A', 0.3);

    // 3. Window frame & double glazing (Carpintería aluminio + vidrio doble)
    be.rect(cx - 16, cy - 27, 32, 42, '#E0F2FE', '#0F172A', 0.3);
    be.rect(cx - 12, cy - 23, 24, 34, '#BAE6FD', '#0284C7', 0.25);
    be.line(cx, cy - 23, cx, cy + 11, '#0284C7', 0.35);

    // 4. Sill (Vierteaguas exterior)
    be.polygon(
      [
        [cx - 18, cy + 15],
        [cx + 22, cy + 15],
        [cx + 24, cy + 19],
        [cx - 20, cy + 19],
      ],
      '#CBD5E1',
      '#0F172A',
      0.28
    );

    be.levelMark(cx - 35, cy + 15, '+0.90 N.V.');
    be.levelMark(cx - 35, cy - 27, '+2.10 Dintel');

    be.callout(cx, cy - 45, cx + 45, cy - 45, 'Dintel de hormigón armado');
    be.callout(cx + 12, cy - 10, cx + 50, cy - 10, 'Carpintería de aluminio RPT + Climalit');
    be.callout(cx + 15, cy + 17, cx + 55, cy + 22, 'Vierteaguas de piedra con pendiente');
    be.callout(cx - 30, cy + 25, cx - 60, cy + 30, 'Antepecho fábrica de ladrillo');
  } else if (presetId === 'roof_parapet') {
    // 1. Roof slab (Losas de cubierta)
    be.hatchConcrete(cx - 40, cy + 15, 80, 16);
    be.rect(cx - 40, cy + 15, 80, 16, null, '#0F172A', 0.35);

    // 2. Parapet wall (Peto perimetral)
    be.hatchBrick(cx + 15, cy - 25, 25, 40);
    be.rect(cx + 15, cy - 25, 25, 40, null, '#0F172A', 0.3);

    // 3. Thermal insulation + waterproofing layers on roof
    be.hatchInsulation(cx - 38, cy - 1, 55, 16);
    be.rect(cx - 38, cy - 6, 55, 5, '#F8FAFC', '#DC2626', 0.3); // Impermeabilización

    // 4. Coping stone (Albardilla superior)
    be.polygon(
      [
        [cx + 12, cy - 25],
        [cx + 43, cy - 25],
        [cx + 41, cy - 30],
        [cx + 14, cy - 30],
      ],
      '#E2E8F0',
      '#0F172A',
      0.3
    );

    be.levelMark(cx - 45, cy + 15, '+3.20 N.C.');
    be.levelMark(cx - 45, cy - 30, '+4.10 Peto');

    be.callout(cx + 28, cy - 28, cx + 58, cy - 32, 'Albardilla de coronación');
    be.callout(cx - 10, cy - 4, cx - 55, cy - 10, 'Aislamiento térmico + Pendiente XPS');
    be.callout(cx - 38, cy - 6, cx - 55, cy - 2, 'Lámina impermeabilizante EPDM');
    be.callout(cx - 40, cy + 23, cx - 60, cy + 23, 'Forjado de cubierta aligerado');
  } else {
    // stair_connection
    be.hatchConcrete(cx - 35, cy - 20, 70, 50);
    be.rect(cx - 35, cy - 20, 70, 50, null, '#0F172A', 0.35);

    // Stair steps
    for (let i = 0; i < 4; i++) {
      const sx = cx - 25 + i * 14;
      const sy = cy - 20 - i * 10;
      be.rect(sx, sy, 14, 10, '#FFFFFF', '#0F172A', 0.25);
    }

    be.levelMark(cx - 38, cy + 30, '±0.00 Arranque');
    be.levelMark(cx + 25, cy - 60, '+0.70 Meseta');

    be.callout(cx, cy, cx + 45, cy - 15, 'Losa de escalera H.A. e=16cm');
    be.callout(cx - 15, cy - 20, cx - 50, cy - 25, 'Arranque sobre zapata de fundación');
  }

  // Title block inside frame at bottom
  const tbY = margin + frameH - titleH;
  be.rect(margin + 1.2, tbY, frameW - 2.4, titleH, '#F8FAFC', '#0F172A', 0.35);
  be.line(margin + 1.2, tbY + titleH * 0.5, margin + frameW - 1.2, tbY + titleH * 0.5, '#CBD5E1', 0.2);

  const c1 = frameW * 0.45;
  const c2 = frameW * 0.72;
  be.line(margin + c1, tbY, margin + c1, tbY + titleH, '#0F172A', 0.25);
  be.line(margin + c2, tbY, margin + c2, tbY + titleH, '#0F172A', 0.25);

  be.text(margin + 4, tbY + 5.5, 'DETALLE CONSTRUCTIVO ARQUITECTÓNICO', { sizePt: 5.5, color: '#64748B', bold: true });
  be.text(margin + 4, tbY + 14, meta.name, { sizePt: 9.5, color: '#0F172A', bold: true });
  be.text(margin + 4, tbY + 21, meta.subtitle, { sizePt: 6.5, color: '#334155' });

  be.text(margin + c1 + 4, tbY + 6, 'PROYECTO', { sizePt: 5, color: '#64748B', bold: true });
  be.text(margin + c1 + 4, tbY + 14, projectName, { sizePt: 8, color: '#0F172A', bold: true });
  be.text(margin + c1 + 4, tbY + 21, `Autor: ${author}`, { sizePt: 6.5, color: '#475569' });

  be.text(margin + c2 + 4, tbY + 6, 'ESCALA', { sizePt: 5, color: '#64748B', bold: true });
  be.text(margin + c2 + 4, tbY + 14, meta.scaleText, { sizePt: 9, color: '#0F172A', bold: true, mono: true });
  be.text(margin + c2 + 4, tbY + 21, `Lámina: ${meta.code}`, { sizePt: 6.5, color: '#2563EB', bold: true, mono: true });
}

export function generateArchitecturalDetailSVG(
  presetId: ArchitecturalDetailPresetId,
  paperSize: PDFPaperSize,
  orientation: 'landscape' | 'portrait',
  projectName: string,
  author: string
): string {
  const [baseW, baseH] = PAPER_DIMS_MM[paperSize];
  const paperW = orientation === 'landscape' ? Math.max(baseW, baseH) : Math.min(baseW, baseH);
  const paperH = orientation === 'landscape' ? Math.min(baseW, baseH) : Math.max(baseW, baseH);

  const elements: string[] = [];

  const be: DetailDrawBackend = {
    line: (x, y, x2, y2, stroke, lw, dash) => {
      const dashStr = dash ? ` stroke-dasharray="${dash[0]} ${dash[1]}"` : '';
      elements.push(
        `<line x1="${x.toFixed(2)}" y1="${y.toFixed(2)}" x2="${x2.toFixed(2)}" y2="${y2.toFixed(
          2
        )}" stroke="${stroke}" stroke-width="${lw}" stroke-linecap="round"${dashStr} />`
      );
    },
    rect: (x, y, w, h, fill, stroke, lw = 0.25) => {
      elements.push(
        `<rect x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${w.toFixed(2)}" height="${h.toFixed(
          2
        )}" fill="${fill ?? 'none'}" stroke="${stroke ?? 'none'}" stroke-width="${lw}" />`
      );
    },
    polygon: (pts, fill, stroke, lw = 0.25) => {
      if (pts.length < 3) return;
      const ptsStr = pts.map(([px, py]) => `${px.toFixed(2)},${py.toFixed(2)}`).join(' ');
      elements.push(
        `<polygon points="${ptsStr}" fill="${fill ?? 'none'}" stroke="${stroke ?? 'none'}" stroke-width="${lw}" />`
      );
    },
    circle: (cx, cy, r, fill, stroke, lw = 0.25) => {
      elements.push(
        `<circle cx="${cx.toFixed(2)}" cy="${cy.toFixed(2)}" r="${r.toFixed(
          2
        )}" fill="${fill ?? 'none'}" stroke="${stroke ?? 'none'}" stroke-width="${lw}" />`
      );
    },
    text: (x, y, txt, opts) => {
      const anchor = opts.align === 'center' ? 'middle' : opts.align === 'right' ? 'end' : 'start';
      const fontSizeMm = opts.sizePt * 0.3528;
      const fontFam = opts.mono
        ? 'ui-monospace, monospace'
        : 'system-ui, -apple-system, sans-serif';
      const weight = opts.bold ? '700' : '500';
      elements.push(
        `<text x="${x.toFixed(2)}" y="${y.toFixed(2)}" fill="${
          opts.color
        }" font-family="${fontFam}" font-size="${fontSizeMm.toFixed(
          2
        )}" font-weight="${weight}" text-anchor="${anchor}" dominant-baseline="central">${escapeXml(
          txt
        )}</text>`
      );
    },
    hatchConcrete: (x, y, w, h) => {
      elements.push(
        `<rect x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${w.toFixed(2)}" height="${h.toFixed(
          2
        )}" fill="#E2E8F0" />`
      );
      // Add concrete dots pattern
      for (let px = x + 3; px < x + w - 2; px += 7) {
        for (let py = y + 3; py < y + h - 2; py += 7) {
          elements.push(`<circle cx="${px}" cy="${py}" r="0.6" fill="#475569" />`);
          elements.push(`<circle cx="${px + 2.5}" cy="${py + 3}" r="0.4" fill="#64748B" />`);
        }
      }
    },
    hatchBrick: (x, y, w, h) => {
      elements.push(
        `<rect x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${w.toFixed(2)}" height="${h.toFixed(
          2
        )}" fill="#FEE2E2" stroke="#991B1B" stroke-width="0.3" />`
      );
      for (let py = y + 4; py < y + h; py += 4) {
        elements.push(
          `<line x1="${x.toFixed(2)}" y1="${py.toFixed(2)}" x2="${(x + w).toFixed(2)}" y2="${py.toFixed(
            2
          )}" stroke="#991B1B" stroke-width="0.2" />`
        );
      }
    },
    hatchInsulation: (x, y, w, h) => {
      elements.push(
        `<rect x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${w.toFixed(2)}" height="${h.toFixed(
          2
        )}" fill="#FEF3C7" stroke="#D97706" stroke-width="0.25" stroke-dasharray="1.5 1.5" />`
      );
    },
    levelMark: (x, y, str) => {
      elements.push(
        `<polygon points="${x.toFixed(2)},${y.toFixed(2)} ${(x + 5).toFixed(2)},${(
          y - 3
        ).toFixed(2)} ${(x + 5).toFixed(2)},${(y + 3).toFixed(2)}" fill="#0F172A" />`
      );
      elements.push(
        `<line x1="${x.toFixed(2)}" y1="${y.toFixed(2)}" x2="${(x + 18).toFixed(2)}" y2="${y.toFixed(
          2
        )}" stroke="#0F172A" stroke-width="0.3" />`
      );
      elements.push(
        `<text x="${(x + 20).toFixed(2)}" y="${(y - 0.5).toFixed(2)}" fill="#0F172A" font-family="monospace" font-size="2.6" font-weight="700">${escapeXml(
          str
        )}</text>`
      );
    },
    callout: (x1, y1, x2, y2, txt) => {
      elements.push(
        `<polyline points="${x1.toFixed(2)},${y1.toFixed(2)} ${x2.toFixed(2)},${y2.toFixed(
          2
        )} ${(x2 + (x2 > x1 ? 16 : -16)).toFixed(2)},${y2.toFixed(2)}" fill="none" stroke="#2563EB" stroke-width="0.3" />`
      );
      elements.push(
        `<circle cx="${x1.toFixed(2)}" cy="${y1.toFixed(2)}" r="0.9" fill="#2563EB" />`
      );
      elements.push(
        `<text x="${(x2 + (x2 > x1 ? 19 : -19)).toFixed(2)}" y="${(y2 - 0.5).toFixed(
          2
        )}" fill="#1E293B" font-family="system-ui" font-size="2.7" font-weight="600" text-anchor="${x2 > x1 ? 'start' : 'end'}">${escapeXml(
          txt
        )}</text>`
      );
    },
  };

  renderDetailCanvas(presetId, paperW, paperH, be, projectName, author);

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${paperW} ${paperH}" width="${paperW}mm" height="${paperH}mm">
  <rect x="0" y="0" width="${paperW}" height="${paperH}" fill="#FFFFFF" />
  ${elements.join('\n  ')}
</svg>`;
}

export function exportArchitecturalDetailPDF(
  presetId: ArchitecturalDetailPresetId,
  paperSize: PDFPaperSize,
  orientation: 'landscape' | 'portrait',
  projectName: string,
  author: string
) {
  const [baseW, baseH] = PAPER_DIMS_MM[paperSize];
  const paperW = orientation === 'landscape' ? Math.max(baseW, baseH) : Math.min(baseW, baseH);
  const paperH = orientation === 'landscape' ? Math.min(baseW, baseH) : Math.max(baseW, baseH);

  const pdf = new jsPDF({
    orientation,
    unit: 'mm',
    format: [paperW, paperH],
  });

  pdf.setFillColor('#FFFFFF');
  pdf.rect(0, 0, paperW, paperH, 'F');

  const be: DetailDrawBackend = {
    line: (x, y, x2, y2, stroke, lw, dash) => {
      pdf.setDrawColor(stroke);
      pdf.setLineWidth(lw);
      if (dash) pdf.setLineDashPattern(dash, 0);
      pdf.line(x, y, x2, y2);
      if (dash) pdf.setLineDashPattern([], 0);
    },
    rect: (x, y, w, h, fill, stroke, lw = 0.25) => {
      if (fill) pdf.setFillColor(fill);
      if (stroke) {
        pdf.setDrawColor(stroke);
        pdf.setLineWidth(lw);
      }
      const style = fill && stroke ? 'FD' : fill ? 'F' : stroke ? 'D' : 'S';
      pdf.rect(x, y, w, h, style);
    },
    polygon: (pts, fill, stroke, lw = 0.25) => {
      if (pts.length < 3) return;
      if (fill) pdf.setFillColor(fill);
      if (stroke) {
        pdf.setDrawColor(stroke);
        pdf.setLineWidth(lw);
      }
      const style = fill && stroke ? 'FD' : fill ? 'F' : 'D';
      const rel: [number, number][] = [];
      for (let i = 1; i < pts.length; i++) {
        rel.push([pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]]);
      }
      pdf.lines(rel, pts[0][0], pts[0][1], [1, 1], style, true);
    },
    circle: (cx, cy, r, fill, stroke, lw = 0.25) => {
      if (fill) pdf.setFillColor(fill);
      if (stroke) {
        pdf.setDrawColor(stroke);
        pdf.setLineWidth(lw);
      }
      const style = fill && stroke ? 'FD' : fill ? 'F' : 'D';
      pdf.circle(cx, cy, r, style);
    },
    text: (x, y, txt, opts) => {
      pdf.setFont(opts.mono ? 'courier' : 'helvetica', opts.bold ? 'bold' : 'normal');
      pdf.setFontSize(opts.sizePt);
      pdf.setTextColor(opts.color);
      pdf.text(txt, x, y, { align: opts.align ?? 'left', baseline: 'middle' });
    },
    hatchConcrete: (x, y, w, h) => {
      pdf.setFillColor('#E2E8F0');
      pdf.rect(x, y, w, h, 'F');
      pdf.setFillColor('#475569');
      for (let px = x + 3; px < x + w - 2; px += 7) {
        for (let py = y + 3; py < y + h - 2; py += 7) {
          pdf.circle(px, py, 0.4, 'F');
        }
      }
    },
    hatchBrick: (x, y, w, h) => {
      pdf.setFillColor('#FEE2E2');
      pdf.setDrawColor('#991B1B');
      pdf.setLineWidth(0.3);
      pdf.rect(x, y, w, h, 'FD');
      for (let py = y + 4; py < y + h; py += 4) {
        pdf.line(x, py, x + w, py);
      }
    },
    hatchInsulation: (x, y, w, h) => {
      pdf.setFillColor('#FEF3C7');
      pdf.setDrawColor('#D97706');
      pdf.setLineWidth(0.25);
      pdf.setLineDashPattern([1.5, 1.5], 0);
      pdf.rect(x, y, w, h, 'FD');
      pdf.setLineDashPattern([], 0);
    },
    levelMark: (x, y, str) => {
      pdf.setFillColor('#0F172A');
      pdf.triangle(x, y, x + 5, y - 3, x + 5, y + 3, 'F');
      pdf.setDrawColor('#0F172A');
      pdf.setLineWidth(0.3);
      pdf.line(x, y, x + 18, y);
      pdf.setFont('courier', 'bold');
      pdf.setFontSize(7);
      pdf.setTextColor('#0F172A');
      pdf.text(str, x + 20, y);
    },
    callout: (x1, y1, x2, y2, txt) => {
      pdf.setDrawColor('#2563EB');
      pdf.setLineWidth(0.3);
      const xMid = x2 + (x2 > x1 ? 16 : -16);
      pdf.line(x1, y1, x2, y2);
      pdf.line(x2, y2, xMid, y2);
      pdf.setFillColor('#2563EB');
      pdf.circle(x1, y1, 0.8, 'F');
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(7.5);
      pdf.setTextColor('#1E293B');
      pdf.text(txt, x2 > x1 ? xMid + 1 : xMid - 1, y2 - 0.8, { align: x2 > x1 ? 'left' : 'right' });
    },
  };

  renderDetailCanvas(presetId, paperW, paperH, be, projectName, author);
  const meta = ARCHITECTURAL_DETAIL_PRESETS.find((p) => p.id === presetId) || ARCHITECTURAL_DETAIL_PRESETS[0];
  pdf.save(`${meta.code}_detalle_1_20.pdf`);
}

export function printDetailViaIframe(
  presetId: ArchitecturalDetailPresetId,
  paperSize: PDFPaperSize,
  orientation: 'landscape' | 'portrait',
  projectName: string,
  author: string
) {
  const svg = generateArchitecturalDetailSVG(presetId, paperSize, orientation, projectName, author);
  const meta = ARCHITECTURAL_DETAIL_PRESETS.find((p) => p.id === presetId) || ARCHITECTURAL_DETAIL_PRESETS[0];
  printBlueprintViaIframe(svg, paperSize, orientation, `${meta.code} - ${meta.name}`);
}
