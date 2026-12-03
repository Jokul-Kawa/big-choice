/// <reference lib="webworker" />
// Runs the Monte Carlo ensemble off the main thread (manual 6, "run in a Web Worker").
import { previewWorldDelta, runEnsemble, type Ensemble } from '../engine/ensemble.ts';
import type { Scenario, Style } from '../engine/types.ts';
import { CONTENT } from '../content/index.ts';

export type WorkerRequest =
  | { id: number; type: 'ensemble'; scn: Scenario; style?: Style }
  | { id: number; type: 'preview'; base: Scenario; edited: Scenario; worldIndex: number; runs: number };

export interface PreviewResult { delta: { wealth: number; time: number; mood: number; security: number } }

function collectBuffers(ens: Ensemble): Transferable[] {
  const out: Transferable[] = [];
  for (const w of ens.worlds) {
    for (const band of [w.bands.lnw, w.bands.cash, w.bands.free, w.bands.mood]) {
      out.push(band.p10.buffer, band.p25.buffer, band.p50.buffer, band.p75.buffer, band.p90.buffer);
    }
  }
  return out;
}

self.onmessage = (ev: MessageEvent<WorkerRequest>) => {
  const msg = ev.data;
  try {
    if (msg.type === 'ensemble') {
      const ens = runEnsemble(msg.scn, CONTENT, msg.style ?? msg.scn.style);
      (self as unknown as Worker).postMessage({ id: msg.id, ok: true, result: ens }, collectBuffers(ens));
    } else {
      const res = previewWorldDelta(msg.base, msg.edited, CONTENT, msg.worldIndex, msg.runs);
      (self as unknown as Worker).postMessage({ id: msg.id, ok: true, result: res });
    }
  } catch (err) {
    (self as unknown as Worker).postMessage({ id: msg.id, ok: false, error: String(err) });
  }
};
