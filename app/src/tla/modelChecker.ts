// Exhaustive BFS + Tarjan-SCC TLA+ Model Checker (TLC-equivalent for finite state models).
// Explores every reachable state from Init under Next, checks TypeOK & Safety invariants on every state
// (reporting shortest counterexample traces), and checks [](P => <>Q) liveness via accepting SCC search.

export interface Transition<S> {
  action: string;
  next: S;
  /** Optional weak-fairness action tag; an SCC cannot ignore an enabled fair action forever. */
  fair?: boolean;
}

export interface Invariant<S> {
  name: string;
  check: (s: S) => boolean;
}

export interface LivenessProp<S> {
  name: string;
  /** Checks [](trigger(s) => <>goal(s)) under weak fairness of transitions marked `fair: true`. */
  trigger: (s: S) => boolean;
  goal: (s: S) => boolean;
}

export interface TlaModel<S> {
  name: string;
  init: () => S[];
  next: (s: S) => Transition<S>[];
  encode: (s: S) => string;
  invariants: Invariant<S>[];
  liveness?: LivenessProp<S>[];
  maxStates?: number;
}

export interface TraceStep<S> {
  action: string;
  state: S;
}

export interface Violation<S> {
  kind: 'invariant' | 'liveness';
  name: string;
  trace: TraceStep<S>[];
}

export interface ModelCheckReport<S> {
  model: string;
  statesExplored: number;
  transitionsExplored: number;
  truncated: boolean;
  violations: Violation<S>[];
}

/**
 * Exhaustively explores the full reachable state graph of a finite TLA+ specification.
 * Records the shortest counterexample trace for each distinct violated invariant, plus any
 * fair liveness counterexample (terminal or cyclic SCC violating [](P => <>Q)).
 */
export function checkTlaModel<S>(model: TlaModel<S>): ModelCheckReport<S> {
  const maxStates = model.maxStates ?? 250_000;
  const states: S[] = [];
  const keyToId = new Map<string, number>();
  const parent: Array<{ prev: number; action: string }> = [];
  const adj: Array<Array<{ to: number; action: string; fair: boolean }>> = [];
  const queue: number[] = [];

  const violatedInvs = new Set<string>();
  const violations: Violation<S>[] = [];

  const reconstructTrace = (id: number): TraceStep<S>[] => {
    const out: TraceStep<S>[] = [];
    let cur = id;
    while (cur >= 0) {
      out.push({ action: parent[cur].action, state: states[cur] });
      cur = parent[cur].prev;
    }
    return out.reverse();
  };

  const checkStateInvariants = (id: number) => {
    const s = states[id];
    for (const inv of model.invariants) {
      if (violatedInvs.has(inv.name)) continue;
      if (!inv.check(s)) {
        violatedInvs.add(inv.name);
        violations.push({ kind: 'invariant', name: inv.name, trace: reconstructTrace(id) });
      }
    }
  };

  for (const s0 of model.init()) {
    const k = model.encode(s0);
    if (keyToId.has(k)) continue;
    const id = states.length;
    keyToId.set(k, id);
    states.push(s0);
    parent.push({ prev: -1, action: 'Init' });
    adj.push([]);
    queue.push(id);
    checkStateInvariants(id);
  }

  let head = 0;
  let transitionsExplored = 0;
  let truncated = false;

  while (head < queue.length) {
    const u = queue[head++];
    const outs = model.next(states[u]);
    for (const tr of outs) {
      transitionsExplored++;
      const k = model.encode(tr.next);
      let v = keyToId.get(k);
      if (v === undefined) {
        if (states.length >= maxStates) {
          truncated = true;
          continue;
        }
        v = states.length;
        keyToId.set(k, v);
        states.push(tr.next);
        parent.push({ prev: u, action: tr.action });
        adj.push([]);
        queue.push(v);
        checkStateInvariants(v);
      }
      adj[u].push({ to: v, action: tr.action, fair: !!tr.fair });
    }
  }

  // Liveness verification: for each [](trigger => <>goal), search subgraph of ~goal states
  // for a reachable bottom/cyclic SCC that contains no enabled fair edge leaving the SCC.
  if (model.liveness?.length && !truncated) {
    for (const prop of model.liveness) {
      const n = states.length;
      const inBad = new Uint8Array(n);
      for (let i = 0; i < n; i++) inBad[i] = prop.goal(states[i]) ? 0 : 1;

      // Iterative Tarjan SCC on subgraph of inBad nodes
      const index = new Int32Array(n).fill(-1);
      const low = new Int32Array(n);
      const onStack = new Uint8Array(n);
      const stack: number[] = [];
      let nextIdx = 0;
      const sccs: number[][] = [];

      const tarjan = (start: number) => {
        const callStack: Array<{ u: number; ei: number }> = [{ u: start, ei: 0 }];
        index[start] = low[start] = nextIdx++;
        stack.push(start);
        onStack[start] = 1;

        while (callStack.length) {
          const frame = callStack[callStack.length - 1];
          const u = frame.u;
          const edges = adj[u];
          if (frame.ei < edges.length) {
            const v = edges[frame.ei++].to;
            if (!inBad[v]) continue;
            if (index[v] === -1) {
              index[v] = low[v] = nextIdx++;
              stack.push(v);
              onStack[v] = 1;
              callStack.push({ u: v, ei: 0 });
            } else if (onStack[v]) {
              if (index[v] < low[u]) low[u] = index[v];
            }
          } else {
            if (low[u] === index[u]) {
              const comp: number[] = [];
              while (true) {
                const w = stack.pop()!;
                onStack[w] = 0;
                comp.push(w);
                if (w === u) break;
              }
              sccs.push(comp);
            }
            callStack.pop();
            if (callStack.length) {
              const p = callStack[callStack.length - 1].u;
              if (low[u] < low[p]) low[p] = low[u];
            }
          }
        }
      };

      for (let i = 0; i < n; i++) {
        if (inBad[i] && index[i] === -1) tarjan(i);
      }

      for (const comp of sccs) {
        const compSet = new Set(comp);
        const hasTrigger = comp.some((u) => prop.trigger(states[u]));
        if (!hasTrigger) continue;

        // A state-set can stay forever inside comp under WF iff:
        // (a) comp is a cycle OR a terminal node (stuttering allowed by [][Next]_vars), AND
        // (b) NO fair action is continuously enabled throughout comp while always leaving comp.
        const hasInternalEdge = comp.some((u) => adj[u].some((e) => compSet.has(e.to)));
        const isTerminal = comp.length === 1 && adj[comp[0]].length === 0;
        if (!hasInternalEdge && !isTerminal) continue;

        // Weak fairness check: if every node in comp has a fair action leaving comp, WF forbids staying forever.
        const fairActions = new Set<string>();
        for (const u of comp) for (const e of adj[u]) if (e.fair && !compSet.has(e.to)) fairActions.add(e.action);
        let blockedByWf = false;
        for (const act of fairActions) {
          const alwaysEnabledOutside = comp.every((u) => adj[u].some((e) => e.action === act && !compSet.has(e.to)));
          if (alwaysEnabledOutside) { blockedByWf = true; break; }
        }
        if (!blockedByWf) {
          const witness = comp.find((u) => prop.trigger(states[u]))!;
          violations.push({ kind: 'liveness', name: prop.name, trace: reconstructTrace(witness) });
          break;
        }
      }
    }
  }

  return { model: model.name, statesExplored: states.length, transitionsExplored, truncated, violations };
}
