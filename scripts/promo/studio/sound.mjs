// The sounds of the terminal films, made from their events: no samples, the same for the same events.

/** What the music plays where the lines join, and where the command answers (Hz). */
const JOIN_CHORD = [103.83, 207.65, 311.13, 493.88, 622.25];
const RIGHT_CHORD = [739.99, 1108.73, 1479.98];

/** The film's sounds as a mono 48 kHz WAV, each made from its event alone. */
export const sounds = (events, duration) => {
  const RATE = 48_000;
  const mix = new Float64Array(Math.ceil(duration * RATE));
  let seed = 7;
  const noise = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 1073741824 - 1;
  const add = (t, len, sample) => {
    const from = Math.round(t * RATE);
    for (let i = 0; i < len * RATE && from + i < mix.length; i++) if (from + i >= 0) mix[from + i] += sample(i / RATE);
  };
  const sine = (f, s) => Math.sin(2 * Math.PI * f * s);
  /** A tone falling from one pitch to another; the phase is the integral of the pitch. */
  const fall = (from, to, rate) => s =>
    Math.sin(2 * Math.PI * (to * s + ((from - to) / rate) * (1 - Math.exp(-rate * s))));
  const low = factor => {
    let y = 0;
    return v => (y += (v - y) * factor);
  };
  const boom = (t, gain, len = 0.9) => {
    const tone = fall(150, 42, 16);
    add(t, len, s => tone(s) * Math.exp(-s * (4.5 / len)) * gain * Math.min(1, s * 900));
  };
  const chord = (t, notes, gain, decay) => {
    for (const [i, f] of notes.entries())
      add(
        t + i * 0.012,
        2.2,
        s => (sine(f, s) + 0.35 * sine(2 * f, s)) * Math.min(1, s * 300) * Math.exp(-s * decay) * gain,
      );
  };
  const MAKE = {
    key: t => {
      add(t, 0.05, s => (noise() * 0.6 + sine(210, s)) * Math.exp(-s * 105) * 0.5);
      add(t + 0.085, 0.03, s => noise() * Math.exp(-s * 260) * 0.14);
    },
    click: t => add(t, 0.03, s => (noise() * 0.6 + sine(1500, s) * 0.4) * Math.exp(-s * 220) * 0.42),
    tap: t => add(t, 0.04, s => (noise() * 0.5 + sine(260, s)) * Math.exp(-s * 130) * 0.26),
    // Something comes off the screen: a soft breath under a rising tone.
    lift: t => {
      const soft = low(0.12);
      add(t, 0.5, s => soft(noise()) * Math.sin(Math.PI * Math.min(1, s / 0.5)) * 0.5);
      add(
        t,
        0.45,
        s => Math.sin(2 * Math.PI * (280 * s + 500 * s * s)) * Math.exp(-s * 7) * Math.min(1, s * 80) * 0.22,
      );
    },
    alarm: t => {
      for (const d of [0, 0.6, 1.2])
        add(
          t + d,
          0.5,
          s => (sine(110, s) + 0.5 * sine(116.5, s)) * Math.min(1, s * 60) * Math.exp(-s * 7) * (0.2 + d * 0.06),
        );
    },
    hit: t => {
      boom(t, 0.85);
      const soft = low(0.35);
      add(t, 0.35, s => soft(noise()) * Math.exp(-s * 16) * 0.7);
    },
    wrong: t => {
      boom(t, 0.36, 0.35);
      add(t, 0.2, s => (Math.sign(sine(98, s)) * 0.25 + sine(103.8, s)) * Math.exp(-s * 19) * 0.22);
    },
    whoosh: t => {
      const soft = low(0.16);
      add(t, 0.34, s => soft(noise()) * Math.sin(Math.PI * Math.min(1, s / 0.34)) ** 2 * 0.62);
    },
    storm: t => {
      let y = 0;
      add(t, 1.95, s => {
        y += (noise() - y) * (0.03 + 0.25 * (s / 1.95) ** 2);
        return y * (s / 1.95) ** 1.4 * 1.15 * Math.min(1, (1.95 - s) * 60);
      });
    },
    press: t => {
      const tone = fall(620, 70, 7);
      add(t, 0.5, s => tone(s) * Math.sin(Math.PI * Math.min(1, s / 0.5)) * 0.2);
      boom(t + 0.34, 0.5, 0.6);
    },
    pop: t => {
      const tone = fall(900, 260, 30);
      add(t, 0.12, s => tone(s) * Math.exp(-s * 38) * 0.5);
      add(t, 0.3, s => noise() * Math.exp(-s * 24) * 0.2);
    },
    rise: t => {
      let y = 0;
      add(t, 0.42, s => {
        y += (noise() - y) * (0.05 + 0.5 * (s / 0.42) ** 2);
        return y * (s / 0.42) ** 2 * 0.7;
      });
    },
    join: t => {
      boom(t, 0.95, 1.2);
      add(t, 0.02, s => noise() * Math.exp(-s * 300) * 0.6);
      chord(t, JOIN_CHORD, 0.085, 2.6);
    },
    // A flame catching and burning on: breath under a swell, crackle over it.
    fire: (t, len) => {
      const [soft, deep] = [low(0.09), low(0.02)];
      let snap = 0;
      add(t, len, s => {
        const body = (soft(noise()) * 0.5 + deep(noise()) * 1.6) * Math.min(1, s * 7) * (0.35 + Math.exp(-s * 3.2));
        if (noise() > 0.9993) snap = 0.16 + 0.12 * noise();
        snap *= 0.985;
        return (body + noise() * snap) * Math.min(1, (len - s) * 5) * 0.75;
      });
    },
    right: t => chord(t, RIGHT_CHORD, 0.07, 5),
  };
  for (const { t, kind, len } of events) MAKE[kind](t, len);
  const wav = Buffer.alloc(44 + mix.length * 2);
  wav.write('RIFF', 0);
  wav.writeUInt32LE(36 + mix.length * 2, 4);
  wav.write('WAVEfmt ', 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(RATE, 24);
  wav.writeUInt32LE(RATE * 2, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write('data', 36);
  wav.writeUInt32LE(mix.length * 2, 40);
  // A soft knee instead of clipping where a hit meets another.
  mix.forEach((v, i) => wav.writeInt16LE(Math.round(Math.tanh(v) * 32_000), 44 + i * 2));
  return wav;
};
