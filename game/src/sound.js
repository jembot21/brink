// The whole soundtrack, synthesised: no audio files, no network request. A tiny WebAudio kit of
// tones and filtered noise makes the mine hit, the break, the place, the cracking warning, the
// falling whoosh, the crystal chime, the win arpeggio and the fall sting. The context is created on
// the first pointer or key gesture (browsers refuse audio before one), the master stays quiet, and
// M mutes everything. Every play function counts its calls, which the headless checks read.
import { SOUND } from './config.js';

function makeNoiseBuffer(context) {
  const length = Math.floor(context.sampleRate * SOUND.noiseSeconds);
  const buffer = context.createBuffer(1, length, context.sampleRate);
  const data = buffer.getChannelData(0);
  let state = 0x9e3779b9;
  for (let i = 0; i < length; i += 1) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    data[i] = (state / 4294967296) * 2 - 1;
  }
  return buffer;
}

export function createSound() {
  const counts = { mine: 0, break: 0, place: 0, crack: 0, fall: 0, chime: 0, win: 0, lose: 0 };
  let context = null;
  let master = null;
  let noise = null;
  let muted = false;

  /** Build the audio graph. Called from the first gesture; safe to call again. */
  function unlock() {
    if (!context) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return;
      context = new AudioContextClass();
      master = context.createGain();
      master.gain.value = muted ? 0 : SOUND.master;
      master.connect(context.destination);
      noise = makeNoiseBuffer(context);
    }
    if (context.state === 'suspended') context.resume();
  }

  window.addEventListener('pointerdown', unlock, { once: true, passive: true });
  window.addEventListener('keydown', unlock, { once: true });

  const ready = () => context !== null && !muted;

  /** One enveloped oscillator, optionally gliding from `freq` to `to`. */
  function tone({ freq, to = freq, dur = 0.15, type = 'sine', gain = 0.3, delay = 0 }) {
    const start = context.currentTime + delay;
    const osc = context.createOscillator();
    const env = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(1, freq), start);
    if (to !== freq) osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), start + dur);
    env.gain.setValueAtTime(0.0001, start);
    env.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), start + 0.006);
    env.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(env);
    env.connect(master);
    osc.start(start);
    osc.stop(start + dur + 0.03);
  }

  /** A burst of filtered noise, its filter swept from `from` to `to`. */
  function burst({ dur = 0.1, from = 1200, to = 400, gain = 0.4, q = 1, type = 'bandpass', delay = 0 }) {
    const start = context.currentTime + delay;
    const src = context.createBufferSource();
    src.buffer = noise;
    const filter = context.createBiquadFilter();
    filter.type = type;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(Math.max(40, from), start);
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, to), start + dur);
    const env = context.createGain();
    env.gain.setValueAtTime(0.0001, start);
    env.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), start + 0.008);
    env.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    src.connect(filter);
    filter.connect(env);
    env.connect(master);
    src.start(start);
    src.stop(start + dur + 0.03);
  }

  return {
    unlock,
    /** A pick biting into dirt, over and over while the button is held. */
    mine() {
      counts.mine += 1;
      if (!ready()) return;
      burst({ dur: 0.05, from: 1700, to: 950, gain: 0.5, q: 1.4 });
      tone({ freq: 130, to: 78, dur: 0.06, type: 'triangle', gain: 0.22 });
    },
    /** The block lets go: a crunch and a low thump. */
    break() {
      counts.break += 1;
      if (!ready()) return;
      burst({ dur: 0.22, from: 950, to: 160, gain: 0.45, q: 0.7, type: 'lowpass' });
      tone({ freq: 200, to: 55, dur: 0.24, type: 'sine', gain: 0.3 });
    },
    /** A block set down: one short, dry click. */
    place() {
      counts.place += 1;
      if (!ready()) return;
      burst({ dur: 0.035, from: 2600, to: 1500, gain: 0.22, q: 1.2, type: 'highpass' });
      tone({ freq: 330, to: 215, dur: 0.05, type: 'square', gain: 0.08 });
    },
    /** The warning tick as a block at the rim starts to split; it rises with each crack stage. */
    crack(stage = 0) {
      counts.crack += 1;
      if (!ready()) return;
      tone({ freq: 1180 + Math.min(4, stage) * 90, to: 980, dur: 0.045, type: 'square', gain: 0.055 });
    },
    /** A block tumbling past into the void. */
    fall() {
      counts.fall += 1;
      if (!ready()) return;
      burst({ dur: 0.62, from: 820, to: 110, gain: 0.34, q: 0.6, type: 'bandpass' });
      tone({ freq: 240, to: 85, dur: 0.5, type: 'sine', gain: 0.1 });
    },
    /** A crystal comes loose: three bright partials. */
    chime() {
      counts.chime += 1;
      if (!ready()) return;
      [880, 1320, 1760].forEach((freq, i) => {
        tone({ freq, dur: 0.7 - i * 0.1, type: 'triangle', gain: 0.12, delay: i * 0.035 });
      });
    },
    /** The beacon lights: a rising four-note arpeggio and a shimmer on top. */
    win() {
      counts.win += 1;
      if (!ready()) return;
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
        tone({ freq, dur: 0.38, type: 'triangle', gain: 0.22, delay: i * 0.11 });
      });
      [1568, 2093].forEach((freq, i) => {
        tone({ freq, dur: 1.1, type: 'sine', gain: 0.07, delay: 0.44 + i * 0.05 });
      });
    },
    /** Over the edge: a long fall in pitch and a low rumble. */
    lose() {
      counts.lose += 1;
      if (!ready()) return;
      tone({ freq: 250, to: 62, dur: 0.85, type: 'sawtooth', gain: 0.18 });
      burst({ dur: 0.8, from: 500, to: 80, gain: 0.28, q: 0.5, type: 'lowpass' });
    },
    /** M: silence everything, or bring it back. */
    toggleMute() {
      muted = !muted;
      if (master) {
        const start = context.currentTime;
        master.gain.cancelScheduledValues(start);
        master.gain.setTargetAtTime(muted ? 0 : SOUND.master, start, 0.02);
      }
      return muted;
    },
    get muted() {
      return muted;
    },
    get counts() {
      return counts;
    },
    get running() {
      return context !== null;
    },
  };
}
