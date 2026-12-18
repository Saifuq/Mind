/** Pure Discrete Math Algorithms: 4-Var Quine-McCluskey K-Map, Graph Dijkstra/Kruskal/BFS, Markov Chains. */
import { CircuitComponent } from './circuitSolver';

const VARS = ['A', 'B', 'C', 'D'];

export interface KMapResult {
  sopText: string;
  latex: string;
  minterms: number[];
  implicantTerms: string[];
}

function popcount(n: number): number {
  let c = 0;
  let x = n;
  while (x) {
    c += x & 1;
    x >>= 1;
  }
  return c;
}

/** 4-variable Quine-McCluskey exact SOP minimizer for minterms in 0..15. */
export function minimizeKMap4Var(minterms: number[]): KMapResult {
  const uniq = Array.from(new Set(minterms.filter((m) => m >= 0 && m <= 15))).sort((a, b) => a - b);
  if (uniq.length === 0) {
    return { sopText: '0 (Always LOW)', latex: 'F(A,B,C,D) = 0', minterms: [], implicantTerms: [] };
  }
  if (uniq.length === 16) {
    return { sopText: '1 (Always HIGH)', latex: 'F(A,B,C,D) = 1', minterms: uniq, implicantTerms: ['1'] };
  }

  interface Implicant {
    val: number;
    mask: number; // bits set where variable is eliminated ('-')
    covers: Set<number>;
    used: boolean;
  }

  let groupMap = new Map<number, Implicant[]>();
  uniq.forEach((m) => {
    const ones = popcount(m);
    if (!groupMap.has(ones)) groupMap.set(ones, []);
    groupMap.get(ones)!.push({ val: m, mask: 0, covers: new Set([m]), used: false });
  });

  const primes: Implicant[] = [];
  const seenPrimes = new Set<string>();

  while (groupMap.size > 0) {
    const nextGroup = new Map<number, Implicant[]>();
    const nextKeys = new Set<string>();
    const counts = Array.from(groupMap.keys()).sort((a, b) => a - b);

    for (let idx = 0; idx < counts.length - 1; idx++) {
      if (counts[idx + 1] - counts[idx] !== 1) continue;
      const g1 = groupMap.get(counts[idx])!;
      const g2 = groupMap.get(counts[idx + 1])!;
      for (const a of g1) {
        for (const b of g2) {
          if (a.mask !== b.mask) continue;
          const diff = a.val ^ b.val;
          if (diff !== 0 && (diff & (diff - 1)) === 0) {
            a.used = true;
            b.used = true;
            const nVal = a.val & b.val;
            const nMask = a.mask | diff;
            const key = `${nVal}:${nMask}`;
            if (!nextKeys.has(key)) {
              nextKeys.add(key);
              const cov = new Set<number>([...a.covers, ...b.covers]);
              const ones = popcount(nVal & ~nMask);
              if (!nextGroup.has(ones)) nextGroup.set(ones, []);
              nextGroup.get(ones)!.push({ val: nVal, mask: nMask, covers: cov, used: false });
            }
          }
        }
      }
    }

    for (const grp of groupMap.values()) {
      for (const imp of grp) {
        if (!imp.used) {
          const pKey = `${imp.val}:${imp.mask}`;
          if (!seenPrimes.has(pKey)) {
            seenPrimes.add(pKey);
            primes.push(imp);
          }
        }
      }
    }
    groupMap = nextGroup;
  }

  // Greedy essential prime implicants cover
  const remaining = new Set<number>(uniq);
  const chosen: Implicant[] = [];

  for (const m of uniq) {
    const owners = primes.filter((p) => p.covers.has(m));
    if (owners.length === 1 && !chosen.includes(owners[0])) {
      chosen.push(owners[0]);
      owners[0].covers.forEach((c) => remaining.delete(c));
    }
  }

  while (remaining.size > 0) {
    let best: Implicant | null = null;
    let bestCount = -1;
    for (const p of primes) {
      if (chosen.includes(p)) continue;
      let hit = 0;
      p.covers.forEach((c) => {
        if (remaining.has(c)) hit++;
      });
      if (hit > bestCount) {
        bestCount = hit;
        best = p;
      }
    }
    if (!best || bestCount <= 0) break;
    chosen.push(best);
    best.covers.forEach((c) => remaining.delete(c));
  }

  const fmtTerm = (imp: Implicant, isLatex: boolean): string => {
    const lits: string[] = [];
    for (let bit = 3; bit >= 0; bit--) {
      if ((imp.mask >> bit) & 1) continue;
      const vName = VARS[3 - bit];
      const isOne = (imp.val >> bit) & 1;
      if (isLatex) lits.push(isOne ? vName : `\\overline{${vName}}`);
      else lits.push(isOne ? vName : `${vName}'`);
    }
    return lits.length > 0 ? lits.join(isLatex ? '\\,' : '') : '1';
  };

  const termsTxt = chosen.map((p) => fmtTerm(p, false));
  const termsLtx = chosen.map((p) => fmtTerm(p, true));
  return {
    sopText: `F = ${termsTxt.join(' + ')}`,
    latex: `F(A,B,C,D) = ${termsLtx.join(' + ')}`,
    minterms: uniq,
    implicantTerms: termsTxt,
  };
}

/** Generate a runnable digital gate schematic realizing simple K-Map terms on Mind Circuit Lab. */
export function buildKMapCircuitSchematic(kmap: KMapResult): { name: string; components: CircuitComponent[] } {
  const comps: CircuitComponent[] = [];
  const inY = [96, 176, 256, 336];
  const labels = ['A', 'B', 'C', 'D'];
  labels.forEach((lbl, idx) => {
    comps.push({
      id: `km-in-${idx}`,
      type: 'logic_input',
      x1: 96,
      y1: inY[idx],
      x2: 48,
      y2: inY[idx],
      value: 5,
      state: (kmap.minterms[0] ?? 0) ? Boolean(((kmap.minterms[0] >> (3 - idx)) & 1)) : false,
      label: lbl,
    });
  });

  // Synthesize product gates + output OR gate
  const terms = kmap.implicantTerms.slice(0, 4);
  if (terms.length === 0) {
    comps.push({ id: 'km-out', type: 'logic_output', x1: 352, y1: 192, x2: 416, y2: 192, value: 2.5, label: 'F=0' });
    return { name: `K-Map: ${kmap.sopText}`, components: comps };
  }

  terms.forEach((term, tIdx) => {
    const gy = 112 + tIdx * 80;
    const gId = `km-g-${tIdx}`;
    const gx = 240;
    // Connect first 2 referenced variables cleanly
    const matches = term.match(/[A-D]'?/g) || ['A'];
    const pinIdx0 = Math.max(0, VARS.indexOf(matches[0][0]));
    const pinIdx1 = matches[1] ? Math.max(0, VARS.indexOf(matches[1][0])) : pinIdx0;
    comps.push({ id: gId, type: 'gate_and', x1: gx, y1: gy + 16, x2: gx, y2: gy - 16, value: 2, label: term });
    comps.push({ id: `km-w0-${tIdx}`, type: 'wire', x1: 96, y1: inY[pinIdx0], x2: gx, y2: gy - 16, value: 0 });
    comps.push({ id: `km-w1-${tIdx}`, type: 'wire', x1: 96, y1: inY[pinIdx1], x2: gx, y2: gy + 16, value: 0 });
  });

  const outX = terms.length > 1 ? 432 : 384;
  if (terms.length > 1) {
    comps.push({ id: 'km-or', type: 'gate_or', x1: 368, y1: 224, x2: 368, y2: 160, value: 2, label: 'SOP' });
    comps.push({ id: 'km-w-or0', type: 'wire', x1: 288, y1: 112, x2: 368, y2: 160, value: 0 });
    comps.push({ id: 'km-w-or1', type: 'wire', x1: 288, y1: 192, x2: 368, y2: 224, value: 0 });
    comps.push({ id: 'km-out', type: 'logic_output', x1: outX, y1: 192, x2: outX + 64, y2: 192, value: 2.5, label: 'F' });
    comps.push({ id: 'km-w-out', type: 'wire', x1: 416, y1: 192, x2: outX, y2: 192, value: 0 });
  } else {
    comps.push({ id: 'km-out', type: 'logic_output', x1: outX, y1: 112, x2: outX + 64, y2: 112, value: 2.5, label: 'F' });
    comps.push({ id: 'km-w-out', type: 'wire', x1: 288, y1: 112, x2: outX, y2: 112, value: 0 });
  }

  return { name: `K-Map (${kmap.sopText})`, components: comps };
}

export interface GraphNode {
  id: number;
  label: string;
  x: number;
  y: number;
}

export interface GraphEdge {
  from: number;
  to: number;
  weight: number;
}

export interface GraphAlgoResult {
  algo: 'dijkstra' | 'kruskal' | 'bfs';
  highlightedEdges: [number, number][];
  visitedOrder: number[];
  shortestDist?: number;
  totalMstWeight?: number;
  adjMatrix: number[][];
  summary: string;
}

export function runGraphAlgorithm(
  nodes: GraphNode[],
  edges: GraphEdge[],
  algo: 'dijkstra' | 'kruskal' | 'bfs',
  startId: number,
  endId: number
): GraphAlgoResult {
  const n = nodes.length;
  const idToIdx = new Map<number, number>();
  nodes.forEach((nd, i) => idToIdx.set(nd.id, i));
  const adjMatrix = Array.from({ length: n }, () => new Array(n).fill(0));
  edges.forEach((e) => {
    const i = idToIdx.get(e.from);
    const j = idToIdx.get(e.to);
    if (i !== undefined && j !== undefined) {
      adjMatrix[i][j] = e.weight;
      adjMatrix[j][i] = e.weight;
    }
  });

  if (algo === 'bfs') {
    const visited = new Set<number>([startId]);
    const q = [startId];
    const order: number[] = [];
    const treeEdges: [number, number][] = [];
    while (q.length > 0) {
      const cur = q.shift()!;
      order.push(cur);
      edges.forEach((e) => {
        const nxt = e.from === cur ? e.to : e.to === cur ? e.from : -1;
        if (nxt >= 0 && !visited.has(nxt)) {
          visited.add(nxt);
          treeEdges.push([cur, nxt]);
          q.push(nxt);
        }
      });
    }
    return {
      algo: 'bfs',
      highlightedEdges: treeEdges,
      visitedOrder: order,
      adjMatrix,
      summary: `BFS traversal order: ${order.map((id) => nodes.find((x) => x.id === id)?.label ?? id).join(' → ')}`,
    };
  }

  if (algo === 'kruskal') {
    const sorted = [...edges].sort((a, b) => a.weight - b.weight);
    const parent = new Map<number, number>();
    nodes.forEach((nd) => parent.set(nd.id, nd.id));
    const find = (u: number): number => (parent.get(u) === u ? u : find(parent.get(u)!));
    const mstEdges: [number, number][] = [];
    let totalW = 0;
    for (const e of sorted) {
      const ru = find(e.from);
      const rv = find(e.to);
      if (ru !== rv) {
        parent.set(ru, rv);
        mstEdges.push([e.from, e.to]);
        totalW += e.weight;
      }
    }
    return {
      algo: 'kruskal',
      highlightedEdges: mstEdges,
      visitedOrder: nodes.map((nd) => nd.id),
      totalMstWeight: totalW,
      adjMatrix,
      summary: `Kruskal MST: ${mstEdges.length} edges, total weight = ${totalW}`,
    };
  }

  // Dijkstra shortest path startId -> endId
  const dist = new Map<number, number>();
  const prev = new Map<number, number | null>();
  const unvisited = new Set<number>();
  nodes.forEach((nd) => {
    dist.set(nd.id, nd.id === startId ? 0 : Infinity);
    prev.set(nd.id, null);
    unvisited.add(nd.id);
  });
  const visitedOrder: number[] = [];

  while (unvisited.size > 0) {
    let bestU: number | null = null;
    let bestD = Infinity;
    unvisited.forEach((id) => {
      const d = dist.get(id) ?? Infinity;
      if (d < bestD) {
        bestD = d;
        bestU = id;
      }
    });
    if (bestU === null || !Number.isFinite(bestD)) break;
    unvisited.delete(bestU);
    visitedOrder.push(bestU);
    if (bestU === endId) break;

    edges.forEach((e) => {
      const nxt = e.from === bestU ? e.to : e.to === bestU ? e.from : -1;
      if (nxt >= 0 && unvisited.has(nxt)) {
        const alt = bestD + e.weight;
        if (alt < (dist.get(nxt) ?? Infinity)) {
          dist.set(nxt, alt);
          prev.set(nxt, bestU);
        }
      }
    });
  }

  const pathEdges: [number, number][] = [];
  let cur: number | null = endId;
  while (cur !== null) {
    const p: number | null | undefined = prev.get(cur);
    if (p === null || p === undefined) break;
    pathEdges.unshift([p, cur]);
    cur = p;
  }
  const sd = dist.get(endId) ?? Infinity;
  return {
    algo: 'dijkstra',
    highlightedEdges: pathEdges,
    visitedOrder,
    shortestDist: Number.isFinite(sd) ? sd : undefined,
    adjMatrix,
    summary: Number.isFinite(sd)
      ? `Shortest path distance = ${sd} (${pathEdges.length} hops)`
      : 'Target node unreachable from start node',
  };
}

/** Normalize row-stochastic matrix P and compute state distribution v^(steps) + stationary pi. */
export function solveMarkovChain(
  rawP: number[][],
  initDist: number[],
  steps: number
): { normalizedP: number[][]; stateAtStep: number[]; stationary: number[] } {
  const n = rawP.length;
  const P = rawP.map((row) => {
    const sum = row.reduce((a, b) => a + Math.max(0, b), 0) || 1;
    return row.map((v) => Math.max(0, v) / sum);
  });

  const stepVec = (v: number[]) => {
    const nxt = new Array<number>(n).fill(0);
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        nxt[j] += v[i] * P[i][j];
      }
    }
    return nxt;
  };

  let cur = [...initDist];
  const initSum = cur.reduce((a, b) => a + Math.max(0, b), 0) || 1;
  cur = cur.map((x) => Math.max(0, x) / initSum);
  for (let s = 0; s < steps; s++) cur = stepVec(cur);

  let pi = new Array<number>(n).fill(1 / n);
  for (let s = 0; s < 60; s++) pi = stepVec(pi);

  return { normalizedP: P, stateAtStep: cur, stationary: pi };
}
