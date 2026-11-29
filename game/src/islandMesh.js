// Turns the island's block grid into one merged mesh: every face that touches air or open sky
// becomes two triangles, with its own normal, a per-face shade, UVs into the generated block atlas
// and the block's colour. One draw call, no per-block objects. `updateIslandMesh` rebuilds the
// geometry in place after a block is mined or placed, keeping the material and textures.
import THREE from './three.js';
import { AIR } from './blocks.js';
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

/** A stable per-block jitter in [0.88, 1.0], so neighbouring blocks are not one flat shade. */
function tint(ix, ly, iz) {
  let h = Math.imul(ix + 17, 374761393) + Math.imul(ly + 31, 668265263) + Math.imul(iz + 7, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = (h ^ (h >>> 16)) >>> 0;
  return 0.88 + (h / 4294967295) * 0.12;
}

function buildGeometry(island, art) {
  const { size } = ISLAND;
  const half = size / 2;
  const height = island.height;
  const positions = [];
  const normals = [];
  const colors = [];
  const uvs = [];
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
          color.setRGB(shade * face.shade, shade * face.shade, shade * face.shade);
          const [u0, v0, u1, v1] = art.uv(id, ny);
          const faceUv = [
            [u0, v0],
            [u1, v0],
            [u1, v1],
            [u0, v1],
          ];

          const quad = face.corners.map(([cx, cy, cz]) => [ox + cx, oy + cy, oz + cz]);
          // Winding is fixed up from the intended normal, so the table above only has to be readable.
          const [ax, ay, az] = quad[1];
          const [bx, by, bz] = quad[2];
          const [cx, cy, cz] = quad[0];
          const cross = [(ay - cy) * (bz - cz) - (az - cz) * (by - cy), (az - cz) * (bx - cx) - (ax - cx) * (bz - cz), (ax - cx) * (by - cy) - (ay - cy) * (bx - cx)];
          if (cross[0] * nx + cross[1] * ny + cross[2] * nz < 0) {
            // Reverse the whole ring: swapping two corners alone would leave the second triangle
            // of the quad facing the wrong way and half the face would be culled.
            quad.reverse();
            faceUv.reverse();
          }

          for (const k of [0, 1, 2, 0, 2, 3]) {
            const [px, py, pz] = quad[k];
            positions.push(px, py, pz);
            normals.push(nx, ny, nz);
            colors.push(color.r, color.g, color.b);
            uvs.push(faceUv[k][0], faceUv[k][1]);
          }
        }
      }
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.computeBoundingSphere();
  return geometry;
}

export function createIslandMesh(island, art) {
  const material = new THREE.MeshLambertMaterial({ map: art.texture, vertexColors: true });
  const mesh = new THREE.Mesh(buildGeometry(island, art), material);
  mesh.name = 'island';
  return mesh;
}

/** Swap in fresh geometry after the grid changed; the mesh, material and atlas stay. */
export function updateIslandMesh(mesh, island, art) {
  mesh.geometry.dispose();
  mesh.geometry = buildGeometry(island, art);
}
