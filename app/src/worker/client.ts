import type { Ensemble } from '../engine/ensemble.ts';
import { previewWorldDelta, runEnsemble } from '../engine/ensemble.ts';
import type { Scenario, Style } from '../engine/types.ts';
import { CONTENT } from '../content/index.ts';
import type { PreviewResult, WorkerRequest } from './engine.worker.ts';

type Pending = { resolve: (v: unknown) => void; reject: (e: Error) => void };
type WorkerReply = { id: number; ok: boolean; result?: unknown; error?: string };
class WorkerTransportError extends Error {}

let worker: Worker | null = null;
let workerDisabled = false;
let nextId = 1;
const pending = new Map<number, Pending>();

function failAllWorkerRequests(reason: string) {
  const err = new WorkerTransportError(reason);
  for (const [, p] of pending) p.reject(err);
  pending.clear();
  if (worker) {
    try { worker.terminate(); } catch { /* ignore */ }
    worker = null;
  }
}

function getWorker(): Worker | null {
  if (workerDisabled || typeof Worker === 'undefined') return null;
  if (worker) return worker;
  try {
    worker = new Worker(new URL('./engine.worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (ev: MessageEvent<WorkerReply>) => {
      const p = pending.get(ev.data.id);
      if (!p) return;
      pending.delete(ev.data.id);
      if (ev.data.ok) p.resolve(ev.data.result);
      else p.reject(new Error(ev.data.error || 'worker error'));
    };
    worker.onerror = (ev) => {
      workerDisabled = true;
      failAllWorkerRequests(ev.message || 'worker error');
    };
    worker.onmessageerror = () => {
      workerDisabled = true;
      failAllWorkerRequests('worker message error');
    };
    return worker;
  } catch {
    workerDisabled = true;
    return null; // fall back to the main thread
  }
}

type Req = WorkerRequest extends infer R ? (R extends { id: number } ? Omit<R, 'id'> : never) : never;

function call<T>(req: Req): Promise<T> {
  const w = getWorker();
  if (!w) return Promise.reject(new WorkerTransportError('no worker'));
  const id = nextId++;
  return new Promise<T>((resolve, reject) => {
    pending.set(id, { resolve: resolve as (v: unknown) => void, reject });
    try {
      w.postMessage({ ...req, id });
    } catch (err) {
      pending.delete(id);
      reject(new WorkerTransportError(String(err)));
    }
  });
}

export async function ensembleAsync(scn: Scenario, style?: Style): Promise<Ensemble> {
  try {
    return await call<Ensemble>({ type: 'ensemble', scn, style });
  } catch (err) {
    // Only fall back to the main thread for transport/availability errors; surface genuine logic errors.
    if (err instanceof WorkerTransportError) return runEnsemble(scn, CONTENT, style ?? scn.style);
    throw err;
  }
}

// Coalesce rapid preview requests per worldIndex so edits on one world never resolve waiters for another world.
class PreviewSupersededError extends Error {}
interface PreviewJob {
  args: [Scenario, Scenario, number, number];
  resolve: (r: PreviewResult) => void;
  reject: (e: unknown) => void;
}
let previewInFlight = false;
const queuedPreviews = new Map<number, PreviewJob>();

async function runPreviewOne(base: Scenario, edited: Scenario, worldIndex: number, runs: number): Promise<PreviewResult> {
  try {
    return await call<PreviewResult>({ type: 'preview', base, edited, worldIndex, runs });
  } catch (err) {
    if (err instanceof WorkerTransportError) return previewWorldDelta(base, edited, CONTENT, worldIndex, runs);
    throw err;
  }
}

async function pumpPreview() {
  if (previewInFlight || queuedPreviews.size === 0) return;
  previewInFlight = true;
  while (queuedPreviews.size > 0) {
    const first = queuedPreviews.entries().next().value;
    if (!first) break;
    const [key, job] = first;
    queuedPreviews.delete(key);
    try {
      const res = await runPreviewOne(...job.args);
      job.resolve(res);
    } catch (err) {
      job.reject(err);
    }
  }
  previewInFlight = false;
}

export function previewAsync(base: Scenario, edited: Scenario, worldIndex: number, runs = 200): Promise<PreviewResult> {
  return new Promise<PreviewResult>((resolve, reject) => {
    const prev = queuedPreviews.get(worldIndex);
    if (prev) prev.reject(new PreviewSupersededError('superseded'));
    queuedPreviews.set(worldIndex, { args: [base, edited, worldIndex, runs], resolve, reject });
    void pumpPreview();
  });
}
