import * as THREE from 'three';
import {
  AxisLock,
  CADEntity,
  ExtrusionEntity,
  InferenceSnap,
  UnitSystem,
  Vec3,
  WorkingScale,
} from '../types/cad';

export interface ArchitecturalScaleMeta {
  id: WorkingScale;
  denominator: number;
  category: string;
  barMeters: number;
  suggestedGridStep: number;
}

export const ARCHITECTURAL_SCALES: ArchitecturalScaleMeta[] = [
  { id: '1:10', denominator: 10, category: 'Detalle fino', barMeters: 0.2, suggestedGridStep: 0.05 },
  { id: '1:20', denominator: 20, category: 'Detalle constructivo', barMeters: 0.5, suggestedGridStep: 0.05 },
  { id: '1:25', denominator: 25, category: 'Mobiliario / Baños', barMeters: 0.5, suggestedGridStep: 0.1 },
  { id: '1:50', denominator: 50, category: 'Planta arquitectónica', barMeters: 1, suggestedGridStep: 0.1 },
  { id: '1:75', denominator: 75, category: 'Planta vivienda', barMeters: 2, suggestedGridStep: 0.25 },
  { id: '1:100', denominator: 100, category: 'Anteproyecto estándar', barMeters: 2, suggestedGridStep: 0.25 },
  { id: '1:125', denominator: 125, category: 'Planta mediana', barMeters: 2, suggestedGridStep: 0.25 },
  { id: '1:200', denominator: 200, category: 'Conjunto / Edificio', barMeters: 5, suggestedGridStep: 0.5 },
  { id: '1:250', denominator: 250, category: 'Emplazamiento', barMeters: 5, suggestedGridStep: 0.5 },
  { id: '1:500', denominator: 500, category: 'Masterplan / Terreno', barMeters: 10, suggestedGridStep: 1 },
];

export function getScaleMeta(scale?: WorkingScale): ArchitecturalScaleMeta {
  return ARCHITECTURAL_SCALES.find((s) => s.id === scale) ?? ARCHITECTURAL_SCALES[5];
}

export interface SnapCandidate {
  point: THREE.Vector3;
  type: 'origin' | 'endpoint' | 'midpoint';
  label: string;
  entityId?: string;
}

const _mat4 = new THREE.Matrix4();
const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();

/**
 * Formats a distance in meters into the active SketchUp unit system
 */
export function formatMeasurement(meters: number, units: UnitSystem, decimals = 2): string {
  switch (units) {
    case 'cm':
      return `${(meters * 100).toFixed(decimals === 0 ? 0 : 1)} cm`;
    case 'mm':
      return `${Math.round(meters * 1000)} mm`;
    case 'ft':
      return `${(meters * 3.28084).toFixed(2)} ft`;
    case 'm':
    default:
      return `${meters.toFixed(decimals)} m`;
  }
}

/**
 * Parses user-entered VCB text (supports "3.5", "350cm", "3500mm", "4, 6" etc.) into meters
 */
export function parseMeasurementValue(raw: string, currentUnits: UnitSystem): number | null {
  const cleaned = raw.trim().toLowerCase().replace(',', '.');
  const match = cleaned.match(/^(-?\d+(?:\.\d+)?)\s*(mm|cm|m|ft)?$/);
  if (!match) return null;
  const val = parseFloat(match[1]);
  if (Number.isNaN(val)) return null;
  const unit = (match[2] as UnitSystem | undefined) ?? currentUnits;
  switch (unit) {
    case 'cm':
      return val / 100;
    case 'mm':
      return val / 1000;
    case 'ft':
      return val / 3.28084;
    case 'm':
    default:
      return val;
  }
}

export function parseDualMeasurement(
  raw: string,
  currentUnits: UnitSystem
): [number, number] | null {
  const parts = raw.split(/[;,]/).map((s) => s.trim());
  if (parts.length < 2) return null;
  const a = parseMeasurementValue(parts[0], currentUnits);
  const b = parseMeasurementValue(parts[1], currentUnits);
  if (a === null || b === null) return null;
  return [a, b];
}

/**
 * Extracts world-space snap candidates (Origin, Endpoints, Midpoints) from visible entities
 */
export function collectSnapCandidates(
  entities: CADEntity[],
  visibleTagIds: Set<string>
): SnapCandidate[] {
  const candidates: SnapCandidate[] = [
    {
      point: new THREE.Vector3(0, 0, 0),
      type: 'origin',
      label: 'Origen',
    },
  ];

  for (const ent of entities) {
    if (!ent.visible || !visibleTagIds.has(ent.tagId)) continue;

    if (ent.kind === 'line') {
      for (let i = 0; i < ent.points.length; i++) {
        const p = ent.points[i];
        candidates.push({
          point: new THREE.Vector3(p.x, p.y, p.z),
          type: 'endpoint',
          label: 'Punto final',
          entityId: ent.id,
        });
        if (i > 0) {
          const prev = ent.points[i - 1];
          candidates.push({
            point: new THREE.Vector3(
              (prev.x + p.x) * 0.5,
              (prev.y + p.y) * 0.5,
              (prev.z + p.z) * 0.5
            ),
            type: 'midpoint',
            label: 'Punto medio',
            entityId: ent.id,
          });
        }
      }
      continue;
    }

    if (ent.kind === 'extrusion') {
      _pos.set(ent.position.x, ent.position.y, ent.position.z);
      _quat.set(ent.quaternion.x, ent.quaternion.y, ent.quaternion.z, ent.quaternion.w);
      _scale.set(ent.scale.x, ent.scale.y, ent.scale.z);
      _mat4.compose(_pos, _quat, _scale);

      const yLevels = Math.abs(ent.height) < 0.002 ? [0] : [0, ent.height];
      const n = ent.profile.length;

      for (const y of yLevels) {
        for (let i = 0; i < n; i++) {
          const [px, pz] = ent.profile[i];
          const [nx, nz] = ent.profile[(i + 1) % n];

          const v1 = new THREE.Vector3(px, y, pz).applyMatrix4(_mat4);
          candidates.push({
            point: v1,
            type: 'endpoint',
            label: 'Punto final',
            entityId: ent.id,
          });

          const mid = new THREE.Vector3((px + nx) * 0.5, y, (pz + nz) * 0.5).applyMatrix4(_mat4);
          candidates.push({
            point: mid,
            type: 'midpoint',
            label: 'Punto medio',
            entityId: ent.id,
          });
        }
      }
    }
  }

  return candidates;
}

/**
 * Resolves SketchUp-style 3D inference (Endpoint -> Midpoint -> Face -> Axis Lock -> Grid)
 */
export function resolveInference(params: {
  raycaster: THREE.Raycaster;
  camera: THREE.Camera;
  candidates: SnapCandidate[];
  faceHit: {
    point: THREE.Vector3;
    normal: THREE.Vector3;
    entityId: string;
    faceIndex?: number;
  } | null;
  anchorPoint?: THREE.Vector3 | null;
  axisLock: AxisLock;
  snapEnabled: boolean;
  gridStep: number;
  allowVerticalAxis?: boolean;
  defaultElevation?: number;
}): InferenceSnap | null {
  const {
    raycaster,
    camera,
    candidates,
    faceHit,
    anchorPoint,
    axisLock,
    snapEnabled,
    gridStep,
    allowVerticalAxis = true,
    defaultElevation = 0,
  } = params;

  // Determine raw point on ground or vertical plane if axisLocked to Y
  let rawPoint = new THREE.Vector3();
  let hitFace = false;

  if (faceHit && axisLock === 'none') {
    rawPoint.copy(faceHit.point);
    hitFace = true;
  } else {
    if (axisLock === 'y' && anchorPoint) {
      // Intersect ray with vertical plane passing through anchorPoint facing camera horizontally
      const camDir = new THREE.Vector3();
      camera.getWorldDirection(camDir);
      camDir.y = 0;
      if (camDir.lengthSq() < 1e-4) camDir.set(0, 0, 1);
      camDir.normalize();
      const vPlane = new THREE.Plane().setFromNormalAndCoplanarPoint(camDir, anchorPoint);
      const hit = raycaster.ray.intersectPlane(vPlane, rawPoint);
      if (!hit) return null;
    } else {
      const baseY = anchorPoint ? anchorPoint.y : defaultElevation;
      const hPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -baseY);
      const hit = raycaster.ray.intersectPlane(hPlane, rawPoint);
      if (!hit) {
        // Fallback plane at active level elevation
        const gPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -defaultElevation);
        if (!raycaster.ray.intersectPlane(gPlane, rawPoint)) return null;
      }
    }
  }

  // Check snap candidates in screen space / 3D distance
  let bestCandidate: SnapCandidate | null = null;
  let bestScore = Infinity;

  if (snapEnabled) {
    for (const cand of candidates) {
      const dist = cand.point.distanceTo(rawPoint);
      const camDist = camera.position.distanceTo(cand.point);
      const threshold = Math.max(0.14, camDist * 0.022);
      if (dist < threshold) {
        // Prefer origin > endpoint > midpoint
        const weight = cand.type === 'origin' ? 0.6 : cand.type === 'endpoint' ? 0.8 : 1.0;
        const score = dist * weight;
        if (score < bestScore) {
          bestScore = score;
          bestCandidate = cand;
        }
      }
    }
  }

  if (bestCandidate && axisLock === 'none') {
    let alignedAxis: AxisLock = 'none';
    if (anchorPoint) {
      const dx = Math.abs(bestCandidate.point.x - anchorPoint.x);
      const dy = Math.abs(bestCandidate.point.y - anchorPoint.y);
      const dz = Math.abs(bestCandidate.point.z - anchorPoint.z);
      if (dx > 0.01 && dy < 0.02 && dz < 0.02) alignedAxis = 'x';
      else if (dz > 0.01 && dx < 0.02 && dy < 0.02) alignedAxis = 'z';
      else if (dy > 0.01 && dx < 0.02 && dz < 0.02) alignedAxis = 'y';
    }
    return {
      point: {
        x: bestCandidate.point.x,
        y: bestCandidate.point.y,
        z: bestCandidate.point.z,
      },
      type: bestCandidate.type,
      label: bestCandidate.label,
      axis: alignedAxis,
      entityId: bestCandidate.entityId ?? faceHit?.entityId,
      faceNormal: faceHit
        ? { x: faceHit.normal.x, y: faceHit.normal.y, z: faceHit.normal.z }
        : undefined,
      faceIndex: faceHit?.faceIndex,
    };
  }

  // Axis locking or automatic SketchUp axis inference relative to anchorPoint
  let snappedPoint = rawPoint.clone();
  let resolvedAxis: AxisLock = axisLock;
  let label = hitFace ? 'En la cara' : 'En el plano';
  let snapType: InferenceSnap['type'] = hitFace ? 'face' : 'grid';

  if (anchorPoint) {
    if (axisLock === 'x') {
      snappedPoint.set(
        bestCandidate ? bestCandidate.point.x : rawPoint.x,
        anchorPoint.y,
        anchorPoint.z
      );
      label = 'Bloqueado en eje Rojo (X)';
      snapType = 'axis';
    } else if (axisLock === 'z') {
      snappedPoint.set(
        anchorPoint.x,
        anchorPoint.y,
        bestCandidate ? bestCandidate.point.z : rawPoint.z
      );
      label = 'Bloqueado en eje Verde (Y)';
      snapType = 'axis';
    } else if (axisLock === 'y') {
      snappedPoint.set(
        anchorPoint.x,
        bestCandidate ? bestCandidate.point.y : rawPoint.y,
        anchorPoint.z
      );
      label = 'Bloqueado en eje Azul (Z)';
      snapType = 'axis';
    } else if (snapEnabled && !hitFace) {
      const dx = Math.abs(rawPoint.x - anchorPoint.x);
      const dy = Math.abs(rawPoint.y - anchorPoint.y);
      const dz = Math.abs(rawPoint.z - anchorPoint.z);
      const tol = Math.max(0.12, camera.position.distanceTo(rawPoint) * 0.018);

      if (dx > tol && dz < tol && dy < tol) {
        snappedPoint.z = anchorPoint.z;
        snappedPoint.y = anchorPoint.y;
        resolvedAxis = 'x';
        label = 'En el eje Rojo';
        snapType = 'axis';
      } else if (dz > tol && dx < tol && dy < tol) {
        snappedPoint.x = anchorPoint.x;
        snappedPoint.y = anchorPoint.y;
        resolvedAxis = 'z';
        label = 'En el eje Verde';
        snapType = 'axis';
      } else if (allowVerticalAxis && dy > tol && dx < tol && dz < tol) {
        snappedPoint.x = anchorPoint.x;
        snappedPoint.z = anchorPoint.z;
        resolvedAxis = 'y';
        label = 'En el eje Azul';
        snapType = 'axis';
      }
    }
  }

  // Grid snap when not hitting a specific face or axis-snapped
  if (snapEnabled && !hitFace && resolvedAxis === 'none' && gridStep > 0) {
    snappedPoint.x = Math.round(snappedPoint.x / gridStep) * gridStep;
    snappedPoint.z = Math.round(snappedPoint.z / gridStep) * gridStep;
    if (Math.abs(snappedPoint.y - defaultElevation) < 0.02) {
      snappedPoint.y = defaultElevation;
    }
  }

  return {
    point: {
      x: Number(snappedPoint.x.toFixed(4)),
      y: Number(snappedPoint.y.toFixed(4)),
      z: Number(snappedPoint.z.toFixed(4)),
    },
    type: snapType,
    label,
    axis: resolvedAxis,
    entityId: faceHit?.entityId,
    faceNormal: faceHit
      ? { x: faceHit.normal.x, y: faceHit.normal.y, z: faceHit.normal.z }
      : undefined,
    faceIndex: faceHit?.faceIndex,
  };
}

/**
 * Applies a Push/Pull delta along a specific world-space face normal of an ExtrusionEntity.
 * Supports Top (+Y), Bottom (-Y), and any Side wall face in local XZ!
 */
export function applyPushPullDelta(
  entity: ExtrusionEntity,
  worldNormal: Vec3,
  delta: number
): ExtrusionEntity {
  const quat = new THREE.Quaternion(
    entity.quaternion.x,
    entity.quaternion.y,
    entity.quaternion.z,
    entity.quaternion.w
  );
  const invQuat = quat.clone().invert();
  const localNormal = new THREE.Vector3(worldNormal.x, worldNormal.y, worldNormal.z)
    .applyQuaternion(invQuat)
    .normalize();

  // Case 1: Top face (+Y)
  if (localNormal.y > 0.75) {
    const newHeight = Math.max(0.02, Number((entity.height + delta / entity.scale.y).toFixed(4)));
    return { ...entity, height: newHeight };
  }

  // Case 2: Bottom face (-Y)
  if (localNormal.y < -0.75) {
    const dyLocal = delta / entity.scale.y;
    const newHeight = Math.max(0.02, Number((entity.height + dyLocal).toFixed(4)));
    const actualDelta = newHeight - entity.height;
    const shiftWorld = new THREE.Vector3(0, -actualDelta * entity.scale.y, 0).applyQuaternion(quat);
    return {
      ...entity,
      height: newHeight,
      position: {
        x: Number((entity.position.x + shiftWorld.x).toFixed(4)),
        y: Number((entity.position.y + shiftWorld.y).toFixed(4)),
        z: Number((entity.position.z + shiftWorld.z).toFixed(4)),
      },
    };
  }

  // Case 3: Side face (XZ normal) — shift vertices lying on the extreme plane along localNormal.xz
  const nx = localNormal.x;
  const nz = localNormal.z;
  const nLen = Math.hypot(nx, nz) || 1;
  const dirX = nx / nLen;
  const dirZ = nz / nLen;

  let maxProj = -Infinity;
  const projections = entity.profile.map(([px, pz]) => {
    const proj = px * dirX + pz * dirZ;
    if (proj > maxProj) maxProj = proj;
    return proj;
  });

  const stepXZ = delta / Math.max(0.01, Math.hypot(dirX * entity.scale.x, dirZ * entity.scale.z));
  const newProfile: [number, number][] = entity.profile.map(([px, pz], idx) => {
    if (maxProj - projections[idx] < 0.04) {
      return [
        Number((px + dirX * stepXZ).toFixed(4)),
        Number((pz + dirZ * stepXZ).toFixed(4)),
      ];
    }
    return [px, pz];
  });

  return {
    ...entity,
    profile: newProfile,
  };
}
