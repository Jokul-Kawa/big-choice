// Cozy procedural Web Audio sound effects (zero audio files, default OFF, mobile-safe).
// Gentle marimba / coin / kalimba / water plink envelopes that enhance tactile feedback without ever being loud.
import { create } from 'zustand';

export type SfxKind = 'tap' | 'coin' | 'good' | 'bad' | 'water' | 'fanfare';

const KEY = 'bigchoice.sfx.v1';
function loadOn(): boolean {
  try { return globalThis.localStorage?.getItem(KEY) === '1'; } catch { return false; }
}

interface SfxStore {
  on: boolean;
  toggle: () => void;
  setOn: (v: boolean) => void;
}
export const useSfx = create<SfxStore>((set, get) => ({
  on: loadOn(),
  toggle: () => {
    const next = !get().on;
    try { globalThis.localStorage?.setItem(KEY, next ? '1' : '0'); } catch { /* ignore */ }
    set({ on: next });
    if (next) playSfx('good', true);
  },
  setOn: (v) => {
    try { globalThis.localStorage?.setItem(KEY, v ? '1' : '0'); } catch { /* ignore */ }
    set({ on: v });
  },
}));

let ctx: AudioContext | null = null;
function audioCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!ctx) ctx = new Ctor();
  if (ctx.state === 'suspended') void ctx.resume().catch(() => {});
  return ctx;
}

function tone(c: AudioContext, freq: number, delay: number, dur: number, vol: number, type: OscillatorType = 'sine', endFreq?: number) {
  const t0 = c.currentTime + delay;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (endFreq !== undefined) osc.frequency.exponentialRampToValueAtTime(endFreq, t0 + dur);
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.linearRampToValueAtTime(vol, t0 + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain);
  gain.connect(c.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

/** Plays a gentle procedural sound when SFX is enabled (or forced on toggle preview). */
export function playSfx(kind: SfxKind, force = false): void {
  if (!force && !useSfx.getState().on) return;
  const c = audioCtx();
  if (!c) return;
  try {
    switch (kind) {
      case 'tap':
        tone(c, 520, 0, 0.07, 0.09, 'triangle', 440);
        break;
      case 'coin':
        tone(c, 1318.5, 0, 0.14, 0.08, 'sine');
        tone(c, 1760, 0.06, 0.22, 0.09, 'sine');
        break;
      case 'good':
        tone(c, 523.25, 0, 0.14, 0.09, 'triangle');
        tone(c, 659.25, 0.07, 0.16, 0.09, 'triangle');
        tone(c, 783.99, 0.14, 0.24, 0.1, 'sine');
        break;
      case 'bad':
        tone(c, 311.1, 0, 0.16, 0.08, 'triangle', 277.2);
        tone(c, 233.1, 0.12, 0.24, 0.07, 'sine', 207.6);
        break;
      case 'water':
        tone(c, 420, 0, 0.09, 0.08, 'sine', 760);
        tone(c, 580, 0.06, 0.11, 0.06, 'sine', 980);
        break;
      case 'fanfare':
        tone(c, 523.25, 0, 0.22, 0.08, 'triangle');
        tone(c, 659.25, 0.08, 0.24, 0.08, 'triangle');
        tone(c, 783.99, 0.16, 0.26, 0.09, 'triangle');
        tone(c, 1046.5, 0.24, 0.42, 0.1, 'sine');
        break;
    }
  } catch { /* ignore Web Audio edge errors */ }
}
