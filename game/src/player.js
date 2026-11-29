// The player: a first-person walker on the island. It owns a standing box, a velocity, and a yaw
// and pitch; every step it walks, falls, jumps and stops against the island's solid blocks. It never
// draws anything itself, `applyCamera` is how the view is handed to three.js. Falling into the void
// is not handled here: the run watches the player's height and ends the run, so the fall can be
// shown rather than silently reset.
import THREE from './three.js';
import { PLAYER } from './config.js';

const EPSILON = 1e-6;
const HALF_PI = Math.PI / 2 - 0.01;

export function createPlayer(world) {
  const position = new THREE.Vector3();
  const velocity = new THREE.Vector3();
  let yaw = 0;
  let pitch = 0;
  let grounded = false;

  /** Does the standing box, placed at `at`, overlap a solid block? */
  function blocked(at) {
    const minX = Math.floor(at.x - PLAYER.halfWidth);
    const maxX = Math.floor(at.x + PLAYER.halfWidth - EPSILON);
    const minZ = Math.floor(at.z - PLAYER.halfWidth);
    const maxZ = Math.floor(at.z + PLAYER.halfWidth - EPSILON);
    const minY = Math.floor(at.y);
    const maxY = Math.floor(at.y + PLAYER.height - EPSILON);
    for (let y = minY; y <= maxY; y += 1) {
      for (let z = minZ; z <= maxZ; z += 1) {
        for (let x = minX; x <= maxX; x += 1) {
          if (world.solidAt(x, y, z)) return true;
        }
      }
    }
    return false;
  }

  /** Move along one axis, stopping at the first block. Returns true when something was in the way. */
  function shift(axis, amount) {
    if (amount === 0) return false;
    position[axis] += amount;
    if (!blocked(position)) return false;
    position[axis] -= amount;
    return true;
  }

  function reset() {
    position.set(world.spawn.x, world.spawn.y, world.spawn.z);
    velocity.set(0, 0, 0);
    yaw = 0;
    pitch = 0;
    grounded = true;
  }

  /** Advance one fixed step: walk, fall and jump. */
  function step(dt, move = { forward: 0, right: 0, sprint: false }, jump = false) {
    const speed = move.sprint ? PLAYER.sprintSpeed : PLAYER.speed;
    const sin = Math.sin(yaw);
    const cos = Math.cos(yaw);
    let wishX = -sin * move.forward + cos * move.right;
    let wishZ = -cos * move.forward - sin * move.right;
    const length = Math.hypot(wishX, wishZ);
    if (length > 1) {
      wishX /= length;
      wishZ /= length;
    }
    velocity.x = wishX * speed;
    velocity.z = wishZ * speed;
    velocity.y = Math.max(velocity.y - PLAYER.gravity * dt, -PLAYER.maxFall);

    if (jump && grounded) {
      velocity.y = PLAYER.jump;
      grounded = false;
    }

    if (shift('x', velocity.x * dt)) velocity.x = 0;
    if (shift('z', velocity.z * dt)) velocity.z = 0;
    if (shift('y', velocity.y * dt)) {
      if (velocity.y < 0) grounded = true;
      velocity.y = 0;
    } else if (velocity.y < 0) {
      grounded = false;
    }
  }

  /** Mouse movement in pixels, turning the head. */
  function look(dx, dy) {
    yaw -= dx * PLAYER.sensitivity;
    pitch = Math.max(-HALF_PI, Math.min(HALF_PI, pitch - dy * PLAYER.sensitivity));
  }

  /** Put the eye at the head and point the view where the player looks. */
  function applyCamera(camera) {
    camera.position.set(position.x, position.y + PLAYER.eye, position.z);
    camera.rotation.set(pitch, yaw, 0);
  }

  reset();

  return {
    position,
    velocity,
    get grounded() {
      return grounded;
    },
    get yaw() {
      return yaw;
    },
    get pitch() {
      return pitch;
    },
    reset,
    step,
    look,
    applyCamera,
    /** Drop the player somewhere on the island and face them; used by the screenshot scenes. */
    place(x, y, z, faceYaw, facePitch) {
      position.set(x, y, z);
      velocity.set(0, 0, 0);
      yaw = faceYaw;
      pitch = facePitch;
      grounded = true;
    },
  };
}
