import { jsPDF } from 'jspdf';
import {
  CADEntity,
  CADProjectDocument,
  ComponentEntity,
  ExtrusionEntity,
  FloorplanPrintConfig,
  PDFPaperSize,
  UnitSystem,
} from '../types/cad';
import { COMPONENT_PRESET_META } from './geometry';

const PAPER_DIMS_MM: Record<PDFPaperSize, [number, number]> = {
  A4: [210, 297],
  A3: [297, 420],
  LETTER: [215.9, 279.4],
  TABLOID: [279.4, 431.8],
};

function formatDimValue(meters: number, units: UnitSystem): string {
  switch (units) {
    case 'cm':
      return `${(meters * 100).toFixed(0)} cm`;
    case 'mm':
      return `${(meters * 1000).toFixed(0)} mm`;
    case 'ft':
      return `${(meters * 3.28084).toFixed(2)} ft`;
    case 'm':
    default:
      return `${meters.toFixed(2)} m`;
  }
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getYawFromQuat(q: { x: number; y: number; z: number; w: number }): number {
  const siny = 2 * (q.w * q.y - q.z * q.x);
  const cosy = 1 - 2 * (q.y * q.y + q.x * q.x);
  return Math.atan2(siny, cosy);
}

function transformLocal2D(
  lx: number,
  lz: number,
  pos: { x: number; z: number },
  yaw: number,
  scaleX = 1,
  scaleZ = 1
): [number, number] {
  const sx = lx * scaleX;
  const sz = lz * scaleZ;
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return [pos.x + sx * c + sz * s, pos.z - sx * s + sz * c];
}

function isArchitecturalOpeningOrStruct(presetId: ComponentEntity['presetId']): boolean {
  return (
    presetId.startsWith('door') ||
    presetId.startsWith('window') ||
    presetId === 'beam' ||
    presetId === 'pipe' ||
    presetId === 'column'
  );
}

function getFloorFillColor(materialId: string): string {
  if (materialId.includes('ceramic') || materialId.includes('tile') || materialId.includes('mosaic')) {
    return '#F0F6FA';
  }
  if (materialId.includes('terrazzo') || materialId.includes('marble') || materialId.includes('microcement')) {
    return '#F4F5F7';
  }
  if (materialId.includes('water')) return '#E0F2FE';
  if (materialId.includes('grass')) return '#ECFDF5';
  return '#FAF7F2';
}

/**
 * Vector Graphics Abstraction so SVG Preview & jsPDF output match 1:1
 */
interface DrawBackend {
  line: (
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    stroke: string,
    widthMm: number,
    dashMm?: [number, number]
  ) => void;
  polygon: (
    pts: [number, number][],
    fill: string | null,
    stroke: string | null,
    widthMm?: number,
    holes?: [number, number][][]
  ) => void;
  polyline: (
    pts: [number, number][],
    stroke: string,
    widthMm: number,
    dashMm?: [number, number]
  ) => void;
  circle: (
    cx: number,
    cy: number,
    r: number,
    fill: string | null,
    stroke: string | null,
    widthMm?: number
  ) => void;
  text: (
    x: number,
    y: number,
    content: string,
    options: {
      sizePt: number;
      color: string;
      bold?: boolean;
      align?: 'left' | 'center' | 'right';
      baseline?: 'middle' | 'alphabetic' | 'top';
      mono?: boolean;
      angleDeg?: number;
      bgFill?: string;
    }
  ) => void;
}

export interface BlueprintComputationStats {
  paperWidthMm: number;
  paperHeightMm: number;
  computedScaleDenominator: number;
  totalAreaM2: number;
  fitsOnPaper: boolean;
}

function computeLayout(doc: CADProjectDocument, config: FloorplanPrintConfig) {
  const [baseW, baseH] = PAPER_DIMS_MM[config.paperSize];
  const paperW = config.orientation === 'landscape' ? Math.max(baseW, baseH) : Math.min(baseW, baseH);
  const paperH = config.orientation === 'landscape' ? Math.min(baseW, baseH) : Math.max(baseW, baseH);

  const margin = 10;
  const titleBlockH = config.showTitleBlock ? 25 : 0;
  const frameX = margin;
  const frameY = margin;
  const frameW = paperW - margin * 2;
  const frameH = paperH - margin * 2;

  const drawAreaPad = 13;
  const plotX = frameX + drawAreaPad;
  const plotY = frameY + drawAreaPad;
  const plotW = Math.max(40, frameW - drawAreaPad * 2);
  const plotH = Math.max(40, frameH - titleBlockH - drawAreaPad * 2);

  const visibleTagIds = new Set(doc.tags.filter((t) => t.visible).map((t) => t.id));
  const visibleEntities = doc.entities.filter((e) => e.visible && visibleTagIds.has(e.tagId));

  let minX = Infinity,
    maxX = -Infinity,
    minZ = Infinity,
    maxZ = -Infinity;

  const expand = (wx: number, wz: number) => {
    if (wx < minX) minX = wx;
    if (wx > maxX) maxX = wx;
    if (wz < minZ) minZ = wz;
    if (wz > maxZ) maxZ = wz;
  };

  let totalAreaM2 = 0;

  for (const ent of visibleEntities) {
    if (ent.kind === 'extrusion') {
      const yaw = getYawFromQuat(ent.quaternion);
      const pts: [number, number][] = [];
      for (const [lx, lz] of ent.profile) {
        const [wx, wz] = transformLocal2D(lx, lz, ent.position, yaw, ent.scale.x, ent.scale.z);
        expand(wx, wz);
        pts.push([wx, wz]);
      }
      if (ent.archRole === 'floor' && pts.length >= 3) {
        let a = 0;
        for (let i = 0; i < pts.length; i++) {
          const [x1, z1] = pts[i];
          const [x2, z2] = pts[(i + 1) % pts.length];
          a += x1 * z2 - x2 * z1;
        }
        totalAreaM2 += Math.abs(a * 0.5);
      }
    } else if (ent.kind === 'line') {
      if (ent.isGuide && !doc.styleSettings.showGuides) continue;
      for (const p of ent.points) expand(p.x, p.z);
    } else if (ent.kind === 'component') {
      const meta = COMPONENT_PRESET_META[ent.presetId];
      const hw = (meta?.dims[0] ?? 1) * 0.5;
      const hd = (meta?.dims[1] ?? 1) * 0.5;
      const yaw = getYawFromQuat(ent.quaternion);
      for (const [lx, lz] of [
        [-hw, -hd],
        [hw, -hd],
        [hw, hd],
        [-hw, hd],
      ]) {
        const [wx, wz] = transformLocal2D(lx, lz, ent.position, yaw, ent.scale.x, ent.scale.z);
        expand(wx, wz);
      }
    }
  }

  if (config.showDimensions) {
    for (const dim of doc.dimensions) {
      if (!visibleTagIds.has(dim.tagId)) continue;
      expand(dim.start.x + dim.offset.x, dim.start.z + dim.offset.z);
      expand(dim.end.x + dim.offset.x, dim.end.z + dim.offset.z);
    }
  }

  if (!Number.isFinite(minX)) {
    minX = -5;
    maxX = 5;
    minZ = -4;
    maxZ = 4;
  }

  const worldW = Math.max(1.0, maxX - minX);
  const worldD = Math.max(1.0, maxZ - minZ);

  let mmPerMeter: number;
  let scaleDenom: number;
  if (config.scale === 'auto') {
    const rawMmPerM = Math.min(plotW / worldW, plotH / worldD) * 0.92;
    scaleDenom = Math.max(10, Math.ceil(1000 / rawMmPerM));
    mmPerMeter = 1000 / scaleDenom;
  } else {
    scaleDenom = parseInt(config.scale.split(':')[1] || '100', 10) || 100;
    mmPerMeter = 1000 / scaleDenom;
  }

  const fitsOnPaper = worldW * mmPerMeter <= plotW * 1.02 && worldD * mmPerMeter <= plotH * 1.02;

  const worldCenterX = (minX + maxX) * 0.5;
  const worldCenterZ = (minZ + maxZ) * 0.5;
  const plotCenterX = plotX + plotW * 0.5;
  const plotCenterY = plotY + plotH * 0.5;

  const toPaper = (wx: number, wz: number): [number, number] => [
    plotCenterX + (wx - worldCenterX) * mmPerMeter,
    plotCenterY + (wz - worldCenterZ) * mmPerMeter,
  ];

  return {
    paperW,
    paperH,
    frameX,
    frameY,
    frameW,
    frameH,
    titleBlockH,
    plotX,
    plotY,
    plotW,
    plotH,
    minX,
    maxX,
    minZ,
    maxZ,
    mmPerMeter,
    scaleDenom,
    fitsOnPaper,
    totalAreaM2,
    visibleTagIds,
    visibleEntities,
    toPaper,
  };
}

function renderBlueprintScene(
  doc: CADProjectDocument,
  config: FloorplanPrintConfig,
  be: DrawBackend
): BlueprintComputationStats {
  const layout = computeLayout(doc, config);
  const {
    paperW,
    paperH,
    frameX,
    frameY,
    frameW,
    frameH,
    titleBlockH,
    plotX,
    plotY,
    plotW,
    plotH,
    mmPerMeter,
    scaleDenom,
    fitsOnPaper,
    totalAreaM2,
    visibleTagIds,
    visibleEntities,
    toPaper,
  } = layout;

  const ptScale = Math.max(0.55, Math.min(1.25, mmPerMeter / 12));

  // 1. Optional Architectural 1m Grid
  if (config.showGrid) {
    const startGx = Math.floor(layout.minX - 1);
    const endGx = Math.ceil(layout.maxX + 1);
    const startGz = Math.floor(layout.minZ - 1);
    const endGz = Math.ceil(layout.maxZ + 1);
    for (let gx = startGx; gx <= endGx; gx++) {
      const [px] = toPaper(gx, 0);
      if (px >= frameX + 2 && px <= frameX + frameW - 2) {
        be.line(px, frameY + 2, px, frameY + frameH - titleBlockH - 2, '#E2E8F0', 0.14);
      }
    }
    for (let gz = startGz; gz <= endGz; gz++) {
      const [, py] = toPaper(0, gz);
      if (py >= frameY + 2 && py <= frameY + frameH - titleBlockH - 2) {
        be.line(frameX + 2, py, frameX + frameW - 2, py, '#E2E8F0', 0.14);
      }
    }
  }

  // Categorize extrusions so floors sit below furniture and walls sit above
  const floors: ExtrusionEntity[] = [];
  const walls: ExtrusionEntity[] = [];
  const otherExtrusions: ExtrusionEntity[] = [];

  for (const ent of visibleEntities) {
    if (ent.kind !== 'extrusion') continue;
    if (ent.archRole === 'floor' || (ent.height <= 0.12 && ent.tagId === 'tag_structure')) {
      floors.push(ent);
    } else if (ent.archRole === 'wall' || ent.tagId === 'tag_walls') {
      // Skip overhead lintels in 2D cut plan if they sit above 2.0m
      if (ent.position.y >= 1.95 && ent.name.toLowerCase().includes('dintel')) continue;
      walls.push(ent);
    } else {
      // Skip high roof overhangs in 2D floorplan unless it's the only thing
      if (ent.position.y >= 2.6 && ent.name.toLowerCase().includes('cubierta')) continue;
      otherExtrusions.push(ent);
    }
  }

  const mapProfile = (ent: ExtrusionEntity, profile: [number, number][]): [number, number][] => {
    const yaw = getYawFromQuat(ent.quaternion);
    return profile.map(([lx, lz]) => {
      const [wx, wz] = transformLocal2D(lx, lz, ent.position, yaw, ent.scale.x, ent.scale.z);
      return toPaper(wx, wz);
    });
  };

  // 2. Floors
  for (const fl of floors) {
    const pts = mapProfile(fl, fl.profile);
    const holes = fl.holes?.map((h) => mapProfile(fl, h));
    be.polygon(pts, getFloorFillColor(fl.materialId), '#CBD5E1', 0.22, holes);
  }

  // 3. Generic lower extrusions (platforms, pools, steps, columns)
  for (const ext of otherExtrusions) {
    const pts = mapProfile(ext, ext.profile);
    const holes = ext.holes?.map((h) => mapProfile(ext, h));
    const fill = ext.materialId === 'water_pool' ? '#E0F2FE' : '#F1F5F9';
    be.polygon(pts, fill, '#64748B', 0.25, holes);
  }

  // 4. Line Entities
  for (const ent of visibleEntities) {
    if (ent.kind !== 'line') continue;
    if (ent.isGuide && !doc.styleSettings.showGuides) continue;
    const pts = ent.points.map((p) => toPaper(p.x, p.z));
    be.polyline(
      pts,
      ent.isGuide ? '#64748B' : ent.color || '#334155',
      ent.isGuide ? 0.18 : 0.28,
      ent.isGuide ? [1.6, 1.2] : undefined
    );
  }

  // 5. Furniture & Architectural Components
  const comps = visibleEntities.filter((e): e is ComponentEntity => e.kind === 'component');
  const openings: ComponentEntity[] = [];
  const furniture: ComponentEntity[] = [];
  for (const c of comps) {
    if (isArchitecturalOpeningOrStruct(c.presetId)) openings.push(c);
    else furniture.push(c);
  }

  const drawCompRect = (
    c: ComponentEntity,
    cx: number,
    cz: number,
    w: number,
    d: number,
    fill: string | null,
    stroke: string | null,
    lw = 0.24
  ) => {
    const yaw = getYawFromQuat(c.quaternion);
    const hw = w * 0.5;
    const hd = d * 0.5;
    const pts: [number, number][] = [
      [cx - hw, cz - hd],
      [cx + hw, cz - hd],
      [cx + hw, cz + hd],
      [cx - hw, cz + hd],
    ].map(([lx, lz]) => {
      const [wx, wz] = transformLocal2D(lx, lz, c.position, yaw, c.scale.x, c.scale.z);
      return toPaper(wx, wz);
    });
    be.polygon(pts, fill, stroke, lw);
  };

  const drawCompLine = (
    c: ComponentEntity,
    x1: number,
    z1: number,
    x2: number,
    z2: number,
    stroke: string,
    lw = 0.2,
    dash?: [number, number]
  ) => {
    const yaw = getYawFromQuat(c.quaternion);
    const [wx1, wz1] = transformLocal2D(x1, z1, c.position, yaw, c.scale.x, c.scale.z);
    const [wx2, wz2] = transformLocal2D(x2, z2, c.position, yaw, c.scale.x, c.scale.z);
    const [px1, py1] = toPaper(wx1, wz1);
    const [px2, py2] = toPaper(wx2, wz2);
    be.line(px1, py1, px2, py2, stroke, lw, dash);
  };

  const drawCompArc = (
    c: ComponentEntity,
    hx: number,
    hz: number,
    radius: number,
    startAng: number,
    endAng: number,
    stroke: string,
    lw = 0.22,
    dash?: [number, number]
  ) => {
    const yaw = getYawFromQuat(c.quaternion);
    const pts: [number, number][] = [];
    const steps = 16;
    for (let i = 0; i <= steps; i++) {
      const a = startAng + (endAng - startAng) * (i / steps);
      const lx = hx + Math.cos(a) * radius;
      const lz = hz + Math.sin(a) * radius;
      const [wx, wz] = transformLocal2D(lx, lz, c.position, yaw, c.scale.x, c.scale.z);
      pts.push(toPaper(wx, wz));
    }
    be.polyline(pts, stroke, lw, dash);
  };

  const drawCompCircle = (
    c: ComponentEntity,
    cx: number,
    cz: number,
    rMeters: number,
    fill: string | null,
    stroke: string,
    lw = 0.22
  ) => {
    const yaw = getYawFromQuat(c.quaternion);
    const [wx, wz] = transformLocal2D(cx, cz, c.position, yaw, c.scale.x, c.scale.z);
    const [px, py] = toPaper(wx, wz);
    be.circle(px, py, rMeters * mmPerMeter, fill, stroke, lw);
  };

  if (config.showFurniture) {
    for (const c of furniture) {
      const ink = '#334155';
      const fill = '#FFFFFF';
      const accentFill = '#EEF2F6';
      switch (c.presetId) {
        case 'rug_rect':
          drawCompRect(c, 0, 0, 2.6, 1.8, '#F8FAFC', '#94A3B8', 0.2);
          drawCompRect(c, 0, 0, 2.4, 1.6, null, '#CBD5E1', 0.15);
          break;
        case 'sofa_l': {
          const yaw = getYawFromQuat(c.quaternion);
          const lShape: [number, number][] = [
            [-1.25, -0.82],
            [1.25, -0.82],
            [1.25, 0.82],
            [0.31, 0.82],
            [0.31, 0.06],
            [-1.25, 0.06],
          ].map(([lx, lz]) => {
            const [wx, wz] = transformLocal2D(lx, lz, c.position, yaw, c.scale.x, c.scale.z);
            return toPaper(wx, wz);
          });
          be.polygon(lShape, fill, ink, 0.28);
          drawCompLine(c, -1.25, -0.66, 1.25, -0.66, ink, 0.2);
          drawCompLine(c, 1.09, -0.66, 1.09, 0.82, ink, 0.2);
          drawCompLine(c, -0.36, -0.66, -0.36, 0.06, ink, 0.16);
          drawCompLine(c, 0.36, -0.66, 0.36, 0.06, ink, 0.16);
          break;
        }
        case 'sofa_2':
          drawCompRect(c, 0, 0, 2.1, 0.9, fill, ink, 0.28);
          drawCompLine(c, -1.05, -0.29, 1.05, -0.29, ink, 0.2);
          drawCompLine(c, -0.89, -0.29, -0.89, 0.45, ink, 0.18);
          drawCompLine(c, 0.89, -0.29, 0.89, 0.45, ink, 0.18);
          drawCompLine(c, 0, -0.29, 0, 0.45, ink, 0.16);
          break;
        case 'armchair':
          drawCompRect(c, 0, 0, 0.82, 0.82, fill, ink, 0.26);
          drawCompLine(c, -0.41, -0.25, 0.41, -0.25, ink, 0.18);
          drawCompLine(c, -0.29, -0.25, -0.29, 0.41, ink, 0.16);
          drawCompLine(c, 0.29, -0.25, 0.29, 0.41, ink, 0.16);
          break;
        case 'coffee_table':
          drawCompRect(c, 0, 0, 1.15, 0.68, fill, ink, 0.24);
          drawCompRect(c, 0, 0, 0.88, 0.44, null, '#94A3B8', 0.14);
          break;
        case 'tv_console':
          drawCompRect(c, 0, 0, 1.8, 0.44, accentFill, ink, 0.26);
          drawCompLine(c, -0.68, 0, 0.68, 0, '#0F172A', 0.45);
          break;
        case 'dining_6':
          drawCompRect(c, 0, 0, 1.9, 0.96, fill, ink, 0.28);
          for (const cx of [-0.56, 0, 0.56]) {
            drawCompRect(c, cx, -0.66, 0.42, 0.36, accentFill, ink, 0.2);
            drawCompRect(c, cx, 0.66, 0.42, 0.36, accentFill, ink, 0.2);
          }
          break;
        case 'table_set':
          drawCompRect(c, 0, 0, 1.6, 0.9, fill, ink, 0.26);
          drawCompRect(c, 0, -0.62, 0.44, 0.38, accentFill, ink, 0.2);
          drawCompRect(c, 0, 0.62, 0.44, 0.38, accentFill, ink, 0.2);
          break;
        case 'kitchen_counter':
          drawCompRect(c, 0, 0, 2.4, 0.65, fill, ink, 0.28);
          drawCompRect(c, -0.62, 0.02, 0.66, 0.44, accentFill, ink, 0.2);
          drawCompCircle(c, -0.62, -0.1, 0.04, ink, ink, 0.15);
          drawCompRect(c, 0.58, 0.02, 0.66, 0.48, '#F8FAFC', ink, 0.2);
          for (const [bx, bz] of [
            [0.44, -0.09],
            [0.72, -0.09],
            [0.44, 0.13],
            [0.72, 0.13],
          ]) {
            drawCompCircle(c, bx, bz, 0.085, null, ink, 0.18);
          }
          break;
        case 'kitchen_island':
          drawCompRect(c, 0, 0, 1.8, 0.95, fill, ink, 0.28);
          drawCompLine(c, -0.9, 0.28, 0.9, 0.28, '#94A3B8', 0.16);
          drawCompCircle(c, -0.45, 0.42, 0.17, accentFill, ink, 0.2);
          drawCompCircle(c, 0.45, 0.42, 0.17, accentFill, ink, 0.2);
          break;
        case 'fridge':
          drawCompRect(c, 0, 0, 0.85, 0.72, accentFill, ink, 0.28);
          drawCompLine(c, -0.42, 0.28, 0.42, 0.28, ink, 0.18);
          break;
        case 'bed_double':
          // Nightstands
          drawCompRect(c, -1.04, -0.76, 0.4, 0.42, accentFill, ink, 0.22);
          drawCompRect(c, 1.04, -0.76, 0.4, 0.42, accentFill, ink, 0.22);
          // Bed frame + pillows + blanket fold
          drawCompRect(c, 0, 0, 1.64, 2.02, fill, ink, 0.28);
          drawCompRect(c, -0.38, -0.68, 0.62, 0.4, accentFill, ink, 0.18);
          drawCompRect(c, 0.38, -0.68, 0.62, 0.4, accentFill, ink, 0.18);
          drawCompLine(c, -0.82, -0.25, 0.82, -0.25, ink, 0.2);
          break;
        case 'bed_single':
          drawCompRect(c, 0, 0, 1.02, 1.94, fill, ink, 0.28);
          drawCompRect(c, 0, -0.68, 0.62, 0.38, accentFill, ink, 0.18);
          drawCompLine(c, -0.51, -0.25, 0.51, -0.25, ink, 0.2);
          break;
        case 'wardrobe':
          drawCompRect(c, 0, 0, 1.8, 0.58, accentFill, ink, 0.26);
          drawCompLine(c, -0.9, -0.29, 0.9, 0.29, '#64748B', 0.16);
          drawCompLine(c, 0.9, -0.29, -0.9, 0.29, '#64748B', 0.16);
          break;
        case 'desk_chair':
          drawCompRect(c, 0, -0.14, 1.4, 0.66, fill, ink, 0.26);
          drawCompRect(c, 0, -0.34, 0.58, 0.06, '#0F172A', '#0F172A', 0.15);
          drawCompCircle(c, 0, 0.3, 0.24, accentFill, ink, 0.2);
          break;
        case 'bath_wc':
          drawCompRect(c, 0, -0.22, 0.4, 0.2, accentFill, ink, 0.22);
          drawCompCircle(c, 0, 0.1, 0.18, fill, ink, 0.24);
          break;
        case 'bath_sink':
          drawCompRect(c, 0, 0, 0.85, 0.5, fill, ink, 0.24);
          drawCompCircle(c, 0, 0.02, 0.18, accentFill, ink, 0.2);
          break;
        case 'bath_shower':
          drawCompRect(c, 0, 0, 1.05, 1.05, '#F0F9FF', ink, 0.26);
          drawCompLine(c, -0.52, -0.52, 0.52, 0.52, '#64748B', 0.15);
          drawCompLine(c, 0.52, -0.52, -0.52, 0.52, '#64748B', 0.15);
          drawCompCircle(c, 0, 0, 0.06, fill, ink, 0.2);
          break;
        case 'stairs':
          drawCompRect(c, 0, 0, 1.12, 2.56, fill, ink, 0.26);
          for (let s = -1.0; s <= 1.0; s += 0.32) {
            drawCompLine(c, -0.56, s, 0.56, s, ink, 0.18);
          }
          drawCompLine(c, 0, -1.1, 0, 1.1, '#0F172A', 0.22);
          drawCompLine(c, -0.18, 0.86, 0, 1.1, '#0F172A', 0.22);
          drawCompLine(c, 0.18, 0.86, 0, 1.1, '#0F172A', 0.22);
          break;
        case 'tree':
          drawCompCircle(c, 0, 0, 0.95, '#ECFDF5', '#15803D', 0.25);
          drawCompCircle(c, 0, 0, 0.12, '#78350F', '#78350F', 0.2);
          break;
        case 'scale_figure':
          drawCompCircle(c, 0, 0, 0.2, '#DBEAFE', '#1D4ED8', 0.2);
          break;
        default:
          if (c.presetId.startsWith('person_')) {
            const isChild = c.presetId.includes('boy') || c.presetId.includes('girl');
            const shW = isChild ? 0.36 : 0.48;
            const shD = isChild ? 0.16 : 0.2;
            const headR = isChild ? 0.08 : 0.1;
            drawCompRect(c, 0, 0, shW, shD, '#E0F2FE', '#1D4ED8', 0.2);
            drawCompCircle(c, 0, 0, headR, '#DBEAFE', '#1E3A8A', 0.22);
          } else if (c.presetId.startsWith('tree_')) {
            const rMap: Record<string, number> = {
              tree_oak: 1.5,
              tree_pine: 1.15,
              tree_palm: 1.4,
              tree_olive: 1.2,
              tree_jacaranda: 1.4,
              tree_birch: 0.95,
              tree_cypress: 0.52,
              tree_bonsai_patio: 0.72,
            };
            const rad = rMap[c.presetId] ?? 1.1;
            const fillCol = c.presetId === 'tree_jacaranda' ? '#F3E8FF' : '#ECFDF5';
            const edgeCol = c.presetId === 'tree_jacaranda' ? '#7C3AED' : '#15803D';
            drawCompCircle(c, 0, 0, rad, fillCol, edgeCol, 0.25);
            drawCompCircle(c, 0, 0, Math.min(0.14, rad * 0.12), '#78350F', '#78350F', 0.2);
          } else if (c.presetId.startsWith('shrub_')) {
            if (c.presetId === 'shrub_hedge' || c.presetId === 'shrub_planter_mix') {
              drawCompRect(c, 0, 0, 1.7, 0.5, '#DCFCE7', '#15803D', 0.22);
            } else {
              drawCompCircle(c, 0, 0, 0.42, '#DCFCE7', '#15803D', 0.22);
              drawCompCircle(c, 0, 0, 0.2, '#BBF7D0', '#16A34A', 0.15);
            }
          }
          break;
      }
    }
  }

  // 6. Structural Walls (bold black/slate architectural poché)
  for (const wall of walls) {
    const pts = mapProfile(wall, wall.profile);
    const holes = wall.holes?.map((h) => mapProfile(wall, h));
    be.polygon(pts, '#1E293B', '#0F172A', 0.32, holes);
  }

  // 7. Doors, Windows & Structural Columns/Beams
  for (const c of openings) {
    const ink = '#0F172A';
    if (
      c.presetId === 'door' ||
      c.presetId === 'door_louvered' ||
      c.presetId === 'door_glass_modern' ||
      c.presetId === 'door_security' ||
      c.presetId === 'door_arch'
    ) {
      drawCompRect(c, 0, 0, 1.0, 0.24, '#FFFFFF', null, 0);
      drawCompRect(c, -0.48, 0, 0.08, 0.2, '#334155', ink, 0.22);
      drawCompRect(c, 0.48, 0, 0.08, 0.2, '#334155', ink, 0.22);
      drawCompLine(c, -0.44, 0.05, -0.44, 0.92, ink, 0.3);
      drawCompArc(c, -0.44, 0.05, 0.87, 0, Math.PI / 2, '#475569', 0.18, [1.0, 0.8]);
    } else if (c.presetId === 'door_double') {
      drawCompRect(c, 0, 0, 1.62, 0.24, '#FFFFFF', null, 0);
      drawCompRect(c, -0.81, 0, 0.08, 0.2, '#334155', ink, 0.22);
      drawCompRect(c, 0.81, 0, 0.08, 0.2, '#334155', ink, 0.22);
      drawCompLine(c, -0.77, 0.05, -0.77, 0.81, ink, 0.28);
      drawCompLine(c, 0.77, 0.05, 0.77, 0.81, ink, 0.28);
      drawCompArc(c, -0.77, 0.05, 0.76, 0, Math.PI / 2, '#475569', 0.18, [1.0, 0.8]);
      drawCompArc(c, 0.77, 0.05, 0.76, Math.PI / 2, Math.PI, '#475569', 0.18, [1.0, 0.8]);
    } else if (c.presetId === 'door_unequal') {
      drawCompRect(c, 0, 0, 1.28, 0.24, '#FFFFFF', null, 0);
      drawCompLine(c, -0.59, 0.05, -0.59, 0.85, ink, 0.28);
      drawCompLine(c, 0.59, 0.05, 0.59, 0.43, ink, 0.28);
      drawCompArc(c, -0.59, 0.05, 0.8, 0, Math.PI / 2, '#475569', 0.18, [1.0, 0.8]);
      drawCompArc(c, 0.59, 0.05, 0.38, Math.PI / 2, Math.PI, '#475569', 0.18, [1.0, 0.8]);
    } else if (c.presetId === 'door_pivot') {
      drawCompRect(c, 0, 0, 1.3, 0.24, '#FFFFFF', null, 0);
      drawCompRect(c, -0.63, 0, 0.08, 0.2, '#334155', ink, 0.22);
      drawCompRect(c, 0.63, 0, 0.08, 0.2, '#334155', ink, 0.22);
      drawCompLine(c, -0.35, -0.28, -0.35, 0.9, ink, 0.3);
      drawCompArc(c, -0.35, 0, 0.9, 0, Math.PI / 2, '#475569', 0.18, [1.0, 0.8]);
    } else if (c.presetId === 'door_folding') {
      drawCompRect(c, 0, 0, 2.0, 0.24, '#FFFFFF', null, 0);
      drawCompLine(c, -0.95, 0, -0.48, 0.45, ink, 0.26);
      drawCompLine(c, -0.48, 0.45, 0, 0, ink, 0.26);
      drawCompLine(c, 0, 0, 0.48, 0.45, ink, 0.26);
      drawCompLine(c, 0.48, 0.45, 0.95, 0, ink, 0.26);
    } else if (c.presetId === 'door_sliding' || c.presetId === 'door_pocket') {
      drawCompRect(c, 0, 0, 1.72, 0.22, '#FFFFFF', ink, 0.2);
      drawCompLine(c, -0.82, -0.025, 0.05, -0.025, ink, 0.26);
      drawCompLine(c, -0.05, 0.025, 0.82, 0.025, ink, 0.26);
    } else if (c.presetId === 'door_barn') {
      drawCompRect(c, 0, 0, 1.1, 0.24, '#FFFFFF', null, 0);
      drawCompLine(c, -0.85, 0.14, 0.85, 0.14, ink, 0.26);
      drawCompRect(c, -0.25, 0.14, 0.95, 0.05, '#78350F', ink, 0.2);
    } else if (c.presetId === 'door_triple') {
      drawCompRect(c, 0, 0, 2.6, 0.22, '#FFFFFF', ink, 0.2);
      drawCompLine(c, -1.25, -0.03, -0.35, -0.03, ink, 0.26);
      drawCompLine(c, -0.45, 0, 0.45, 0, ink, 0.26);
      drawCompLine(c, 0.35, 0.03, 1.25, 0.03, ink, 0.26);
    } else if (c.presetId === 'door_frame') {
      drawCompRect(c, 0, 0, 1.0, 0.22, '#FFFFFF', null, 0);
      drawCompLine(c, -0.48, -0.09, 0.48, -0.09, '#64748B', 0.18, [1.0, 1.0]);
      drawCompLine(c, -0.48, 0.09, 0.48, 0.09, '#64748B', 0.18, [1.0, 1.0]);
    } else if (
      c.presetId === 'window' ||
      c.presetId === 'window_french' ||
      c.presetId === 'window_casement' ||
      c.presetId === 'window_awning' ||
      c.presetId === 'window_sliding' ||
      c.presetId === 'window_fixed' ||
      c.presetId === 'window_hopper' ||
      c.presetId === 'window_clerestory' ||
      c.presetId === 'window_pivot' ||
      c.presetId === 'window_jalousie' ||
      c.presetId === 'window_arch'
    ) {
      const wMap: Record<string, number> = {
        window: 1.76,
        window_french: 1.76,
        window_casement: 1.2,
        window_awning: 1.5,
        window_sliding: 1.8,
        window_fixed: 2.0,
        window_hopper: 1.0,
        window_clerestory: 2.4,
        window_pivot: 1.3,
        window_jalousie: 1.0,
        window_arch: 1.4,
      };
      const winW = wMap[c.presetId] ?? 1.5;
      drawCompRect(c, 0, 0, winW, 0.22, '#E0F2FE', ink, 0.24);
      drawCompLine(c, -winW * 0.5, 0, winW * 0.5, 0, '#0284C7', 0.22);
    } else if (c.presetId === 'window_bay') {
      drawCompRect(c, 0, 0.24, 2.2, 0.64, '#E0F2FE', ink, 0.24);
    } else if (
      c.presetId === 'window_l' ||
      c.presetId === 'window_l_bay' ||
      c.presetId === 'window_corner_90'
    ) {
      drawCompRect(c, 0, -0.75, 1.6, 0.2, '#E0F2FE', ink, 0.22);
      drawCompRect(c, -0.75, 0, 0.2, 1.6, '#E0F2FE', ink, 0.22);
    } else if (c.presetId === 'window_u' || c.presetId === 'window_u_bay') {
      drawCompRect(c, 0, 0, 2.4, 0.9, '#E0F2FE', ink, 0.22);
    } else if (c.presetId === 'column') {
      drawCompRect(c, 0, 0, 0.38, 0.38, '#334155', ink, 0.28);
    } else if (c.presetId === 'pipe') {
      drawCompCircle(c, 0, 0, 0.12, '#CBD5E1', ink, 0.22);
    } else if (c.presetId === 'beam') {
      drawCompRect(c, 0, 0, 3.6, 0.28, null, '#64748B', 0.2);
    }
  }

  // 8. Room Area & Name Labels
  if (config.showRoomLabels) {
    for (const fl of floors) {
      const yaw = getYawFromQuat(fl.quaternion);
      let minLx = Infinity,
        maxLx = -Infinity,
        minLz = Infinity,
        maxLz = -Infinity;
      for (const [lx, lz] of fl.profile) {
        if (lx < minLx) minLx = lx;
        if (lx > maxLx) maxLx = lx;
        if (lz < minLz) minLz = lz;
        if (lz > maxLz) maxLz = lz;
      }
      const w = (maxLx - minLx) * fl.scale.x;
      const d = (maxLz - minLz) * fl.scale.z;
      const area = w * d;
      if (area < 0.4) continue;

      const [wx, wz] = transformLocal2D(
        (minLx + maxLx) * 0.5,
        (minLz + maxLz) * 0.5,
        fl.position,
        yaw,
        fl.scale.x,
        fl.scale.z
      );
      const [px, py] = toPaper(wx, wz);

      be.text(px, py - 1.4 * ptScale, fl.name.toUpperCase(), {
        sizePt: 6.8 * ptScale,
        color: '#0F172A',
        bold: true,
        align: 'center',
        baseline: 'middle',
        bgFill: 'rgba(255,255,255,0.85)',
      });
      be.text(px, py + 2.0 * ptScale, `${area.toFixed(1)} m²`, {
        sizePt: 6.0 * ptScale,
        color: '#475569',
        mono: true,
        align: 'center',
        baseline: 'middle',
        bgFill: 'rgba(255,255,255,0.85)',
      });
    }
  }

  // 9. Architectural Dimension Lines + 45° Tick Marks
  if (config.showDimensions) {
    for (const dim of doc.dimensions) {
      if (!visibleTagIds.has(dim.tagId)) continue;
      const p1w = { x: dim.start.x, z: dim.start.z };
      const p2w = { x: dim.end.x, z: dim.end.z };
      const o1w = { x: dim.start.x + dim.offset.x, z: dim.start.z + dim.offset.z };
      const o2w = { x: dim.end.x + dim.offset.x, z: dim.end.z + dim.offset.z };

      const [p1x, p1y] = toPaper(p1w.x, p1w.z);
      const [p2x, p2y] = toPaper(p2w.x, p2w.z);
      const [o1x, o1y] = toPaper(o1w.x, o1w.z);
      const [o2x, o2y] = toPaper(o2w.x, o2w.z);

      const distMeters = Math.hypot(
        dim.end.x - dim.start.x,
        dim.end.y - dim.start.y,
        dim.end.z - dim.start.z
      );
      if (distMeters < 0.05) continue;

      // Extension lines
      be.line(p1x, p1y, o1x, o1y, '#94A3B8', 0.16);
      be.line(p2x, p2y, o2x, o2y, '#94A3B8', 0.16);
      // Main dimension line
      be.line(o1x, o1y, o2x, o2y, '#1E293B', 0.24);

      // Architectural 45° slashes at endpoints
      const tick = 1.25;
      be.line(o1x - tick, o1y + tick, o1x + tick, o1y - tick, '#0F172A', 0.34);
      be.line(o2x - tick, o2y + tick, o2x + tick, o2y - tick, '#0F172A', 0.34);

      const mx = (o1x + o2x) * 0.5;
      const my = (o1y + o2y) * 0.5;
      const dx = o2x - o1x;
      const dy = o2y - o1y;
      let angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
      if (angleDeg > 90 || angleDeg < -90) angleDeg += 180;

      const label = formatDimValue(distMeters, doc.modelSettings.units);
      be.text(mx, my - (Math.abs(angleDeg) < 20 ? 1.8 : 0), label, {
        sizePt: Math.max(5.5, 6.4 * ptScale),
        color: '#0F172A',
        bold: true,
        mono: true,
        align: 'center',
        baseline: 'middle',
        angleDeg: Math.abs(angleDeg) > 45 ? -90 : 0,
        bgFill: '#FFFFFF',
      });
    }
  }

  // 10. Outer Architectural Sheet Frame
  be.polygon(
    [
      [frameX, frameY],
      [frameX + frameW, frameY],
      [frameX + frameW, frameY + frameH],
      [frameX, frameY + frameH],
    ],
    null,
    '#0F172A',
    0.55
  );
  be.polygon(
    [
      [frameX + 1.2, frameY + 1.2],
      [frameX + frameW - 1.2, frameY + 1.2],
      [frameX + frameW - 1.2, frameY + frameH - 1.2],
      [frameX + 1.2, frameY + frameH - 1.2],
    ],
    null,
    '#334155',
    0.2
  );

  // 11. North Arrow & Graphic Scale Bar
  if (config.showNorthArrow) {
    const nx = frameX + frameW - 13;
    const ny = frameY + 13;
    be.circle(nx, ny, 5.5, '#FFFFFF', '#0F172A', 0.3);
    be.polygon(
      [
        [nx, ny - 4.8],
        [nx + 2.1, ny + 3.2],
        [nx, ny + 1.5],
        [nx - 2.1, ny + 3.2],
      ],
      '#0F172A',
      '#0F172A',
      0.2
    );
    be.text(nx, ny - 7.5, 'N', {
      sizePt: 7.5,
      color: '#0F172A',
      bold: true,
      align: 'center',
      baseline: 'middle',
    });

    // Graphic scale bar in bottom-left above title block
    const sbX = frameX + 8;
    const sbY = frameY + frameH - titleBlockH - 7;
    const barMeters = mmPerMeter >= 8 ? 2 : 5;
    const barMm = barMeters * mmPerMeter;
    const clampedBarMm = Math.min(48, Math.max(14, barMm));
    const halfBar = clampedBarMm * 0.5;
    be.polygon(
      [
        [sbX, sbY],
        [sbX + halfBar, sbY],
        [sbX + halfBar, sbY + 1.8],
        [sbX, sbY + 1.8],
      ],
      '#0F172A',
      '#0F172A',
      0.2
    );
    be.polygon(
      [
        [sbX + halfBar, sbY],
        [sbX + clampedBarMm, sbY],
        [sbX + clampedBarMm, sbY + 1.8],
        [sbX + halfBar, sbY + 1.8],
      ],
      '#FFFFFF',
      '#0F172A',
      0.2
    );
    be.text(sbX, sbY - 1.8, '0', { sizePt: 5.5, color: '#334155', mono: true, align: 'center' });
    be.text(sbX + halfBar, sbY - 1.8, `${(barMeters * 0.5).toFixed(barMeters === 2 ? 0 : 1)}m`, {
      sizePt: 5.5,
      color: '#334155',
      mono: true,
      align: 'center',
    });
    be.text(sbX + clampedBarMm, sbY - 1.8, `${barMeters}m`, {
      sizePt: 5.5,
      color: '#334155',
      mono: true,
      align: 'center',
    });
  }

  // 12. Architectural Title Block (Cajetín / Pie de Plano)
  if (config.showTitleBlock) {
    const tbX = frameX + 1.2;
    const tbY = frameY + frameH - titleBlockH;
    const tbW = frameW - 2.4;
    const tbH = titleBlockH - 1.2;

    be.polygon(
      [
        [tbX, tbY],
        [tbX + tbW, tbY],
        [tbX + tbW, tbY + tbH],
        [tbX, tbY + tbH],
      ],
      '#F8FAFC',
      '#0F172A',
      0.38
    );

    const c1 = tbW * 0.38;
    const c2 = tbW * 0.68;
    const c3 = tbW * 0.86;
    be.line(tbX + c1, tbY, tbX + c1, tbY + tbH, '#0F172A', 0.25);
    be.line(tbX + c2, tbY, tbX + c2, tbY + tbH, '#0F172A', 0.25);
    be.line(tbX + c3, tbY, tbX + c3, tbY + tbH, '#0F172A', 0.25);
    be.line(tbX + c1, tbY + tbH * 0.5, tbX + tbW, tbY + tbH * 0.5, '#CBD5E1', 0.2);

    // Col 1: Project Title & Subtitle
    be.text(tbX + 3.5, tbY + 4.5, 'PROYECTO / PLANO ARQUITECTÓNICO', {
      sizePt: 5.5,
      color: '#64748B',
      bold: true,
    });
    be.text(tbX + 3.5, tbY + 10.8, config.planTitle || doc.name, {
      sizePt: 10.5,
      color: '#0F172A',
      bold: true,
    });
    be.text(tbX + 3.5, tbY + 17.5, config.planSubtitle || 'Planta Amueblada y Acotada', {
      sizePt: 7,
      color: '#334155',
    });

    // Col 2: Author & Software Credit
    be.text(tbX + c1 + 3.5, tbY + 4.2, 'ARQUITECTO / AUTOR', {
      sizePt: 5.2,
      color: '#64748B',
      bold: true,
    });
    be.text(tbX + c1 + 3.5, tbY + 9.2, config.authorName || 'Arq. Franklin R. Peña', {
      sizePt: 8.2,
      color: '#0F172A',
      bold: true,
    });
    be.text(tbX + c1 + 3.5, tbY + 15.8, 'SUPERFICIE ÚTIL', {
      sizePt: 5.2,
      color: '#64748B',
      bold: true,
    });
    be.text(
      tbX + c1 + 3.5,
      tbY + 20.5,
      totalAreaM2 > 0 ? `${totalAreaM2.toFixed(1)} m²` : 'Según trazo',
      {
        sizePt: 7.8,
        color: '#0F172A',
        bold: true,
        mono: true,
      }
    );

    // Col 3: Scale & Date
    be.text(tbX + c2 + 3.5, tbY + 4.2, 'ESCALA', {
      sizePt: 5.2,
      color: '#64748B',
      bold: true,
    });
    be.text(tbX + c2 + 3.5, tbY + 9.2, `1:${scaleDenom}`, {
      sizePt: 8.5,
      color: '#0F172A',
      bold: true,
      mono: true,
    });
    be.text(tbX + c2 + 3.5, tbY + 15.8, 'FECHA', {
      sizePt: 5.2,
      color: '#64748B',
      bold: true,
    });
    be.text(tbX + c2 + 3.5, tbY + 20.5, new Date().toLocaleDateString('es-ES'), {
      sizePt: 7,
      color: '#0F172A',
      mono: true,
    });

    // Col 4: Sheet Number
    be.text(tbX + c3 + (tbW - c3) * 0.5, tbY + 4.2, 'LÁMINA', {
      sizePt: 5.2,
      color: '#64748B',
      bold: true,
      align: 'center',
    });
    be.text(tbX + c3 + (tbW - c3) * 0.5, tbY + 10, config.sheetCode || 'A-01', {
      sizePt: 11,
      color: '#2563EB',
      bold: true,
      mono: true,
      align: 'center',
    });
    be.text(tbX + c3 + (tbW - c3) * 0.5, tbY + 19.5, `UNID: ${doc.modelSettings.units.toUpperCase()}`, {
      sizePt: 6.2,
      color: '#475569',
      mono: true,
      align: 'center',
    });
  }

  return {
    paperWidthMm: paperW,
    paperHeightMm: paperH,
    computedScaleDenominator: scaleDenom,
    totalAreaM2,
    fitsOnPaper,
  };
}

/**
 * Generates crisp architectural vector SVG for Live Sheet Preview & Iframe Printing
 */
export function generateBlueprintSVG(
  doc: CADProjectDocument,
  config: FloorplanPrintConfig
): { svg: string; stats: BlueprintComputationStats } {
  const [baseW, baseH] = PAPER_DIMS_MM[config.paperSize];
  const paperW = config.orientation === 'landscape' ? Math.max(baseW, baseH) : Math.min(baseW, baseH);
  const paperH = config.orientation === 'landscape' ? Math.min(baseW, baseH) : Math.max(baseW, baseH);

  const elements: string[] = [];

  const backend: DrawBackend = {
    line: (x1, y1, x2, y2, stroke, widthMm, dash) => {
      const dashAttr = dash ? ` stroke-dasharray="${dash[0]} ${dash[1]}"` : '';
      elements.push(
        `<line x1="${x1.toFixed(2)}" y1="${y1.toFixed(2)}" x2="${x2.toFixed(2)}" y2="${y2.toFixed(
          2
        )}" stroke="${stroke}" stroke-width="${widthMm}" stroke-linecap="round"${dashAttr} />`
      );
    },
    polygon: (pts, fill, stroke, widthMm = 0.25, holes) => {
      if (pts.length < 3) return;
      let d = `M ${pts[0][0].toFixed(2)} ${pts[0][1].toFixed(2)}`;
      for (let i = 1; i < pts.length; i++) {
        d += ` L ${pts[i][0].toFixed(2)} ${pts[i][1].toFixed(2)}`;
      }
      d += ' Z';
      if (holes) {
        for (const h of holes) {
          if (h.length < 3) continue;
          d += ` M ${h[0][0].toFixed(2)} ${h[0][1].toFixed(2)}`;
          for (let i = 1; i < h.length; i++) {
            d += ` L ${h[i][0].toFixed(2)} ${h[i][1].toFixed(2)}`;
          }
          d += ' Z';
        }
      }
      elements.push(
        `<path d="${d}" fill="${fill ?? 'none'}" fill-rule="evenodd" stroke="${
          stroke ?? 'none'
        }" stroke-width="${widthMm}" stroke-linejoin="round" />`
      );
    },
    polyline: (pts, stroke, widthMm, dash) => {
      if (pts.length < 2) return;
      const pStr = pts.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(' ');
      const dashAttr = dash ? ` stroke-dasharray="${dash[0]} ${dash[1]}"` : '';
      elements.push(
        `<polyline points="${pStr}" fill="none" stroke="${stroke}" stroke-width="${widthMm}" stroke-linecap="round" stroke-linejoin="round"${dashAttr} />`
      );
    },
    circle: (cx, cy, r, fill, stroke, widthMm = 0.22) => {
      elements.push(
        `<circle cx="${cx.toFixed(2)}" cy="${cy.toFixed(2)}" r="${r.toFixed(2)}" fill="${
          fill ?? 'none'
        }" stroke="${stroke ?? 'none'}" stroke-width="${widthMm}" />`
      );
    },
    text: (x, y, content, opts) => {
      const anchor =
        opts.align === 'center' ? 'middle' : opts.align === 'right' ? 'end' : 'start';
      const fontSizeMm = opts.sizePt * 0.3528;
      const family = opts.mono
        ? 'ui-monospace, SFMono-Regular, Menlo, monospace'
        : 'system-ui, -apple-system, Segoe UI, Roboto, sans-serif';
      const weight = opts.bold ? '700' : '500';
      const transform = opts.angleDeg
        ? ` transform="rotate(${opts.angleDeg} ${x.toFixed(2)} ${y.toFixed(2)})"`
        : '';
      if (opts.bgFill) {
        const approxW = Math.max(4, content.length * fontSizeMm * 0.62 + 1.4);
        const approxH = fontSizeMm * 1.35;
        const bx = opts.align === 'center' ? x - approxW * 0.5 : x - 0.5;
        const by = y - approxH * 0.52;
        elements.push(
          `<rect x="${bx.toFixed(2)}" y="${by.toFixed(2)}" width="${approxW.toFixed(
            2
          )}" height="${approxH.toFixed(2)}" rx="0.6" fill="${opts.bgFill}"${transform} />`
        );
      }
      elements.push(
        `<text x="${x.toFixed(2)}" y="${y.toFixed(2)}" fill="${
          opts.color
        }" font-family="${family}" font-size="${fontSizeMm.toFixed(
          2
        )}" font-weight="${weight}" text-anchor="${anchor}" dominant-baseline="central"${transform}>${escapeXml(
          content
        )}</text>`
      );
    },
  };

  const stats = renderBlueprintScene(doc, config, backend);

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${paperW} ${paperH}" width="${paperW}mm" height="${paperH}mm">
  <rect x="0" y="0" width="${paperW}" height="${paperH}" fill="#FFFFFF" />
  ${elements.join('\n  ')}
</svg>`;

  return { svg, stats };
}

/**
 * Generates & downloads a true crisp vector PDF architectural floorplan using jsPDF
 */
export function exportFloorplanPDF(
  doc: CADProjectDocument,
  config: FloorplanPrintConfig
): BlueprintComputationStats {
  const [baseW, baseH] = PAPER_DIMS_MM[config.paperSize];
  const paperW = config.orientation === 'landscape' ? Math.max(baseW, baseH) : Math.min(baseW, baseH);
  const paperH = config.orientation === 'landscape' ? Math.min(baseW, baseH) : Math.max(baseW, baseH);

  const pdf = new jsPDF({
    orientation: config.orientation,
    unit: 'mm',
    format: [paperW, paperH],
  });

  // White paper background
  pdf.setFillColor('#FFFFFF');
  pdf.rect(0, 0, paperW, paperH, 'F');

  const backend: DrawBackend = {
    line: (x1, y1, x2, y2, stroke, widthMm, dash) => {
      pdf.setDrawColor(stroke);
      pdf.setLineWidth(widthMm);
      if (dash) {
        pdf.setLineDashPattern(dash, 0);
      } else {
        pdf.setLineDashPattern([], 0);
      }
      pdf.line(x1, y1, x2, y2);
      pdf.setLineDashPattern([], 0);
    },
    polygon: (pts, fill, stroke, widthMm = 0.25, holes) => {
      if (pts.length < 3) return;
      if (fill) pdf.setFillColor(fill);
      if (stroke) {
        pdf.setDrawColor(stroke);
        pdf.setLineWidth(widthMm);
      }
      const style = fill && stroke ? 'FD' : fill ? 'F' : stroke ? 'D' : 'S';

      // Build relative path segments for jsPDF.lines
      const rel: [number, number][] = [];
      for (let i = 1; i < pts.length; i++) {
        rel.push([pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]]);
      }
      pdf.lines(rel, pts[0][0], pts[0][1], [1, 1], style, true);

      // Draw holes in white if present
      if (holes) {
        for (const h of holes) {
          if (h.length < 3) continue;
          pdf.setFillColor('#FFFFFF');
          const hRel: [number, number][] = [];
          for (let i = 1; i < h.length; i++) {
            hRel.push([h[i][0] - h[i - 1][0], h[i][1] - h[i - 1][1]]);
          }
          pdf.lines(hRel, h[0][0], h[0][1], [1, 1], stroke ? 'FD' : 'F', true);
        }
      }
    },
    polyline: (pts, stroke, widthMm, dash) => {
      if (pts.length < 2) return;
      pdf.setDrawColor(stroke);
      pdf.setLineWidth(widthMm);
      if (dash) pdf.setLineDashPattern(dash, 0);
      for (let i = 1; i < pts.length; i++) {
        pdf.line(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1]);
      }
      if (dash) pdf.setLineDashPattern([], 0);
    },
    circle: (cx, cy, r, fill, stroke, widthMm = 0.22) => {
      if (fill) pdf.setFillColor(fill);
      if (stroke) {
        pdf.setDrawColor(stroke);
        pdf.setLineWidth(widthMm);
      }
      const style = fill && stroke ? 'FD' : fill ? 'F' : 'D';
      pdf.circle(cx, cy, r, style);
    },
    text: (x, y, content, opts) => {
      pdf.setFont(opts.mono ? 'courier' : 'helvetica', opts.bold ? 'bold' : 'normal');
      pdf.setFontSize(opts.sizePt);
      if (opts.bgFill && !opts.angleDeg) {
        const tw = pdf.getTextWidth(content) + 1.6;
        const th = opts.sizePt * 0.3528 * 1.35;
        const bx = opts.align === 'center' ? x - tw * 0.5 : opts.align === 'right' ? x - tw : x - 0.5;
        pdf.setFillColor('#FFFFFF');
        pdf.rect(bx, y - th * 0.52, tw, th, 'F');
      }
      pdf.setTextColor(opts.color);
      pdf.text(content, x, y, {
        align: opts.align ?? 'left',
        baseline: opts.baseline ?? 'middle',
        angle: opts.angleDeg ? -opts.angleDeg : 0,
      });
    },
  };

  const stats = renderBlueprintScene(doc, config, backend);
  const safeName =
    (config.planTitle || doc.name).toLowerCase().replace(/[^a-z0-9]+/gi, '_') || 'plano';
  pdf.save(`${safeName}_plano.pdf`);
  return stats;
}

/**
 * Prints the architectural floorplan SVG cleanly via a hidden iframe (avoids window.open in iframes)
 */
export function printBlueprintViaIframe(
  svgMarkup: string,
  paperSize: PDFPaperSize,
  orientation: 'landscape' | 'portrait',
  title: string
): void {
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.setAttribute('aria-hidden', 'true');
  document.body.appendChild(iframe);

  const pageCssSize =
    paperSize === 'LETTER'
      ? 'letter'
      : paperSize === 'TABLOID'
      ? '11in 17in'
      : paperSize;

  const doc = iframe.contentDocument || iframe.contentWindow?.document;
  if (!doc) {
    document.body.removeChild(iframe);
    return;
  }

  doc.open();
  doc.write(`<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${escapeXml(title)}</title>
  <style>
    @page { size: ${pageCssSize} ${orientation}; margin: 0; }
    html, body { margin: 0; padding: 0; width: 100%; height: 100%; background: #fff; display: flex; align-items: center; justify-content: center; }
    svg { width: 100vw; height: 100vh; max-width: 100%; max-height: 100%; display: block; }
  </style>
</head>
<body>
  ${svgMarkup}
</body>
</html>`);
  doc.close();

  window.setTimeout(() => {
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } finally {
      window.setTimeout(() => {
        if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
      }, 2000);
    }
  }, 180);
}
