// The stage the island floats in: renderer, camera, lights, distance fog and a gradient sky dome.
// The dome carries the dusk: warm at the horizon, deep blue overhead, falling to the dark of the
// void below, with a low sun glow painted into it. It owns nothing of the world or the player; main
// feeds it a scene and a camera each frame.
import THREE from './three.js';
import { SKY } from './config.js';

const SKY_VERTEX = 'varying vec3 vDir; void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
// Above the horizon: horizon glow to blue; below it the sky falls away into the dark of the void.
// The low sun adds a broad warm wash and a tight bright core around its direction.
const SKY_FRAGMENT = `
uniform vec3 zenith;
uniform vec3 horizon;
uniform vec3 abyss;
uniform vec3 sunDir;
uniform vec3 sunColor;
uniform float sunGlow;
varying vec3 vDir;
void main() {
  vec3 dir = normalize(vDir);
  float t = clamp(dir.y * 0.5 + 0.5, 0.0, 1.0);
  vec3 above = mix(horizon, zenith, pow(t, 1.55));
  vec3 below = mix(horizon * 0.55, abyss, smoothstep(0.0, 0.4, -dir.y));
  vec3 col = mix(above, below, smoothstep(0.0, 0.14, -dir.y));
  float sun = max(dot(dir, normalize(sunDir)), 0.0);
  col += sunColor * pow(sun, 6.0) * 0.13 * sunGlow;
  col += sunColor * pow(sun, 110.0) * 0.6 * sunGlow;
  gl_FragColor = vec4(col, 1.0);
}`;

/** A sphere around the camera painted with a vertical gradient: no image, no texture, no seam. */
function createSky() {
  const material = new THREE.ShaderMaterial({
    uniforms: {
      zenith: { value: new THREE.Color(SKY.zenith) },
      horizon: { value: new THREE.Color(SKY.horizon) },
      abyss: { value: new THREE.Color(SKY.abyss) },
      sunDir: { value: new THREE.Vector3(SKY.sunDir.x, SKY.sunDir.y, SKY.sunDir.z).normalize() },
      sunColor: { value: new THREE.Color(0xffd7a4) },
      sunGlow: { value: SKY.sunGlow },
    },
    vertexShader: SKY_VERTEX,
    fragmentShader: SKY_FRAGMENT,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 24, 16), material);
  sky.name = 'sky';
  return sky;
}

export function createScene(canvas) {
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(SKY.fog, SKY.fogNear, SKY.fogFar);
  scene.add(createSky());

  const camera = new THREE.PerspectiveCamera(62, 1, 0.1, 900);
  camera.rotation.order = 'YXZ';

  // Dusk light: a warm key from the camera's side keeps the block faces readable, a low warm rim
  // from the sun behind the island picks out the rim, and a cool hemisphere fill lifts the shadowed
  // underside of the rock.
  const sun = new THREE.DirectionalLight(0xffc79c, 2.0);
  sun.position.set(36, 28, 30);
  scene.add(sun);
  const rim = new THREE.DirectionalLight(0xff9a63, 0.5);
  rim.position.set(SKY.sunDir.x * 90, 14, SKY.sunDir.z * 90);
  scene.add(rim);
  scene.add(new THREE.HemisphereLight(0xa8c4ff, 0x4a3438, 0.85));
  scene.add(new THREE.AmbientLight(0xffe6cf, 0.2));

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  function resize() {
    const width = window.innerWidth || 1280;
    const height = window.innerHeight || 720;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
  }
  resize();
  window.addEventListener('resize', resize);

  return { scene, camera, renderer };
}
