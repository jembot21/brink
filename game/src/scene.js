// The stage the island floats in: renderer, camera, lights, distance fog and a gradient sky dome.
// It owns nothing of the world or the player; main feeds it a scene and a camera each frame.
import THREE from './three.js';
import { SKY } from './config.js';

const SKY_VERTEX = 'varying vec3 vDir; void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
// Above the horizon: horizon glow to blue; below it the sky falls away into the dark of the void.
const SKY_FRAGMENT = 'uniform vec3 zenith; uniform vec3 horizon; uniform vec3 abyss; varying vec3 vDir; void main() { float t = clamp(vDir.y * 0.5 + 0.5, 0.0, 1.0); vec3 above = mix(horizon, zenith, pow(t, 1.6)); gl_FragColor = vec4(mix(above, abyss, smoothstep(0.0, 0.5, -vDir.y)), 1.0); }';

/** A sphere around the camera painted with a vertical gradient: no image, no texture, no seam. */
function createSky() {
  const material = new THREE.ShaderMaterial({
    uniforms: {
      zenith: { value: new THREE.Color(SKY.zenith) },
      horizon: { value: new THREE.Color(SKY.horizon) },
      abyss: { value: new THREE.Color(SKY.abyss) },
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

  const camera = new THREE.PerspectiveCamera(75, 1, 0.1, 900);
  camera.rotation.order = 'YXZ';

  // Dusk light: warm from the horizon side, a cool hemisphere fill so the shadowed underside reads.
  const sun = new THREE.DirectionalLight(0xffd2a6, 1.5);
  sun.position.set(28, 34, 18);
  scene.add(sun);
  scene.add(new THREE.HemisphereLight(0xa9c8ff, 0x3a2f38, 1.1));
  scene.add(new THREE.AmbientLight(0xffffff, 0.18));

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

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
