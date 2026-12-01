"use client";

// Tiny synthesized sound effects for the big screen (no audio files to host).
// Browsers only allow audio after a click, so the board starts muted.
let ctx: AudioContext | null = null;

function audio() {
  ctx ??= new AudioContext();
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

function tone(freq: number, start: number, duration: number, gain: number, type: OscillatorType = "sine") {
  const a = audio();
  const osc = a.createOscillator();
  const env = a.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, a.currentTime + start);
  env.gain.setValueAtTime(0.0001, a.currentTime + start);
  env.gain.exponentialRampToValueAtTime(gain, a.currentTime + start + 0.01);
  env.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + start + duration);
  osc.connect(env).connect(a.destination);
  osc.start(a.currentTime + start);
  osc.stop(a.currentTime + start + duration + 0.05);
}

export const sounds = {
  unlock: () => audio(),
  bid: () => {
    tone(880, 0, 0.12, 0.25, "triangle");
    tone(1320, 0.06, 0.12, 0.18, "triangle");
  },
  tick: () => tone(1000, 0, 0.05, 0.12, "square"),
  gavel: () => {
    tone(110, 0, 0.25, 0.9, "triangle");
    tone(90, 0.28, 0.35, 0.9, "triangle");
    sleighBells(0.45);
  },
  // The first line of "Jingle Bells" (public domain, 1857) over sleigh bells.
  carol: () => {
    const E = 659.25, G = 783.99, C = 523.25, D = 587.33;
    const beat = 0.22;
    let t = 0;
    for (const [note, beats] of [[E, 1], [E, 1], [E, 2], [E, 1], [E, 1], [E, 2], [E, 1], [G, 1], [C, 1.5], [D, 0.5], [E, 4]] as const) {
      chime(note, t, beats * beat);
      t += beats * beat;
    }
    sleighBells(0);
    sleighBells(t - 4 * beat);
  },
};

// A bell-like note: a few partials with a quick decay.
function chime(freq: number, start: number, duration: number) {
  tone(freq, start, Math.max(duration, 0.35), 0.28, "sine");
  tone(freq * 2, start, Math.max(duration, 0.3) * 0.8, 0.08, "sine");
  tone(freq * 3.01, start, 0.2, 0.04, "sine");
}

// A shake of sleigh bells: many tiny, high, short jingles.
function sleighBells(start: number) {
  for (let i = 0; i < 9; i++) {
    const at = start + i * 0.055 + (i % 3) * 0.012;
    tone(2637 + (i % 4) * 180, at, 0.16, 0.06, "triangle");
    tone(3951 + (i % 3) * 150, at + 0.01, 0.12, 0.035, "sine");
  }
}
