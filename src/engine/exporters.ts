import * as THREE from 'three';
import { CADProjectDocument } from '../types/cad';

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportProjectJSON(doc: CADProjectDocument) {
  const json = JSON.stringify(doc, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const safeName = doc.name.toLowerCase().replace(/[^a-z0-9]+/gi, '_') || 'proyecto';
  triggerDownload(blob, `${safeName}.franksketch.json`);
}

export function exportSceneOBJ(root: THREE.Object3D, projectName: string) {
  let output = `# FRANKSKETCH STUDIO 3D OBJ Export\n# Proyecto: ${projectName}\n`;
  let vertexOffset = 1;
  const v = new THREE.Vector3();
  const n = new THREE.Vector3();
  const normalMatrix = new THREE.Matrix3();

  root.updateMatrixWorld(true);

  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh) || !obj.visible) return;
    if (obj.userData.isHelper) return;

    const geom = obj.geometry as THREE.BufferGeometry;
    const pos = geom.attributes.position;
    if (!pos) return;

    output += `o ${obj.name || obj.uuid}\n`;
    normalMatrix.getNormalMatrix(obj.matrixWorld);

    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(obj.matrixWorld);
      output += `v ${v.x.toFixed(5)} ${v.y.toFixed(5)} ${v.z.toFixed(5)}\n`;
    }

    const norm = geom.attributes.normal;
    if (norm) {
      for (let i = 0; i < norm.count; i++) {
        n.fromBufferAttribute(norm, i).applyMatrix3(normalMatrix).normalize();
        output += `vn ${n.x.toFixed(5)} ${n.y.toFixed(5)} ${n.z.toFixed(5)}\n`;
      }
    }

    const index = geom.getIndex();
    if (index) {
      for (let i = 0; i < index.count; i += 3) {
        const a = index.getX(i) + vertexOffset;
        const b = index.getX(i + 1) + vertexOffset;
        const c = index.getX(i + 2) + vertexOffset;
        if (norm) {
          output += `f ${a}//${a} ${b}//${b} ${c}//${c}\n`;
        } else {
          output += `f ${a} ${b} ${c}\n`;
        }
      }
    } else {
      for (let i = 0; i < pos.count; i += 3) {
        const a = i + vertexOffset;
        const b = i + 1 + vertexOffset;
        const c = i + 2 + vertexOffset;
        if (norm) {
          output += `f ${a}//${a} ${b}//${b} ${c}//${c}\n`;
        } else {
          output += `f ${a} ${b} ${c}\n`;
        }
      }
    }

    vertexOffset += pos.count;
  });

  const blob = new Blob([output], { type: 'text/plain;charset=utf-8' });
  const safeName = projectName.toLowerCase().replace(/[^a-z0-9]+/gi, '_') || 'modelo';
  triggerDownload(blob, `${safeName}.obj`);
}

export function exportSceneSTL(root: THREE.Object3D, projectName: string) {
  let output = `solid ${projectName.replace(/\s+/g, '_')}\n`;
  const vA = new THREE.Vector3();
  const vB = new THREE.Vector3();
  const vC = new THREE.Vector3();
  const cb = new THREE.Vector3();
  const ab = new THREE.Vector3();

  root.updateMatrixWorld(true);

  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh) || !obj.visible) return;
    if (obj.userData.isHelper) return;

    const geom = obj.geometry as THREE.BufferGeometry;
    const pos = geom.attributes.position;
    if (!pos) return;
    const index = geom.getIndex();

    const writeTri = (ia: number, ib: number, ic: number) => {
      vA.fromBufferAttribute(pos, ia).applyMatrix4(obj.matrixWorld);
      vB.fromBufferAttribute(pos, ib).applyMatrix4(obj.matrixWorld);
      vC.fromBufferAttribute(pos, ic).applyMatrix4(obj.matrixWorld);
      cb.subVectors(vC, vB);
      ab.subVectors(vA, vB);
      cb.cross(ab).normalize();
      output += `  facet normal ${cb.x.toFixed(5)} ${cb.y.toFixed(5)} ${cb.z.toFixed(5)}\n`;
      output += `    outer loop\n`;
      output += `      vertex ${vA.x.toFixed(5)} ${vA.y.toFixed(5)} ${vA.z.toFixed(5)}\n`;
      output += `      vertex ${vB.x.toFixed(5)} ${vB.y.toFixed(5)} ${vB.z.toFixed(5)}\n`;
      output += `      vertex ${vC.x.toFixed(5)} ${vC.y.toFixed(5)} ${vC.z.toFixed(5)}\n`;
      output += `    endloop\n`;
      output += `  endfacet\n`;
    };

    if (index) {
      for (let i = 0; i < index.count; i += 3) {
        writeTri(index.getX(i), index.getX(i + 1), index.getX(i + 2));
      }
    } else {
      for (let i = 0; i < pos.count; i += 3) {
        writeTri(i, i + 1, i + 2);
      }
    }
  });

  output += `endsolid ${projectName.replace(/\s+/g, '_')}\n`;
  const blob = new Blob([output], { type: 'application/octet-stream' });
  const safeName = projectName.toLowerCase().replace(/[^a-z0-9]+/gi, '_') || 'modelo';
  triggerDownload(blob, `${safeName}.stl`);
}
