// The screenshot scenes behind ?shot=start|play|end. Each one puts the camera where that scene should
// be seen from and sets the HUD to match; main paints two frames and sets window.__shotReady.
import THREE from './three.js';
import { ISLAND } from './config.js';

/** The middle of the farthest solid grass block reached from the island's centre along +x. */
function rimBlock(island) {
  const half = ISLAND.size / 2;
  let best = null;
  for (let ix = 0; ix < ISLAND.size; ix += 1) {
    for (let iz = 0; iz < ISLAND.size; iz += 1) {
      if (island.cellAt(ix, island.surfaceLayer, iz) === 0) continue;
      const x = ix - half + 0.5;
      const z = iz - half + 0.5;
      if (!best || x > best.x) best = { x, z };
    }
  }
  return best;
}

export function stageShot(name, { camera, player, hud, island }) {
  if (name === 'play') {
    // Standing four blocks in from the rim, looking out across the moss toward the sky.
    const rim = rimBlock(island);
    player.place(rim.x - 6, 0.01, rim.z, -Math.PI / 2, -0.3);
    player.applyCamera(camera);
    hud.showPlaying();
    return;
  }

  if (name === 'end') {
    // On the last block before the drop, tipped over the edge and down into the void.
    const rim = rimBlock(island);
    player.place(rim.x - 2.5, 0.01, rim.z, -Math.PI / 2, -0.34);
    player.applyCamera(camera);
    hud.showPlaying('the void has no floor');
    return;
  }

  // 'start' (and any unknown name): an outside view of the whole island under the title card.
  player.place(0.5, 0.01, 5.5, 0, 0);
  camera.position.set(15, 5.5, 19);
  camera.lookAt(new THREE.Vector3(0, -1.6, 0));
  hud.showTitle();
}
