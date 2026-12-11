import { CadUnit, LineEntity, Vec3 } from '../types/cad';

export interface DXFAnalysis {
  detectedUnit: CadUnit;
  insunitsCode: number | null;
  medianSegmentLength: number;
  rawSpanX: number;
  rawSpanZ: number;
  suggestedMultiplier: number;
  suggestedWidthMeters: number;
  suggestedDepthMeters: number;
  entityCount: number;
  previewPolylines: [number, number][][];
}

/**
 * Extracts raw 2D polylines and line segments from an ASCII DXF file,
 * supporting LINE, LWPOLYLINE, POLYLINE (VERTEX), ARC, CIRCLE, and BLOCK/INSERT expansions.
 */
export function extractRawDXFPolylines(content: string): {
  polylines: Vec3[][];
  insunits: number | null;
} {
  const rawLines = content.split(/\r?\n/).map((l) => l.trim());
  const polylines: Vec3[][] = [];
  const blocks = new Map<string, Vec3[][]>();

  let insunits: number | null = null;
  let inBlocksSection = false;
  let curBlockName: string | null = null;
  let curBlockPolylines: Vec3[][] = [];

  let i = 0;
  while (i < rawLines.length - 1) {
    const code = rawLines[i];
    const val = rawLines[i + 1];

    // Detect Header $INSUNITS
    if (code === '9' && val === '$INSUNITS') {
      let j = i + 2;
      while (j < i + 12 && j < rawLines.length - 1) {
        if (rawLines[j] === '70') {
          const num = parseInt(rawLines[j + 1], 10);
          if (!Number.isNaN(num) && num > 0) {
            insunits = num;
          }
          break;
        }
        j += 2;
      }
    }

    // Section tracking
    if (code === '0' && val === 'SECTION') {
      if (rawLines[i + 2] === '2') {
        const secName = rawLines[i + 3];
        inBlocksSection = secName === 'BLOCKS';
      }
    } else if (code === '0' && val === 'ENDSEC') {
      inBlocksSection = false;
    }

    // Block definition tracking
    if (inBlocksSection) {
      if (code === '0' && val === 'BLOCK') {
        let bName = '';
        let j = i + 2;
        while (j < rawLines.length - 1 && rawLines[j] !== '0') {
          if (rawLines[j] === '2') bName = rawLines[j + 1];
          j += 2;
        }
        curBlockName = bName || `block_${blocks.size}`;
        curBlockPolylines = [];
      } else if (code === '0' && val === 'ENDBLK') {
        if (curBlockName) {
          blocks.set(curBlockName, curBlockPolylines);
        }
        curBlockName = null;
        curBlockPolylines = [];
      }
    }

    const targetList = inBlocksSection && curBlockName ? curBlockPolylines : polylines;

    // 1. LINE
    if (code === '0' && val === 'LINE') {
      let x1 = 0,
        y1 = 0,
        x2 = 0,
        y2 = 0;
      i += 2;
      while (i < rawLines.length - 1 && rawLines[i] !== '0') {
        const c = rawLines[i];
        const v = rawLines[i + 1];
        if (c === '10') x1 = parseFloat(v) || 0;
        else if (c === '20') y1 = parseFloat(v) || 0;
        else if (c === '11') x2 = parseFloat(v) || 0;
        else if (c === '21') y2 = parseFloat(v) || 0;
        i += 2;
      }
      targetList.push([
        { x: x1, y: 0.01, z: -y1 },
        { x: x2, y: 0.01, z: -y2 },
      ]);
      continue;
    }

    // 2. LWPOLYLINE
    if (code === '0' && val === 'LWPOLYLINE') {
      const pts: Vec3[] = [];
      let closed = false;
      let curX: number | null = null;
      i += 2;
      while (i < rawLines.length - 1 && rawLines[i] !== '0') {
        const c = rawLines[i];
        const v = rawLines[i + 1];
        if (c === '70') {
          closed = (parseInt(v, 10) & 1) === 1;
        } else if (c === '10') {
          curX = parseFloat(v) || 0;
        } else if (c === '20' && curX !== null) {
          const curY = parseFloat(v) || 0;
          pts.push({ x: curX, y: 0.01, z: -curY });
          curX = null;
        }
        i += 2;
      }
      if (closed && pts.length > 2) pts.push({ ...pts[0] });
      if (pts.length >= 2) targetList.push(pts);
      continue;
    }

    // 3. Old-style POLYLINE (with VERTEX sub-entities)
    if (code === '0' && val === 'POLYLINE') {
      const pts: Vec3[] = [];
      let closed = false;
      i += 2;
      while (i < rawLines.length - 1) {
        const subCode = rawLines[i];
        const subVal = rawLines[i + 1];
        if (subCode === '0' && subVal === 'SEQEND') {
          i += 2;
          break;
        }
        if (subCode === '70') {
          closed = (parseInt(subVal, 10) & 1) === 1;
        }
        if (subCode === '0' && subVal === 'VERTEX') {
          let vx = 0,
            vy = 0;
          i += 2;
          while (i < rawLines.length - 1 && rawLines[i] !== '0') {
            if (rawLines[i] === '10') vx = parseFloat(rawLines[i + 1]) || 0;
            else if (rawLines[i] === '20') vy = parseFloat(rawLines[i + 1]) || 0;
            i += 2;
          }
          pts.push({ x: vx, y: 0.01, z: -vy });
          continue;
        }
        i += 2;
      }
      if (closed && pts.length > 2) pts.push({ ...pts[0] });
      if (pts.length >= 2) targetList.push(pts);
      continue;
    }

    // 4. ARC
    if (code === '0' && val === 'ARC') {
      let cx = 0,
        cy = 0,
        r = 1,
        startDeg = 0,
        endDeg = 360;
      i += 2;
      while (i < rawLines.length - 1 && rawLines[i] !== '0') {
        const c = rawLines[i];
        const v = rawLines[i + 1];
        if (c === '10') cx = parseFloat(v) || 0;
        else if (c === '20') cy = parseFloat(v) || 0;
        else if (c === '40') r = parseFloat(v) || 1;
        else if (c === '50') startDeg = parseFloat(v) || 0;
        else if (c === '51') endDeg = parseFloat(v) || 0;
        i += 2;
      }
      const a1 = (startDeg * Math.PI) / 180;
      let a2 = (endDeg * Math.PI) / 180;
      if (a2 <= a1) a2 += Math.PI * 2;
      const arcSpan = a2 - a1;
      const segs = Math.max(6, Math.min(32, Math.round((arcSpan / (Math.PI * 2)) * 24)));
      const pts: Vec3[] = [];
      for (let s = 0; s <= segs; s++) {
        const ang = a1 + (s / segs) * arcSpan;
        pts.push({
          x: cx + Math.cos(ang) * r,
          y: 0.01,
          z: -(cy + Math.sin(ang) * r),
        });
      }
      if (pts.length >= 2) targetList.push(pts);
      continue;
    }

    // 5. CIRCLE
    if (code === '0' && val === 'CIRCLE') {
      let cx = 0,
        cy = 0,
        r = 1;
      i += 2;
      while (i < rawLines.length - 1 && rawLines[i] !== '0') {
        const c = rawLines[i];
        const v = rawLines[i + 1];
        if (c === '10') cx = parseFloat(v) || 0;
        else if (c === '20') cy = parseFloat(v) || 0;
        else if (c === '40') r = parseFloat(v) || 1;
        i += 2;
      }
      const segs = 24;
      const pts: Vec3[] = [];
      for (let s = 0; s <= segs; s++) {
        const a = (s / segs) * Math.PI * 2;
        pts.push({
          x: cx + Math.cos(a) * r,
          y: 0.01,
          z: -(cy + Math.sin(a) * r),
        });
      }
      targetList.push(pts);
      continue;
    }

    // 6. INSERT (Block References)
    if (code === '0' && val === 'INSERT' && !inBlocksSection) {
      let bName = '';
      let ix = 0,
        iy = 0,
        scaleX = 1,
        scaleY = 1,
        rotDeg = 0;
      i += 2;
      while (i < rawLines.length - 1 && rawLines[i] !== '0') {
        const c = rawLines[i];
        const v = rawLines[i + 1];
        if (c === '2') bName = v;
        else if (c === '10') ix = parseFloat(v) || 0;
        else if (c === '20') iy = parseFloat(v) || 0;
        else if (c === '41') scaleX = parseFloat(v) || 1;
        else if (c === '42') scaleY = parseFloat(v) || 1;
        else if (c === '50') rotDeg = parseFloat(v) || 0;
        i += 2;
      }
      const blockPolys = blocks.get(bName);
      if (blockPolys && blockPolys.length > 0) {
        const rotRad = (rotDeg * Math.PI) / 180;
        const cos = Math.cos(rotRad);
        const sin = Math.sin(rotRad);
        for (const bp of blockPolys) {
          const transformed: Vec3[] = bp.map((p) => {
            const bx = p.x * scaleX;
            const by = -p.z * scaleY;
            const rx = bx * cos - by * sin + ix;
            const ry = bx * sin + by * cos + iy;
            return { x: rx, y: 0.01, z: -ry };
          });
          polylines.push(transformed);
        }
      }
      continue;
    }

    i += 2;
  }

  return { polylines, insunits };
}

/**
 * Calculates unit scale multiplier from an explicit CadUnit
 */
export function getUnitScaleFactor(unit: CadUnit): number {
  switch (unit) {
    case 'm':
      return 1.0;
    case 'cm':
      return 0.01;
    case 'mm':
      return 0.001;
    case 'in':
      return 0.0254;
    case 'ft':
      return 0.3048;
    case 'auto':
    default:
      return 1.0;
  }
}

/**
 * Robustly determines the real-world architectural unit and scale multiplier for a DXF drawing.
 * Discards false-positive $INSUNITS headers (e.g. AutoCAD metric templates defaulting to 4=mm
 * even when the user drew 1 unit = 1 meter).
 */
export function detectArchitecturalUnit(
  rawSpanX: number,
  rawSpanZ: number,
  medianSegmentLength: number,
  insunits: number | null
): { unit: CadUnit; suggestedMultiplier: number; reason: string } {
  const maxSpan = Math.max(rawSpanX, rawSpanZ);

  // 1. If explicit $INSUNITS is present, ONLY accept it if the resulting plan is realistic (2.5m to 350m).
  // AutoCAD metric templates (acadiso.dwt) set $INSUNITS=4 (mm) by default.
  // When users draw a 15m house with 1 unit = 1 meter, treating it as mm divides it by 1000
  // resulting in 0.015m (1.5 cm) — a tiny microscopic dot! We discard $INSUNITS in that case.
  if (insunits !== null && insunits > 0) {
    let headerUnit: CadUnit | null = null;
    if (insunits === 6) headerUnit = 'm';
    else if (insunits === 5) headerUnit = 'cm';
    else if (insunits === 4) headerUnit = 'mm';
    else if (insunits === 1) headerUnit = 'in';
    else if (insunits === 2) headerUnit = 'ft';

    if (headerUnit) {
      const resultingSpan = maxSpan * getUnitScaleFactor(headerUnit);
      if (resultingSpan >= 2.5 && resultingSpan <= 350) {
        return {
          unit: headerUnit,
          suggestedMultiplier: 1.0,
          reason: `Cabecera DXF válida ($INSUNITS=${insunits})`,
        };
      }
    }
  }

  // 2. Direct Architectural Dimensions in METERS (< 250 units):
  // In architecture, houses and buildings are between 5m and 120m.
  // If maxSpan < 250 units, treating as mm gives < 0.25m (25 cm) which is impossible for a house.
  // Therefore any architectural drawing with maxSpan < 250 IS DRAWN IN METERS (1 unit = 1 meter).
  if (maxSpan < 250) {
    return {
      unit: 'm',
      suggestedMultiplier: 1.0,
      reason: 'Medidas arquitectónicas directas en metros (< 250 unidades)',
    };
  }

  // 3. Centimeter drawings (250 <= maxSpan < 3,000 units):
  // 1000 cm = 10.0m; 2000 cm = 20.0m (typical residential or commercial footprint!).
  if (maxSpan < 3000) {
    return {
      unit: 'cm',
      suggestedMultiplier: 1.0,
      reason: 'Medidas estándar en centímetros (250 a 3,000 unidades)',
    };
  }

  // 4. Millimeter drawings (maxSpan >= 3,000 units):
  // 10,000 mm = 10.0m; 25,000 mm = 25.0m.
  return {
    unit: 'mm',
    suggestedMultiplier: 1.0,
    reason: 'Medidas de ingeniería en milímetros (>= 3,000 unidades)',
  };
}

/**
 * Robustly inspects an ASCII DXF file and determines its true architectural unit,
 * raw bounding dimensions, and median segment length with outlier rejection.
 */
export function analyzeDXFFile(content: string): DXFAnalysis {
  const { polylines, insunits } = extractRawDXFPolylines(content);

  const xs: number[] = [];
  const zs: number[] = [];
  const segmentLengths: number[] = [];

  for (const poly of polylines) {
    for (let pIdx = 0; pIdx < poly.length; pIdx++) {
      const p = poly[pIdx];
      xs.push(p.x);
      zs.push(p.z);

      if (pIdx > 0) {
        const prev = poly[pIdx - 1];
        const dist = Math.hypot(p.x - prev.x, p.z - prev.z);
        if (dist > 0.005) segmentLengths.push(dist);
      }
    }
  }

  let minX = Infinity,
    maxX = -Infinity,
    minZ = Infinity,
    maxZ = -Infinity;

  if (xs.length > 20) {
    xs.sort((a, b) => a - b);
    zs.sort((a, b) => a - b);
    // Discard extreme 0.5% outliers to prevent stray survey pins or origin markers from distorting bounds
    const lowIdx = Math.floor(xs.length * 0.005);
    const highIdx = Math.min(xs.length - 1, Math.floor(xs.length * 0.995));
    minX = xs[lowIdx];
    maxX = xs[highIdx];
    minZ = zs[lowIdx];
    maxZ = zs[highIdx];
  } else {
    for (let i = 0; i < xs.length; i++) {
      if (xs[i] < minX) minX = xs[i];
      if (xs[i] > maxX) maxX = xs[i];
      if (zs[i] < minZ) minZ = zs[i];
      if (zs[i] > maxZ) maxZ = zs[i];
    }
  }

  const rawSpanX = Number.isFinite(maxX - minX) ? Math.max(0.1, maxX - minX) : 10;
  const rawSpanZ = Number.isFinite(maxZ - minZ) ? Math.max(0.1, maxZ - minZ) : 10;

  segmentLengths.sort((a, b) => a - b);
  const medianSegmentLength =
    segmentLengths.length > 0
      ? segmentLengths[Math.floor(segmentLengths.length / 2)]
      : 3.5;

  const detection = detectArchitecturalUnit(rawSpanX, rawSpanZ, medianSegmentLength, insunits);
  const detectedUnit = detection.unit;
  let suggestedMultiplier = detection.suggestedMultiplier;

  // Anti-microscopic safeguard: ensure building is at least 3m to 150m wide
  const baseFactor = getUnitScaleFactor(detectedUnit);
  let estWidth = rawSpanX * baseFactor * suggestedMultiplier;
  if (estWidth < 1.5) {
    if (estWidth * 1000 >= 3 && estWidth * 1000 <= 200) {
      suggestedMultiplier *= 1000;
    } else if (estWidth * 100 >= 3 && estWidth * 100 <= 200) {
      suggestedMultiplier *= 100;
    } else if (estWidth * 10 >= 3 && estWidth * 10 <= 200) {
      suggestedMultiplier *= 10;
    }
  }

  const suggestedWidthMeters = Number((rawSpanX * baseFactor * suggestedMultiplier).toFixed(2));
  const suggestedDepthMeters = Number((rawSpanZ * baseFactor * suggestedMultiplier).toFixed(2));

  // Generate normalized preview coordinates (0..100)
  const cx = (minX + maxX) * 0.5;
  const cz = (minZ + maxZ) * 0.5;
  const maxSpan = Math.max(rawSpanX, rawSpanZ, 0.001);
  const previewPolylines: [number, number][][] = polylines.slice(0, 400).map((poly) =>
    poly.map((p) => [
      Number((((p.x - cx) / maxSpan) * 90 + 50).toFixed(2)),
      Number((((-p.z + cz) / maxSpan) * 90 + 50).toFixed(2)),
    ])
  );

  return {
    detectedUnit,
    insunitsCode: insunits,
    medianSegmentLength,
    rawSpanX,
    rawSpanZ,
    suggestedMultiplier,
    suggestedWidthMeters,
    suggestedDepthMeters,
    entityCount: polylines.length,
    previewPolylines,
  };
}

/**
 * Parses an ASCII DXF file into centered, correctly scaled LineEntities.
 */
export function parseDXFToLineEntities(
  content: string,
  tagId: string,
  unit: CadUnit = 'auto',
  customMultiplier: number = 1.0,
  visible: boolean = true
): LineEntity[] {
  const { polylines, insunits } = extractRawDXFPolylines(content);
  if (polylines.length === 0) return [];

  const xs: number[] = [];
  const zs: number[] = [];
  const segmentLengths: number[] = [];

  for (const poly of polylines) {
    for (let pIdx = 0; pIdx < poly.length; pIdx++) {
      const p = poly[pIdx];
      xs.push(p.x);
      zs.push(p.z);

      if (pIdx > 0) {
        const prev = poly[pIdx - 1];
        const dist = Math.hypot(p.x - prev.x, p.z - prev.z);
        if (dist > 0.005) segmentLengths.push(dist);
      }
    }
  }

  let minX = Infinity,
    maxX = -Infinity,
    minZ = Infinity,
    maxZ = -Infinity;

  if (xs.length > 20) {
    xs.sort((a, b) => a - b);
    zs.sort((a, b) => a - b);
    const lowIdx = Math.floor(xs.length * 0.005);
    const highIdx = Math.min(xs.length - 1, Math.floor(xs.length * 0.995));
    minX = xs[lowIdx];
    maxX = xs[highIdx];
    minZ = zs[lowIdx];
    maxZ = zs[highIdx];
  } else {
    for (let i = 0; i < xs.length; i++) {
      if (xs[i] < minX) minX = xs[i];
      if (xs[i] > maxX) maxX = xs[i];
      if (zs[i] < minZ) minZ = zs[i];
      if (zs[i] > maxZ) maxZ = zs[i];
    }
  }

  const rawSpanX = Number.isFinite(maxX - minX) ? Math.max(0.1, maxX - minX) : 10;
  const rawSpanZ = Number.isFinite(maxZ - minZ) ? Math.max(0.1, maxZ - minZ) : 10;

  segmentLengths.sort((a, b) => a - b);
  const medianSegmentLength =
    segmentLengths.length > 0
      ? segmentLengths[Math.floor(segmentLengths.length / 2)]
      : 3.5;

  let effectiveUnit: CadUnit = unit;
  let effectiveMultiplier = customMultiplier;

  if (effectiveUnit === 'auto') {
    const detection = detectArchitecturalUnit(rawSpanX, rawSpanZ, medianSegmentLength, insunits);
    effectiveUnit = detection.unit;
    if (effectiveMultiplier === 1.0 && detection.suggestedMultiplier !== 1.0) {
      effectiveMultiplier = detection.suggestedMultiplier;
    }
  }

  // Anti-microscopic safeguard: if span would be < 1.5 meters, auto-boost scale
  const baseScale = getUnitScaleFactor(effectiveUnit);
  let currentWidth = rawSpanX * baseScale * effectiveMultiplier;
  if (currentWidth < 1.5) {
    if (currentWidth * 1000 >= 3 && currentWidth * 1000 <= 200) {
      effectiveMultiplier *= 1000;
    } else if (currentWidth * 100 >= 3 && currentWidth * 100 <= 200) {
      effectiveMultiplier *= 100;
    } else if (currentWidth * 10 >= 3 && currentWidth * 10 <= 200) {
      effectiveMultiplier *= 10;
    }
  }

  const totalScale = baseScale * Math.max(0.0001, effectiveMultiplier);

  const cx = (minX + maxX) * 0.5;
  const cz = (minZ + maxZ) * 0.5;
  const stamp = Date.now();

  return polylines.map((pts, idx) => ({
    id: `dxf_${stamp}_${idx}`,
    kind: 'line' as const,
    name: `Plano CAD #${idx + 1}`,
    tagId,
    color: '#0284C7',
    points: pts.map((p) => ({
      x: Number(((p.x - cx) * totalScale).toFixed(4)),
      y: 0.01,
      z: Number(((p.z - cz) * totalScale).toFixed(4)),
    })),
    locked: false,
    visible,
  }));
}
