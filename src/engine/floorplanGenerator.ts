import {
  CADEntity,
  ComponentEntity,
  ComponentPresetId,
  DimensionAnnotation,
  ExtrusionEntity,
  ModelSettings,
} from '../types/cad';
import { COMPONENT_PRESET_META } from './geometry';

export type FloorplanPresetId =
  | 'studio_loft'
  | 'apt_1br'
  | 'house_2br'
  | 'office_suite';

export interface FloorplanPresetMeta {
  id: FloorplanPresetId;
  name: string;
  subtitle: string;
  areaLabel: string;
  dimensionsLabel: string;
}

export const FLOORPLAN_PRESETS: FloorplanPresetMeta[] = [
  {
    id: 'studio_loft',
    name: 'Estudio / Loft Amueblado',
    subtitle: 'Sala, cocina, comedor, dormitorio y baño completo',
    areaLabel: '38.0 m²',
    dimensionsLabel: '7.6 × 5.0 m',
  },
  {
    id: 'apt_1br',
    name: 'Apartamento 1 Habitación',
    subtitle: 'Sala-comedor con isla, dormitorio principal y baño',
    areaLabel: '54.0 m²',
    dimensionsLabel: '9.0 × 6.0 m',
  },
  {
    id: 'house_2br',
    name: 'Vivienda 2 Habitaciones',
    subtitle: '2 dormitorios, sala, comedor 6p, cocina y baño',
    areaLabel: '82.1 m²',
    dimensionsLabel: '10.8 × 7.6 m',
  },
  {
    id: 'office_suite',
    name: 'Oficina / Estudio Profesional',
    subtitle: 'Recepción, sala de juntas, puestos y baño',
    areaLabel: '48.0 m²',
    dimensionsLabel: '8.0 × 6.0 m',
  },
];

let uidCounter = 1;
function uid(prefix: string): string {
  uidCounter += 1;
  return `${prefix}_${Date.now().toString(36)}_${uidCounter}`;
}

function yawQuat(yawRad: number) {
  return {
    x: 0,
    y: Number(Math.sin(yawRad * 0.5).toFixed(5)),
    z: 0,
    w: Number(Math.cos(yawRad * 0.5).toFixed(5)),
  };
}

function makeWall(
  x1: number,
  z1: number,
  x2: number,
  z2: number,
  thickness: number,
  height: number,
  name = 'Muro',
  materialId = 'plaster_white',
  elevation = 0
): ExtrusionEntity {
  const dx = x2 - x1;
  const dz = z2 - z1;
  const len = Math.hypot(dx, dz);
  const rotY = Math.atan2(-dz, dx);
  const hw = len * 0.5;
  const ht = thickness * 0.5;
  return {
    id: uid('wall'),
    kind: 'extrusion',
    name,
    tagId: 'tag_walls',
    materialId,
    archRole: 'wall',
    position: {
      x: Number(((x1 + x2) * 0.5).toFixed(4)),
      y: Number(elevation.toFixed(4)),
      z: Number(((z1 + z2) * 0.5).toFixed(4)),
    },
    quaternion: yawQuat(rotY),
    scale: { x: 1, y: 1, z: 1 },
    profile: [
      [-hw, -ht],
      [hw, -ht],
      [hw, ht],
      [-hw, ht],
    ],
    height,
    castShadow: true,
    receiveShadow: true,
    locked: false,
    visible: true,
  };
}

/**
 * Helper to create a wall segment with an automatic doorway opening + overhead lintel
 */
function makeWallWithDoorway(
  x1: number,
  z1: number,
  x2: number,
  z2: number,
  doorT: number, // 0..1 normalized position along wall
  doorWidth: number,
  thickness: number,
  wallHeight: number,
  name = 'Muro'
): ExtrusionEntity[] {
  const dx = x2 - x1;
  const dz = z2 - z1;
  const len = Math.hypot(dx, dz);
  if (len <= doorWidth + 0.15) {
    return [makeWall(x1, z1, x2, z2, thickness, wallHeight, name)];
  }
  const ux = dx / len;
  const uz = dz / len;
  const centerDist = Math.max(doorWidth * 0.5 + 0.08, Math.min(len - doorWidth * 0.5 - 0.08, doorT * len));
  const gapStart = centerDist - doorWidth * 0.5;
  const gapEnd = centerDist + doorWidth * 0.5;

  const out: ExtrusionEntity[] = [];
  if (gapStart > 0.06) {
    out.push(
      makeWall(
        x1,
        z1,
        x1 + ux * gapStart,
        z1 + uz * gapStart,
        thickness,
        wallHeight,
        `${name} A`
      )
    );
  }
  if (len - gapEnd > 0.06) {
    out.push(
      makeWall(
        x1 + ux * gapEnd,
        z1 + uz * gapEnd,
        x2,
        z2,
        thickness,
        wallHeight,
        `${name} B`
      )
    );
  }
  // Overhead lintel above 2.15m door frame
  const lintelH = Math.max(0.15, wallHeight - 2.15);
  if (wallHeight > 2.2) {
    out.push(
      makeWall(
        x1 + ux * gapStart,
        z1 + uz * gapStart,
        x1 + ux * gapEnd,
        z1 + uz * gapEnd,
        thickness,
        lintelH,
        `Dintel ${name}`,
        'plaster_white',
        2.15
      )
    );
  }
  return out;
}

function makeRoomFloor(
  name: string,
  cx: number,
  cz: number,
  width: number,
  depth: number,
  materialId = 'floor_parquet_oak'
): ExtrusionEntity {
  const hw = width * 0.5;
  const hd = depth * 0.5;
  return {
    id: uid('floor'),
    kind: 'extrusion',
    name,
    tagId: 'tag_structure',
    materialId,
    archRole: 'floor',
    position: { x: Number(cx.toFixed(4)), y: 0, z: Number(cz.toFixed(4)) },
    quaternion: { x: 0, y: 0, z: 0, w: 1 },
    scale: { x: 1, y: 1, z: 1 },
    profile: [
      [-hw, -hd],
      [hw, -hd],
      [hw, hd],
      [-hw, hd],
    ],
    height: 0.06,
    castShadow: false,
    receiveShadow: true,
    locked: false,
    visible: true,
  };
}

function makeComp(
  presetId: ComponentPresetId,
  x: number,
  z: number,
  yawRad = 0,
  overrideName?: string,
  overrideMaterialId?: string,
  elevationOverride?: number
): ComponentEntity {
  const meta = COMPONENT_PRESET_META[presetId];
  return {
    id: uid('comp'),
    kind: 'component',
    presetId,
    name: overrideName ?? meta.name,
    tagId: meta.defaultTagId,
    materialId: overrideMaterialId ?? meta.defaultMaterialId,
    position: {
      x: Number(x.toFixed(4)),
      y: Number((elevationOverride ?? meta.defaultElevation ?? 0).toFixed(4)),
      z: Number(z.toFixed(4)),
    },
    quaternion: yawQuat(yawRad),
    scale: { x: 1, y: 1, z: 1 },
    castShadow: true,
    receiveShadow: true,
    locked: false,
    visible: true,
  };
}

function makeDim(
  x1: number,
  z1: number,
  x2: number,
  z2: number,
  ox: number,
  oz: number,
  y = 0.08
): DimensionAnnotation {
  return {
    id: uid('dim'),
    start: { x: Number(x1.toFixed(3)), y, z: Number(z1.toFixed(3)) },
    end: { x: Number(x2.toFixed(3)), y, z: Number(z2.toFixed(3)) },
    offset: { x: Number(ox.toFixed(3)), y: 0, z: Number(oz.toFixed(3)) },
    tagId: 'tag_dimensions',
  };
}

/**
 * Generates clean automatic exterior + interior room/wall dimensions for any CAD model.
 */
export function generateAutoDimensions(entities: CADEntity[]): DimensionAnnotation[] {
  const dims: DimensionAnnotation[] = [];
  const seenKeys = new Set<string>();

  const registerDim = (
    x1: number,
    z1: number,
    x2: number,
    z2: number,
    ox: number,
    oz: number
  ) => {
    const len = Math.hypot(x2 - x1, z2 - z1);
    if (len < 0.35) return;
    const pA = `${x1.toFixed(2)},${z1.toFixed(2)}`;
    const pB = `${x2.toFixed(2)},${z2.toFixed(2)}`;
    const key = pA < pB ? `${pA}|${pB}` : `${pB}|${pA}`;
    if (seenKeys.has(key)) return;
    seenKeys.add(key);
    dims.push(makeDim(x1, z1, x2, z2, ox, oz));
  };

  let gMinX = Infinity;
  let gMaxX = -Infinity;
  let gMinZ = Infinity;
  let gMaxZ = -Infinity;

  const floors: { name: string; minX: number; maxX: number; minZ: number; maxZ: number }[] = [];

  for (const ent of entities) {
    if (!ent.visible || ent.kind !== 'extrusion') continue;
    const { quaternion: q, position: p, scale: s, profile } = ent;
    // Transform 2D profile corners into world XZ
    const cosY = 1 - 2 * (q.y * q.y + q.z * q.z);
    const sinY = 2 * (q.w * q.y - q.x * q.z);

    let eMinX = Infinity,
      eMaxX = -Infinity,
      eMinZ = Infinity,
      eMaxZ = -Infinity;
    for (const [lx, lz] of profile) {
      const sx = lx * s.x;
      const sz = lz * s.z;
      const wx = p.x + sx * cosY + sz * sinY;
      const wz = p.z - sx * sinY + sz * cosY;
      if (wx < eMinX) eMinX = wx;
      if (wx > eMaxX) eMaxX = wx;
      if (wz < eMinZ) eMinZ = wz;
      if (wz > eMaxZ) eMaxZ = wz;
    }

    if (eMinX < gMinX) gMinX = eMinX;
    if (eMaxX > gMaxX) gMaxX = eMaxX;
    if (eMinZ < gMinZ) gMinZ = eMinZ;
    if (eMaxZ > gMaxZ) gMaxZ = eMaxZ;

    if (ent.archRole === 'floor') {
      floors.push({
        name: ent.name,
        minX: eMinX,
        maxX: eMaxX,
        minZ: eMinZ,
        maxZ: eMaxZ,
      });
    }
  }

  // Overall perimeter dimensions
  if (Number.isFinite(gMinX) && Number.isFinite(gMinZ)) {
    const totalW = gMaxX - gMinX;
    const totalD = gMaxZ - gMinZ;
    if (totalW > 0.5 && totalD > 0.5) {
      registerDim(gMinX, gMaxZ, gMaxX, gMaxZ, 0, 1.05);
      registerDim(gMinX, gMinZ, gMaxX, gMinZ, 0, -1.05);
      registerDim(gMinX, gMinZ, gMinX, gMaxZ, -1.05, 0);
      registerDim(gMaxX, gMinZ, gMaxX, gMaxZ, 1.05, 0);
    }
  }

  // Per-room interior clear dimensions
  for (const f of floors) {
    const rw = f.maxX - f.minX;
    const rd = f.maxZ - f.minZ;
    if (rw < 0.8 || rd < 0.8) continue;
    const midZ = (f.minZ + f.maxZ) * 0.5;
    const midX = (f.minX + f.maxX) * 0.5;
    registerDim(f.minX, midZ, f.maxX, midZ, 0, -0.35);
    registerDim(midX, f.minZ, midX, f.maxZ, 0.35, 0);
  }

  return dims;
}

/**
 * Generates full furnished & dimensioned architectural floorplans ready for 2D/3D & PDF export.
 */
export function createFurnishedFloorplanPreset(
  preset: FloorplanPresetId,
  settings: ModelSettings
): {
  name: string;
  entities: CADEntity[];
  dimensions: DimensionAnnotation[];
} {
  const t = Math.max(0.12, Math.min(0.28, settings.wallThickness || 0.18));
  const h = Math.max(2.4, settings.wallHeight || 2.8);
  const entities: CADEntity[] = [];

  if (preset === 'studio_loft') {
    // 7.6m x 5.0m centered at origin -> X: [-3.8, 3.8], Z: [-2.5, 2.5]
    // West zone: Living + Kitchen (-3.8 .. 0.4)
    // East North: Bathroom (0.4 .. 3.8, -2.5 .. -0.3)
    // East South: Bedroom (0.4 .. 3.8, -0.3 .. 2.5)
    entities.push(
      makeRoomFloor('Sala · Cocina', -1.7, 0.0, 4.2, 5.0, 'floor_parquet_oak'),
      makeRoomFloor('Baño', 2.1, -1.4, 3.4, 2.2, 'ceramic_sand'),
      makeRoomFloor('Dormitorio', 2.1, 1.1, 3.4, 2.8, 'floor_parquet_oak')
    );

    // Perimeter walls
    entities.push(
      makeWall(-3.8 - t * 0.5, -2.5, 3.8 + t * 0.5, -2.5, t, h, 'Muro Norte'),
      ...makeWallWithDoorway(-3.8 - t * 0.5, 2.5, 3.8 + t * 0.5, 2.5, 0.16, 1.0, t, h, 'Muro Sur'),
      makeWall(-3.8, -2.5 + t * 0.5, -3.8, 2.5 - t * 0.5, t, h, 'Muro Oeste'),
      makeWall(3.8, -2.5 + t * 0.5, 3.8, 2.5 - t * 0.5, t, h, 'Muro Este')
    );

    // Interior partitions (dividing X = 0.4 and Z = -0.3)
    entities.push(
      ...makeWallWithDoorway(0.4, -2.5 + t * 0.5, 0.4, -0.3, 0.5, 0.85, t * 0.8, h, 'Tabique Baño'),
      ...makeWallWithDoorway(0.4, -0.3, 0.4, 2.5 - t * 0.5, 0.48, 0.95, t * 0.8, h, 'Tabique Dormitorio'),
      makeWall(0.4 + t * 0.4, -0.3, 3.8 - t * 0.5, -0.3, t * 0.8, h, 'Tabique Divisor')
    );

    // Doors & Windows
    entities.push(
      makeComp('door', -2.58, 2.5, 0, 'Puerta Acceso'),
      makeComp('door', 0.4, -1.4, Math.PI * 0.5, 'Puerta Baño'),
      makeComp('door', 0.4, 1.04, Math.PI * 0.5, 'Puerta Dormitorio'),
      makeComp('window_french', -0.9, -2.5, 0, 'Ventanal Norte'),
      makeComp('window', 2.2, 2.5, Math.PI, 'Ventana Dormitorio'),
      makeComp('window', 3.8, -1.4, -Math.PI * 0.5, 'Ventana Baño')
    );

    // Furniture: Kitchen (NW), Living (SW), Bathroom (NE), Bedroom (SE)
    entities.push(
      makeComp('kitchen_counter', -2.35, -2.08, 0),
      makeComp('fridge', -0.45, -2.05, 0),
      makeComp('kitchen_island', -1.8, -0.65, 0),
      makeComp('rug_rect', -1.45, 1.05, 0),
      makeComp('sofa_l', -2.4, 0.9, Math.PI * 0.5),
      makeComp('coffee_table', -1.45, 1.05, 0),
      makeComp('tv_console', 0.08, 1.05, -Math.PI * 0.5),
      makeComp('bath_shower', 3.15, -1.85, Math.PI),
      makeComp('bath_wc', 2.15, -2.05, 0),
      makeComp('bath_sink', 1.25, -2.15, 0),
      makeComp('bed_double', 2.35, 1.25, -Math.PI * 0.5),
      makeComp('wardrobe', 1.55, 0.12, 0)
    );

    const dims = [
      ...generateAutoDimensions(entities),
      makeDim(-3.8, 2.5, 0.4, 2.5, 0, 0.55),
      makeDim(0.4, 2.5, 3.8, 2.5, 0, 0.55),
      makeDim(3.8, -2.5, 3.8, -0.3, 0.55, 0),
      makeDim(3.8, -0.3, 3.8, 2.5, 0.55, 0),
    ];

    return {
      name: 'Estudio Loft Amueblado',
      entities,
      dimensions: dims,
    };
  }

  if (preset === 'apt_1br') {
    // 9.0m x 6.0m -> X: [-4.5, 4.5], Z: [-3.0, 3.0]
    // Left half (-4.5 .. 0.5): Sala + Comedor + Cocina
    // Right top (0.5 .. 4.5, -3.0 .. -0.5): Baño (0.5..2.9) + Vestidor
    // Right bottom (0.5 .. 4.5, -0.5 .. 3.0): Dormitorio Principal
    entities.push(
      makeRoomFloor('Sala · Comedor', -2.0, 0.6, 5.0, 4.8, 'floor_parquet_oak'),
      makeRoomFloor('Cocina', -2.0, -2.1, 5.0, 1.8, 'stone_terrazzo'),
      makeRoomFloor('Baño Principal', 2.5, -1.75, 4.0, 2.5, 'ceramic_sand'),
      makeRoomFloor('Dormitorio Principal', 2.5, 1.25, 4.0, 3.5, 'floor_parquet_oak')
    );

    entities.push(
      makeWall(-4.5 - t * 0.5, -3.0, 4.5 + t * 0.5, -3.0, t, h, 'Fachada Norte'),
      ...makeWallWithDoorway(-4.5 - t * 0.5, 3.0, 4.5 + t * 0.5, 3.0, 0.09, 1.0, t, h, 'Fachada Sur'),
      makeWall(-4.5, -3.0 + t * 0.5, -4.5, 3.0 - t * 0.5, t, h, 'Fachada Oeste'),
      makeWall(4.5, -3.0 + t * 0.5, 4.5, 3.0 - t * 0.5, t, h, 'Fachada Este'),
      ...makeWallWithDoorway(0.5, -3.0 + t * 0.5, 0.5, -0.5, 0.55, 0.85, t * 0.8, h, 'Tabique Baño'),
      ...makeWallWithDoorway(0.5, -0.5, 0.5, 3.0 - t * 0.5, 0.45, 0.95, t * 0.8, h, 'Tabique Dormitorio'),
      makeWall(0.5 + t * 0.4, -0.5, 4.5 - t * 0.5, -0.5, t * 0.8, h, 'Tabique Divisor')
    );

    entities.push(
      makeComp('door', -3.68, 3.0, 0, 'Puerta Principal'),
      makeComp('door', 0.5, -1.62, Math.PI * 0.5, 'Puerta Baño'),
      makeComp('door', 0.5, 1.08, Math.PI * 0.5, 'Puerta Dormitorio'),
      makeComp('window_french', -2.0, -3.0, 0, 'Ventanal Cocina'),
      makeComp('window_bay', -4.5, 1.1, Math.PI * 0.5, 'Mirador Sala'),
      makeComp('window', 2.6, 3.0, Math.PI, 'Ventana Dormitorio'),
      makeComp('window', 4.5, -1.75, -Math.PI * 0.5, 'Ventana Baño')
    );

    entities.push(
      makeComp('kitchen_counter', -2.7, -2.58, 0),
      makeComp('fridge', -0.6, -2.54, 0),
      makeComp('kitchen_island', -2.1, -1.2, 0),
      makeComp('dining_6', -0.95, 0.35, Math.PI * 0.5),
      makeComp('rug_rect', -3.0, 1.35, Math.PI * 0.5),
      makeComp('sofa_l', -3.45, 1.35, Math.PI * 0.5),
      makeComp('coffee_table', -2.55, 1.35, 0),
      makeComp('tv_console', -1.85, 2.68, Math.PI),
      makeComp('bath_shower', 3.85, -2.35, Math.PI),
      makeComp('bath_wc', 2.65, -2.55, 0),
      makeComp('bath_sink', 1.65, -2.65, 0),
      makeComp('bed_double', 3.3, 1.4, -Math.PI * 0.5),
      makeComp('wardrobe', 2.1, -0.1, 0),
      makeComp('desk_chair', 1.6, 2.35, Math.PI)
    );

    const dims = [
      ...generateAutoDimensions(entities),
      makeDim(-4.5, 3.0, 0.5, 3.0, 0, 0.55),
      makeDim(0.5, 3.0, 4.5, 3.0, 0, 0.55),
      makeDim(4.5, -3.0, 4.5, -0.5, 0.55, 0),
      makeDim(4.5, -0.5, 4.5, 3.0, 0.55, 0),
    ];

    return {
      name: 'Apartamento 1 Habitación',
      entities,
      dimensions: dims,
    };
  }

  if (preset === 'house_2br') {
    // 10.8m x 7.6m -> X: [-5.4, 5.4], Z: [-3.8, 3.8]
    // West zone (-5.4 .. 0.4): Living (south) + Dining/Kitchen (north)
    // Center hall (0.4 .. 1.8)
    // East North (1.8 .. 5.4, -3.8 .. -0.4): Dormitorio Secundario
    // East Mid (0.4 .. 5.4, -0.4 .. 1.5): Baño Completo (2.0..5.4)
    // East South (0.4 .. 5.4, 1.5 .. 3.8): Dormitorio Principal
    entities.push(
      makeRoomFloor('Sala de Estar', -2.5, 1.6, 5.8, 4.4, 'floor_parquet_oak'),
      makeRoomFloor('Cocina · Comedor', -2.5, -2.2, 5.8, 3.2, 'stone_terrazzo'),
      makeRoomFloor('Dormitorio 2', 3.0, -2.1, 4.8, 3.4, 'floor_parquet_oak'),
      makeRoomFloor('Baño Completo', 3.5, 0.5, 3.8, 1.8, 'ceramic_sand'),
      makeRoomFloor('Dormitorio Principal', 3.0, 2.6, 4.8, 2.4, 'floor_parquet_oak')
    );

    entities.push(
      makeWall(-5.4 - t * 0.5, -3.8, 5.4 + t * 0.5, -3.8, t, h, 'Fachada Norte'),
      ...makeWallWithDoorway(-5.4 - t * 0.5, 3.8, 5.4 + t * 0.5, 3.8, 0.08, 1.2, t, h, 'Fachada Sur'),
      makeWall(-5.4, -3.8 + t * 0.5, -5.4, 3.8 - t * 0.5, t, h, 'Fachada Oeste'),
      makeWall(5.4, -3.8 + t * 0.5, 5.4, 3.8 - t * 0.5, t, h, 'Fachada Este'),
      // Main spine wall at X = 0.6 with passage opening around Z = -0.3 .. +1.2
      ...makeWallWithDoorway(0.6, -3.8 + t * 0.5, 0.6, 3.8 - t * 0.5, 0.54, 1.4, t * 0.85, h, 'Muro Central'),
      // East room partitions
      ...makeWallWithDoorway(0.6 + t * 0.4, -0.4, 5.4 - t * 0.5, -0.4, 0.22, 0.9, t * 0.8, h, 'Tabique Dorm 2'),
      ...makeWallWithDoorway(1.6, -0.4 + t * 0.4, 1.6, 1.4, 0.5, 0.82, t * 0.8, h, 'Tabique Baño'),
      ...makeWallWithDoorway(0.6 + t * 0.4, 1.4, 5.4 - t * 0.5, 1.4, 0.22, 0.95, t * 0.8, h, 'Tabique Dorm 1')
    );

    entities.push(
      makeComp('door_double', -4.53, 3.8, 0, 'Acceso Principal'),
      makeComp('door', 1.65, -0.4, 0, 'Puerta Dormitorio 2'),
      makeComp('door', 1.6, 0.5, Math.PI * 0.5, 'Puerta Baño'),
      makeComp('door', 1.65, 1.4, Math.PI, 'Puerta Dormitorio Principal'),
      makeComp('window_french', -3.0, -3.8, 0, 'Ventanal Comedor'),
      makeComp('window_bay', -5.4, 1.5, Math.PI * 0.5, 'Ventanal Sala'),
      makeComp('window', 3.4, -3.8, 0, 'Ventana Dormitorio 2'),
      makeComp('window', 5.4, 0.5, -Math.PI * 0.5, 'Ventana Baño'),
      makeComp('window_french', 3.3, 3.8, Math.PI, 'Ventanal Dormitorio 1')
    );

    entities.push(
      // Kitchen & Dining
      makeComp('kitchen_counter', -3.6, -3.38, 0),
      makeComp('fridge', -1.5, -3.34, 0),
      makeComp('kitchen_island', -3.2, -2.0, 0),
      makeComp('dining_6', -1.0, -2.0, Math.PI * 0.5),
      // Living room
      makeComp('rug_rect', -3.0, 1.55, 0),
      makeComp('sofa_l', -3.6, 1.45, Math.PI * 0.5),
      makeComp('coffee_table', -2.55, 1.55, 0),
      makeComp('armchair', -1.4, 0.85, -Math.PI * 0.5),
      makeComp('tv_console', -0.4, 1.55, -Math.PI * 0.5),
      // Bedroom 2 (North-East)
      makeComp('bed_single', 4.65, -2.4, -Math.PI * 0.5),
      makeComp('desk_chair', 2.45, -3.2, 0),
      makeComp('wardrobe', 2.6, -0.8, Math.PI),
      // Bath (Mid-East)
      makeComp('bath_shower', 4.75, 0.95, Math.PI),
      makeComp('bath_wc', 3.45, 0.05, 0),
      makeComp('bath_sink', 2.45, -0.05, 0),
      // Master Bedroom (South-East)
      makeComp('bed_double', 4.15, 2.55, -Math.PI * 0.5),
      makeComp('wardrobe', 2.3, 1.8, 0)
    );

    const dims = [
      ...generateAutoDimensions(entities),
      makeDim(-5.4, 3.8, 0.6, 3.8, 0, 0.55),
      makeDim(0.6, 3.8, 5.4, 3.8, 0, 0.55),
      makeDim(5.4, -3.8, 5.4, -0.4, 0.55, 0),
      makeDim(5.4, -0.4, 5.4, 1.4, 0.55, 0),
      makeDim(5.4, 1.4, 5.4, 3.8, 0.55, 0),
    ];

    return {
      name: 'Vivienda 2 Habitaciones',
      entities,
      dimensions: dims,
    };
  }

  // office_suite (8.0m x 6.0m -> X: [-4.0, 4.0], Z: [-3.0, 3.0])
  entities.push(
    makeRoomFloor('Recepción y Espera', -1.8, 1.3, 4.4, 3.4, 'floor_microcement'),
    makeRoomFloor('Área Operativa', -1.8, -1.7, 4.4, 2.6, 'floor_parquet_oak'),
    makeRoomFloor('Sala de Juntas', 2.2, 0.8, 3.6, 4.4, 'floor_parquet_oak'),
    makeRoomFloor('Baño · Café', 2.2, -2.2, 3.6, 1.6, 'ceramic_sand')
  );

  entities.push(
    makeWall(-4.0 - t * 0.5, -3.0, 4.0 + t * 0.5, -3.0, t, h, 'Muro Norte'),
    ...makeWallWithDoorway(-4.0 - t * 0.5, 3.0, 4.0 + t * 0.5, 3.0, 0.14, 1.2, t, h, 'Muro Sur'),
    makeWall(-4.0, -3.0 + t * 0.5, -4.0, 3.0 - t * 0.5, t, h, 'Muro Oeste'),
    makeWall(4.0, -3.0 + t * 0.5, 4.0, 3.0 - t * 0.5, t, h, 'Muro Este'),
    ...makeWallWithDoorway(0.4, -3.0 + t * 0.5, 0.4, 3.0 - t * 0.5, 0.65, 1.0, t * 0.8, h, 'Mampara Juntas'),
    ...makeWallWithDoorway(0.4 + t * 0.4, -1.4, 4.0 - t * 0.5, -1.4, 0.25, 0.85, t * 0.8, h, 'Tabique Baño')
  );

  entities.push(
    makeComp('door_double', -2.88, 3.0, 0, 'Acceso Oficina'),
    makeComp('door', 0.4, 0.9, Math.PI * 0.5, 'Puerta Sala Juntas'),
    makeComp('door', 1.3, -1.4, Math.PI, 'Puerta Baño'),
    makeComp('window_french', -1.8, -3.0, 0, 'Ventanal Oficina'),
    makeComp('window_french', 2.2, 3.0, Math.PI, 'Ventanal Juntas'),
    makeComp('sofa_2', -3.2, 0.8, Math.PI * 0.5),
    makeComp('coffee_table', -2.1, 0.8, Math.PI * 0.5),
    makeComp('armchair', -1.35, 1.6, Math.PI),
    makeComp('desk_chair', -2.8, -2.05, 0),
    makeComp('desk_chair', -1.0, -2.05, 0),
    makeComp('dining_6', 2.2, 0.85, Math.PI * 0.5, 'Mesa de Juntas 6p'),
    makeComp('tv_console', 3.68, 0.85, -Math.PI * 0.5, 'Monitor Presentaciones'),
    makeComp('bath_wc', 3.45, -2.55, 0),
    makeComp('bath_sink', 2.45, -2.65, 0)
  );

  const dims = [
    ...generateAutoDimensions(entities),
    makeDim(-4.0, 3.0, 0.4, 3.0, 0, 0.55),
    makeDim(0.4, 3.0, 4.0, 3.0, 0, 0.55),
    makeDim(4.0, -3.0, 4.0, -1.4, 0.55, 0),
    makeDim(4.0, -1.4, 4.0, 3.0, 0.55, 0),
  ];

  return {
    name: 'Oficina Estudio Profesional',
    entities,
    dimensions: dims,
  };
}
