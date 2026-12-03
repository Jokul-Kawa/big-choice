// Highlight settings (saved on this device, like the AI settings) and the one-canvas-at-a-time lock.
import { create } from 'zustand';

const KEY = 'highlights.v1';

export interface HighlightSettings {
  /** 高光动画 on/off (default on). */
  on: boolean;
  /** Show a still frame with its caption instead of the animation (also forced by prefers-reduced-motion). */
  still: boolean;
}
const DEFAULTS: HighlightSettings = { on: true, still: false };

function load(): HighlightSettings {
  try {
    const raw = globalThis.localStorage?.getItem(KEY);
    if (!raw) return DEFAULTS;
    const v = JSON.parse(raw) as Partial<HighlightSettings>;
    return { on: v.on !== false, still: v.still === true };
  } catch { return DEFAULTS; }
}

interface SettingsStore extends HighlightSettings { set: (p: Partial<HighlightSettings>) => void }
export const useHighlightSettings = create<SettingsStore>((set, get) => ({
  ...load(),
  set: (p) => {
    const next = { on: get().on, still: get().still, ...p };
    try { globalThis.localStorage?.setItem(KEY, JSON.stringify(next)); } catch { /* private mode: lasts for this visit */ }
    set(next);
  },
}));

/** Only one highlight WebGL canvas across worlds: worlds ask in turn; the first in line plays. A world in the line
 * (playing or waiting) keeps its clock still. */
interface LockStore {
  line: number[];
  request: (wi: number) => void;
  release: (wi: number) => void;
}
export const useHighlightLock = create<LockStore>((set, get) => ({
  line: [],
  request: (wi) => { if (!get().line.includes(wi)) set({ line: [...get().line, wi] }); },
  release: (wi) => { if (get().line.includes(wi)) set({ line: get().line.filter((x) => x !== wi) }); },
}));
/** World `wi` has highlights playing or waiting: its clock must not step. */
export const highlightHolds = (wi: number): boolean => useHighlightLock.getState().line.includes(wi);
