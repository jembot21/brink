// Turns the island's block grid into one merged mesh: every face that touches air or open sky
// becomes two triangles, with its own normal, a per-face shade and the block's colour. One draw call,
// no per-block objects.
import THREE from './three.js';
import { AIR, faceColor } from './blocks.js';
import { ISLAND } from './config.js';

/** The six cube faces: the axis they face, their share of the light, and their corners in block space. */
const FACES = [
  { axis: [1, 0, 0], shade: 0.86, corners: [[1, 0, 0], [1, 0, 1], [1, 1, 1], [1, 1, 0]] },
  { axis: [-1, 0, 0], shade: 0.86, corners: [[0, 0, 1], [0, 0, 0], [0, 1, 0], [0, 1, 1]] },
  { axis: [0, 1, 0], shade: 1.0, corners: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]] },
  { axis: [0, -1, 0], shade: 0.52, corners: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]] },
  { axis: [0, 0, 1], shade: 0.7, corners: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]] },
  { axis: [0, 0, -1], shade: 0.7, corners: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]] },
];

/** A stable per-block jitter in [0.94, 1.06], so neighbouring blocks are not one flat colour. */
function tint(ix, ly, iz) {
  let h = Math.imul(ix + 17, 374761393) + Math.imul(ly + 31, 668265263) + Math.imul(iz + 7, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = (h ^ (h >>> 16)) >>> 0;
  return 0.94 + (h / 4294967295) * 0.12;
}

export function createIslandMesh(island) {
  const { size } = ISLAND;
  const half = size / 2;
  const height = island.height;
  const positions = [];
  const normals = [];
  const colors = [];
  const color = new THREE.Color();

  for (let ly = 0; ly < height; ly += 1) {
    for (let iz = 0; iz < size; iz += 1) {
      for (let ix = 0; ix < size; ix += 1) {
        const id = island.cellAt(ix, ly, iz);
        if (id === AIR) continue;
        // Block space is world space shifted so the island straddles the origin.
        const ox = ix - half;
        const oy = island.layerY(ly);
        const oz = iz - half;
        const shade = tint(ix, ly, iz);

        for (const face of FACES) {
          const [nx, ny, nz] = face.axis;
          if (island.cellAt(ix + nx, ly - ny, iz + nz) !== AIR) continue;
          color.setHex(faceColor(id, ny)).multiplyScalar(face.shade * shade);

          const quad = face.corners.map(([cx, cy, cz]) => [ox + cx, oy + cy, oz + cz]);
          // Winding is fixed up from the intended normal, so the table above only has to be readable.
          const [ax, ay, az] = quad[1];
          const [bx, by, bz] = quad[2];
          const [cx, cy, cz] = quad[0];
          const cross = [(ay - cy) * (bz - cz) - (az - cz) * (by - cy), (az - cz) * (bx - cx) - (ax - cx) * (bz - cz), (ax - cx) * (by - cy) - (ay - cy) * (bx - cx)];
          if (cross[0] * nx + cross[1] * ny + cross[2] * nz < 0) [quad[1], quad[2]] = [quad[2], quad[1]];

          for (const k of [0, 1, 2, 0, 2, 3]) {
            const [px, py, pz] = quad[k];
            positions.push(px, py, pz);
            normals.push(nx, ny, nz);
            colors.push(color.r, color.g, color.b);
          }
        }
      }
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeBoundingSphere();

  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'island';
  return mesh;
}
