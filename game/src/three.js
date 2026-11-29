// The vendored three.js build (game/vendor/three.min.js) attaches its API to the window global; this
// module is the one place the rest of the game reaches for it, so nothing else touches `window`.
const THREE = globalThis.THREE;

if (!THREE) throw new Error('three.js is missing: load game/vendor/three.min.js before the game modules');

export default THREE;
