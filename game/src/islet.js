// The Beacon Islet: a small floating shelf east of the island, its surface a bridgeable gap away.
// It is a block grid of its own, with the same local-vs-world split as the island, so the mesh
// builder and the player can treat both alike. Its own rock never crumbles; only what is placed on
// it may. The beacon — a crystal pillar and the light standing above it — is built here too.
import THREE from './three.js';
import { ISLET } from './config.js';
import { AIR, CRYSTAL, GRASS, STONE } from './blocks.js';

const ABOVE = 8;

export function createIslet() {
  const { originX, originZ, sizeX, sizeZ, centerX, centerZ, radius, taper, layers, pillar } = ISLET;
  const height = layers + ABOVE;
  const cells = new Uint8Array(sizeX * sizeZ * height);
  const loose = new Uint8Array(sizeX * sizeZ * height);

  const index = (ix, ly, iz) => (ly * sizeZ + iz) * sizeX + ix;
  const inGrid = (ix, ly, iz) => ix >= 0 && iz >= 0 && ly >= 0 && ix < sizeX && iz < sizeZ && ly < height;

  const layerY = (ly) => ABOVE - 1 - ly;

  function cellAt(ix, ly, iz) {
    return inGrid(ix, ly, iz) ? cells[index(ix, ly, iz)] : AIR;
  }

  function inBounds(x, y, z) {
    return inGrid(x - originX, ABOVE - 1 - y, z - originZ);
  }

  function setBlock(x, y, z, id, canCrumble = false) {
    const ix = x - originX;
    const ly = ABOVE - 1 - y;
    const iz = z - originZ;
    if (!inGrid(ix, ly, iz)) return false;
    const at = index(ix, ly, iz);
    cells[at] = id;
    loose[at] = id === AIR ? 0 : canCrumble ? 1 : 0;
    return true;
  }

  function generate() {
    cells.fill(AIR);
    loose.fill(0);
    const cx = centerX - originX;
    const cz = centerZ - originZ;
    for (let iz = 0; iz < sizeZ; iz += 1) {
      for (let ix = 0; ix < sizeX; ix += 1) {
        const d = Math.hypot(ix + 0.5 - cx, iz + 0.5 - cz);
        for (let depth = 0; depth < layers; depth += 1) {
          if (d > radius - depth * taper) continue;
          const id = depth < 2 ? GRASS : STONE;
          cells[index(ix, ABOVE + depth, iz)] = id;
        }
      }
    }

    // The crystal pillar stands on the turf, four blocks tall, with a ragged little cluster beside it.
    const pillarX = Math.floor(cx);
    const pillarZ = Math.floor(cz);
    for (let step = 1; step <= pillar; step += 1) {
      cells[index(pillarX, ABOVE - step, pillarZ)] = CRYSTAL;
    }
    for (const [dx, dz] of [[-2, 0], [1, 2], [2, -1]]) {
      const ix = pillarX + dx;
      const iz = pillarZ + dz;
      if (cellAt(ix, ABOVE, iz) === GRASS) cells[index(ix, ABOVE - 1, iz)] = CRYSTAL;
    }
  }

  function blockAt(x, y, z) {
    return cellAt(x - originX, ABOVE - 1 - y, z - originZ);
  }

  function solidAt(x, y, z) {
    return blockAt(x, y, z) !== AIR;
  }

  function isLoose(x, y, z) {
    return inBounds(x, y, z) && loose[index(x - originX, ABOVE - 1 - y, z - originZ)] === 1;
  }

  generate();

  // Where the pillar meets the sky: the middle of the beacon column, for both the touch test and light.
  const beacon = {
    x: centerX,
    y: pillar / 2,
    z: centerZ,
    top: pillar,
  };

  return {
    sizeX,
    sizeZ,
    originX,
    originZ,
    height,
    surfaceLayer: ABOVE,
    beacon,
    generate,
    layerY,
    cellAt,
    inBounds,
    setBlock,
    blockAt,
    solidAt,
    isLoose,
  };
}

/**
 * The beacon's visual: a wide soft beam, a brighter core, a glow at the pillar's top and a cool
 * point light. `lit` brightens the whole thing once the beacon is touched.
 */
export function createBeaconVisual(islet) {
  const group = new THREE.Group();
  group.name = 'beacon';
  const { x, y, z, top } = islet.beacon;

  const beamMaterial = new THREE.MeshBasicMaterial({
    color: 0x9bf7e0,
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.82, 64, 14, 1, true), beamMaterial);
  beam.position.set(x, top + 32, z);
  beam.renderOrder = 2;
  group.add(beam);

  const coreMaterial = new THREE.MeshBasicMaterial({
    color: 0xd8fffa,
    transparent: true,
    opacity: 0.4,
    depthWrite: false,
  });
  const core = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 64, 10, 1, true), coreMaterial);
  core.position.set(x, top + 32, z);
  core.renderOrder = 2;
  group.add(core);

  const glowMaterial = new THREE.MeshBasicMaterial({ color: 0xc8fff4, transparent: true, opacity: 0.7 });
  const glow = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 10), glowMaterial);
  glow.position.set(x, top + 0.4, z);
  group.add(glow);

  const light = new THREE.PointLight(0x7ef2dc, 0.9, 20, 2);
  light.position.set(x, top + 1.2, z);
  group.add(light);

  function setLit(lit) {
    beamMaterial.opacity = lit ? 0.3 : 0.16;
    coreMaterial.opacity = lit ? 0.68 : 0.4;
    glowMaterial.opacity = lit ? 1 : 0.7;
    glow.scale.setScalar(lit ? 1.5 : 1);
    light.intensity = lit ? 2 : 0.9;
  }

  return { group, setLit };
}
