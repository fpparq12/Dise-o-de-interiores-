import * as THREE from 'three';
import {
  CADEntity,
  ComponentPresetId,
  EntityMetrics,
  ExtrusionEntity,
  Quat,
  RenderStyle,
  Vec3,
} from '../types/cad';
import { createThreeMaterial } from './materials';

export function isWallOpeningPreset(presetId: ComponentPresetId): boolean {
  return presetId.startsWith('door') || presetId.startsWith('window');
}

export function getWallDimensions(wall: ExtrusionEntity): {
  length: number;
  thickness: number;
  height: number;
  wallAlongX: boolean;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
} {
  let minX = Infinity,
    maxX = -Infinity,
    minZ = Infinity,
    maxZ = -Infinity;
  for (const [px, pz] of wall.profile) {
    if (px < minX) minX = px;
    if (px > maxX) maxX = px;
    if (pz < minZ) minZ = pz;
    if (pz > maxZ) maxZ = pz;
  }
  const spanX = (maxX - minX) * wall.scale.x;
  const spanZ = (maxZ - minZ) * wall.scale.z;
  const wallAlongX = spanX >= spanZ;
  return {
    length: wallAlongX ? spanX : spanZ,
    thickness: wallAlongX ? spanZ : spanX,
    height: wall.height * wall.scale.y,
    wallAlongX,
    minX,
    maxX,
    minZ,
    maxZ,
  };
}

export interface WallOpeningSlice {
  id: string;
  presetId: ComponentPresetId;
  startLong: number;
  endLong: number;
  bottomY: number;
  topY: number;
}

export function computeWallOpeningsForWall(
  wall: ExtrusionEntity,
  openings: Array<{
    id: string;
    presetId: ComponentPresetId;
    position: Vec3;
    quaternion: Quat;
    scale?: Vec3;
  }>
): WallOpeningSlice[] {
  if (wall.profile.length < 3 || wall.height <= 0.1) return [];
  const dims = getWallDimensions(wall);
  const halfLong = dims.length * 0.5;
  const halfThick = dims.thickness * 0.5;
  if (halfLong < 0.08 || halfThick < 0.02) return [];

  const wPos = new THREE.Vector3(wall.position.x, wall.position.y, wall.position.z);
  const wQuat = new THREE.Quaternion(
    wall.quaternion.x,
    wall.quaternion.y,
    wall.quaternion.z,
    wall.quaternion.w
  );
  const invQ = wQuat.clone().invert();
  const centerLocalX = ((dims.minX + dims.maxX) * 0.5) * wall.scale.x;
  const centerLocalZ = ((dims.minZ + dims.maxZ) * 0.5) * wall.scale.z;

  const slices: WallOpeningSlice[] = [];
  for (const op of openings) {
    if (!isWallOpeningPreset(op.presetId)) continue;
    const opPos = new THREE.Vector3(op.position.x, op.position.y, op.position.z);
    const local = opPos.sub(wPos).applyQuaternion(invQ);
    const lx = local.x - centerLocalX;
    const lz = local.z - centerLocalZ;
    const longCoord = dims.wallAlongX ? lx : lz;
    const perpCoord = dims.wallAlongX ? lz : lx;

    if (Math.abs(perpCoord) > halfThick + 0.18) continue;

    const meta = COMPONENT_PRESET_META[op.presetId];
    const opW = (meta?.dims[0] ?? 1.0) * (op.scale?.x ?? 1);
    const opH = (meta?.dims[2] ?? (op.presetId.startsWith('door') ? 2.15 : 1.3)) * (op.scale?.y ?? 1);
    const halfOpW = opW * 0.5;

    const startLong = Math.max(-halfLong, longCoord - halfOpW);
    const endLong = Math.min(halfLong, longCoord + halfOpW);
    if (endLong - startLong < 0.12) continue;

    const relBottom = op.presetId.startsWith('door')
      ? 0
      : Math.max(0, op.position.y - wall.position.y);
    const relTop = Math.min(dims.height, relBottom + opH);

    slices.push({
      id: op.id,
      presetId: op.presetId,
      startLong,
      endLong,
      bottomY: relBottom,
      topY: relTop,
    });
  }

  return slices.sort((a, b) => a.startLong - b.startLong);
}

export function buildWallWithOpeningsGroup(
  wall: ExtrusionEntity,
  openings: WallOpeningSlice[],
  options: {
    is2DMode: boolean;
    isSelected: boolean;
    renderStyle: RenderStyle;
    showEdges: boolean;
    showProfiles: boolean;
    edgeColor: string;
    clippingPlanes: THREE.Plane[];
    maxAnisotropy: number;
    castShadow: boolean;
    receiveShadow: boolean;
    isPreview?: boolean;
  }
): THREE.Group {
  const group = new THREE.Group();
  const dims = getWallDimensions(wall);
  const halfLong = dims.length * 0.5;
  const centerLocalX = (dims.minX + dims.maxX) * 0.5;
  const centerLocalZ = (dims.minZ + dims.maxZ) * 0.5;

  const mat = createThreeMaterial({
    materialId: wall.materialId,
    customColor: wall.customColor,
    customRoughness: wall.customRoughness,
    customMetalness: wall.customMetalness,
    renderStyle: options.renderStyle,
    isSelected: options.isSelected,
    clippingPlanes: options.clippingPlanes,
    maxAnisotropy: options.maxAnisotropy,
  });
  if (options.isPreview && mat instanceof THREE.MeshStandardMaterial) {
    mat.opacity = Math.min(mat.opacity, 0.92);
  }

  const addBoxSegment = (cLong: number, spanLong: number, yBot: number, yTop: number) => {
    const h = yTop - yBot;
    if (spanLong < 0.015 || h < 0.015) return;
    const sx = dims.wallAlongX ? spanLong / wall.scale.x : (dims.maxX - dims.minX);
    const sz = dims.wallAlongX ? (dims.maxZ - dims.minZ) : spanLong / wall.scale.z;
    const sy = h / wall.scale.y;
    const geom = new THREE.BoxGeometry(sx, sy, sz);
    const mesh = new THREE.Mesh(geom, mat);
    const px = dims.wallAlongX ? centerLocalX + cLong / wall.scale.x : centerLocalX;
    const pz = dims.wallAlongX ? centerLocalZ : centerLocalZ + cLong / wall.scale.z;
    const py = (yBot + h * 0.5) / wall.scale.y;
    mesh.position.set(px, py, pz);
    mesh.castShadow = options.castShadow;
    mesh.receiveShadow = options.receiveShadow;
    mesh.userData.entityId = wall.id;
    group.add(mesh);

    if (options.showEdges && options.renderStyle !== 'wireframe') {
      const edgesGeo = new THREE.EdgesGeometry(geom, options.showProfiles ? 18 : 35);
      const edgeMat = new THREE.LineBasicMaterial({
        color: options.isSelected ? '#2563EB' : options.edgeColor,
        clippingPlanes: options.clippingPlanes,
      });
      const edgeLines = new THREE.LineSegments(edgesGeo, edgeMat);
      edgeLines.userData.entityId = wall.id;
      edgeLines.userData.isEdge = true;
      mesh.add(edgeLines);
    }
  };

  // Merge horizontal opening intervals so piers never overlap
  const mergedHoriz: Array<{ start: number; end: number }> = [];
  for (const op of openings) {
    const last = mergedHoriz[mergedHoriz.length - 1];
    if (last && op.startLong <= last.end + 0.01) {
      last.end = Math.max(last.end, op.endLong);
    } else {
      mergedHoriz.push({ start: op.startLong, end: op.endLong });
    }
  }

  let cursor = -halfLong;
  for (const span of mergedHoriz) {
    if (span.start - cursor > 0.02) {
      addBoxSegment((cursor + span.start) * 0.5, span.start - cursor, 0, dims.height);
    }
    cursor = Math.max(cursor, span.end);
  }
  if (halfLong - cursor > 0.02) {
    addBoxSegment((cursor + halfLong) * 0.5, halfLong - cursor, 0, dims.height);
  }

  // In 3D mode, build sill (antepecho) below windows and lintel (dintel) above doors/windows.
  // In 2D plan view, omit sill & lintel so the wall stays cleanly cut around every door/window.
  if (!options.is2DMode) {
    for (const op of openings) {
      const cLong = (op.startLong + op.endLong) * 0.5;
      const span = op.endLong - op.startLong;
      if (op.bottomY > 0.03) {
        addBoxSegment(cLong, span, 0, op.bottomY);
      }
      if (dims.height - op.topY > 0.03) {
        addBoxSegment(cLong, span, op.topY, dims.height);
      }
    }
  }

  return group;
}

/**
 * Computes signed area of a 2D polygon to detect winding order
 */
export function polygonSignedArea2D(pts: [number, number][]): number {
  let area = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x1, y1] = pts[i];
    const [x2, y2] = pts[(i + 1) % pts.length];
    area += x1 * y2 - x2 * y1;
  }
  return area * 0.5;
}

/**
 * Ensures clean counter-clockwise winding for outer 2D shape
 */
function ensureCCW(pts: [number, number][]): [number, number][] {
  if (polygonSignedArea2D(pts) < 0) {
    return [...pts].reverse();
  }
  return pts;
}

/**
 * Builds a Three.js BufferGeometry from an ExtrusionEntity in local XZ footprint extruded along +Y.
 * Handles height === 0 (flat planar face ready for Push/Pull) as well as positive/negative heights and inner holes.
 */
export function buildExtrusionGeometry(entity: ExtrusionEntity): THREE.BufferGeometry {
  const outer = ensureCCW(entity.profile);
  if (outer.length < 3) {
    return new THREE.BoxGeometry(0.1, 0.1, 0.1);
  }

  const shape = new THREE.Shape();
  shape.moveTo(outer[0][0], -outer[0][1]);
  for (let i = 1; i < outer.length; i++) {
    shape.lineTo(outer[i][0], -outer[i][1]);
  }
  shape.closePath();

  if (entity.holes && entity.holes.length > 0) {
    for (const holePts of entity.holes) {
      if (holePts.length < 3) continue;
      // Holes in THREE.Shape should be opposite winding (clockwise)
      const cw = polygonSignedArea2D(holePts) > 0 ? [...holePts].reverse() : holePts;
      const holePath = new THREE.Path();
      holePath.moveTo(cw[0][0], -cw[0][1]);
      for (let i = 1; i < cw.length; i++) {
        holePath.lineTo(cw[i][0], -cw[i][1]);
      }
      holePath.closePath();
      shape.holes.push(holePath);
    }
  }

  const absH = Math.abs(entity.height);
  let geom: THREE.BufferGeometry;

  if (absH < 0.002) {
    // Planar face in local XZ plane (at y = 0)
    geom = new THREE.ShapeGeometry(shape, 1);
    geom.rotateX(-Math.PI / 2);
  } else {
    geom = new THREE.ExtrudeGeometry(shape, {
      depth: absH,
      bevelEnabled: false,
      steps: 1,
      curveSegments: 1,
    });
    // ExtrudeGeometry extrudes along +Z; rotate -90 deg around X maps +Z -> +Y and (x, y) -> (x, -y)
    geom.rotateX(-Math.PI / 2);
    if (entity.height < 0) {
      geom.translate(0, entity.height, 0);
    }
  }

  // Scale UVs to real-world meters (approx 0.5 repeats per meter) for architectural textures
  const pos = geom.attributes.position;
  const norm = geom.attributes.normal;
  if (pos && norm) {
    const uvs = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i);
      const py = pos.getY(i);
      const pz = pos.getZ(i);
      const nx = Math.abs(norm.getX(i));
      const ny = Math.abs(norm.getY(i));
      const nz = Math.abs(norm.getZ(i));
      if (ny >= nx && ny >= nz) {
        uvs[i * 2] = px * 0.5;
        uvs[i * 2 + 1] = pz * 0.5;
      } else if (nx >= nz) {
        uvs[i * 2] = pz * 0.5;
        uvs[i * 2 + 1] = py * 0.5;
      } else {
        uvs[i * 2] = px * 0.5;
        uvs[i * 2 + 1] = py * 0.5;
      }
    }
    geom.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  }

  geom.computeVertexNormals();
  geom.computeBoundingBox();
  geom.computeBoundingSphere();
  return geom;
}

/**
 * Offsets a 2D polygon inward (distance > 0) or outward (distance < 0) using mitered edge normals
 */
export function offsetPolygon2D(pts: [number, number][], distance: number): [number, number][] {
  const ccw = ensureCCW(pts);
  const n = ccw.length;
  if (n < 3) return ccw;

  const result: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const prev = ccw[(i - 1 + n) % n];
    const curr = ccw[i];
    const next = ccw[(i + 1) % n];

    const e1x = curr[0] - prev[0];
    const e1z = curr[1] - prev[1];
    const len1 = Math.hypot(e1x, e1z) || 1;
    // Inward normal for CCW in XZ (since y-up, 2D (x, z) CCW inward normal is (-dz, dx))
    const n1x = -e1z / len1;
    const n1z = e1x / len1;

    const e2x = next[0] - curr[0];
    const e2z = next[1] - curr[1];
    const len2 = Math.hypot(e2x, e2z) || 1;
    const n2x = -e2z / len2;
    const n2z = e2x / len2;

    let bx = n1x + n2x;
    let bz = n1z + n2z;
    const bLen = Math.hypot(bx, bz);
    if (bLen < 1e-4) {
      result.push([curr[0] + n1x * distance, curr[1] + n1z * distance]);
      continue;
    }
    bx /= bLen;
    bz /= bLen;

    const cosHalf = Math.max(0.25, n1x * bx + n1z * bz);
    const miter = distance / cosHalf;
    result.push([
      Number((curr[0] + bx * miter).toFixed(4)),
      Number((curr[1] + bz * miter).toFixed(4)),
    ]);
  }
  return result;
}

export interface ComponentPresetMeta {
  id: ComponentPresetId;
  name: string;
  defaultMaterialId: string;
  defaultTagId: string;
  dims: [number, number, number]; // width, depth, height
  defaultElevation?: number;
}

export const COMPONENT_PRESET_META: Record<ComponentPresetId, ComponentPresetMeta> = {
  scale_figure: {
    id: 'scale_figure',
    name: 'Figura Escala (Mateo)',
    defaultMaterialId: 'metal_corten',
    defaultTagId: 'tag_scale',
    dims: [0.55, 0.35, 1.75],
  },
  door: {
    id: 'door',
    name: 'Puerta simple',
    defaultMaterialId: 'wood_oak',
    defaultTagId: 'tag_carpentry',
    dims: [1.0, 0.18, 2.15],
  },
  door_double: {
    id: 'door_double',
    name: 'Puerta doble',
    defaultMaterialId: 'wood_oak',
    defaultTagId: 'tag_carpentry',
    dims: [1.7, 0.18, 2.15],
  },
  door_unequal: {
    id: 'door_unequal',
    name: 'Puerta doble desigual',
    defaultMaterialId: 'wood_oak',
    defaultTagId: 'tag_carpentry',
    dims: [1.35, 0.18, 2.15],
  },
  door_sliding: {
    id: 'door_sliding',
    name: 'Puerta corredera',
    defaultMaterialId: 'metal_steel',
    defaultTagId: 'tag_carpentry',
    dims: [1.8, 0.16, 2.15],
  },
  door_frame: {
    id: 'door_frame',
    name: 'Marco de puerta',
    defaultMaterialId: 'wood_walnut',
    defaultTagId: 'tag_carpentry',
    dims: [1.05, 0.2, 2.15],
  },
  window: {
    id: 'window',
    name: 'Ventana de división',
    defaultMaterialId: 'metal_steel',
    defaultTagId: 'tag_carpentry',
    dims: [1.8, 0.14, 1.3],
    defaultElevation: 0.9,
  },
  window_french: {
    id: 'window_french',
    name: 'Ventana francesa',
    defaultMaterialId: 'plaster_white',
    defaultTagId: 'tag_carpentry',
    dims: [1.8, 0.16, 2.1],
    defaultElevation: 0.1,
  },
  window_bay: {
    id: 'window_bay',
    name: 'Ventana saliente (Bahía)',
    defaultMaterialId: 'metal_steel',
    defaultTagId: 'tag_carpentry',
    dims: [2.2, 0.68, 1.45],
    defaultElevation: 0.8,
  },
  window_l: {
    id: 'window_l',
    name: 'Ventana en L',
    defaultMaterialId: 'metal_steel',
    defaultTagId: 'tag_carpentry',
    dims: [1.6, 1.6, 1.35],
    defaultElevation: 0.9,
  },
  window_l_bay: {
    id: 'window_l_bay',
    name: 'Ventana saliente en L',
    defaultMaterialId: 'metal_steel',
    defaultTagId: 'tag_carpentry',
    dims: [1.8, 1.8, 1.45],
    defaultElevation: 0.85,
  },
  window_u: {
    id: 'window_u',
    name: 'Ventana en U',
    defaultMaterialId: 'metal_steel',
    defaultTagId: 'tag_carpentry',
    dims: [2.4, 0.9, 1.4],
    defaultElevation: 0.85,
  },
  window_u_bay: {
    id: 'window_u_bay',
    name: 'Ventana saliente en U',
    defaultMaterialId: 'metal_steel',
    defaultTagId: 'tag_carpentry',
    dims: [2.5, 1.05, 1.5],
    defaultElevation: 0.8,
  },
  door_pocket: {
    id: 'door_pocket',
    name: 'Puerta Corredera Embutida (Pocket)',
    defaultMaterialId: 'wood_oak',
    defaultTagId: 'tag_carpentry',
    dims: [1.0, 0.16, 2.15],
  },
  door_pivot: {
    id: 'door_pivot',
    name: 'Puerta Pivotante de Gran Formato',
    defaultMaterialId: 'wood_walnut',
    defaultTagId: 'tag_carpentry',
    dims: [1.4, 0.12, 2.4],
  },
  door_folding: {
    id: 'door_folding',
    name: 'Puerta Plegable (Libro)',
    defaultMaterialId: 'wood_oak',
    defaultTagId: 'tag_carpentry',
    dims: [1.6, 0.15, 2.15],
  },
  door_barn: {
    id: 'door_barn',
    name: 'Puerta Corredera Estilo Granero',
    defaultMaterialId: 'wood_oak',
    defaultTagId: 'tag_carpentry',
    dims: [1.1, 0.15, 2.15],
  },
  door_louvered: {
    id: 'door_louvered',
    name: 'Puerta con Celosía / Persiana',
    defaultMaterialId: 'wood_oak',
    defaultTagId: 'tag_carpentry',
    dims: [0.95, 0.16, 2.15],
  },
  door_glass_modern: {
    id: 'door_glass_modern',
    name: 'Puerta de Vidrio Templado Perfil Negro',
    defaultMaterialId: 'metal_black_anodized',
    defaultTagId: 'tag_carpentry',
    dims: [1.0, 0.12, 2.2],
  },
  door_security: {
    id: 'door_security',
    name: 'Puerta Blindada de Seguridad',
    defaultMaterialId: 'metal_steel',
    defaultTagId: 'tag_carpentry',
    dims: [1.05, 0.22, 2.15],
  },
  door_arch: {
    id: 'door_arch',
    name: 'Puerta Arqueada de Medio Punto',
    defaultMaterialId: 'wood_walnut',
    defaultTagId: 'tag_carpentry',
    dims: [1.0, 0.18, 2.35],
  },
  door_triple: {
    id: 'door_triple',
    name: 'Puerta Corredera Triple',
    defaultMaterialId: 'metal_aluminum',
    defaultTagId: 'tag_carpentry',
    dims: [2.6, 0.18, 2.15],
  },
  window_casement: {
    id: 'window_casement',
    name: 'Ventana Abatible / Oscilobatiente',
    defaultMaterialId: 'metal_aluminum',
    defaultTagId: 'tag_carpentry',
    dims: [1.2, 0.14, 1.4],
    defaultElevation: 0.9,
  },
  window_awning: {
    id: 'window_awning',
    name: 'Ventana Proyectante (Basculante Sup.)',
    defaultMaterialId: 'metal_aluminum',
    defaultTagId: 'tag_carpentry',
    dims: [1.5, 0.14, 0.8],
    defaultElevation: 1.5,
  },
  window_sliding: {
    id: 'window_sliding',
    name: 'Ventana Corredera Horizontal',
    defaultMaterialId: 'metal_aluminum',
    defaultTagId: 'tag_carpentry',
    dims: [1.8, 0.14, 1.2],
    defaultElevation: 0.95,
  },
  window_fixed: {
    id: 'window_fixed',
    name: 'Ventana Fija Panorámica',
    defaultMaterialId: 'metal_black_anodized',
    defaultTagId: 'tag_carpentry',
    dims: [2.0, 0.14, 1.8],
    defaultElevation: 0.4,
  },
  window_hopper: {
    id: 'window_hopper',
    name: 'Ventana Basculante Inferior',
    defaultMaterialId: 'metal_steel',
    defaultTagId: 'tag_carpentry',
    dims: [1.0, 0.14, 0.6],
    defaultElevation: 1.8,
  },
  window_clerestory: {
    id: 'window_clerestory',
    name: 'Ventana Claraboya Alta (Strip)',
    defaultMaterialId: 'metal_black_anodized',
    defaultTagId: 'tag_carpentry',
    dims: [2.4, 0.14, 0.7],
    defaultElevation: 2.1,
  },
  window_pivot: {
    id: 'window_pivot',
    name: 'Ventana Pivotante Central',
    defaultMaterialId: 'metal_aluminum',
    defaultTagId: 'tag_carpentry',
    dims: [1.3, 0.14, 1.3],
    defaultElevation: 0.9,
  },
  window_jalousie: {
    id: 'window_jalousie',
    name: 'Ventana de Lamas / Persiana de Vidrio',
    defaultMaterialId: 'glass_clear',
    defaultTagId: 'tag_carpentry',
    dims: [1.0, 0.14, 1.2],
    defaultElevation: 1.0,
  },
  window_corner_90: {
    id: 'window_corner_90',
    name: 'Ventana Esquinera 90 Grados',
    defaultMaterialId: 'metal_black_anodized',
    defaultTagId: 'tag_carpentry',
    dims: [1.8, 1.8, 1.5],
    defaultElevation: 0.8,
  },
  window_arch: {
    id: 'window_arch',
    name: 'Ventana Superior Arqueada',
    defaultMaterialId: 'wood_oak',
    defaultTagId: 'tag_carpentry',
    dims: [1.4, 0.14, 1.6],
    defaultElevation: 0.9,
  },
  beam: {
    id: 'beam',
    name: 'Viga estructural',
    defaultMaterialId: 'concrete_raw',
    defaultTagId: 'tag_structure',
    dims: [3.6, 0.28, 0.35],
    defaultElevation: 2.55,
  },
  pipe: {
    id: 'pipe',
    name: 'Tubo / Bajante',
    defaultMaterialId: 'metal_aluminum',
    defaultTagId: 'tag_structure',
    dims: [0.24, 0.24, 2.8],
  },
  column: {
    id: 'column',
    name: 'Columna estructural',
    defaultMaterialId: 'concrete_raw',
    defaultTagId: 'tag_structure',
    dims: [0.35, 0.35, 2.8],
  },
  stairs: {
    id: 'stairs',
    name: 'Escalera 8 Peldaños',
    defaultMaterialId: 'wood_oak',
    defaultTagId: 'tag_carpentry',
    dims: [1.2, 2.8, 2.4],
  },
  table_set: {
    id: 'table_set',
    name: 'Mesa y Sillas',
    defaultMaterialId: 'wood_walnut',
    defaultTagId: 'tag_carpentry',
    dims: [1.6, 1.1, 0.76],
  },
  tree: {
    id: 'tree',
    name: 'Árbol Maqueta',
    defaultMaterialId: 'grass_park',
    defaultTagId: 'tag_landscape',
    dims: [2.2, 2.2, 3.8],
  },
  sofa_l: {
    id: 'sofa_l',
    name: 'Sofá en L (Chaise)',
    defaultMaterialId: 'rug_boucle_gray',
    defaultTagId: 'tag_furniture',
    dims: [2.5, 1.65, 0.82],
  },
  sofa_2: {
    id: 'sofa_2',
    name: 'Sofá 3 Plazas',
    defaultMaterialId: 'rug_boucle_gray',
    defaultTagId: 'tag_furniture',
    dims: [2.1, 0.92, 0.82],
  },
  armchair: {
    id: 'armchair',
    name: 'Butaca / Sillón',
    defaultMaterialId: 'rug_sisal_beige',
    defaultTagId: 'tag_furniture',
    dims: [0.85, 0.85, 0.8],
  },
  coffee_table: {
    id: 'coffee_table',
    name: 'Mesa de Centro',
    defaultMaterialId: 'wood_oak',
    defaultTagId: 'tag_furniture',
    dims: [1.15, 0.68, 0.42],
  },
  tv_console: {
    id: 'tv_console',
    name: 'Mueble + Pantalla TV',
    defaultMaterialId: 'wood_walnut',
    defaultTagId: 'tag_furniture',
    dims: [1.8, 0.44, 1.32],
  },
  rug_rect: {
    id: 'rug_rect',
    name: 'Alfombra de Salón',
    defaultMaterialId: 'rug_sisal_beige',
    defaultTagId: 'tag_furniture',
    dims: [2.6, 1.8, 0.03],
  },
  dining_6: {
    id: 'dining_6',
    name: 'Comedor 6 Plazas',
    defaultMaterialId: 'wood_oak',
    defaultTagId: 'tag_furniture',
    dims: [1.9, 1.35, 0.78],
  },
  kitchen_counter: {
    id: 'kitchen_counter',
    name: 'Módulo Cocina (Fregadero/Estufa)',
    defaultMaterialId: 'marble_carrara',
    defaultTagId: 'tag_furniture',
    dims: [2.4, 0.65, 0.92],
  },
  kitchen_island: {
    id: 'kitchen_island',
    name: 'Isla de Cocina + Taburetes',
    defaultMaterialId: 'marble_carrara',
    defaultTagId: 'tag_furniture',
    dims: [1.8, 0.95, 0.92],
  },
  fridge: {
    id: 'fridge',
    name: 'Refrigerador Doble',
    defaultMaterialId: 'metal_aluminum',
    defaultTagId: 'tag_furniture',
    dims: [0.85, 0.72, 1.88],
  },
  bed_double: {
    id: 'bed_double',
    name: 'Cama Doble + Mesitas',
    defaultMaterialId: 'rug_boucle_gray',
    defaultTagId: 'tag_furniture',
    dims: [2.45, 2.1, 1.05],
  },
  bed_single: {
    id: 'bed_single',
    name: 'Cama Individual',
    defaultMaterialId: 'rug_sisal_beige',
    defaultTagId: 'tag_furniture',
    dims: [1.05, 2.0, 0.95],
  },
  wardrobe: {
    id: 'wardrobe',
    name: 'Armario / Clóset',
    defaultMaterialId: 'wood_oak',
    defaultTagId: 'tag_furniture',
    dims: [1.8, 0.6, 2.25],
  },
  desk_chair: {
    id: 'desk_chair',
    name: 'Escritorio + Silla',
    defaultMaterialId: 'wood_walnut',
    defaultTagId: 'tag_furniture',
    dims: [1.4, 0.95, 0.95],
  },
  bath_wc: {
    id: 'bath_wc',
    name: 'Inodoro / WC',
    defaultMaterialId: 'plaster_white',
    defaultTagId: 'tag_furniture',
    dims: [0.42, 0.68, 0.78],
  },
  bath_sink: {
    id: 'bath_sink',
    name: 'Lavabo + Espejo',
    defaultMaterialId: 'marble_carrara',
    defaultTagId: 'tag_furniture',
    dims: [0.85, 0.5, 1.65],
  },
  bath_shower: {
    id: 'bath_shower',
    name: 'Ducha con Mampara',
    defaultMaterialId: 'ceramic_sand',
    defaultTagId: 'tag_furniture',
    dims: [1.05, 1.05, 2.1],
  },
  sofa_minimal: {
    id: 'sofa_minimal',
    name: 'Sofá Modular Minimalista',
    defaultMaterialId: 'rug_boucle_gray',
    defaultTagId: 'tag_furniture',
    dims: [2.35, 0.94, 0.76],
  },
  lounge_chair_icon: {
    id: 'lounge_chair_icon',
    name: 'Sillón Lounge Escandinavo',
    defaultMaterialId: 'rug_sisal_beige',
    defaultTagId: 'tag_furniture',
    dims: [0.92, 0.9, 0.78],
  },
  coffee_table_glass: {
    id: 'coffee_table_glass',
    name: 'Mesa Centro Cristal y Metal',
    defaultMaterialId: 'glass_extra_clear',
    defaultTagId: 'tag_furniture',
    dims: [1.2, 0.7, 0.38],
  },
  bed_platform_minimal: {
    id: 'bed_platform_minimal',
    name: 'Cama Plataforma Flotante',
    defaultMaterialId: 'wood_oak',
    defaultTagId: 'tag_furniture',
    dims: [1.8, 2.15, 0.75],
  },
  pendant_lamp_modern: {
    id: 'pendant_lamp_modern',
    name: 'Lámpara Colgante Geométrica',
    defaultMaterialId: 'metal_black_anodized',
    defaultTagId: 'tag_furniture',
    dims: [0.45, 0.45, 1.2],
    defaultElevation: 1.6,
  },
  sideboard_minimal: {
    id: 'sideboard_minimal',
    name: 'Aparador Minimalista Madera/Metal',
    defaultMaterialId: 'wood_walnut',
    defaultTagId: 'tag_furniture',
    dims: [1.85, 0.48, 0.68],
  },
  sofa_chesterfield: {
    id: 'sofa_chesterfield',
    name: 'Sofá Chesterfield Clásico Cuero',
    defaultMaterialId: 'leather_brown',
    defaultTagId: 'tag_furniture',
    dims: [2.2, 0.95, 0.78],
  },
  sofa_sectionale: {
    id: 'sofa_sectionale',
    name: 'Sofá Seccional Amplio',
    defaultMaterialId: 'rug_boucle_gray',
    defaultTagId: 'tag_furniture',
    dims: [3.0, 1.8, 0.8],
  },
  pouf_round: {
    id: 'pouf_round',
    name: 'Puf Circular Tapizado',
    defaultMaterialId: 'fabric_velvet_emerald',
    defaultTagId: 'tag_furniture',
    dims: [0.65, 0.65, 0.45],
  },
  armchair_velvet: {
    id: 'armchair_velvet',
    name: 'Butaca de Terciopelo',
    defaultMaterialId: 'fabric_velvet_emerald',
    defaultTagId: 'tag_furniture',
    dims: [0.88, 0.85, 0.82],
  },
  coffee_table_wood: {
    id: 'coffee_table_wood',
    name: 'Mesa de Centro de Madera',
    defaultMaterialId: 'wood_oak',
    defaultTagId: 'tag_furniture',
    dims: [1.2, 0.65, 0.4],
  },
  console_table: {
    id: 'console_table',
    name: 'Consola Recibidor',
    defaultMaterialId: 'wood_walnut',
    defaultTagId: 'tag_furniture',
    dims: [1.4, 0.35, 0.78],
  },
  fireplace_modern: {
    id: 'fireplace_modern',
    name: 'Chimenea Bioetanol Moderna',
    defaultMaterialId: 'metal_black_anodized',
    defaultTagId: 'tag_furniture',
    dims: [1.2, 0.4, 1.1],
  },
  bookshelf_tall: {
    id: 'bookshelf_tall',
    name: 'Librería Alta Abierta',
    defaultMaterialId: 'wood_oak',
    defaultTagId: 'tag_furniture',
    dims: [1.0, 0.35, 2.1],
  },
  tv_wall_unit: {
    id: 'tv_wall_unit',
    name: 'Mural TV Integrado',
    defaultMaterialId: 'wood_walnut',
    defaultTagId: 'tag_furniture',
    dims: [2.4, 0.45, 1.8],
  },
  wine_rack: {
    id: 'wine_rack',
    name: 'Vinoteca / Cava de Madera',
    defaultMaterialId: 'wood_oak',
    defaultTagId: 'tag_furniture',
    dims: [0.9, 0.45, 1.6],
  },
  room_divider: {
    id: 'room_divider',
    name: 'Biombo / Separador de Ambientes',
    defaultMaterialId: 'wood_walnut',
    defaultTagId: 'tag_furniture',
    dims: [1.5, 0.25, 1.9],
  },
  rocking_chair: {
    id: 'rocking_chair',
    name: 'Mecedora de Diseño',
    defaultMaterialId: 'wood_oak',
    defaultTagId: 'tag_furniture',
    dims: [0.75, 0.95, 0.98],
  },
  bench_entryway: {
    id: 'bench_entryway',
    name: 'Banco Recibidor con Zapatero',
    defaultMaterialId: 'wood_oak',
    defaultTagId: 'tag_furniture',
    dims: [1.1, 0.4, 0.48],
  },
  dining_8p: {
    id: 'dining_8p',
    name: 'Comedor 8 Plazas Amplio',
    defaultMaterialId: 'wood_walnut',
    defaultTagId: 'tag_furniture',
    dims: [2.4, 1.1, 0.78],
  },
  dining_10p: {
    id: 'dining_10p',
    name: 'Mesa de Juntas / Comedor 10p',
    defaultMaterialId: 'wood_walnut',
    defaultTagId: 'tag_furniture',
    dims: [3.2, 1.2, 0.78],
  },
  bar_stool: {
    id: 'bar_stool',
    name: 'Taburete Alto de Barra',
    defaultMaterialId: 'metal_black_anodized',
    defaultTagId: 'tag_furniture',
    dims: [0.45, 0.45, 0.85],
  },
  kitchen_island_l: {
    id: 'kitchen_island_l',
    name: 'Isla de Cocina en L con Desayunador',
    defaultMaterialId: 'marble_carrara',
    defaultTagId: 'tag_furniture',
    dims: [2.6, 1.4, 0.92],
  },
  range_hood: {
    id: 'range_hood',
    name: 'Campana Extractora Isla',
    defaultMaterialId: 'metal_steel',
    defaultTagId: 'tag_furniture',
    dims: [0.9, 0.6, 0.75],
    defaultElevation: 1.5,
  },
  built_in_oven: {
    id: 'built_in_oven',
    name: 'Horno Empotrado y Microondas',
    defaultMaterialId: 'metal_black_anodized',
    defaultTagId: 'tag_furniture',
    dims: [0.7, 0.65, 1.5],
  },
  microwave_unit: {
    id: 'microwave_unit',
    name: 'Microondas de Sobremesa',
    defaultMaterialId: 'metal_aluminum',
    defaultTagId: 'tag_furniture',
    dims: [0.55, 0.4, 0.32],
    defaultElevation: 0.92,
  },
  double_sink_counter: {
    id: 'double_sink_counter',
    name: 'Fregadero Doble con Mueble',
    defaultMaterialId: 'marble_carrara',
    defaultTagId: 'tag_furniture',
    dims: [1.6, 0.65, 0.92],
  },
  coffee_machine_bar: {
    id: 'coffee_machine_bar',
    name: 'Cafetera Espresso Comercial',
    defaultMaterialId: 'metal_steel',
    defaultTagId: 'tag_furniture',
    dims: [0.75, 0.5, 0.52],
    defaultElevation: 0.92,
  },
  pantry_cabinet: {
    id: 'pantry_cabinet',
    name: 'Alacena / Despensero Alto',
    defaultMaterialId: 'wood_oak',
    defaultTagId: 'tag_furniture',
    dims: [0.9, 0.6, 2.25],
  },
  bed_king: {
    id: 'bed_king',
    name: 'Cama King Size + Cabecero',
    defaultMaterialId: 'wood_walnut',
    defaultTagId: 'tag_furniture',
    dims: [2.1, 2.2, 1.15],
  },
  bed_queen: {
    id: 'bed_queen',
    name: 'Cama Queen Size Tapizada',
    defaultMaterialId: 'rug_boucle_gray',
    defaultTagId: 'tag_furniture',
    dims: [1.7, 2.15, 1.1],
  },
  bunk_bed: {
    id: 'bunk_bed',
    name: 'Litera Infantil Doble',
    defaultMaterialId: 'wood_oak',
    defaultTagId: 'tag_furniture',
    dims: [1.05, 2.05, 1.75],
  },
  crib_baby: {
    id: 'crib_baby',
    name: 'Cuna de Bebé con Barrotes',
    defaultMaterialId: 'wood_oak',
    defaultTagId: 'tag_furniture',
    dims: [0.75, 1.35, 0.95],
  },
  dressing_table: {
    id: 'dressing_table',
    name: 'Tocador con Espejo e Iluminación',
    defaultMaterialId: 'wood_oak',
    defaultTagId: 'tag_furniture',
    dims: [1.2, 0.5, 1.45],
  },
  shoe_cabinet: {
    id: 'shoe_cabinet',
    name: 'Zapatero Organizador Estrecho',
    defaultMaterialId: 'wood_walnut',
    defaultTagId: 'tag_furniture',
    dims: [0.85, 0.3, 1.15],
  },
  corner_wardrobe: {
    id: 'corner_wardrobe',
    name: 'Clóset Esquinero Modular',
    defaultMaterialId: 'wood_oak',
    defaultTagId: 'tag_furniture',
    dims: [1.6, 1.6, 2.25],
  },
  bed_bench: {
    id: 'bed_bench',
    name: 'Pie de Cama Tapizado',
    defaultMaterialId: 'fabric_velvet_emerald',
    defaultTagId: 'tag_furniture',
    dims: [1.4, 0.45, 0.45],
  },
  nightstand: {
    id: 'nightstand',
    name: 'Mesita de Noche con Cajón',
    defaultMaterialId: 'wood_walnut',
    defaultTagId: 'tag_furniture',
    dims: [0.5, 0.45, 0.55],
  },
  freestanding_tub: {
    id: 'freestanding_tub',
    name: 'Bañera Exenta Ovalada',
    defaultMaterialId: 'plaster_white',
    defaultTagId: 'tag_furniture',
    dims: [1.75, 0.8, 0.62],
  },
  jacuzzi_spa: {
    id: 'jacuzzi_spa',
    name: 'Jacuzzi / Hidromasaje Cuadrado',
    defaultMaterialId: 'ceramic_sand',
    defaultTagId: 'tag_furniture',
    dims: [1.9, 1.9, 0.75],
  },
  double_vanity: {
    id: 'double_vanity',
    name: 'Lavabo Doble Suspendido',
    defaultMaterialId: 'marble_carrara',
    defaultTagId: 'tag_furniture',
    dims: [1.5, 0.55, 1.75],
  },
  wall_hung_wc: {
    id: 'wall_hung_wc',
    name: 'Inodoro Suspendido con Cisterna Oculta',
    defaultMaterialId: 'plaster_white',
    defaultTagId: 'tag_furniture',
    dims: [0.42, 0.58, 0.75],
  },
  urinal: {
    id: 'urinal',
    name: 'Urinario Mural Cerámico',
    defaultMaterialId: 'plaster_white',
    defaultTagId: 'tag_furniture',
    dims: [0.38, 0.42, 0.85],
    defaultElevation: 0.5,
  },
  hydro_shower: {
    id: 'hydro_shower',
    name: 'Cabina de Ducha Hidromasaje',
    defaultMaterialId: 'glass_clear',
    defaultTagId: 'tag_furniture',
    dims: [1.2, 1.2, 2.15],
  },
  led_mirror: {
    id: 'led_mirror',
    name: 'Espejo de Baño con Luz LED',
    defaultMaterialId: 'glass_clear',
    defaultTagId: 'tag_furniture',
    dims: [1.0, 0.08, 0.8],
    defaultElevation: 1.1,
  },
  bathroom_cabinet: {
    id: 'bathroom_cabinet',
    name: 'Armario Auxiliar de Baño',
    defaultMaterialId: 'wood_oak',
    defaultTagId: 'tag_furniture',
    dims: [0.45, 0.35, 1.5],
    defaultElevation: 0.5,
  },
  towel_warmer: {
    id: 'towel_warmer',
    name: 'Radiador Toallero de Acero',
    defaultMaterialId: 'metal_steel',
    defaultTagId: 'tag_furniture',
    dims: [0.6, 0.15, 1.2],
    defaultElevation: 0.7,
  },
  executive_desk: {
    id: 'executive_desk',
    name: 'Escritorio Gerencial de Lujo',
    defaultMaterialId: 'wood_walnut',
    defaultTagId: 'tag_furniture',
    dims: [2.0, 1.0, 0.78],
  },
  ergonomic_chair: {
    id: 'ergonomic_chair',
    name: 'Silla Ergonómica de Oficina',
    defaultMaterialId: 'metal_black_anodized',
    defaultTagId: 'tag_furniture',
    dims: [0.7, 0.7, 1.1],
  },
  tall_bookshelf: {
    id: 'tall_bookshelf',
    name: 'Librero Ejecutivo de Pared',
    defaultMaterialId: 'wood_walnut',
    defaultTagId: 'tag_furniture',
    dims: [1.8, 0.4, 2.1],
  },
  conference_table: {
    id: 'conference_table',
    name: 'Mesa de Conferencias Ovalada',
    defaultMaterialId: 'wood_walnut',
    defaultTagId: 'tag_furniture',
    dims: [3.5, 1.4, 0.78],
  },
  metal_file_cabinet: {
    id: 'metal_file_cabinet',
    name: 'Archivero Metálico de Oficina',
    defaultMaterialId: 'metal_steel',
    defaultTagId: 'tag_furniture',
    dims: [0.9, 0.5, 1.35],
  },
  reception_desk: {
    id: 'reception_desk',
    name: 'Mostrador de Recepción Curvo',
    defaultMaterialId: 'wood_walnut',
    defaultTagId: 'tag_furniture',
    dims: [2.4, 1.1, 1.1],
  },
  floor_lamp: {
    id: 'floor_lamp',
    name: 'Lámpara de Pie Arco',
    defaultMaterialId: 'metal_black_anodized',
    defaultTagId: 'tag_furniture',
    dims: [0.5, 1.2, 2.0],
  },
  table_lamp: {
    id: 'table_lamp',
    name: 'Lámpara de Mesa Decorativa',
    defaultMaterialId: 'ceramic_sand',
    defaultTagId: 'tag_furniture',
    dims: [0.35, 0.35, 0.55],
    defaultElevation: 0.78,
  },
  wall_sconce: {
    id: 'wall_sconce',
    name: 'Aplique de Pared Moderno',
    defaultMaterialId: 'metal_aluminum',
    defaultTagId: 'tag_furniture',
    dims: [0.2, 0.25, 0.35],
    defaultElevation: 1.8,
  },
  abstract_painting: {
    id: 'abstract_painting',
    name: 'Cuadro de Arte Abstracto',
    defaultMaterialId: 'wood_walnut',
    defaultTagId: 'tag_furniture',
    dims: [1.4, 0.08, 1.0],
    defaultElevation: 1.4,
  },
  decorative_mirror: {
    id: 'decorative_mirror',
    name: 'Espejo Decorativo Redondo',
    defaultMaterialId: 'metal_aluminum',
    defaultTagId: 'tag_furniture',
    dims: [0.9, 0.06, 0.9],
    defaultElevation: 1.35,
  },
  sculpture_art: {
    id: 'sculpture_art',
    name: 'Escultura Decorativa sobre Pedestal',
    defaultMaterialId: 'metal_corten',
    defaultTagId: 'tag_furniture',
    dims: [0.5, 0.5, 1.4],
  },
  indoor_plant_monstera: {
    id: 'indoor_plant_monstera',
    name: 'Planta Monstera Deliciosa en Maceta',
    defaultMaterialId: 'ceramic_sand',
    defaultTagId: 'tag_landscape',
    dims: [0.75, 0.75, 1.25],
  },
  indoor_plant_ficus: {
    id: 'indoor_plant_ficus',
    name: 'Ficus Lyrata de Interior',
    defaultMaterialId: 'ceramic_sand',
    defaultTagId: 'tag_landscape',
    dims: [0.8, 0.8, 1.85],
  },
  indoor_plant_palm: {
    id: 'indoor_plant_palm',
    name: 'Palmera Areca de Salón',
    defaultMaterialId: 'ceramic_sand',
    defaultTagId: 'tag_landscape',
    dims: [0.9, 0.9, 2.1],
  },
  ceramic_vase: {
    id: 'ceramic_vase',
    name: 'Jarrón de Cerámica Artesanal',
    defaultMaterialId: 'ceramic_sand',
    defaultTagId: 'tag_furniture',
    dims: [0.3, 0.3, 0.45],
    defaultElevation: 0.78,
  },
  motorized_curtains: {
    id: 'motorized_curtains',
    name: 'Cortinas Elegantes Dobles',
    defaultMaterialId: 'rug_sisal_beige',
    defaultTagId: 'tag_furniture',
    dims: [2.2, 0.2, 2.5],
    defaultElevation: 0.1,
  },
  round_rug: {
    id: 'round_rug',
    name: 'Alfombra Redonda de Diseño',
    defaultMaterialId: 'rug_sisal_beige',
    defaultTagId: 'tag_furniture',
    dims: [2.0, 2.0, 0.03],
  },
  oval_rug: {
    id: 'oval_rug',
    name: 'Alfombra Ovalada Contemporánea',
    defaultMaterialId: 'rug_boucle_gray',
    defaultTagId: 'tag_furniture',
    dims: [2.4, 1.6, 0.03],
  },
  geometric_rug: {
    id: 'geometric_rug',
    name: 'Alfombra Geométrica Nórdica',
    defaultMaterialId: 'rug_sisal_beige',
    defaultTagId: 'tag_furniture',
    dims: [2.6, 2.0, 0.03],
  },
  pool_lounger: {
    id: 'pool_lounger',
    name: 'Tumbona de Piscina / Exterior',
    defaultMaterialId: 'metal_aluminum',
    defaultTagId: 'tag_landscape',
    dims: [2.0, 0.75, 0.75],
  },
  garden_umbrella: {
    id: 'garden_umbrella',
    name: 'Sombrilla de Jardín / Terraza',
    defaultMaterialId: 'plaster_white',
    defaultTagId: 'tag_landscape',
    dims: [2.5, 2.5, 2.4],
  },
  outdoor_dining_set: {
    id: 'outdoor_dining_set',
    name: 'Juego de Comedor Exterior 6p',
    defaultMaterialId: 'wood_oak',
    defaultTagId: 'tag_landscape',
    dims: [2.0, 1.2, 0.78],
  },
  bbq_grill: {
    id: 'bbq_grill',
    name: 'Barbacoa / Parrilla a Gas',
    defaultMaterialId: 'metal_black_anodized',
    defaultTagId: 'tag_landscape',
    dims: [1.4, 0.65, 1.2],
  },
  bioclimatic_pergola: {
    id: 'bioclimatic_pergola',
    name: 'Pérgola Bioclimática de Aluminio',
    defaultMaterialId: 'metal_black_anodized',
    defaultTagId: 'tag_landscape',
    dims: [3.5, 3.5, 2.7],
  },
  designer_planter: {
    id: 'designer_planter',
    name: 'Macetero Geométrico Exterior',
    defaultMaterialId: 'concrete_raw',
    defaultTagId: 'tag_landscape',
    dims: [0.8, 0.8, 0.75],
  },
  water_fountain: {
    id: 'water_fountain',
    name: 'Fuente Ornamental de Jardín',
    defaultMaterialId: 'stone_granite',
    defaultTagId: 'tag_landscape',
    dims: [1.5, 1.5, 0.85],
  },
  garden_swing: {
    id: 'garden_swing',
    name: 'Columpio de Jardín / Balancín',
    defaultMaterialId: 'metal_black_anodized',
    defaultTagId: 'tag_landscape',
    dims: [2.0, 1.2, 1.8],
  },
  pendant_light_industrial: {
    id: 'pendant_light_industrial',
    name: 'Lámpara Colgante Industrial',
    defaultMaterialId: 'metal_corten',
    defaultTagId: 'tag_furniture',
    dims: [0.5, 0.5, 0.9],
    defaultElevation: 1.6,
  },
  chandelier_crystal: {
    id: 'chandelier_crystal',
    name: 'Lámpara de Araña de Cristal',
    defaultMaterialId: 'glass_clear',
    defaultTagId: 'tag_furniture',
    dims: [0.9, 0.9, 1.1],
    defaultElevation: 1.5,
  },
  track_lighting: {
    id: 'track_lighting',
    name: 'Riel de Focos LED Direccionables',
    defaultMaterialId: 'metal_black_anodized',
    defaultTagId: 'tag_furniture',
    dims: [2.0, 0.2, 0.25],
    defaultElevation: 2.6,
  },
  spotlight_recessed: {
    id: 'spotlight_recessed',
    name: 'Foco Empotrado de Techo',
    defaultMaterialId: 'plaster_white',
    defaultTagId: 'tag_furniture',
    dims: [0.2, 0.2, 0.1],
    defaultElevation: 2.7,
  },
  wall_panel_3d: {
    id: 'wall_panel_3d',
    name: 'Panel de Pared 3D Decorativo',
    defaultMaterialId: 'wood_walnut',
    defaultTagId: 'tag_furniture',
    dims: [1.2, 0.08, 2.4],
  },
  acoustic_panel: {
    id: 'acoustic_panel',
    name: 'Panel Acústico Ranurado',
    defaultMaterialId: 'wood_oak',
    defaultTagId: 'tag_furniture',
    dims: [0.6, 0.06, 2.4],
  },
  curved_sofa: {
    id: 'curved_sofa',
    name: 'Sofá Curvo Contemporáneo',
    defaultMaterialId: 'rug_boucle_gray',
    defaultTagId: 'tag_furniture',
    dims: [2.8, 1.3, 0.78],
  },
  nesting_tables: {
    id: 'nesting_tables',
    name: 'Mesitas Nido Duple',
    defaultMaterialId: 'wood_walnut',
    defaultTagId: 'tag_furniture',
    dims: [0.9, 0.9, 0.45],
  },
  bar_cart: {
    id: 'bar_cart',
    name: 'Carro Bar / Servidor con Ruedas',
    defaultMaterialId: 'metal_aluminum',
    defaultTagId: 'tag_furniture',
    dims: [0.9, 0.5, 0.82],
  },
  valet_stand: {
    id: 'valet_stand',
    name: 'Galán de Noche para Ropa',
    defaultMaterialId: 'wood_walnut',
    defaultTagId: 'tag_furniture',
    dims: [0.48, 0.38, 1.12],
  },
  coat_rack: {
    id: 'coat_rack',
    name: 'Perchero de Pie Estilo Escandinavo',
    defaultMaterialId: 'wood_oak',
    defaultTagId: 'tag_furniture',
    dims: [0.5, 0.5, 1.78],
  },
  umbrella_stand: {
    id: 'umbrella_stand',
    name: 'Paragüero Metálico Minimalista',
    defaultMaterialId: 'metal_black_anodized',
    defaultTagId: 'tag_furniture',
    dims: [0.3, 0.3, 0.55],
  },
  storage_bench: {
    id: 'storage_bench',
    name: 'Banco con Almacenaje Interior',
    defaultMaterialId: 'wood_oak',
    defaultTagId: 'tag_furniture',
    dims: [1.3, 0.45, 0.48],
  },
  bean_bag: {
    id: 'bean_bag',
    name: 'Puf Gigante / Silla Puf',
    defaultMaterialId: 'rug_boucle_gray',
    defaultTagId: 'tag_furniture',
    dims: [0.95, 0.95, 0.75],
  },
  chaise_longue: {
    id: 'chaise_longue',
    name: 'Chaiselongue de Diseño',
    defaultMaterialId: 'fabric_velvet_emerald',
    defaultTagId: 'tag_furniture',
    dims: [1.7, 0.75, 0.82],
  },
  daybed: {
    id: 'daybed',
    name: 'Cama de Día / Sofá Cama',
    defaultMaterialId: 'wood_oak',
    defaultTagId: 'tag_furniture',
    dims: [2.0, 0.9, 0.8],
  },
  futon_sofa: {
    id: 'futon_sofa',
    name: 'Sofá Futón Convertible',
    defaultMaterialId: 'rug_boucle_gray',
    defaultTagId: 'tag_furniture',
    dims: [1.9, 0.9, 0.78],
  },
  nesting_coffee_table: {
    id: 'nesting_coffee_table',
    name: 'Juego 3 Mesas de Centro Nido',
    defaultMaterialId: 'metal_black_anodized',
    defaultTagId: 'tag_furniture',
    dims: [1.1, 1.1, 0.42],
  },
  gaming_desk: {
    id: 'gaming_desk',
    name: 'Escritorio Gaming RGB',
    defaultMaterialId: 'metal_black_anodized',
    defaultTagId: 'tag_furniture',
    dims: [1.6, 0.8, 0.78],
  },
  drafting_table: {
    id: 'drafting_table',
    name: 'Mesa de Dibujo / Arquitectura',
    defaultMaterialId: 'wood_oak',
    defaultTagId: 'tag_furniture',
    dims: [1.4, 0.9, 0.92],
  },
  standing_desk: {
    id: 'standing_desk',
    name: 'Escritorio Elevable Motorizado',
    defaultMaterialId: 'metal_steel',
    defaultTagId: 'tag_furniture',
    dims: [1.5, 0.75, 0.95],
  },
  file_pedestal: {
    id: 'file_pedestal',
    name: 'Cajonera Rodante de Oficina',
    defaultMaterialId: 'metal_aluminum',
    defaultTagId: 'tag_furniture',
    dims: [0.45, 0.55, 0.62],
  },
  credenza: {
    id: 'credenza',
    name: 'Credenza Ejecutiva de Oficina',
    defaultMaterialId: 'wood_walnut',
    defaultTagId: 'tag_furniture',
    dims: [1.8, 0.5, 0.75],
  },
  sideboard_wood: {
    id: 'sideboard_wood',
    name: 'Aparador de Madera Maciza',
    defaultMaterialId: 'wood_oak',
    defaultTagId: 'tag_furniture',
    dims: [1.7, 0.48, 0.82],
  },
  buffet_cabinet: {
    id: 'buffet_cabinet',
    name: 'Mueble Buffet de Comedor',
    defaultMaterialId: 'wood_walnut',
    defaultTagId: 'tag_furniture',
    dims: [1.9, 0.5, 0.88],
  },
  china_cabinet: {
    id: 'china_cabinet',
    name: 'Vitrina / Vajillero con Cristal',
    defaultMaterialId: 'wood_oak',
    defaultTagId: 'tag_furniture',
    dims: [1.2, 0.45, 2.0],
  },
  kitchen_pantry: {
    id: 'kitchen_pantry',
    name: 'Módulo Despensero Cocina',
    defaultMaterialId: 'plaster_white',
    defaultTagId: 'tag_furniture',
    dims: [0.6, 0.65, 2.25],
  },
  kitchen_cart: {
    id: 'kitchen_cart',
    name: 'Carrito Auxiliar de Cocina',
    defaultMaterialId: 'metal_steel',
    defaultTagId: 'tag_furniture',
    dims: [0.8, 0.5, 0.88],
  },
  person_man_standing_casual: {
    id: 'person_man_standing_casual',
    name: 'Hombre Parado (Casual)',
    defaultMaterialId: 'paint_ocean_blue',
    defaultTagId: 'tag_furniture',
    dims: [0.56, 0.34, 1.78],
  },
  person_man_standing_suit: {
    id: 'person_man_standing_suit',
    name: 'Hombre Parado (Ejecutivo Traje)',
    defaultMaterialId: 'metal_steel',
    defaultTagId: 'tag_furniture',
    dims: [0.58, 0.36, 1.8],
  },
  person_man_walking: {
    id: 'person_man_walking',
    name: 'Hombre Caminando (Casual)',
    defaultMaterialId: 'paint_warm_sand',
    defaultTagId: 'tag_furniture',
    dims: [0.56, 0.72, 1.78],
  },
  person_man_walking_briefcase: {
    id: 'person_man_walking_briefcase',
    name: 'Hombre Caminando (Arquitecto)',
    defaultMaterialId: 'concrete_dark',
    defaultTagId: 'tag_furniture',
    dims: [0.6, 0.74, 1.79],
  },
  person_woman_standing_casual: {
    id: 'person_woman_standing_casual',
    name: 'Mujer Parada (Casual)',
    defaultMaterialId: 'paint_terracotta_soft',
    defaultTagId: 'tag_furniture',
    dims: [0.5, 0.32, 1.66],
  },
  person_woman_standing_dress: {
    id: 'person_woman_standing_dress',
    name: 'Mujer Parada (Vestido)',
    defaultMaterialId: 'fabric_velvet_emerald',
    defaultTagId: 'tag_furniture',
    dims: [0.5, 0.34, 1.68],
  },
  person_woman_walking: {
    id: 'person_woman_walking',
    name: 'Mujer Caminando (Abrigo)',
    defaultMaterialId: 'wood_oak',
    defaultTagId: 'tag_furniture',
    dims: [0.52, 0.68, 1.67],
  },
  person_woman_walking_phone: {
    id: 'person_woman_walking_phone',
    name: 'Mujer Caminando (Ejecutiva)',
    defaultMaterialId: 'metal_black_anodized',
    defaultTagId: 'tag_furniture',
    dims: [0.52, 0.68, 1.66],
  },
  person_boy_standing: {
    id: 'person_boy_standing',
    name: 'Niño Parado',
    defaultMaterialId: 'paint_ocean_blue',
    defaultTagId: 'tag_furniture',
    dims: [0.42, 0.28, 1.28],
  },
  person_boy_walking: {
    id: 'person_boy_walking',
    name: 'Niño Caminando',
    defaultMaterialId: 'ceramic_teal',
    defaultTagId: 'tag_furniture',
    dims: [0.44, 0.56, 1.26],
  },
  person_girl_standing: {
    id: 'person_girl_standing',
    name: 'Niña Parada',
    defaultMaterialId: 'paint_terracotta_soft',
    defaultTagId: 'tag_furniture',
    dims: [0.4, 0.28, 1.24],
  },
  person_girl_walking: {
    id: 'person_girl_walking',
    name: 'Niña Caminando',
    defaultMaterialId: 'paint_sage_olive',
    defaultTagId: 'tag_furniture',
    dims: [0.42, 0.54, 1.25],
  },
  tree_oak: {
    id: 'tree_oak',
    name: 'Árbol Roble Frondoso',
    defaultMaterialId: 'grass_park',
    defaultTagId: 'tag_landscape',
    dims: [3.2, 3.2, 4.8],
  },
  tree_pine: {
    id: 'tree_pine',
    name: 'Árbol Pino Conífero',
    defaultMaterialId: 'grass_park',
    defaultTagId: 'tag_landscape',
    dims: [2.4, 2.4, 5.5],
  },
  tree_palm: {
    id: 'tree_palm',
    name: 'Palmera Real Tropical',
    defaultMaterialId: 'grass_park',
    defaultTagId: 'tag_landscape',
    dims: [3.0, 3.0, 5.2],
  },
  tree_olive: {
    id: 'tree_olive',
    name: 'Olivo Mediterráneo',
    defaultMaterialId: 'grass_park',
    defaultTagId: 'tag_landscape',
    dims: [2.5, 2.5, 3.4],
  },
  tree_jacaranda: {
    id: 'tree_jacaranda',
    name: 'Árbol Jacaranda en Flor',
    defaultMaterialId: 'grass_park',
    defaultTagId: 'tag_landscape',
    dims: [3.0, 3.0, 4.2],
  },
  tree_birch: {
    id: 'tree_birch',
    name: 'Abedul Esbelto',
    defaultMaterialId: 'grass_park',
    defaultTagId: 'tag_landscape',
    dims: [2.0, 2.0, 4.4],
  },
  tree_cypress: {
    id: 'tree_cypress',
    name: 'Ciprés Italiano Columnar',
    defaultMaterialId: 'grass_park',
    defaultTagId: 'tag_landscape',
    dims: [1.1, 1.1, 5.0],
  },
  tree_bonsai_patio: {
    id: 'tree_bonsai_patio',
    name: 'Árbol de Patio en Macetero',
    defaultMaterialId: 'grass_park',
    defaultTagId: 'tag_landscape',
    dims: [1.5, 1.5, 2.4],
  },
  shrub_boxwood: {
    id: 'shrub_boxwood',
    name: 'Arbusto Boj Esférico',
    defaultMaterialId: 'grass_park',
    defaultTagId: 'tag_landscape',
    dims: [0.85, 0.85, 0.85],
  },
  shrub_hedge: {
    id: 'shrub_hedge',
    name: 'Seto Lineal Recortado',
    defaultMaterialId: 'grass_park',
    defaultTagId: 'tag_landscape',
    dims: [1.8, 0.55, 1.1],
  },
  shrub_lavender: {
    id: 'shrub_lavender',
    name: 'Arbusto Ornamental en Flor',
    defaultMaterialId: 'grass_park',
    defaultTagId: 'tag_landscape',
    dims: [0.8, 0.8, 0.75],
  },
  shrub_fern: {
    id: 'shrub_fern',
    name: 'Helecho Tropical Frondoso',
    defaultMaterialId: 'grass_park',
    defaultTagId: 'tag_landscape',
    dims: [0.95, 0.95, 0.7],
  },
  shrub_agave: {
    id: 'shrub_agave',
    name: 'Agave / Suculenta Jardín',
    defaultMaterialId: 'grass_park',
    defaultTagId: 'tag_landscape',
    dims: [0.9, 0.9, 0.85],
  },
  shrub_planter_mix: {
    id: 'shrub_planter_mix',
    name: 'Jardinera Lineal con Arbustos',
    defaultMaterialId: 'concrete_raw',
    defaultTagId: 'tag_landscape',
    dims: [1.6, 0.48, 0.95],
  },
  chandelier_linear_dining: {
    id: 'chandelier_linear_dining',
    name: 'Lámpara Lineal de Comedor LED',
    defaultMaterialId: 'metal_black_anodized',
    defaultTagId: 'tag_furniture',
    dims: [1.6, 0.25, 0.9],
    defaultElevation: 1.65,
  },
  pendant_cluster_3: {
    id: 'pendant_cluster_3',
    name: 'Colgante Triple Esferas Cristal',
    defaultMaterialId: 'metal_polished_brass',
    defaultTagId: 'tag_furniture',
    dims: [0.65, 0.65, 1.1],
    defaultElevation: 1.55,
  },
  ceiling_plafon_led: {
    id: 'ceiling_plafon_led',
    name: 'Plafón Circular LED Techo',
    defaultMaterialId: 'plaster_white',
    defaultTagId: 'tag_furniture',
    dims: [0.55, 0.55, 0.08],
    defaultElevation: 2.68,
  },
  led_cove_strip: {
    id: 'led_cove_strip',
    name: 'Tira LED Lineal Arquitectónica',
    defaultMaterialId: 'light_led_warm',
    defaultTagId: 'tag_furniture',
    dims: [2.4, 0.08, 0.05],
    defaultElevation: 2.72,
  },
  wall_sconce_modern: {
    id: 'wall_sconce_modern',
    name: 'Aplique Lineal Bañador LED',
    defaultMaterialId: 'metal_black_anodized',
    defaultTagId: 'tag_furniture',
    dims: [0.14, 0.1, 0.65],
    defaultElevation: 1.65,
  },
  floor_lamp_tripod: {
    id: 'floor_lamp_tripod',
    name: 'Lámpara de Pie Trípode Madera',
    defaultMaterialId: 'wood_oak',
    defaultTagId: 'tag_furniture',
    dims: [0.6, 0.6, 1.68],
  },
  desk_lamp_architect: {
    id: 'desk_lamp_architect',
    name: 'Flexo de Arquitecto Articulado',
    defaultMaterialId: 'metal_black_anodized',
    defaultTagId: 'tag_furniture',
    dims: [0.3, 0.45, 0.55],
    defaultElevation: 0.76,
  },
  outdoor_wall_lantern: {
    id: 'outdoor_wall_lantern',
    name: 'Farol de Fachada Exterior',
    defaultMaterialId: 'metal_steel',
    defaultTagId: 'tag_landscape',
    dims: [0.22, 0.28, 0.42],
    defaultElevation: 1.85,
  },
  garden_bollard_light: {
    id: 'garden_bollard_light',
    name: 'Baliza / Bolardo LED Jardín',
    defaultMaterialId: 'metal_black_anodized',
    defaultTagId: 'tag_landscape',
    dims: [0.18, 0.18, 0.75],
  },
  garden_post_lamp: {
    id: 'garden_post_lamp',
    name: 'Farola Clásica de Jardín',
    defaultMaterialId: 'metal_steel',
    defaultTagId: 'tag_landscape',
    dims: [0.45, 0.45, 2.55],
  },
  pool_underwater_led: {
    id: 'pool_underwater_led',
    name: 'Foco Sumergible LED Piscina',
    defaultMaterialId: 'metal_aluminum',
    defaultTagId: 'tag_landscape',
    dims: [0.28, 0.28, 0.08],
    defaultElevation: 0.05,
  },
};

export function computeEntityMetrics(entity: CADEntity): EntityMetrics {
  if (entity.kind === 'line') {
    let length = 0;
    for (let i = 1; i < entity.points.length; i++) {
      const a = entity.points[i - 1];
      const b = entity.points[i];
      length += Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
    }
    return {
      width: length,
      depth: 0,
      height: 0,
      area: 0,
      volume: 0,
      facesCount: 0,
      edgesCount: Math.max(0, entity.points.length - 1),
    };
  }

  if (entity.kind === 'component') {
    const [w, d, h] = COMPONENT_PRESET_META[entity.presetId]?.dims ?? [1, 1, 1];
    const sw = w * entity.scale.x;
    const sd = d * entity.scale.z;
    const sh = h * entity.scale.y;
    return {
      width: sw,
      depth: sd,
      height: sh,
      area: 2 * (sw * sd + sw * sh + sd * sh),
      volume: sw * sd * sh * 0.55,
      facesCount: 24,
      edgesCount: 36,
    };
  }

  // ExtrusionEntity
  let minX = Infinity,
    maxX = -Infinity,
    minZ = Infinity,
    maxZ = -Infinity;
  for (const [px, pz] of entity.profile) {
    if (px < minX) minX = px;
    if (px > maxX) maxX = px;
    if (pz < minZ) minZ = pz;
    if (pz > maxZ) maxZ = pz;
  }
  const w = Math.max(0, maxX - minX) * entity.scale.x;
  const d = Math.max(0, maxZ - minZ) * entity.scale.z;
  const h = Math.abs(entity.height) * entity.scale.y;

  let baseArea = Math.abs(polygonSignedArea2D(entity.profile));
  if (entity.holes) {
    for (const hole of entity.holes) {
      baseArea -= Math.abs(polygonSignedArea2D(hole));
    }
  }
  baseArea = Math.max(0, baseArea) * entity.scale.x * entity.scale.z;

  let perimeter = 0;
  for (let i = 0; i < entity.profile.length; i++) {
    const a = entity.profile[i];
    const b = entity.profile[(i + 1) % entity.profile.length];
    perimeter += Math.hypot((b[0] - a[0]) * entity.scale.x, (b[1] - a[1]) * entity.scale.z);
  }
  if (entity.holes) {
    for (const hole of entity.holes) {
      for (let i = 0; i < hole.length; i++) {
        const a = hole[i];
        const b = hole[(i + 1) % hole.length];
        perimeter += Math.hypot((b[0] - a[0]) * entity.scale.x, (b[1] - a[1]) * entity.scale.z);
      }
    }
  }

  const totalArea = h < 0.002 ? baseArea : baseArea * 2 + perimeter * h;
  const volume = h < 0.002 ? 0 : baseArea * h;
  const nSides = entity.profile.length;

  return {
    width: w,
    depth: d,
    height: h,
    area: totalArea,
    volume,
    facesCount: h < 0.002 ? 1 : nSides + 2,
    edgesCount: h < 0.002 ? nSides : nSides * 3,
  };
}

/**
 * Generates watertight organic foliage cluster geometry using seeded 3D harmonic displacement.
 */
function createOrganicFoliageGeometry(
  radius: number,
  seed: number,
  detail = 2
): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(radius, detail);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const len = Math.hypot(x, y, z) || 1;
    const nx = x / len;
    const ny = y / len;
    const nz = z / len;
    const w1 = Math.sin(nx * 3.8 + seed * 1.7) * Math.cos(ny * 4.1 - seed * 0.9);
    const w2 = Math.sin(nz * 6.4 + seed * 2.3) * Math.sin(nx * 5.2 + ny * 3.1);
    const w3 = Math.cos((nx - nz) * 8.5 + seed * 3.1);
    const factor = 1 + w1 * 0.14 + w2 * 0.08 + w3 * 0.04;
    pos.setXYZ(i, x * factor, y * factor * 0.9, z * factor);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates serrated organic conifer bough tiers for pine trees.
 */
function createOrganicPineTierGeometry(
  radius: number,
  height: number,
  seed: number
): THREE.BufferGeometry {
  const geo = new THREE.ConeGeometry(radius, height, 20, 4, false);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const rXZ = Math.hypot(x, z);
    if (rXZ < 0.001) continue;
    const angle = Math.atan2(z, x);
    const relH = Math.max(0, Math.min(1, (y + height * 0.5) / Math.max(0.001, height)));
    const boughWave =
      Math.sin(angle * 7 + seed * 2.1) * 0.14 +
      Math.cos(angle * 11 - seed * 1.3) * 0.07;
    const tierFactor = 1 + boughWave * (1 - relH * 0.65);
    const droopY = (1 - relH) * Math.sin(angle * 7 + seed * 2.1) * height * 0.055;
    pos.setXYZ(i, x * tierFactor, y - droopY, z * tierFactor);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds composite 3-12 part procedural architectural components
 * All parts sit flush on y = 0 at bottom-center pivot, with optional 2D CAD floorplan swing arcs.
 */
export function buildComponentMeshGroup(
  presetId: ComponentPresetId,
  options: {
    materialId: string;
    customColor?: string;
    renderStyle: RenderStyle;
    isSelected: boolean;
    showEdges: boolean;
    edgeColor: string;
    clippingPlanes: THREE.Plane[];
    maxAnisotropy: number;
    castShadow: boolean;
    receiveShadow: boolean;
    is2DMode?: boolean;
    wallThickness?: number;
    isPreview?: boolean;
  }
): THREE.Group {
  const group = new THREE.Group();

  const makeMat = (matId: string, overrideColor?: string) =>
    createThreeMaterial({
      materialId: matId,
      customColor: overrideColor,
      renderStyle: options.renderStyle,
      isSelected: options.isSelected,
      clippingPlanes: options.clippingPlanes,
      maxAnisotropy: options.maxAnisotropy,
    });

  const makeGlowMat = (fallbackLightId = 'light_led_warm', overrideColor?: string) => {
    const matId = options.materialId?.startsWith('light_') ? options.materialId : fallbackLightId;
    return makeMat(matId, overrideColor);
  };

  const getFixtureLightColor = (fallbackHex = '#FFD594'): string => {
    if (options.materialId === 'light_led_cool') return '#C4EBFF';
    if (options.materialId === 'light_led_neutral') return '#FFF4E0';
    if (options.materialId === 'light_amber_filament') return '#FFA947';
    if (options.materialId === 'light_led_warm') return '#FFC875';
    return fallbackHex;
  };

  const addFixtureLight = (
    pos: [number, number, number],
    colorHex = '#FFD594',
    intensity = 2.0,
    distance = 7.5
  ) => {
    if (
      options.isPreview ||
      options.renderStyle === 'wireframe' ||
      options.renderStyle === 'hidden_line'
    ) {
      return;
    }
    const light = new THREE.PointLight(getFixtureLightColor(colorHex), intensity, distance, 1.85);
    light.position.set(pos[0], pos[1], pos[2]);
    light.castShadow = false;
    light.userData.isFixtureLight = true;
    light.userData.baseIntensity = intensity;
    group.add(light);
  };

  const addPart = (
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    pos: [number, number, number],
    rot: [number, number, number] = [0, 0, 0]
  ) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.rotation.set(rot[0], rot[1], rot[2]);
    mesh.castShadow = options.castShadow;
    mesh.receiveShadow = options.receiveShadow;
    group.add(mesh);

    if (options.showEdges && options.renderStyle !== 'wireframe') {
      const edges = new THREE.EdgesGeometry(geometry, 24);
      const line = new THREE.LineSegments(
        edges,
        new THREE.LineBasicMaterial({
          color: options.isSelected ? '#2563EB' : options.edgeColor,
          clippingPlanes: options.clippingPlanes,
        })
      );
      mesh.add(line);
    }
  };

  // Helper to draw crisp 2D architectural swing arc (for doors in 2D floorplan mode)
  const addSwingArc2D = (
    hingeX: number,
    hingeZ: number,
    radius: number,
    startAng: number,
    endAng: number
  ) => {
    if (!options.is2DMode) return;
    const pts: THREE.Vector3[] = [];
    pts.push(new THREE.Vector3(hingeX, 2.25, hingeZ));
    const steps = 18;
    for (let i = 0; i <= steps; i++) {
      const a = startAng + (endAng - startAng) * (i / steps);
      pts.push(
        new THREE.Vector3(
          hingeX + Math.cos(a) * radius,
          2.25,
          hingeZ + Math.sin(a) * radius
        )
      );
    }
    const arc = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(pts),
      new THREE.LineBasicMaterial({
        color: options.isSelected ? '#2563EB' : '#475569',
      })
    );
    arc.userData.isEdge = true;
    group.add(arc);
  };

  const frameThick = Math.max(0.14, options.wallThickness ?? 0.18);

  if (presetId === 'scale_figure') {
    const coatMat = makeMat(options.materialId || 'metal_corten', options.customColor || '#2C5E8A');
    const pantsMat = makeMat('concrete_dark', '#3A404B');
    const skinMat = makeMat('plaster_white', '#E8C3A4');
    const shoeMat = makeMat('metal_steel', '#1F232A');

    addPart(new THREE.BoxGeometry(0.11, 0.08, 0.24), shoeMat, [-0.1, 0.04, 0.03]);
    addPart(new THREE.BoxGeometry(0.11, 0.08, 0.24), shoeMat, [0.1, 0.04, -0.02]);
    addPart(new THREE.CylinderGeometry(0.065, 0.055, 0.78, 12), pantsMat, [-0.1, 0.47, 0.0]);
    addPart(new THREE.CylinderGeometry(0.065, 0.055, 0.78, 12), pantsMat, [0.1, 0.47, 0.0]);
    addPart(new THREE.BoxGeometry(0.38, 0.56, 0.2), coatMat, [0, 1.14, 0]);
    addPart(new THREE.CylinderGeometry(0.048, 0.04, 0.54, 12), coatMat, [-0.25, 1.13, 0.02], [0.08, 0, 0.12]);
    addPart(new THREE.CylinderGeometry(0.048, 0.04, 0.54, 12), coatMat, [0.25, 1.13, -0.02], [-0.06, 0, -0.1]);
    addPart(new THREE.CylinderGeometry(0.045, 0.05, 0.09, 10), skinMat, [0, 1.46, 0]);
    addPart(new THREE.SphereGeometry(0.115, 16, 12), skinMat, [0, 1.61, 0]);
  } else if (presetId === 'door') {
    const frameMat = makeMat('metal_steel');
    const leafMat = makeMat(options.materialId || 'wood_oak', options.customColor);
    const handleMat = makeMat('metal_aluminum');
    const glassMat = makeMat('glass_clear');

    addPart(new THREE.BoxGeometry(0.08, 2.15, frameThick), frameMat, [-0.46, 1.075, 0]);
    addPart(new THREE.BoxGeometry(0.08, 2.15, frameThick), frameMat, [0.46, 1.075, 0]);
    addPart(new THREE.BoxGeometry(1.0, 0.08, frameThick), frameMat, [0, 2.11, 0]);
    if (options.is2DMode) {
      // Open 90 deg leaf for crisp CAD floorplan convention
      addPart(new THREE.BoxGeometry(0.055, 2.06, 0.84), leafMat, [-0.42, 1.03, 0.46]);
    } else {
      addPart(new THREE.BoxGeometry(0.84, 2.06, 0.06), leafMat, [0, 1.03, 0]);
      addPart(new THREE.BoxGeometry(0.14, 1.3, 0.07), glassMat, [0.22, 1.18, 0]);
      addPart(new THREE.BoxGeometry(0.14, 0.03, 0.12), handleMat, [-0.3, 1.02, 0.04]);
    }
    addSwingArc2D(-0.42, 0.05, 0.84, 0, Math.PI / 2);
  } else if (presetId === 'door_double') {
    const frameMat = makeMat('metal_steel');
    const leafMat = makeMat(options.materialId || 'wood_oak', options.customColor);
    const handleMat = makeMat('metal_aluminum');
    const glassMat = makeMat('glass_clear');

    addPart(new THREE.BoxGeometry(0.08, 2.15, frameThick), frameMat, [-0.81, 1.075, 0]);
    addPart(new THREE.BoxGeometry(0.08, 2.15, frameThick), frameMat, [0.81, 1.075, 0]);
    addPart(new THREE.BoxGeometry(1.7, 0.08, frameThick), frameMat, [0, 2.11, 0]);
    if (options.is2DMode) {
      addPart(new THREE.BoxGeometry(0.055, 2.06, 0.76), leafMat, [-0.77, 1.03, 0.43]);
      addPart(new THREE.BoxGeometry(0.055, 2.06, 0.76), leafMat, [0.77, 1.03, 0.43]);
    } else {
      addPart(new THREE.BoxGeometry(0.76, 2.06, 0.055), leafMat, [-0.39, 1.03, 0]);
      addPart(new THREE.BoxGeometry(0.76, 2.06, 0.055), leafMat, [0.39, 1.03, 0]);
      addPart(new THREE.BoxGeometry(0.28, 1.35, 0.065), glassMat, [-0.39, 1.15, 0]);
      addPart(new THREE.BoxGeometry(0.28, 1.35, 0.065), glassMat, [0.39, 1.15, 0]);
      addPart(new THREE.BoxGeometry(0.04, 0.18, 0.11), handleMat, [-0.07, 1.02, 0.04]);
      addPart(new THREE.BoxGeometry(0.04, 0.18, 0.11), handleMat, [0.07, 1.02, 0.04]);
    }
    addSwingArc2D(-0.77, 0.05, 0.76, 0, Math.PI / 2);
    addSwingArc2D(0.77, 0.05, 0.76, Math.PI, Math.PI / 2);
  } else if (presetId === 'door_unequal') {
    const frameMat = makeMat('metal_steel');
    const leafMat = makeMat(options.materialId || 'wood_oak', options.customColor);
    const handleMat = makeMat('metal_aluminum');

    addPart(new THREE.BoxGeometry(0.08, 2.15, frameThick), frameMat, [-0.635, 1.075, 0]);
    addPart(new THREE.BoxGeometry(0.08, 2.15, frameThick), frameMat, [0.635, 1.075, 0]);
    addPart(new THREE.BoxGeometry(1.35, 0.08, frameThick), frameMat, [0, 2.11, 0]);
    if (options.is2DMode) {
      addPart(new THREE.BoxGeometry(0.055, 2.06, 0.8), leafMat, [-0.59, 1.03, 0.45]);
      addPart(new THREE.BoxGeometry(0.055, 2.06, 0.38), leafMat, [0.59, 1.03, 0.24]);
    } else {
      addPart(new THREE.BoxGeometry(0.8, 2.06, 0.055), leafMat, [-0.19, 1.03, 0]);
      addPart(new THREE.BoxGeometry(0.38, 2.06, 0.055), leafMat, [0.41, 1.03, 0]);
      addPart(new THREE.BoxGeometry(0.12, 0.03, 0.11), handleMat, [0.14, 1.02, 0.04]);
    }
    addSwingArc2D(-0.59, 0.05, 0.8, 0, Math.PI / 2);
    addSwingArc2D(0.59, 0.05, 0.38, Math.PI, Math.PI / 2);
  } else if (presetId === 'door_sliding' || presetId === 'door_triple') {
    const frameMat = makeMat(options.materialId || 'metal_steel', options.customColor);
    const glassMat = makeMat('glass_clear');
    const pullMat = makeMat('metal_aluminum');
    const totalW = presetId === 'door_triple' ? 2.6 : 1.8;
    const hw = totalW * 0.5;

    addPart(new THREE.BoxGeometry(0.07, 2.15, frameThick), frameMat, [-hw + 0.035, 1.075, 0]);
    addPart(new THREE.BoxGeometry(0.07, 2.15, frameThick), frameMat, [hw - 0.035, 1.075, 0]);
    addPart(new THREE.BoxGeometry(totalW, 0.07, frameThick), frameMat, [0, 2.115, 0]);
    addPart(new THREE.BoxGeometry(totalW, 0.03, frameThick), frameMat, [0, 0.015, 0]);
    if (presetId === 'door_triple') {
      const pw = (totalW - 0.16) / 3;
      for (let i = -1; i <= 1; i++) {
        const oz = i * 0.03;
        addPart(new THREE.BoxGeometry(pw + 0.04, 2.02, 0.04), frameMat, [i * pw, 1.04, oz]);
        addPart(new THREE.BoxGeometry(pw - 0.06, 1.86, 0.025), glassMat, [i * pw, 1.04, oz]);
      }
    } else {
      addPart(new THREE.BoxGeometry(0.86, 2.02, 0.045), frameMat, [-0.41, 1.04, -0.025]);
      addPart(new THREE.BoxGeometry(0.76, 1.86, 0.025), glassMat, [-0.41, 1.04, -0.025]);
      addPart(new THREE.BoxGeometry(0.86, 2.02, 0.045), frameMat, [0.41, 1.04, 0.025]);
      addPart(new THREE.BoxGeometry(0.76, 1.86, 0.025), glassMat, [0.41, 1.04, 0.025]);
      addPart(new THREE.BoxGeometry(0.03, 0.25, 0.08), pullMat, [0.05, 1.05, 0.05]);
    }
  } else if (presetId === 'door_frame') {
    const frameMat = makeMat(options.materialId || 'wood_walnut', options.customColor);
    addPart(new THREE.BoxGeometry(0.09, 2.15, frameThick), frameMat, [-0.48, 1.075, 0]);
    addPart(new THREE.BoxGeometry(0.09, 2.15, frameThick), frameMat, [0.48, 1.075, 0]);
    addPart(new THREE.BoxGeometry(1.05, 0.09, frameThick), frameMat, [0, 2.105, 0]);
  } else if (
    presetId === 'door_pocket' ||
    presetId === 'door_pivot' ||
    presetId === 'door_folding' ||
    presetId === 'door_barn' ||
    presetId === 'door_louvered' ||
    presetId === 'door_glass_modern' ||
    presetId === 'door_security' ||
    presetId === 'door_arch'
  ) {
    const metaW = COMPONENT_PRESET_META[presetId]?.dims[0] ?? 1.0;
    const metaH = COMPONENT_PRESET_META[presetId]?.dims[2] ?? 2.15;
    const hw = metaW * 0.5;
    const frameMat = makeMat(
      presetId === 'door_glass_modern' || presetId === 'door_security'
        ? 'metal_black_anodized'
        : 'metal_steel'
    );
    const leafMat = makeMat(options.materialId || 'wood_oak', options.customColor);
    const glassMat = makeMat('glass_clear');
    const handleMat = makeMat('metal_aluminum');

    // Side jambs & top header
    addPart(new THREE.BoxGeometry(0.07, metaH, frameThick), frameMat, [-hw + 0.035, metaH * 0.5, 0]);
    addPart(new THREE.BoxGeometry(0.07, metaH, frameThick), frameMat, [hw - 0.035, metaH * 0.5, 0]);
    addPart(new THREE.BoxGeometry(metaW, 0.07, frameThick), frameMat, [0, metaH - 0.035, 0]);

    if (presetId === 'door_pocket') {
      // Pocket door partially retracted inside wall plane
      addPart(new THREE.BoxGeometry(metaW * 0.85, metaH - 0.08, 0.05), leafMat, [-metaW * 0.35, (metaH - 0.08) * 0.5, 0]);
      addPart(new THREE.BoxGeometry(0.03, 0.14, 0.07), handleMat, [0.05, 1.02, 0]);
    } else if (presetId === 'door_barn') {
      // Top sliding rail + barn cross-brace leaf mounted on wall face
      addPart(new THREE.BoxGeometry(metaW * 1.9, 0.05, 0.04), frameMat, [0, metaH + 0.05, frameThick * 0.5 + 0.025]);
      addPart(new THREE.BoxGeometry(metaW * 0.96, metaH - 0.02, 0.05), leafMat, [0, (metaH - 0.02) * 0.5, frameThick * 0.5 + 0.03]);
    } else if (presetId === 'door_pivot') {
      const leafW = metaW - 0.14;
      if (options.is2DMode) {
        addPart(new THREE.BoxGeometry(0.06, metaH - 0.08, leafW), leafMat, [-hw + 0.25, (metaH - 0.08) * 0.5, leafW * 0.35]);
        addSwingArc2D(-hw + 0.25, 0, leafW * 0.78, 0, Math.PI / 2);
      } else {
        addPart(new THREE.BoxGeometry(leafW, metaH - 0.08, 0.065), leafMat, [0, (metaH - 0.08) * 0.5, 0]);
        addPart(new THREE.BoxGeometry(0.04, 0.75, 0.12), handleMat, [hw - 0.22, 1.05, 0]);
      }
    } else if (presetId === 'door_folding') {
      const leafW = (metaW - 0.16) * 0.25;
      if (options.is2DMode) {
        addPart(new THREE.BoxGeometry(0.04, metaH - 0.08, leafW), leafMat, [-hw + 0.1, (metaH - 0.08) * 0.5, leafW * 0.5]);
        addPart(new THREE.BoxGeometry(0.04, metaH - 0.08, leafW), leafMat, [-hw + 0.16, (metaH - 0.08) * 0.5, leafW * 0.5]);
        addPart(new THREE.BoxGeometry(0.04, metaH - 0.08, leafW), leafMat, [hw - 0.1, (metaH - 0.08) * 0.5, leafW * 0.5]);
        addPart(new THREE.BoxGeometry(0.04, metaH - 0.08, leafW), leafMat, [hw - 0.16, (metaH - 0.08) * 0.5, leafW * 0.5]);
      } else {
        for (let i = 0; i < 4; i++) {
          const x = -hw + 0.08 + leafW * (i + 0.5);
          addPart(new THREE.BoxGeometry(leafW - 0.02, metaH - 0.08, 0.045), leafMat, [x, (metaH - 0.08) * 0.5, 0]);
        }
      }
    } else if (presetId === 'door_glass_modern') {
      const leafW = metaW - 0.14;
      if (options.is2DMode) {
        addPart(new THREE.BoxGeometry(0.045, metaH - 0.08, leafW), frameMat, [-hw + 0.08, (metaH - 0.08) * 0.5, leafW * 0.5]);
      } else {
        addPart(new THREE.BoxGeometry(leafW, metaH - 0.08, 0.025), glassMat, [0, (metaH - 0.08) * 0.5, 0]);
        addPart(new THREE.BoxGeometry(leafW, 0.05, 0.05), frameMat, [0, 1.05, 0]);
        addPart(new THREE.BoxGeometry(0.035, 0.45, 0.09), handleMat, [hw - 0.16, 1.05, 0]);
      }
      addSwingArc2D(-hw + 0.08, 0.04, leafW, 0, Math.PI / 2);
    } else {
      // louvered, security, arch
      const leafW = metaW - 0.14;
      if (options.is2DMode) {
        addPart(new THREE.BoxGeometry(0.06, metaH - 0.08, leafW), leafMat, [-hw + 0.08, (metaH - 0.08) * 0.5, leafW * 0.5]);
      } else {
        addPart(new THREE.BoxGeometry(leafW, metaH - 0.08, 0.06), leafMat, [0, (metaH - 0.08) * 0.5, 0]);
        if (presetId === 'door_louvered') {
          for (let ly = 0.25; ly < 1.85; ly += 0.14) {
            addPart(new THREE.BoxGeometry(leafW - 0.18, 0.03, 0.075), frameMat, [0, ly, 0], [0.25, 0, 0]);
          }
        } else if (presetId === 'door_arch') {
          addPart(new THREE.CylinderGeometry(hw - 0.05, hw - 0.05, frameThick, 18, 1, false, 0, Math.PI), leafMat, [0, metaH - 0.3, 0], [Math.PI / 2, 0, 0]);
        }
        addPart(new THREE.BoxGeometry(0.14, 0.035, 0.12), handleMat, [hw - 0.2, 1.02, 0.04]);
      }
      addSwingArc2D(-hw + 0.08, 0.04, leafW, 0, Math.PI / 2);
    }
  } else if (presetId === 'window') {
    const frameMat = makeMat(options.materialId || 'metal_steel', options.customColor);
    const glassMat = makeMat('glass_clear');

    addPart(new THREE.BoxGeometry(1.8, 0.07, frameThick), frameMat, [0, 0.035, 0]);
    addPart(new THREE.BoxGeometry(1.8, 0.07, frameThick), frameMat, [0, 1.265, 0]);
    addPart(new THREE.BoxGeometry(0.07, 1.16, frameThick), frameMat, [-0.865, 0.65, 0]);
    addPart(new THREE.BoxGeometry(0.07, 1.16, frameThick), frameMat, [0.865, 0.65, 0]);
    addPart(new THREE.BoxGeometry(0.05, 1.16, frameThick * 0.8), frameMat, [0, 0.65, 0]);
    addPart(new THREE.BoxGeometry(0.8, 1.14, 0.025), glassMat, [-0.43, 0.65, -0.012]);
    addPart(new THREE.BoxGeometry(0.8, 1.14, 0.025), glassMat, [0.43, 0.65, 0.012]);
  } else if (presetId === 'window_french') {
    const frameMat = makeMat(options.materialId || 'plaster_white', options.customColor);
    const glassMat = makeMat('glass_clear');

    addPart(new THREE.BoxGeometry(1.8, 0.07, frameThick), frameMat, [0, 0.035, 0]);
    addPart(new THREE.BoxGeometry(1.8, 0.07, frameThick), frameMat, [0, 2.065, 0]);
    addPart(new THREE.BoxGeometry(0.07, 1.96, frameThick), frameMat, [-0.865, 1.05, 0]);
    addPart(new THREE.BoxGeometry(0.07, 1.96, frameThick), frameMat, [0.865, 1.05, 0]);
    addPart(new THREE.BoxGeometry(0.05, 1.96, frameThick * 0.8), frameMat, [0, 1.05, 0]);
    // French grid mullions
    addPart(new THREE.BoxGeometry(1.66, 0.04, 0.08), frameMat, [0, 0.72, 0]);
    addPart(new THREE.BoxGeometry(1.66, 0.04, 0.08), frameMat, [0, 1.38, 0]);
    addPart(new THREE.BoxGeometry(1.66, 1.96, 0.025), glassMat, [0, 1.05, 0]);
  } else if (presetId === 'window_bay') {
    const frameMat = makeMat(options.materialId || 'metal_steel', options.customColor);
    const sillMat = makeMat('marble_carrara');
    const glassMat = makeMat('glass_clear');

    addPart(new THREE.BoxGeometry(2.2, 0.08, 0.68), sillMat, [0, 0.04, 0.24]);
    addPart(new THREE.BoxGeometry(2.2, 0.08, 0.68), frameMat, [0, 1.41, 0.24]);
    addPart(new THREE.BoxGeometry(0.08, 1.3, 0.08), frameMat, [-1.06, 0.725, -0.06]);
    addPart(new THREE.BoxGeometry(0.08, 1.3, 0.08), frameMat, [1.06, 0.725, -0.06]);
    addPart(new THREE.BoxGeometry(0.08, 1.3, 0.08), frameMat, [-1.06, 0.725, 0.54]);
    addPart(new THREE.BoxGeometry(0.08, 1.3, 0.08), frameMat, [1.06, 0.725, 0.54]);
    addPart(new THREE.BoxGeometry(2.04, 1.3, 0.03), glassMat, [0, 0.725, 0.54]);
    addPart(new THREE.BoxGeometry(0.03, 1.3, 0.52), glassMat, [-1.06, 0.725, 0.24]);
    addPart(new THREE.BoxGeometry(0.03, 1.3, 0.52), glassMat, [1.06, 0.725, 0.24]);
  } else if (presetId === 'window_l' || presetId === 'window_l_bay' || presetId === 'window_corner_90') {
    const frameMat = makeMat(options.materialId || 'metal_steel', options.customColor);
    const glassMat = makeMat('glass_clear');
    const leg = presetId === 'window_l' ? 1.6 : 1.8;
    const h = presetId === 'window_corner_90' ? 1.5 : presetId === 'window_l_bay' ? 1.45 : 1.35;

    const c = -leg / 2;
    addPart(new THREE.BoxGeometry(leg, 0.08, frameThick), frameMat, [0, 0.04, c]);
    addPart(new THREE.BoxGeometry(leg, 0.08, frameThick), frameMat, [0, h - 0.04, c]);
    addPart(new THREE.BoxGeometry(frameThick, 0.08, leg), frameMat, [c, 0.04, 0]);
    addPart(new THREE.BoxGeometry(frameThick, 0.08, leg), frameMat, [c, h - 0.04, 0]);
    addPart(new THREE.BoxGeometry(0.14, h, 0.14), frameMat, [c, h / 2, c]);
    addPart(new THREE.BoxGeometry(0.08, h, frameThick), frameMat, [leg / 2 - 0.04, h / 2, c]);
    addPart(new THREE.BoxGeometry(frameThick, h, 0.08), frameMat, [c, h / 2, leg / 2 - 0.04]);
    addPart(new THREE.BoxGeometry(leg - 0.18, h - 0.16, 0.03), glassMat, [0.04, h / 2, c]);
    addPart(new THREE.BoxGeometry(0.03, h - 0.16, leg - 0.18), glassMat, [c, h / 2, 0.04]);
  } else if (presetId === 'window_u' || presetId === 'window_u_bay') {
    const frameMat = makeMat(options.materialId || 'metal_steel', options.customColor);
    const sillMat = makeMat('marble_carrara');
    const glassMat = makeMat('glass_clear');
    const w = presetId === 'window_u_bay' ? 2.5 : 2.4;
    const d = presetId === 'window_u_bay' ? 1.05 : 0.9;
    const h = presetId === 'window_u_bay' ? 1.5 : 1.4;

    addPart(new THREE.BoxGeometry(w, 0.08, d), sillMat, [0, 0.04, 0]);
    addPart(new THREE.BoxGeometry(w, 0.08, d), frameMat, [0, h - 0.04, 0]);
    addPart(new THREE.BoxGeometry(0.09, h, 0.09), frameMat, [-w / 2 + 0.045, h / 2, -d / 2 + 0.045]);
    addPart(new THREE.BoxGeometry(0.09, h, 0.09), frameMat, [w / 2 - 0.045, h / 2, -d / 2 + 0.045]);
    addPart(new THREE.BoxGeometry(0.09, h, 0.09), frameMat, [-w / 2 + 0.045, h / 2, d / 2 - 0.045]);
    addPart(new THREE.BoxGeometry(0.09, h, 0.09), frameMat, [w / 2 - 0.045, h / 2, d / 2 - 0.045]);
    addPart(new THREE.BoxGeometry(w - 0.16, h - 0.16, 0.03), glassMat, [0, h / 2, d / 2 - 0.045]);
    addPart(new THREE.BoxGeometry(0.03, h - 0.16, d - 0.16), glassMat, [-w / 2 + 0.045, h / 2, 0]);
    addPart(new THREE.BoxGeometry(0.03, h - 0.16, d - 0.16), glassMat, [w / 2 - 0.045, h / 2, 0]);
  } else if (
    presetId === 'window_casement' ||
    presetId === 'window_awning' ||
    presetId === 'window_sliding' ||
    presetId === 'window_fixed' ||
    presetId === 'window_hopper' ||
    presetId === 'window_clerestory' ||
    presetId === 'window_pivot' ||
    presetId === 'window_jalousie' ||
    presetId === 'window_arch'
  ) {
    const metaW = COMPONENT_PRESET_META[presetId]?.dims[0] ?? 1.4;
    const metaH = COMPONENT_PRESET_META[presetId]?.dims[2] ?? 1.2;
    const hw = metaW * 0.5;
    const frameMat = makeMat(options.materialId || 'metal_aluminum', options.customColor);
    const glassMat = makeMat('glass_clear');

    // Outer perimeter frame matched to host wall thickness
    addPart(new THREE.BoxGeometry(metaW, 0.06, frameThick), frameMat, [0, 0.03, 0]);
    addPart(new THREE.BoxGeometry(metaW, 0.06, frameThick), frameMat, [0, metaH - 0.03, 0]);
    addPart(new THREE.BoxGeometry(0.06, metaH - 0.12, frameThick), frameMat, [-hw + 0.03, metaH * 0.5, 0]);
    addPart(new THREE.BoxGeometry(0.06, metaH - 0.12, frameThick), frameMat, [hw - 0.03, metaH * 0.5, 0]);

    if (presetId === 'window_sliding') {
      const paneW = (metaW - 0.12) * 0.52;
      addPart(new THREE.BoxGeometry(paneW, metaH - 0.12, 0.035), frameMat, [-paneW * 0.45, metaH * 0.5, -0.022]);
      addPart(new THREE.BoxGeometry(paneW - 0.06, metaH - 0.18, 0.02), glassMat, [-paneW * 0.45, metaH * 0.5, -0.022]);
      addPart(new THREE.BoxGeometry(paneW, metaH - 0.12, 0.035), frameMat, [paneW * 0.45, metaH * 0.5, 0.022]);
      addPart(new THREE.BoxGeometry(paneW - 0.06, metaH - 0.18, 0.02), glassMat, [paneW * 0.45, metaH * 0.5, 0.022]);
    } else if (presetId === 'window_casement') {
      addPart(new THREE.BoxGeometry(0.05, metaH - 0.12, frameThick * 0.75), frameMat, [0, metaH * 0.5, 0]);
      addPart(new THREE.BoxGeometry(metaW - 0.14, metaH - 0.14, 0.025), glassMat, [0, metaH * 0.5, 0]);
      if (options.is2DMode) {
        addSwingArc2D(-hw + 0.06, 0, hw - 0.06, 0, Math.PI / 2);
      }
    } else if (presetId === 'window_jalousie') {
      const louvers = Math.max(4, Math.floor((metaH - 0.14) / 0.12));
      for (let i = 0; i < louvers; i++) {
        const ly = 0.12 + i * ((metaH - 0.2) / louvers);
        addPart(new THREE.BoxGeometry(metaW - 0.14, 0.08, 0.015), glassMat, [0, ly, 0], [0.32, 0, 0]);
      }
    } else if (presetId === 'window_pivot') {
      addPart(new THREE.BoxGeometry(0.05, metaH - 0.12, 0.05), frameMat, [0, metaH * 0.5, 0]);
      addPart(new THREE.BoxGeometry(metaW - 0.16, metaH - 0.16, 0.025), glassMat, [0, metaH * 0.5, 0], [0, 0.18, 0]);
    } else if (presetId === 'window_awning' || presetId === 'window_hopper') {
      const tilt = presetId === 'window_awning' ? -0.22 : 0.22;
      addPart(new THREE.BoxGeometry(metaW - 0.14, metaH - 0.14, 0.025), glassMat, [0, metaH * 0.5, 0], [tilt, 0, 0]);
    } else if (presetId === 'window_arch') {
      addPart(new THREE.BoxGeometry(0.04, metaH - 0.14, frameThick * 0.7), frameMat, [0, metaH * 0.5, 0]);
      addPart(new THREE.BoxGeometry(metaW - 0.14, metaH - 0.14, 0.025), glassMat, [0, metaH * 0.5, 0]);
      addPart(new THREE.CylinderGeometry(hw - 0.03, hw - 0.03, frameThick, 18, 1, false, 0, Math.PI), frameMat, [0, metaH - 0.25, 0], [Math.PI / 2, 0, 0]);
    } else {
      // fixed / clerestory
      addPart(new THREE.BoxGeometry(metaW - 0.12, metaH - 0.12, 0.028), glassMat, [0, metaH * 0.5, 0]);
      if (metaW >= 1.8) {
        addPart(new THREE.BoxGeometry(0.045, metaH - 0.12, frameThick * 0.7), frameMat, [0, metaH * 0.5, 0]);
      }
    }
  } else if (presetId === 'beam') {
    const beamMat = makeMat(options.materialId || 'concrete_raw', options.customColor);
    const plateMat = makeMat('metal_steel');
    addPart(new THREE.BoxGeometry(3.6, 0.35, 0.28), beamMat, [0, 0.175, 0]);
    addPart(new THREE.BoxGeometry(0.08, 0.37, 0.32), plateMat, [-1.76, 0.175, 0]);
    addPart(new THREE.BoxGeometry(0.08, 0.37, 0.32), plateMat, [1.76, 0.175, 0]);
  } else if (presetId === 'pipe') {
    const pipeMat = makeMat(options.materialId || 'metal_aluminum', options.customColor);
    const collarMat = makeMat('metal_steel');
    addPart(new THREE.CylinderGeometry(0.09, 0.09, 2.8, 16), pipeMat, [0, 1.4, 0]);
    addPart(new THREE.CylinderGeometry(0.12, 0.12, 0.08, 16), collarMat, [0, 0.04, 0]);
    addPart(new THREE.CylinderGeometry(0.12, 0.12, 0.08, 16), collarMat, [0, 1.4, 0]);
    addPart(new THREE.CylinderGeometry(0.12, 0.12, 0.08, 16), collarMat, [0, 2.76, 0]);
  } else if (presetId === 'column') {
    const colMat = makeMat(options.materialId || 'concrete_raw', options.customColor);
    const baseMat = makeMat('concrete_dark');
    addPart(new THREE.BoxGeometry(0.42, 0.12, 0.42), baseMat, [0, 0.06, 0]);
    addPart(new THREE.BoxGeometry(0.32, 2.56, 0.32), colMat, [0, 1.4, 0]);
    addPart(new THREE.BoxGeometry(0.42, 0.12, 0.42), baseMat, [0, 2.74, 0]);
  } else if (presetId === 'stairs') {
    const treadMat = makeMat(options.materialId || 'wood_oak', options.customColor);
    const stringerMat = makeMat('metal_steel');
    const railMat = makeMat('metal_aluminum');

    const steps = 8;
    const rise = 0.22;
    const run = 0.32;
    for (let i = 0; i < steps; i++) {
      const y = (i + 1) * rise - 0.03;
      const z = (i - steps / 2 + 0.5) * run;
      addPart(new THREE.BoxGeometry(1.12, 0.06, run), treadMat, [0, y, z]);
      addPart(new THREE.BoxGeometry(0.06, rise * (i + 1), run * 0.92), stringerMat, [-0.54, (rise * (i + 1)) / 2, z]);
      addPart(new THREE.BoxGeometry(0.06, rise * (i + 1), run * 0.92), stringerMat, [0.54, (rise * (i + 1)) / 2, z]);
    }
    addPart(new THREE.CylinderGeometry(0.022, 0.022, 0.95, 8), railMat, [0.54, 0.65, -1.1]);
    addPart(new THREE.CylinderGeometry(0.022, 0.022, 0.95, 8), railMat, [0.54, 2.2, 1.1]);
    const railLen = Math.hypot(2.2, 1.55);
    const angle = Math.atan2(1.55, 2.2);
    addPart(new THREE.CylinderGeometry(0.025, 0.025, railLen, 8), railMat, [0.54, 1.43, 0], [Math.PI / 2 - angle, 0, 0]);
  } else if (presetId === 'table_set') {
    const topMat = makeMat(options.materialId || 'wood_walnut', options.customColor);
    const legMat = makeMat('metal_steel');
    const chairMat = makeMat('plaster_white');

    addPart(new THREE.BoxGeometry(1.6, 0.05, 0.9), topMat, [0, 0.74, 0]);
    const lx = 0.7,
      lz = 0.36;
    addPart(new THREE.BoxGeometry(0.05, 0.72, 0.05), legMat, [-lx, 0.36, -lz]);
    addPart(new THREE.BoxGeometry(0.05, 0.72, 0.05), legMat, [lx, 0.36, -lz]);
    addPart(new THREE.BoxGeometry(0.05, 0.72, 0.05), legMat, [-lx, 0.36, lz]);
    addPart(new THREE.BoxGeometry(0.05, 0.72, 0.05), legMat, [lx, 0.36, lz]);

    for (const cz of [-0.62, 0.62]) {
      addPart(new THREE.BoxGeometry(0.44, 0.04, 0.42), chairMat, [0, 0.45, cz]);
      addPart(
        new THREE.BoxGeometry(0.44, 0.4, 0.04),
        chairMat,
        [0, 0.66, cz + (cz > 0 ? 0.19 : -0.19)]
      );
      addPart(new THREE.CylinderGeometry(0.018, 0.018, 0.44, 6), legMat, [-0.18, 0.22, cz - 0.16]);
      addPart(new THREE.CylinderGeometry(0.018, 0.018, 0.44, 6), legMat, [0.18, 0.22, cz - 0.16]);
      addPart(new THREE.CylinderGeometry(0.018, 0.018, 0.44, 6), legMat, [-0.18, 0.22, cz + 0.16]);
      addPart(new THREE.CylinderGeometry(0.018, 0.018, 0.44, 6), legMat, [0.18, 0.22, cz + 0.16]);
    }
  } else if (presetId === 'tree') {
    const trunkMat = makeMat('wood_walnut', '#523826');
    const canopyDeep = makeMat('grass_park', '#2F5528');
    const canopyMid = makeMat(options.materialId || 'grass_park', options.customColor || '#487638');
    const canopyLight = makeMat('grass_park', '#6A994E');

    addPart(new THREE.CylinderGeometry(0.1, 0.19, 1.75, 10), trunkMat, [0, 0.87, 0]);
    addPart(new THREE.CylinderGeometry(0.05, 0.09, 0.95, 8), trunkMat, [-0.26, 1.62, 0.12], [0.22, 0, 0.52]);
    addPart(new THREE.CylinderGeometry(0.05, 0.09, 0.95, 8), trunkMat, [0.24, 1.65, -0.14], [-0.2, 0, -0.48]);
    addPart(new THREE.CylinderGeometry(0.04, 0.07, 0.75, 8), trunkMat, [0.05, 1.72, 0.24], [0.46, 0, -0.1]);

    const treeClusters: Array<[number, number, number, number, number, THREE.Material]> = [
      [0, 2.55, 0, 0.78, 1.1, canopyDeep],
      [-0.58, 2.32, 0.3, 0.56, 2.3, canopyMid],
      [0.54, 2.38, -0.26, 0.58, 3.7, canopyMid],
      [-0.22, 2.25, -0.52, 0.52, 4.9, canopyDeep],
      [0.24, 2.28, 0.52, 0.52, 5.4, canopyMid],
      [-0.42, 2.86, -0.15, 0.54, 6.2, canopyMid],
      [0.38, 2.92, 0.22, 0.54, 7.5, canopyLight],
      [-0.12, 3.22, 0.08, 0.55, 8.8, canopyLight],
      [0.14, 3.36, -0.14, 0.44, 9.4, canopyLight],
    ];
    for (const [cx, cy, cz, cr, seed, mat] of treeClusters) {
      addPart(createOrganicFoliageGeometry(cr, seed, 2), mat, [cx, cy, cz]);
    }
  } else if (presetId === 'sofa_l') {
    const fabricMat = makeMat(options.materialId || 'rug_boucle_gray', options.customColor);
    const frameMat = makeMat('wood_walnut');
    const cushionMat = makeMat('rug_sisal_beige');
    // Main base + chaise extension (2.5m wide x 1.65m deep)
    addPart(new THREE.BoxGeometry(2.46, 0.1, 0.88), frameMat, [0, 0.11, -0.38]);
    addPart(new THREE.BoxGeometry(0.92, 0.1, 0.76), frameMat, [0.77, 0.11, 0.44]);
    // Legs
    for (const [lx, lz] of [
      [-1.16, -0.76],
      [1.16, -0.76],
      [-1.16, 0.0],
      [0.36, 0.76],
      [1.16, 0.76],
    ]) {
      addPart(new THREE.CylinderGeometry(0.025, 0.018, 0.08, 6), frameMat, [lx, 0.04, lz]);
    }
    // Seat cushions
    addPart(new THREE.BoxGeometry(0.75, 0.22, 0.78), fabricMat, [-0.74, 0.27, -0.35]);
    addPart(new THREE.BoxGeometry(0.75, 0.22, 0.78), fabricMat, [0.02, 0.27, -0.35]);
    addPart(new THREE.BoxGeometry(0.84, 0.22, 1.54), fabricMat, [0.78, 0.27, 0.03]);
    // Backrest & arms
    addPart(new THREE.BoxGeometry(2.48, 0.64, 0.16), fabricMat, [0, 0.48, -0.74]);
    addPart(new THREE.BoxGeometry(0.16, 0.48, 0.88), fabricMat, [-1.17, 0.4, -0.38]);
    addPart(new THREE.BoxGeometry(0.16, 0.48, 1.64), fabricMat, [1.17, 0.4, -0.0]);
    // Throw pillows
    addPart(new THREE.BoxGeometry(0.4, 0.34, 0.12), cushionMat, [-0.88, 0.55, -0.58], [-0.15, 0.2, 0]);
    addPart(new THREE.BoxGeometry(0.4, 0.34, 0.12), cushionMat, [0.85, 0.55, -0.58], [-0.15, -0.2, 0]);
  } else if (presetId === 'sofa_2') {
    const fabricMat = makeMat(options.materialId || 'rug_boucle_gray', options.customColor);
    const frameMat = makeMat('wood_oak');
    const pillowMat = makeMat('rug_sisal_beige');
    addPart(new THREE.BoxGeometry(2.06, 0.1, 0.86), frameMat, [0, 0.12, 0]);
    for (const [lx, lz] of [
      [-0.96, -0.36],
      [0.96, -0.36],
      [-0.96, 0.36],
      [0.96, 0.36],
    ]) {
      addPart(new THREE.CylinderGeometry(0.025, 0.018, 0.08, 6), frameMat, [lx, 0.04, lz]);
    }
    addPart(new THREE.BoxGeometry(0.88, 0.22, 0.74), fabricMat, [-0.45, 0.28, 0.04]);
    addPart(new THREE.BoxGeometry(0.88, 0.22, 0.74), fabricMat, [0.45, 0.28, 0.04]);
    addPart(new THREE.BoxGeometry(2.08, 0.64, 0.16), fabricMat, [0, 0.48, -0.36]);
    addPart(new THREE.BoxGeometry(0.16, 0.46, 0.88), fabricMat, [-0.96, 0.39, 0]);
    addPart(new THREE.BoxGeometry(0.16, 0.46, 0.88), fabricMat, [0.96, 0.39, 0]);
    addPart(new THREE.BoxGeometry(0.36, 0.32, 0.11), pillowMat, [-0.66, 0.52, -0.2], [-0.15, 0.25, 0]);
    addPart(new THREE.BoxGeometry(0.36, 0.32, 0.11), pillowMat, [0.66, 0.52, -0.2], [-0.15, -0.25, 0]);
  } else if (presetId === 'armchair') {
    const fabricMat = makeMat(options.materialId || 'rug_sisal_beige', options.customColor);
    const frameMat = makeMat('wood_walnut');
    for (const [lx, lz] of [
      [-0.35, -0.35],
      [0.35, -0.35],
      [-0.35, 0.35],
      [0.35, 0.35],
    ]) {
      addPart(new THREE.CylinderGeometry(0.024, 0.016, 0.14, 6), frameMat, [lx, 0.07, lz]);
    }
    addPart(new THREE.BoxGeometry(0.78, 0.12, 0.78), frameMat, [0, 0.19, 0]);
    addPart(new THREE.BoxGeometry(0.6, 0.2, 0.66), fabricMat, [0, 0.34, 0.04]);
    addPart(new THREE.BoxGeometry(0.82, 0.56, 0.14), fabricMat, [0, 0.52, -0.34]);
    addPart(new THREE.BoxGeometry(0.12, 0.4, 0.8), fabricMat, [-0.36, 0.44, 0]);
    addPart(new THREE.BoxGeometry(0.12, 0.4, 0.8), fabricMat, [0.36, 0.44, 0]);
  } else if (presetId === 'coffee_table') {
    const topMat = makeMat(options.materialId || 'wood_oak', options.customColor);
    const legMat = makeMat('metal_steel');
    addPart(new THREE.BoxGeometry(1.15, 0.045, 0.68), topMat, [0, 0.39, 0]);
    addPart(new THREE.BoxGeometry(0.96, 0.03, 0.52), topMat, [0, 0.16, 0]);
    for (const [lx, lz] of [
      [-0.5, -0.27],
      [0.5, -0.27],
      [-0.5, 0.27],
      [0.5, 0.27],
    ]) {
      addPart(new THREE.BoxGeometry(0.04, 0.37, 0.04), legMat, [lx, 0.185, lz]);
    }
  } else if (presetId === 'tv_console') {
    const woodMat = makeMat(options.materialId || 'wood_walnut', options.customColor);
    const screenMat = makeMat('concrete_dark', '#111827');
    const metalMat = makeMat('metal_steel');
    addPart(new THREE.BoxGeometry(1.8, 0.38, 0.44), woodMat, [0, 0.27, 0]);
    for (const [lx, lz] of [
      [-0.82, -0.17],
      [0.82, -0.17],
      [-0.82, 0.17],
      [0.82, 0.17],
    ]) {
      addPart(new THREE.CylinderGeometry(0.02, 0.015, 0.09, 6), metalMat, [lx, 0.045, lz]);
    }
    // TV stand & flat screen
    addPart(new THREE.BoxGeometry(0.45, 0.025, 0.22), metalMat, [0, 0.47, 0]);
    addPart(new THREE.BoxGeometry(0.1, 0.18, 0.06), metalMat, [0, 0.56, -0.02]);
    addPart(new THREE.BoxGeometry(1.36, 0.76, 0.04), screenMat, [0, 0.94, -0.02]);
  } else if (presetId === 'rug_rect') {
    const rugMat = makeMat(options.materialId || 'rug_sisal_beige', options.customColor);
    const borderMat = makeMat('rug_boucle_gray');
    addPart(new THREE.BoxGeometry(2.6, 0.024, 1.8), rugMat, [0, 0.012, 0]);
    addPart(new THREE.BoxGeometry(2.42, 0.028, 1.62), borderMat, [0, 0.015, 0]);
  } else if (presetId === 'dining_6') {
    const topMat = makeMat(options.materialId || 'wood_oak', options.customColor);
    const legMat = makeMat('metal_steel');
    const chairMat = makeMat('rug_boucle_gray');
    addPart(new THREE.BoxGeometry(1.9, 0.055, 0.96), topMat, [0, 0.75, 0]);
    for (const [lx, lz] of [
      [-0.84, -0.38],
      [0.84, -0.38],
      [-0.84, 0.38],
      [0.84, 0.38],
    ]) {
      addPart(new THREE.BoxGeometry(0.055, 0.72, 0.055), legMat, [lx, 0.36, lz]);
    }
    // 6 chairs (3 each side)
    for (const cx of [-0.56, 0, 0.56]) {
      for (const cz of [-0.66, 0.66]) {
        addPart(new THREE.BoxGeometry(0.42, 0.045, 0.4), chairMat, [cx, 0.45, cz]);
        addPart(
          new THREE.BoxGeometry(0.42, 0.38, 0.04),
          chairMat,
          [cx, 0.65, cz + (cz > 0 ? 0.18 : -0.18)]
        );
        for (const ox of [-0.17, 0.17]) {
          for (const oz of [-0.16, 0.16]) {
            addPart(new THREE.CylinderGeometry(0.016, 0.014, 0.43, 6), legMat, [cx + ox, 0.215, cz + oz]);
          }
        }
      }
    }
  } else if (presetId === 'kitchen_counter') {
    const counterMat = makeMat(options.materialId || 'marble_carrara', options.customColor);
    const cabinetMat = makeMat('wood_oak');
    const steelMat = makeMat('metal_aluminum');
    const stoveMat = makeMat('concrete_dark', '#18181B');
    // Lower base cabinets
    addPart(new THREE.BoxGeometry(2.38, 0.86, 0.62), cabinetMat, [0, 0.43, 0]);
    // Countertop slab
    addPart(new THREE.BoxGeometry(2.4, 0.05, 0.65), counterMat, [0, 0.885, 0.01]);
    // Backsplash
    addPart(new THREE.BoxGeometry(2.4, 0.22, 0.03), counterMat, [0, 1.02, -0.3]);
    // Stainless sink basin & faucet on left
    addPart(new THREE.BoxGeometry(0.68, 0.025, 0.44), steelMat, [-0.62, 0.915, 0.02]);
    addPart(new THREE.CylinderGeometry(0.016, 0.018, 0.24, 8), steelMat, [-0.62, 1.04, -0.18]);
    addPart(new THREE.BoxGeometry(0.03, 0.03, 0.14), steelMat, [-0.62, 1.15, -0.11]);
    // 4-burner glass cooktop on right
    addPart(new THREE.BoxGeometry(0.66, 0.02, 0.48), stoveMat, [0.58, 0.915, 0.02]);
    for (const [bx, bz] of [
      [0.44, -0.09],
      [0.72, -0.09],
      [0.44, 0.13],
      [0.72, 0.13],
    ]) {
      addPart(new THREE.CylinderGeometry(0.09, 0.09, 0.015, 12), steelMat, [bx, 0.93, bz]);
    }
  } else if (presetId === 'kitchen_island') {
    const topMat = makeMat(options.materialId || 'marble_carrara', options.customColor);
    const bodyMat = makeMat('wood_walnut');
    const steelMat = makeMat('metal_steel');
    addPart(new THREE.BoxGeometry(1.72, 0.86, 0.68), bodyMat, [0, 0.43, -0.08]);
    addPart(new THREE.BoxGeometry(1.8, 0.055, 0.95), topMat, [0, 0.89, 0]);
    // 2 bar stools on front overhang
    for (const sx of [-0.45, 0.45]) {
      addPart(new THREE.CylinderGeometry(0.17, 0.17, 0.05, 12), bodyMat, [sx, 0.64, 0.42]);
      addPart(new THREE.CylinderGeometry(0.025, 0.025, 0.62, 8), steelMat, [sx, 0.31, 0.42]);
      addPart(new THREE.CylinderGeometry(0.16, 0.16, 0.02, 12), steelMat, [sx, 0.01, 0.42]);
    }
  } else if (presetId === 'fridge') {
    const bodyMat = makeMat(options.materialId || 'metal_aluminum', options.customColor);
    const handleMat = makeMat('metal_steel');
    addPart(new THREE.BoxGeometry(0.84, 1.86, 0.68), bodyMat, [0, 0.93, -0.02]);
    // Split french doors + freezer drawer
    addPart(new THREE.BoxGeometry(0.4, 1.24, 0.04), bodyMat, [-0.21, 1.23, 0.33]);
    addPart(new THREE.BoxGeometry(0.4, 1.24, 0.04), bodyMat, [0.21, 1.23, 0.33]);
    addPart(new THREE.BoxGeometry(0.82, 0.56, 0.04), bodyMat, [0, 0.3, 0.33]);
    addPart(new THREE.BoxGeometry(0.025, 0.42, 0.03), handleMat, [-0.05, 1.24, 0.365]);
    addPart(new THREE.BoxGeometry(0.025, 0.42, 0.03), handleMat, [0.05, 1.24, 0.365]);
    addPart(new THREE.BoxGeometry(0.45, 0.025, 0.03), handleMat, [0, 0.5, 0.365]);
  } else if (presetId === 'bed_double') {
    const sheetMat = makeMat(options.materialId || 'rug_boucle_gray', options.customColor);
    const woodMat = makeMat('wood_oak');
    const mattressMat = makeMat('plaster_white');
    // Headboard + frame
    addPart(new THREE.BoxGeometry(1.66, 1.04, 0.1), woodMat, [0, 0.52, -0.98]);
    addPart(new THREE.BoxGeometry(1.64, 0.24, 2.02), woodMat, [0, 0.18, 0]);
    // Mattress + duvet
    addPart(new THREE.BoxGeometry(1.54, 0.22, 1.94), mattressMat, [0, 0.38, 0.02]);
    addPart(new THREE.BoxGeometry(1.56, 0.24, 1.25), sheetMat, [0, 0.39, 0.37]);
    // 2 Pillows
    addPart(new THREE.BoxGeometry(0.62, 0.12, 0.42), mattressMat, [-0.38, 0.54, -0.68]);
    addPart(new THREE.BoxGeometry(0.62, 0.12, 0.42), mattressMat, [0.38, 0.54, -0.68]);
    // 2 Nightstands
    addPart(new THREE.BoxGeometry(0.4, 0.48, 0.42), woodMat, [-1.04, 0.24, -0.76]);
    addPart(new THREE.BoxGeometry(0.4, 0.48, 0.42), woodMat, [1.04, 0.24, -0.76]);
  } else if (presetId === 'bed_single') {
    const sheetMat = makeMat(options.materialId || 'rug_sisal_beige', options.customColor);
    const woodMat = makeMat('wood_oak');
    const mattressMat = makeMat('plaster_white');
    addPart(new THREE.BoxGeometry(1.04, 0.94, 0.09), woodMat, [0, 0.47, -0.95]);
    addPart(new THREE.BoxGeometry(1.02, 0.22, 1.94), woodMat, [0, 0.17, 0]);
    addPart(new THREE.BoxGeometry(0.94, 0.2, 1.88), mattressMat, [0, 0.36, 0.02]);
    addPart(new THREE.BoxGeometry(0.96, 0.22, 1.2), sheetMat, [0, 0.37, 0.36]);
    addPart(new THREE.BoxGeometry(0.62, 0.11, 0.4), mattressMat, [0, 0.5, -0.68]);
  } else if (presetId === 'wardrobe') {
    const bodyMat = makeMat(options.materialId || 'wood_oak', options.customColor);
    const trimMat = makeMat('wood_walnut');
    const handleMat = makeMat('metal_steel');
    addPart(new THREE.BoxGeometry(1.8, 2.25, 0.56), bodyMat, [0, 1.125, -0.02]);
    // 3 doors
    addPart(new THREE.BoxGeometry(0.58, 2.15, 0.03), trimMat, [-0.6, 1.13, 0.275]);
    addPart(new THREE.BoxGeometry(0.58, 2.15, 0.03), trimMat, [0, 1.13, 0.275]);
    addPart(new THREE.BoxGeometry(0.58, 2.15, 0.03), trimMat, [0.6, 1.13, 0.275]);
    addPart(new THREE.BoxGeometry(0.02, 0.32, 0.03), handleMat, [-0.34, 1.15, 0.3]);
    addPart(new THREE.BoxGeometry(0.02, 0.32, 0.03), handleMat, [0.26, 1.15, 0.3]);
    addPart(new THREE.BoxGeometry(0.02, 0.32, 0.03), handleMat, [0.34, 1.15, 0.3]);
  } else if (presetId === 'desk_chair') {
    const deskMat = makeMat(options.materialId || 'wood_walnut', options.customColor);
    const metalMat = makeMat('metal_steel');
    const chairMat = makeMat('concrete_dark');
    // Desk top + legs + monitor
    addPart(new THREE.BoxGeometry(1.4, 0.04, 0.66), deskMat, [0, 0.74, -0.14]);
    for (const [lx, lz] of [
      [-0.64, -0.42],
      [0.64, -0.42],
      [-0.64, 0.14],
      [0.64, 0.14],
    ]) {
      addPart(new THREE.BoxGeometry(0.04, 0.72, 0.04), metalMat, [lx, 0.36, lz]);
    }
    addPart(new THREE.BoxGeometry(0.58, 0.36, 0.03), chairMat, [0, 0.99, -0.34]);
    addPart(new THREE.BoxGeometry(0.08, 0.08, 0.06), metalMat, [0, 0.8, -0.34]);
    // Office chair
    addPart(new THREE.BoxGeometry(0.46, 0.06, 0.44), chairMat, [0, 0.45, 0.3]);
    addPart(new THREE.BoxGeometry(0.44, 0.46, 0.05), chairMat, [0, 0.7, 0.5]);
    addPart(new THREE.CylinderGeometry(0.028, 0.028, 0.42, 8), metalMat, [0, 0.22, 0.3]);
    addPart(new THREE.CylinderGeometry(0.24, 0.24, 0.03, 5), metalMat, [0, 0.02, 0.3]);
  } else if (presetId === 'bath_wc') {
    const porcMat = makeMat(options.materialId || 'plaster_white', options.customColor);
    const seatMat = makeMat('metal_aluminum');
    // Pedestal + bowl + rear tank
    addPart(new THREE.CylinderGeometry(0.15, 0.14, 0.36, 12), porcMat, [0, 0.18, 0.06]);
    addPart(new THREE.CylinderGeometry(0.19, 0.16, 0.14, 14), porcMat, [0, 0.37, 0.08]);
    addPart(new THREE.BoxGeometry(0.39, 0.38, 0.19), porcMat, [0, 0.58, -0.22]);
    addPart(new THREE.BoxGeometry(0.41, 0.035, 0.21), porcMat, [0, 0.77, -0.22]);
    addPart(new THREE.CylinderGeometry(0.018, 0.018, 0.02, 8), seatMat, [0, 0.795, -0.22]);
  } else if (presetId === 'bath_sink') {
    const topMat = makeMat(options.materialId || 'marble_carrara', options.customColor);
    const cabMat = makeMat('wood_oak');
    const bowlMat = makeMat('plaster_white');
    const chromeMat = makeMat('metal_aluminum');
    addPart(new THREE.BoxGeometry(0.82, 0.52, 0.48), cabMat, [0, 0.54, 0]);
    addPart(new THREE.BoxGeometry(0.85, 0.04, 0.5), topMat, [0, 0.82, 0]);
    addPart(new THREE.CylinderGeometry(0.2, 0.16, 0.13, 14), bowlMat, [0, 0.89, 0.02]);
    addPart(new THREE.CylinderGeometry(0.015, 0.018, 0.16, 8), chromeMat, [0, 0.92, -0.17]);
    // Mirror above
    addPart(new THREE.BoxGeometry(0.76, 0.72, 0.03), chromeMat, [0, 1.38, -0.23]);
  } else if (presetId === 'bath_shower') {
    const trayMat = makeMat(options.materialId || 'ceramic_sand', options.customColor);
    const glassMat = makeMat('glass_clear');
    const chromeMat = makeMat('metal_aluminum');
    addPart(new THREE.BoxGeometry(1.05, 0.06, 1.05), trayMat, [0, 0.03, 0]);
    // Glass walls
    addPart(new THREE.BoxGeometry(1.02, 2.02, 0.025), glassMat, [0, 1.07, 0.5]);
    addPart(new THREE.BoxGeometry(0.025, 2.02, 1.02), glassMat, [0.5, 1.07, 0]);
    addPart(new THREE.BoxGeometry(0.04, 2.05, 0.04), chromeMat, [0.5, 1.07, 0.5]);
    addPart(new THREE.CylinderGeometry(0.08, 0.08, 0.04, 12), chromeMat, [0, 2.04, -0.28]);
  } else if (presetId === 'sofa_minimal') {
    const fabricMat = makeMat(options.materialId || 'rug_boucle_gray', options.customColor);
    const legMat = makeMat('metal_black_anodized');
    const pillowMat = makeMat('paint_warm_sand');
    // Low-profile sleek modular base
    addPart(new THREE.BoxGeometry(2.32, 0.12, 0.9), legMat, [0, 0.1, 0]);
    for (const [lx, lz] of [
      [-1.08, -0.38],
      [1.08, -0.38],
      [-1.08, 0.38],
      [1.08, 0.38],
    ]) {
      addPart(new THREE.CylinderGeometry(0.016, 0.012, 0.1, 8), legMat, [lx, 0.05, lz]);
    }
    // Seat cushions (2 ultra-comfortable deep cushions)
    addPart(new THREE.BoxGeometry(1.1, 0.24, 0.78), fabricMat, [-0.56, 0.28, 0.02]);
    addPart(new THREE.BoxGeometry(1.1, 0.24, 0.78), fabricMat, [0.56, 0.28, 0.02]);
    // Backrest & low side arms
    addPart(new THREE.BoxGeometry(2.34, 0.52, 0.16), fabricMat, [0, 0.52, -0.37]);
    addPart(new THREE.BoxGeometry(0.14, 0.38, 0.9), fabricMat, [-1.09, 0.35, 0]);
    addPart(new THREE.BoxGeometry(0.14, 0.38, 0.9), fabricMat, [1.09, 0.35, 0]);
    // Minimalist lumbar cushions
    addPart(new THREE.BoxGeometry(0.95, 0.32, 0.14), pillowMat, [-0.56, 0.52, -0.26], [-0.15, 0, 0]);
    addPart(new THREE.BoxGeometry(0.95, 0.32, 0.14), pillowMat, [0.56, 0.52, -0.26], [-0.15, 0, 0]);
  } else if (presetId === 'lounge_chair_icon') {
    const seatMat = makeMat(options.materialId || 'rug_sisal_beige', options.customColor);
    const frameMat = makeMat('metal_black_anodized');
    const woodMat = makeMat('wood_walnut');
    // Organic curved shell
    addPart(new THREE.BoxGeometry(0.88, 0.06, 0.82), woodMat, [0, 0.36, 0.02]);
    addPart(new THREE.BoxGeometry(0.84, 0.52, 0.12), woodMat, [0, 0.62, -0.38], [0.22, 0, 0]);
    // Upholstered cushions
    addPart(new THREE.BoxGeometry(0.78, 0.12, 0.74), seatMat, [0, 0.44, 0.02]);
    addPart(new THREE.BoxGeometry(0.74, 0.46, 0.1), seatMat, [0, 0.64, -0.33], [0.22, 0, 0]);
    // Sleek wire cross base
    for (const [ox, oz] of [
      [-0.32, -0.32],
      [0.32, -0.32],
      [-0.32, 0.32],
      [0.32, 0.32],
    ]) {
      addPart(new THREE.CylinderGeometry(0.014, 0.012, 0.36, 8), frameMat, [ox, 0.18, oz], [0.15, 0, ox > 0 ? -0.15 : 0.15]);
    }
  } else if (presetId === 'coffee_table_glass') {
    const glassMat = makeMat(options.materialId || 'glass_extra_clear', options.customColor);
    const frameMat = makeMat('metal_polished_brass');
    // Tempered glass top
    addPart(new THREE.BoxGeometry(1.2, 0.02, 0.7), glassMat, [0, 0.37, 0]);
    // Geometric slender metal frame
    for (const [lx, lz] of [
      [-0.54, -0.31],
      [0.54, -0.31],
      [-0.54, 0.31],
      [0.54, 0.31],
    ]) {
      addPart(new THREE.BoxGeometry(0.025, 0.36, 0.025), frameMat, [lx, 0.18, lz]);
    }
    addPart(new THREE.BoxGeometry(1.12, 0.02, 0.025), frameMat, [0, 0.06, -0.31]);
    addPart(new THREE.BoxGeometry(1.12, 0.02, 0.025), frameMat, [0, 0.06, 0.31]);
  } else if (presetId === 'bed_platform_minimal') {
    const frameMat = makeMat(options.materialId || 'wood_oak', options.customColor);
    const mattressMat = makeMat('paint_pure_white');
    const pillowMat = makeMat('paint_pearl_gray');
    // Low floating platform
    addPart(new THREE.BoxGeometry(1.76, 0.22, 2.12), frameMat, [0, 0.11, 0]);
    // Integrated low headboard
    addPart(new THREE.BoxGeometry(1.78, 0.75, 0.08), frameMat, [0, 0.48, -1.02]);
    // Thick minimalist mattress
    addPart(new THREE.BoxGeometry(1.64, 0.22, 1.94), mattressMat, [0, 0.33, 0.04]);
    // 2 Sleek pillows
    addPart(new THREE.BoxGeometry(0.72, 0.11, 0.45), pillowMat, [-0.44, 0.49, -0.72]);
    addPart(new THREE.BoxGeometry(0.72, 0.11, 0.45), pillowMat, [0.44, 0.49, -0.72]);
  } else if (presetId === 'pendant_lamp_modern') {
    const metalMat = makeMat(
      options.materialId?.startsWith('light_') ? 'metal_black_anodized' : options.materialId || 'metal_black_anodized',
      options.customColor
    );
    const glowMat = makeGlowMat('light_led_warm');
    // Ceiling rose + suspension cable
    addPart(new THREE.CylinderGeometry(0.07, 0.07, 0.02, 16), metalMat, [0, 1.19, 0]);
    addPart(new THREE.CylinderGeometry(0.005, 0.005, 0.85, 6), metalMat, [0, 0.77, 0]);
    // Geometric conical shade
    addPart(new THREE.CylinderGeometry(0.08, 0.38, 0.32, 24), metalMat, [0, 0.35, 0]);
    addPart(new THREE.SphereGeometry(0.11, 16, 16), glowMat, [0, 0.24, 0]);
    addFixtureLight([0, 0.14, 0], '#FFD28E', 2.4, 8.5);
  } else if (presetId === 'pendant_light_industrial') {
    const metalMat = makeMat(
      options.materialId?.startsWith('light_') ? 'metal_corten' : options.materialId || 'metal_corten',
      options.customColor
    );
    const darkMat = makeMat('metal_black_anodized');
    const glowMat = makeGlowMat('light_amber_filament');
    addPart(new THREE.CylinderGeometry(0.06, 0.06, 0.03, 14), darkMat, [0, 0.88, 0]);
    addPart(new THREE.CylinderGeometry(0.008, 0.008, 0.52, 8), darkMat, [0, 0.62, 0]);
    addPart(new THREE.CylinderGeometry(0.09, 0.24, 0.24, 16), metalMat, [0, 0.3, 0]);
    addPart(new THREE.CylinderGeometry(0.24, 0.2, 0.04, 16), darkMat, [0, 0.16, 0]);
    addPart(new THREE.SphereGeometry(0.07, 14, 14), glowMat, [0, 0.21, 0]);
    addFixtureLight([0, 0.12, 0], '#FFB25B', 2.2, 7.5);
  } else if (presetId === 'chandelier_crystal') {
    const brassMat = makeMat(
      options.materialId?.startsWith('light_') ? 'metal_polished_brass' : options.materialId || 'metal_polished_brass',
      options.customColor
    );
    const crystalMat = makeMat('glass_clear', '#EEF6FF');
    const glowMat = makeGlowMat('light_led_warm');
    addPart(new THREE.CylinderGeometry(0.08, 0.08, 0.03, 16), brassMat, [0, 1.08, 0]);
    addPart(new THREE.CylinderGeometry(0.015, 0.015, 0.65, 8), brassMat, [0, 0.75, 0]);
    addPart(new THREE.TorusGeometry(0.36, 0.02, 10, 28), brassMat, [0, 0.36, 0], [Math.PI / 2, 0, 0]);
    addPart(new THREE.TorusGeometry(0.22, 0.016, 10, 24), brassMat, [0, 0.2, 0], [Math.PI / 2, 0, 0]);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      addPart(new THREE.CylinderGeometry(0.012, 0.012, 0.14, 8), crystalMat, [Math.cos(a) * 0.36, 0.28, Math.sin(a) * 0.36]);
      addPart(new THREE.SphereGeometry(0.045, 10, 10), glowMat, [Math.cos(a) * 0.36, 0.43, Math.sin(a) * 0.36]);
    }
    addFixtureLight([0, 0.28, 0], '#FFE0A3', 3.4, 11);
  } else if (presetId === 'chandelier_linear_dining') {
    const frameMat = makeMat(
      options.materialId?.startsWith('light_') ? 'metal_black_anodized' : options.materialId || 'metal_black_anodized',
      options.customColor
    );
    const glowMat = makeGlowMat('light_led_warm');
    addPart(new THREE.BoxGeometry(0.9, 0.025, 0.1), frameMat, [0, 0.88, 0]);
    addPart(new THREE.CylinderGeometry(0.004, 0.004, 0.68, 6), frameMat, [-0.55, 0.54, 0]);
    addPart(new THREE.CylinderGeometry(0.004, 0.004, 0.68, 6), frameMat, [0.55, 0.54, 0]);
    addPart(new THREE.BoxGeometry(1.56, 0.045, 0.06), frameMat, [0, 0.2, 0]);
    addPart(new THREE.BoxGeometry(1.52, 0.02, 0.045), glowMat, [0, 0.17, 0]);
    addFixtureLight([-0.45, 0.1, 0], '#FFD492', 2.0, 7.5);
    addFixtureLight([0.45, 0.1, 0], '#FFD492', 2.0, 7.5);
  } else if (presetId === 'pendant_cluster_3') {
    const brassMat = makeMat(
      options.materialId?.startsWith('light_') ? 'metal_polished_brass' : options.materialId || 'metal_polished_brass',
      options.customColor
    );
    const glowMat = makeGlowMat('light_led_warm');
    addPart(new THREE.CylinderGeometry(0.18, 0.18, 0.025, 20), brassMat, [0, 1.08, 0]);
    const drops: Array<[number, number, number]> = [
      [-0.16, 0.44, -0.1],
      [0.18, 0.28, -0.05],
      [0.0, 0.58, 0.18],
    ];
    for (const [dx, dy, dz] of drops) {
      const cableH = 1.07 - dy;
      addPart(new THREE.CylinderGeometry(0.004, 0.004, cableH, 6), brassMat, [dx, dy + cableH * 0.5, dz]);
      addPart(new THREE.CylinderGeometry(0.03, 0.03, 0.06, 10), brassMat, [dx, dy + 0.12, dz]);
      addPart(new THREE.SphereGeometry(0.11, 16, 16), glowMat, [dx, dy, dz]);
    }
    addFixtureLight([0, 0.36, 0], '#FFD796', 2.6, 9);
  } else if (presetId === 'spotlight_recessed') {
    const trimMat = makeMat(
      options.materialId?.startsWith('light_') ? 'plaster_white' : options.materialId || 'plaster_white',
      options.customColor
    );
    const glowMat = makeGlowMat('light_led_neutral');
    addPart(new THREE.CylinderGeometry(0.1, 0.1, 0.02, 20), trimMat, [0, 0.04, 0]);
    addPart(new THREE.CylinderGeometry(0.072, 0.072, 0.03, 18), glowMat, [0, 0.025, 0]);
    addFixtureLight([0, -0.15, 0], '#FFF0D4', 2.1, 7.5);
  } else if (presetId === 'track_lighting') {
    const railMat = makeMat(
      options.materialId?.startsWith('light_') ? 'metal_black_anodized' : options.materialId || 'metal_black_anodized',
      options.customColor
    );
    const glowMat = makeGlowMat('light_led_neutral');
    addPart(new THREE.BoxGeometry(1.98, 0.035, 0.05), railMat, [0, 0.22, 0]);
    for (const sx of [-0.72, -0.24, 0.24, 0.72]) {
      addPart(new THREE.CylinderGeometry(0.012, 0.012, 0.06, 8), railMat, [sx, 0.17, 0]);
      addPart(new THREE.CylinderGeometry(0.045, 0.052, 0.13, 14), railMat, [sx, 0.1, 0.02], [0.35, 0, 0]);
      addPart(new THREE.CylinderGeometry(0.04, 0.04, 0.015, 12), glowMat, [sx, 0.05, 0.045], [0.35, 0, 0]);
    }
    addFixtureLight([0, -0.05, 0.05], '#FFF0D4', 2.8, 9);
  } else if (presetId === 'ceiling_plafon_led') {
    const rimMat = makeMat('metal_aluminum');
    const glowMat = makeGlowMat('light_led_neutral');
    addPart(new THREE.CylinderGeometry(0.28, 0.28, 0.045, 28), rimMat, [0, 0.04, 0]);
    addPart(new THREE.CylinderGeometry(0.24, 0.24, 0.025, 28), glowMat, [0, 0.018, 0]);
    addFixtureLight([0, -0.12, 0], '#FFF2DC', 2.8, 9.5);
  } else if (presetId === 'led_cove_strip') {
    const channelMat = makeMat('metal_aluminum');
    const glowMat = makeGlowMat('light_led_warm');
    addPart(new THREE.BoxGeometry(2.4, 0.022, 0.06), channelMat, [0, 0.03, 0]);
    addPart(new THREE.BoxGeometry(2.36, 0.02, 0.042), glowMat, [0, 0.012, 0]);
    addFixtureLight([0, -0.1, 0], '#FFC875', 2.3, 8);
  } else if (presetId === 'wall_sconce') {
    const bodyMat = makeMat(
      options.materialId?.startsWith('light_') ? 'metal_black_anodized' : options.materialId || 'metal_black_anodized',
      options.customColor
    );
    const glowMat = makeGlowMat('light_led_warm');
    addPart(new THREE.BoxGeometry(0.16, 0.22, 0.08), bodyMat, [0, 0.11, 0]);
    addPart(new THREE.BoxGeometry(0.12, 0.025, 0.06), glowMat, [0, 0.225, 0.01]);
    addPart(new THREE.BoxGeometry(0.12, 0.025, 0.06), glowMat, [0, -0.005, 0.01]);
    addFixtureLight([0, 0.12, 0.2], '#FFD28E', 1.8, 6.5);
  } else if (presetId === 'wall_sconce_modern') {
    const bodyMat = makeMat(
      options.materialId?.startsWith('light_') ? 'metal_black_anodized' : options.materialId || 'metal_black_anodized',
      options.customColor
    );
    const glowMat = makeGlowMat('light_led_warm');
    addPart(new THREE.BoxGeometry(0.08, 0.64, 0.035), bodyMat, [0, 0.32, -0.01]);
    addPart(new THREE.BoxGeometry(0.05, 0.6, 0.025), glowMat, [0, 0.32, 0.02]);
    addFixtureLight([0, 0.32, 0.22], '#FFD594', 1.9, 6.8);
  } else if (presetId === 'floor_lamp') {
    const metalMat = makeMat(
      options.materialId?.startsWith('light_') ? 'metal_polished_brass' : options.materialId || 'metal_polished_brass',
      options.customColor
    );
    const baseMat = makeMat('marble_carrara');
    const shadeMat = makeMat('plaster_white');
    const glowMat = makeGlowMat('light_led_warm');
    // Heavy marble base + arched stem + fabric/brass drum shade
    addPart(new THREE.CylinderGeometry(0.22, 0.24, 0.05, 20), baseMat, [0, 0.025, -0.25]);
    addPart(new THREE.CylinderGeometry(0.016, 0.02, 1.45, 10), metalMat, [0, 0.76, -0.25]);
    addPart(new THREE.CylinderGeometry(0.014, 0.016, 0.72, 10), metalMat, [0, 1.66, -0.02], [0.78, 0, 0]);
    addPart(new THREE.CylinderGeometry(0.012, 0.014, 0.35, 10), metalMat, [0, 1.84, 0.34], [1.35, 0, 0]);
    addPart(new THREE.CylinderGeometry(0.16, 0.24, 0.24, 20), shadeMat, [0, 1.64, 0.5]);
    addPart(new THREE.SphereGeometry(0.08, 12, 12), glowMat, [0, 1.56, 0.5]);
    addFixtureLight([0, 1.45, 0.5], '#FFD490', 2.3, 8);
  } else if (presetId === 'floor_lamp_tripod') {
    const woodMat = makeMat(
      options.materialId?.startsWith('light_') ? 'wood_oak' : options.materialId || 'wood_oak',
      options.customColor
    );
    const shadeMat = makeMat('plaster_white', '#F5F2EB');
    const glowMat = makeGlowMat('light_led_warm');
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      addPart(
        new THREE.CylinderGeometry(0.016, 0.012, 1.38, 8),
        woodMat,
        [Math.cos(a) * 0.14, 0.66, Math.sin(a) * 0.14],
        [Math.sin(a) * 0.2, 0, -Math.cos(a) * 0.2]
      );
    }
    addPart(new THREE.CylinderGeometry(0.2, 0.26, 0.3, 22), shadeMat, [0, 1.46, 0]);
    addPart(new THREE.SphereGeometry(0.08, 12, 12), glowMat, [0, 1.4, 0]);
    addFixtureLight([0, 1.35, 0], '#FFD594', 2.2, 7.5);
  } else if (presetId === 'table_lamp') {
    const baseMat = makeMat(
      options.materialId?.startsWith('light_') ? 'ceramic_teal' : options.materialId || 'ceramic_teal',
      options.customColor
    );
    const shadeMat = makeMat('plaster_white');
    const glowMat = makeGlowMat('light_led_warm');
    addPart(new THREE.CylinderGeometry(0.07, 0.1, 0.22, 16), baseMat, [0, 0.11, 0]);
    addPart(new THREE.CylinderGeometry(0.11, 0.17, 0.2, 20), shadeMat, [0, 0.34, 0]);
    addPart(new THREE.SphereGeometry(0.055, 10, 10), glowMat, [0, 0.28, 0]);
    addFixtureLight([0, 0.28, 0], '#FFD89C', 1.6, 5.5);
  } else if (presetId === 'desk_lamp_architect') {
    const metalMat = makeMat(
      options.materialId?.startsWith('light_') ? 'metal_black_anodized' : options.materialId || 'metal_black_anodized',
      options.customColor
    );
    const glowMat = makeGlowMat('light_led_neutral');
    addPart(new THREE.CylinderGeometry(0.1, 0.11, 0.025, 18), metalMat, [0, 0.012, -0.1]);
    addPart(new THREE.CylinderGeometry(0.01, 0.012, 0.32, 8), metalMat, [0, 0.17, -0.12], [-0.25, 0, 0]);
    addPart(new THREE.CylinderGeometry(0.009, 0.009, 0.28, 8), metalMat, [0, 0.38, -0.04], [0.75, 0, 0]);
    addPart(new THREE.CylinderGeometry(0.04, 0.09, 0.12, 16), metalMat, [0, 0.42, 0.1], [0.35, 0, 0]);
    addPart(new THREE.SphereGeometry(0.04, 10, 10), glowMat, [0, 0.38, 0.11]);
    addFixtureLight([0, 0.34, 0.12], '#FFF2DC', 1.5, 4.8);
  } else if (presetId === 'outdoor_wall_lantern') {
    const metalMat = makeMat(
      options.materialId?.startsWith('light_') ? 'metal_steel' : options.materialId || 'metal_steel',
      options.customColor
    );
    const glassMat = makeMat('glass_clear', '#FEF3C7');
    const glowMat = makeGlowMat('light_amber_filament');
    addPart(new THREE.BoxGeometry(0.12, 0.24, 0.03), metalMat, [0, 0.2, -0.11]);
    addPart(new THREE.BoxGeometry(0.04, 0.04, 0.1), metalMat, [0, 0.28, -0.05]);
    addPart(new THREE.BoxGeometry(0.16, 0.22, 0.16), glassMat, [0, 0.16, 0.03]);
    addPart(new THREE.ConeGeometry(0.14, 0.09, 4), metalMat, [0, 0.31, 0.03], [0, Math.PI / 4, 0]);
    addPart(new THREE.SphereGeometry(0.045, 10, 10), glowMat, [0, 0.17, 0.03]);
    addFixtureLight([0, 0.17, 0.14], '#FFBA64', 2.2, 8);
  } else if (presetId === 'garden_bollard_light') {
    const metalMat = makeMat(
      options.materialId?.startsWith('light_') ? 'metal_black_anodized' : options.materialId || 'metal_black_anodized',
      options.customColor
    );
    const glowMat = makeGlowMat('light_led_warm');
    addPart(new THREE.CylinderGeometry(0.085, 0.09, 0.03, 16), metalMat, [0, 0.015, 0]);
    addPart(new THREE.CylinderGeometry(0.065, 0.065, 0.52, 16), metalMat, [0, 0.28, 0]);
    addPart(new THREE.CylinderGeometry(0.062, 0.062, 0.14, 16), glowMat, [0, 0.61, 0]);
    addPart(new THREE.CylinderGeometry(0.072, 0.072, 0.05, 16), metalMat, [0, 0.705, 0]);
    addFixtureLight([0, 0.61, 0], '#FFD28E', 1.9, 6.5);
  } else if (presetId === 'garden_post_lamp') {
    const metalMat = makeMat(
      options.materialId?.startsWith('light_') ? 'metal_steel' : options.materialId || 'metal_steel',
      options.customColor
    );
    const glassMat = makeMat('glass_clear', '#FEF3C7');
    const glowMat = makeGlowMat('light_led_warm');
    addPart(new THREE.CylinderGeometry(0.12, 0.18, 0.35, 14), metalMat, [0, 0.175, 0]);
    addPart(new THREE.CylinderGeometry(0.045, 0.07, 1.78, 12), metalMat, [0, 1.24, 0]);
    addPart(new THREE.CylinderGeometry(0.18, 0.11, 0.28, 6), glassMat, [0, 2.24, 0]);
    addPart(new THREE.ConeGeometry(0.22, 0.15, 6), metalMat, [0, 2.45, 0]);
    addPart(new THREE.SphereGeometry(0.07, 12, 12), glowMat, [0, 2.24, 0]);
    addFixtureLight([0, 2.2, 0], '#FFD594', 3.2, 11.5);
  } else if (presetId === 'pool_underwater_led') {
    const ringMat = makeMat('metal_aluminum');
    const glowMat = makeGlowMat('light_led_cool');
    addPart(new THREE.CylinderGeometry(0.14, 0.14, 0.02, 22), ringMat, [0, 0.01, 0]);
    addPart(new THREE.CylinderGeometry(0.105, 0.105, 0.03, 22), glowMat, [0, 0.025, 0]);
    addFixtureLight([0, 0.16, 0], '#67E8F9', 2.4, 7.5);
  } else if (presetId === 'sideboard_minimal') {
    const woodMat = makeMat(options.materialId || 'wood_walnut', options.customColor);
    const legMat = makeMat('metal_black_anodized');
    // Low sleek credenza body
    addPart(new THREE.BoxGeometry(1.82, 0.52, 0.46), woodMat, [0, 0.42, 0]);
    // 4 slender tapered legs
    for (const [lx, lz] of [
      [-0.82, -0.18],
      [0.82, -0.18],
      [-0.82, 0.18],
      [0.82, 0.18],
    ]) {
      addPart(new THREE.CylinderGeometry(0.016, 0.01, 0.2, 8), legMat, [lx, 0.1, lz]);
    }
    // Clean push-latch doors / drawers split lines
    addPart(new THREE.BoxGeometry(0.58, 0.46, 0.02), woodMat, [-0.6, 0.42, 0.235]);
    addPart(new THREE.BoxGeometry(0.58, 0.46, 0.02), woodMat, [0, 0.42, 0.235]);
    addPart(new THREE.BoxGeometry(0.58, 0.46, 0.02), woodMat, [0.6, 0.42, 0.235]);
  } else if (presetId.startsWith('person_')) {
    const isWalking = presetId.includes('walking');
    const isWoman = presetId.includes('woman');
    const isBoy = presetId.includes('boy');
    const isGirl = presetId.includes('girl');
    const isChild = isBoy || isGirl;
    const isSuit = presetId.includes('suit') || presetId.includes('briefcase') || presetId.includes('phone');
    const isDress = presetId.includes('dress') || isGirl;

    const hScale = isChild ? 0.71 : isWoman ? 0.94 : 1.0;
    const wScale = isChild ? 0.74 : isWoman ? 0.86 : 1.0;

    const outfitPalette: Record<string, { top: string; bottom: string; skin: string; hair: string; shoe: string }> = {
      person_man_standing_casual: { top: '#2E5A88', bottom: '#2B3A4E', skin: '#E6BC98', hair: '#2D221B', shoe: '#24272D' },
      person_man_standing_suit: { top: '#28303D', bottom: '#232A35', skin: '#DDA982', hair: '#1E1B18', shoe: '#16171A' },
      person_man_walking: { top: '#C49A6C', bottom: '#334155', skin: '#C78E64', hair: '#221C18', shoe: '#F1F5F9' },
      person_man_walking_briefcase: { top: '#E8ECEF', bottom: '#1F2937', skin: '#E9C19E', hair: '#4A3222', shoe: '#2E231D' },
      person_woman_standing_casual: { top: '#C96F53', bottom: '#3B4D6B', skin: '#ECC4A4', hair: '#3B2314', shoe: '#E2E8F0' },
      person_woman_standing_dress: { top: '#2E6B5E', bottom: '#2E6B5E', skin: '#D49B72', hair: '#1C1613', shoe: '#231F20' },
      person_woman_walking: { top: '#B89572', bottom: '#1F242D', skin: '#F0CAB0', hair: '#6A4426', shoe: '#382B24' },
      person_woman_walking_phone: { top: '#272E3B', bottom: '#202631', skin: '#A6724E', hair: '#181412', shoe: '#1E1E22' },
      person_boy_standing: { top: '#2563EB', bottom: '#475569', skin: '#EAC19F', hair: '#382518', shoe: '#DC2626' },
      person_boy_walking: { top: '#0D9488', bottom: '#1E293B', skin: '#C99068', hair: '#1E1815', shoe: '#F8FAFC' },
      person_girl_standing: { top: '#E17A72', bottom: '#E17A72', skin: '#EFCAAD', hair: '#4B2F1D', shoe: '#F8FAFC' },
      person_girl_walking: { top: '#789B6E', bottom: '#334155', skin: '#D9A279', hair: '#2B1D14', shoe: '#F472B6' },
    };
    const pal = outfitPalette[presetId] ?? outfitPalette.person_man_standing_casual;

    const topMat = makeMat(options.materialId || 'plaster_white', options.customColor || pal.top);
    const bottomMat = makeMat('concrete_dark', pal.bottom);
    const skinMat = makeMat('plaster_white', pal.skin);
    const hairMat = makeMat('concrete_dark', pal.hair);
    const shoeMat = makeMat('metal_steel', pal.shoe);
    const propMat = makeMat('wood_walnut', '#4A2E1B');

    // Legs & Shoes (stride along +Z/-Z when walking)
    const hipY = 0.84 * hScale;
    const thighLen = 0.42 * hScale;
    const shinLen = 0.38 * hScale;
    const legOffX = (isWoman || isChild ? 0.085 : 0.1) * wScale;

    if (isWalking) {
      // Front leg forward (+Z)
      const flRotX = -0.34;
      const flKneeZ = Math.sin(-flRotX) * thighLen;
      const flKneeY = hipY - Math.cos(-flRotX) * thighLen;
      addPart(new THREE.CylinderGeometry(0.068 * wScale, 0.056 * wScale, thighLen, 10), bottomMat, [-legOffX, (hipY + flKneeY) * 0.5, flKneeZ * 0.5], [flRotX, 0, 0]);
      addPart(new THREE.SphereGeometry(0.056 * wScale, 8, 8), bottomMat, [-legOffX, flKneeY, flKneeZ]);
      const flAnkleZ = flKneeZ + 0.08;
      const flAnkleY = 0.07;
      addPart(new THREE.CylinderGeometry(0.054 * wScale, 0.044 * wScale, shinLen, 10), isDress ? skinMat : bottomMat, [-legOffX, (flKneeY + flAnkleY) * 0.5, (flKneeZ + flAnkleZ) * 0.5], [0.18, 0, 0]);
      addPart(new THREE.BoxGeometry(0.095 * wScale, 0.065, 0.22 * hScale), shoeMat, [-legOffX, 0.035, flAnkleZ + 0.04]);

      // Back leg pushing off (-Z)
      const blRotX = 0.36;
      const blKneeZ = -Math.sin(blRotX) * thighLen;
      const blKneeY = hipY - Math.cos(blRotX) * thighLen;
      addPart(new THREE.CylinderGeometry(0.068 * wScale, 0.056 * wScale, thighLen, 10), bottomMat, [legOffX, (hipY + blKneeY) * 0.5, blKneeZ * 0.5], [blRotX, 0, 0]);
      addPart(new THREE.SphereGeometry(0.056 * wScale, 8, 8), bottomMat, [legOffX, blKneeY, blKneeZ]);
      const blAnkleZ = blKneeZ - 0.14;
      const blAnkleY = 0.1;
      addPart(new THREE.CylinderGeometry(0.054 * wScale, 0.044 * wScale, shinLen, 10), isDress ? skinMat : bottomMat, [legOffX, (blKneeY + blAnkleY) * 0.5, (blKneeZ + blAnkleZ) * 0.5], [0.35, 0, 0]);
      addPart(new THREE.BoxGeometry(0.095 * wScale, 0.065, 0.22 * hScale), shoeMat, [legOffX, 0.055, blAnkleZ + 0.02], [0.28, 0, 0]);
    } else {
      // Standing natural asymmetric stance
      for (const side of [-1, 1]) {
        const zOff = side < 0 ? 0.02 : -0.02;
        addPart(new THREE.CylinderGeometry(0.068 * wScale, 0.056 * wScale, thighLen, 10), isDress ? skinMat : bottomMat, [side * legOffX, hipY - thighLen * 0.5, zOff]);
        addPart(new THREE.CylinderGeometry(0.054 * wScale, 0.042 * wScale, shinLen, 10), isDress ? skinMat : bottomMat, [side * legOffX, 0.07 + shinLen * 0.5, zOff]);
        addPart(new THREE.BoxGeometry(0.095 * wScale, 0.065, 0.22 * hScale), shoeMat, [side * legOffX, 0.034, zOff + 0.035]);
      }
    }

    // Pelvis / Skirt / Dress
    if (isDress) {
      addPart(new THREE.CylinderGeometry(0.13 * wScale, 0.21 * wScale, 0.42 * hScale, 14), topMat, [0, hipY - 0.02 * hScale, 0]);
    } else {
      addPart(new THREE.CylinderGeometry(0.145 * wScale, 0.155 * wScale, 0.16 * hScale, 12), bottomMat, [0, hipY + 0.04 * hScale, 0]);
    }

    // Torso (tapered architectural silhouette)
    const torsoBaseY = hipY + 0.1 * hScale;
    const torsoH = 0.52 * hScale;
    const shoulderW = (isWoman ? 0.165 : 0.195) * wScale;
    const waistW = (isWoman ? 0.125 : 0.155) * wScale;
    addPart(new THREE.CylinderGeometry(shoulderW, waistW, torsoH, 12), topMat, [0, torsoBaseY + torsoH * 0.5, 0]);
    if (isSuit) {
      // Crisp shirt collar & tie/lapels detail
      addPart(new THREE.BoxGeometry(0.12 * wScale, 0.22 * hScale, 0.04), makeMat('plaster_white'), [0, torsoBaseY + torsoH * 0.65, 0.09 * wScale]);
    }

    // Arms (natural swing when walking)
    const shoulderY = torsoBaseY + torsoH - 0.05 * hScale;
    const armOffX = shoulderW + 0.045 * wScale;
    const armLen = 0.54 * hScale;
    const leftArmRotX = isWalking ? 0.34 : 0.05;
    const rightArmRotX = isWalking ? -0.32 : -0.05;

    addPart(new THREE.SphereGeometry(0.055 * wScale, 8, 8), topMat, [-armOffX, shoulderY, 0]);
    addPart(new THREE.CylinderGeometry(0.048 * wScale, 0.038 * wScale, armLen * 0.82, 10), topMat, [-armOffX - 0.015, shoulderY - armLen * 0.38, Math.sin(-leftArmRotX) * 0.1], [leftArmRotX, 0, 0.09]);
    addPart(new THREE.SphereGeometry(0.036 * wScale, 8, 8), skinMat, [-armOffX - 0.03, shoulderY - armLen * 0.82, Math.sin(-leftArmRotX) * 0.2]);

    addPart(new THREE.SphereGeometry(0.055 * wScale, 8, 8), topMat, [armOffX, shoulderY, 0]);
    addPart(new THREE.CylinderGeometry(0.048 * wScale, 0.038 * wScale, armLen * 0.82, 10), topMat, [armOffX + 0.015, shoulderY - armLen * 0.38, Math.sin(-rightArmRotX) * 0.1], [rightArmRotX, 0, -0.09]);
    addPart(new THREE.SphereGeometry(0.036 * wScale, 8, 8), skinMat, [armOffX + 0.03, shoulderY - armLen * 0.82, Math.sin(-rightArmRotX) * 0.2]);

    // Optional architectural props (briefcase, handbag, backpack)
    if (presetId === 'person_man_walking_briefcase' || presetId === 'person_man_standing_suit') {
      addPart(new THREE.BoxGeometry(0.08, 0.28, 0.38), propMat, [armOffX + 0.06, shoulderY - armLen * 0.95, isWalking ? 0.12 : 0.02]);
    } else if (presetId === 'person_woman_walking') {
      addPart(new THREE.BoxGeometry(0.1, 0.24, 0.28), propMat, [-armOffX - 0.06, shoulderY - armLen * 0.85, -0.08]);
    } else if (isChild && !isWalking) {
      addPart(new THREE.BoxGeometry(0.22, 0.26, 0.12), makeMat('metal_corten', '#D97706'), [0, torsoBaseY + torsoH * 0.52, -0.14]);
    }

    // Neck, Head & Hairstyle
    const neckY = shoulderY + 0.08 * hScale;
    const headR = (isChild ? 0.095 : 0.105) * (isWoman ? 0.96 : 1.0);
    addPart(new THREE.CylinderGeometry(0.044, 0.05, 0.09 * hScale, 8), skinMat, [0, neckY, 0]);
    const headY = neckY + headR + 0.02;
    addPart(new THREE.SphereGeometry(headR, 14, 12), skinMat, [0, headY, 0]);
    if (isWoman || isGirl) {
      // Longer sculpted hair
      addPart(new THREE.SphereGeometry(headR * 1.08, 12, 10), hairMat, [0, headY + 0.015, -0.015]);
      addPart(new THREE.CylinderGeometry(headR * 0.9, headR * 0.65, 0.24 * hScale, 10), hairMat, [0, headY - 0.1 * hScale, -0.05]);
    } else {
      // Short hair cap
      addPart(new THREE.SphereGeometry(headR * 1.04, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), hairMat, [0, headY + 0.015, -0.01], [-0.15, 0, 0]);
    }
  } else if (presetId.startsWith('tree_')) {
    const trunkMat = makeMat(
      presetId === 'tree_birch' ? 'plaster_white' : 'wood_walnut',
      presetId === 'tree_birch' ? '#DFDAD1' : '#523826'
    );
    const leafDark = makeMat(options.materialId || 'grass_park', options.customColor || '#2F5528');
    const leafMid = makeMat('grass_park', '#477637');
    const leafLight = makeMat('grass_park', '#67994D');

    if (presetId === 'tree_pine') {
      addPart(new THREE.CylinderGeometry(0.08, 0.19, 2.4, 10), trunkMat, [0, 1.2, 0]);
      const tiers: Array<[number, number, number, number, THREE.Material]> = [
        [1.24, 1.25, 1.95, 1.2, leafDark],
        [1.06, 1.15, 2.55, 2.4, leafDark],
        [0.88, 1.05, 3.15, 3.7, leafMid],
        [0.7, 0.95, 3.72, 4.9, leafMid],
        [0.52, 0.85, 4.25, 6.1, leafLight],
        [0.32, 0.72, 4.72, 7.3, leafLight],
      ];
      for (const [r, h, y, seed, mat] of tiers) {
        addPart(createOrganicPineTierGeometry(r, h, seed), mat, [0, y, 0], [0, seed * 0.7, 0]);
      }
    } else if (presetId === 'tree_palm') {
      // Segmented curved fibrous palm trunk
      for (let i = 0; i < 8; i++) {
        const y = 0.34 + i * 0.56;
        const xOff = Math.sin(i * 0.24) * 0.18;
        addPart(
          new THREE.CylinderGeometry(0.135 - i * 0.008, 0.165 - i * 0.008, 0.6, 10),
          trunkMat,
          [xOff, y, 0],
          [0, 0, -0.07]
        );
      }
      // Lush multi-frond layered palm crown
      for (let f = 0; f < 12; f++) {
        const ang = (f / 12) * Math.PI * 2 + (f % 2) * 0.12;
        const upper = f % 2 === 0;
        const reach = upper ? 0.65 : 0.76;
        const fx = 0.28 + Math.cos(ang) * reach;
        const fz = Math.sin(ang) * reach;
        const tilt = upper ? -0.18 : -0.46;
        addPart(
          createOrganicFoliageGeometry(0.24, f + 1.5, 1),
          upper ? leafLight : leafMid,
          [fx, upper ? 4.78 : 4.56, fz],
          [0, -ang, tilt]
        );
        addPart(
          new THREE.BoxGeometry(1.48, 0.04, 0.26),
          upper ? leafLight : leafMid,
          [fx, upper ? 4.74 : 4.52, fz],
          [0, -ang, tilt]
        );
      }
      addPart(createOrganicFoliageGeometry(0.36, 9.1, 2), leafDark, [0.28, 4.65, 0]);
    } else if (presetId === 'tree_cypress') {
      addPart(new THREE.CylinderGeometry(0.08, 0.14, 1.0, 10), trunkMat, [0, 0.5, 0]);
      const cyLayers: Array<[number, number, number, THREE.Material]> = [
        [0.52, 1.45, 1.1, leafDark],
        [0.48, 2.05, 2.2, leafMid],
        [0.43, 2.65, 3.3, leafDark],
        [0.37, 3.25, 4.4, leafMid],
        [0.3, 3.85, 5.5, leafLight],
        [0.21, 4.4, 6.6, leafLight],
      ];
      for (const [r, y, seed, mat] of cyLayers) {
        const g = createOrganicFoliageGeometry(r, seed, 2);
        g.scale(0.88, 1.45, 0.88);
        addPart(g, mat, [0, y, 0]);
      }
    } else if (presetId === 'tree_olive') {
      const oliveDark = makeMat('grass_park', '#607253');
      const oliveLeaf = makeMat('grass_park', options.customColor || '#7C8E6B');
      const oliveLeafLight = makeMat('grass_park', '#98AA88');
      addPart(new THREE.CylinderGeometry(0.14, 0.24, 1.25, 10), trunkMat, [0, 0.62, 0], [0.08, 0, 0.12]);
      addPart(new THREE.CylinderGeometry(0.07, 0.11, 0.95, 8), trunkMat, [-0.26, 1.38, 0.1], [0.15, 0, 0.45]);
      addPart(new THREE.CylinderGeometry(0.07, 0.11, 0.95, 8), trunkMat, [0.26, 1.42, -0.1], [-0.15, 0, -0.45]);
      const olivePts: Array<[number, number, number, number, number, THREE.Material]> = [
        [0, 2.3, 0, 0.68, 1.4, oliveDark],
        [-0.64, 2.12, 0.22, 0.54, 2.7, oliveLeaf],
        [0.62, 2.2, -0.22, 0.56, 3.9, oliveLeaf],
        [-0.2, 2.58, -0.42, 0.48, 5.1, oliveLeafLight],
        [0.22, 2.66, 0.36, 0.5, 6.3, oliveLeafLight],
        [0, 2.86, 0, 0.44, 7.5, oliveLeafLight],
      ];
      for (const [x, y, z, r, seed, mat] of olivePts) {
        addPart(createOrganicFoliageGeometry(r, seed, 2), mat, [x, y, z]);
      }
    } else if (presetId === 'tree_jacaranda') {
      const blossomDark = makeMat('grass_park', '#6D3FC8');
      const blossomMat = makeMat('grass_park', options.customColor || '#8B5CF6');
      const blossomLight = makeMat('grass_park', '#B49AF9');
      addPart(new THREE.CylinderGeometry(0.11, 0.18, 1.75, 10), trunkMat, [0, 0.87, 0]);
      addPart(new THREE.CylinderGeometry(0.05, 0.09, 0.95, 8), trunkMat, [-0.26, 1.66, 0.12], [0.15, 0, 0.5]);
      addPart(new THREE.CylinderGeometry(0.05, 0.09, 0.95, 8), trunkMat, [0.26, 1.7, -0.12], [-0.15, 0, -0.48]);
      const jacPts: Array<[number, number, number, number, number, THREE.Material]> = [
        [0, 2.68, 0, 0.82, 1.1, blossomDark],
        [-0.72, 2.45, 0.28, 0.64, 2.2, blossomMat],
        [0.68, 2.52, -0.24, 0.66, 3.3, blossomMat],
        [0.12, 2.5, 0.58, 0.54, 4.4, blossomMat],
        [-0.25, 3.1, -0.32, 0.58, 5.5, blossomLight],
        [0.24, 3.25, 0.22, 0.54, 6.6, blossomLight],
        [0.02, 3.55, 0.04, 0.46, 7.7, blossomLight],
      ];
      for (const [x, y, z, r, seed, mat] of jacPts) {
        addPart(createOrganicFoliageGeometry(r, seed, 2), mat, [x, y, z]);
      }
    } else if (presetId === 'tree_birch') {
      addPart(new THREE.CylinderGeometry(0.07, 0.12, 2.3, 10), trunkMat, [0, 1.15, 0]);
      addPart(new THREE.CylinderGeometry(0.04, 0.07, 1.4, 8), trunkMat, [0.16, 1.8, 0.08], [0.1, 0, -0.25]);
      addPart(new THREE.CylinderGeometry(0.035, 0.06, 1.1, 8), trunkMat, [-0.14, 1.9, -0.06], [-0.08, 0, 0.26]);
      const birchPts: Array<[number, number, number, number, number, THREE.Material]> = [
        [0, 2.9, 0, 0.62, 1.7, leafMid],
        [-0.38, 2.55, 0.18, 0.48, 2.8, leafDark],
        [0.38, 3.25, -0.15, 0.48, 3.9, leafLight],
        [-0.18, 3.5, 0.2, 0.44, 4.6, leafLight],
        [0.08, 3.95, -0.04, 0.38, 5.8, leafLight],
      ];
      for (const [x, y, z, r, seed, mat] of birchPts) {
        addPart(createOrganicFoliageGeometry(r, seed, 2), mat, [x, y, z]);
      }
    } else if (presetId === 'tree_bonsai_patio') {
      const potMat = makeMat('concrete_raw', '#8F969E');
      addPart(new THREE.CylinderGeometry(0.45, 0.36, 0.5, 16), potMat, [0, 0.25, 0]);
      addPart(new THREE.CylinderGeometry(0.07, 0.1, 0.95, 9), trunkMat, [0, 0.85, 0], [0.08, 0, -0.2]);
      addPart(createOrganicFoliageGeometry(0.44, 1.3, 2), leafDark, [-0.28, 1.35, 0.1]);
      addPart(createOrganicFoliageGeometry(0.4, 2.6, 2), leafMid, [0.34, 1.62, -0.08]);
      addPart(createOrganicFoliageGeometry(0.48, 3.9, 2), leafLight, [0, 1.98, 0]);
    } else {
      // tree_oak (lush multi-clustered architectural oak)
      addPart(new THREE.CylinderGeometry(0.15, 0.26, 1.9, 10), trunkMat, [0, 0.95, 0]);
      addPart(new THREE.CylinderGeometry(0.07, 0.11, 1.1, 8), trunkMat, [-0.36, 1.78, 0.14], [0.22, 0, 0.55]);
      addPart(new THREE.CylinderGeometry(0.07, 0.11, 1.1, 8), trunkMat, [0.36, 1.82, -0.15], [-0.22, 0, -0.52]);
      const oakClusters: Array<[number, number, number, number, number, THREE.Material]> = [
        [0, 2.85, 0, 0.92, 1.1, leafDark],
        [-0.78, 2.52, 0.35, 0.68, 2.2, leafMid],
        [0.74, 2.62, -0.32, 0.7, 3.4, leafMid],
        [-0.36, 2.48, -0.68, 0.64, 4.5, leafDark],
        [0.38, 2.52, 0.68, 0.62, 5.6, leafMid],
        [-0.48, 3.32, 0.18, 0.66, 6.7, leafLight],
        [0.46, 3.38, -0.18, 0.64, 7.8, leafLight],
        [0.05, 3.85, 0.08, 0.64, 8.9, leafLight],
      ];
      for (const [x, y, z, r, seed, mat] of oakClusters) {
        addPart(createOrganicFoliageGeometry(r, seed, 2), mat, [x, y, z]);
      }
    }
  } else if (presetId.startsWith('shrub_')) {
    const leafDark = makeMat(options.materialId || 'grass_park', options.customColor || '#335D2D');
    const leafMid = makeMat('grass_park', '#4A793A');
    const leafLight = makeMat('grass_park', '#6A9B4E');
    const potMat = makeMat('concrete_raw');

    if (presetId === 'shrub_boxwood') {
      addPart(createOrganicFoliageGeometry(0.38, 1.2, 2), leafDark, [0, 0.36, 0]);
      addPart(createOrganicFoliageGeometry(0.27, 2.5, 2), leafMid, [0.16, 0.46, 0.14]);
      addPart(createOrganicFoliageGeometry(0.26, 3.7, 2), leafLight, [-0.15, 0.44, -0.12]);
      addPart(createOrganicFoliageGeometry(0.22, 4.8, 2), leafLight, [0.02, 0.58, -0.04]);
    } else if (presetId === 'shrub_hedge') {
      addPart(new THREE.BoxGeometry(1.74, 0.94, 0.48), leafDark, [0, 0.47, 0]);
      for (let i = -2; i <= 2; i++) {
        addPart(
          createOrganicFoliageGeometry(0.29, i + 4.1, 2),
          i % 2 === 0 ? leafLight : leafMid,
          [i * 0.34, 0.78 + (Math.abs(i) % 2) * 0.05, (i % 2) * 0.04]
        );
      }
    } else if (presetId === 'shrub_lavender') {
      const flowerMat = makeMat('grass_park', '#7C3AED');
      addPart(createOrganicFoliageGeometry(0.34, 2.1, 2), leafMid, [0, 0.25, 0]);
      for (let i = 0; i < 12; i++) {
        const ang = (i / 12) * Math.PI * 2;
        const rad = 0.14 + (i % 2) * 0.09;
        addPart(
          new THREE.CylinderGeometry(0.032, 0.018, 0.34, 6),
          flowerMat,
          [Math.cos(ang) * rad, 0.5, Math.sin(ang) * rad],
          [Math.sin(ang) * 0.26, 0, -Math.cos(ang) * 0.26]
        );
      }
    } else if (presetId === 'shrub_fern') {
      for (let i = 0; i < 12; i++) {
        const ang = (i / 12) * Math.PI * 2;
        addPart(
          new THREE.BoxGeometry(0.56, 0.025, 0.13),
          i % 2 === 0 ? leafMid : leafLight,
          [Math.cos(ang) * 0.24, 0.26 + (i % 3) * 0.03, Math.sin(ang) * 0.24],
          [0, -ang, -0.45]
        );
      }
      addPart(createOrganicFoliageGeometry(0.18, 1.9, 1), leafDark, [0, 0.18, 0]);
    } else if (presetId === 'shrub_agave') {
      const agaveMat = makeMat('grass_park', '#42746D');
      for (let i = 0; i < 12; i++) {
        const ang = (i / 12) * Math.PI * 2;
        addPart(
          new THREE.ConeGeometry(0.075, 0.72, 6),
          agaveMat,
          [Math.cos(ang) * 0.18, 0.38, Math.sin(ang) * 0.18],
          [Math.sin(ang) * 0.65, 0, -Math.cos(ang) * 0.65]
        );
      }
      addPart(new THREE.ConeGeometry(0.075, 0.82, 6), agaveMat, [0, 0.45, 0]);
    } else {
      // shrub_planter_mix
      addPart(new THREE.BoxGeometry(1.6, 0.45, 0.48), potMat, [0, 0.225, 0]);
      addPart(new THREE.BoxGeometry(1.5, 0.04, 0.38), makeMat('wood_walnut'), [0, 0.44, 0]);
      addPart(createOrganicFoliageGeometry(0.27, 1.5, 2), leafDark, [-0.5, 0.66, 0]);
      addPart(createOrganicFoliageGeometry(0.31, 2.7, 2), leafMid, [0, 0.72, 0]);
      addPart(createOrganicFoliageGeometry(0.27, 3.8, 2), leafLight, [0.5, 0.66, 0]);
    }
  } else {
    // Fallback for custom imported 3D models (SketchUp .skp, .glb, .obj, etc.)
    const boxMat = makeMat(options.materialId || 'wood_oak', options.customColor || '#3B82F6');
    const accentMat = makeMat('metal_black_anodized');
    addPart(new THREE.BoxGeometry(1.2, 0.9, 0.8), boxMat, [0, 0.45, 0]);
    addPart(new THREE.BoxGeometry(1.24, 0.08, 0.84), accentMat, [0, 0.04, 0]);
    addPart(new THREE.BoxGeometry(1.24, 0.04, 0.84), accentMat, [0, 0.88, 0]);
  }

  return group;
}
