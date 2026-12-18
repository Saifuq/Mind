/**
 * Convex Optimization, Linear Programming (Simplex Tableau + Dual Shadow Prices),
 * Markowitz Mean-Variance Frontier, and Edmonds-Karp Max-Flow / Min-Cut
 */

export interface LpConstraint {
  a: number;
  b: number;
  rhs: number;
  label: string;
}

export interface SimplexStep {
  iter: number;
  x: number;
  y: number;
  z: number;
  note: string;
}

export interface SimplexResult {
  polyVertices: { x: number; y: number }[];
  steps: SimplexStep[];
  optX: number;
  optY: number;
  optZ: number;
  shadowPrices: number[];
  unbounded: boolean;
}

export function solve2dSimplexLp(c1: number, c2: number, constraints: LpConstraint[]): SimplexResult {
  // 1. Compute feasible convex polygon vertices from half-planes a*x + b*y <= rhs, x >= 0, y >= 0
  const lines: { a: number; b: number; rhs: number }[] = [
    ...constraints.map((c) => ({ a: c.a, b: c.b, rhs: c.rhs })),
    { a: -1, b: 0, rhs: 0 }, // x >= 0
    { a: 0, b: -1, rhs: 0 }, // y >= 0
  ];
  const rawPts: { x: number; y: number }[] = [];
  for (let i = 0; i < lines.length; i++) {
    for (let j = i + 1; j < lines.length; j++) {
      const det = lines[i].a * lines[j].b - lines[j].a * lines[i].b;
      if (Math.abs(det) < 1e-9) continue;
      const x = (lines[i].rhs * lines[j].b - lines[j].rhs * lines[i].b) / det;
      const y = (lines[i].a * lines[j].rhs - lines[j].a * lines[i].rhs) / det;
      if (lines.every((ln) => ln.a * x + ln.b * y <= ln.rhs + 1e-6)) {
        if (!rawPts.some((p) => Math.hypot(p.x - x, p.y - y) < 1e-4)) {
          rawPts.push({ x: Math.max(0, x), y: Math.max(0, y) });
        }
      }
    }
  }

  let polyVertices = rawPts;
  if (rawPts.length >= 3) {
    const cx = rawPts.reduce((s, p) => s + p.x, 0) / rawPts.length;
    const cy = rawPts.reduce((s, p) => s + p.y, 0) / rawPts.length;
    polyVertices = [...rawPts].sort((p, q) => Math.atan2(p.y - cy, p.x - cx) - Math.atan2(q.y - cy, q.x - cx));
  }

  // 2. Full Standard Simplex Tableau with slack variables s_0..s_{m-1}
  const m = constraints.length;
  const cols = 2 + m + 1;
  const tab: number[][] = constraints.map((c, i) => {
    const row = new Array(cols).fill(0);
    row[0] = c.a;
    row[1] = c.b;
    row[2 + i] = 1;
    row[cols - 1] = Math.max(0, c.rhs);
    return row;
  });
  const zRow = new Array(cols).fill(0);
  zRow[0] = -c1;
  zRow[1] = -c2;
  tab.push(zRow);
  const basis = constraints.map((_, i) => 2 + i);

  const readXY = (): { x: number; y: number } => {
    const vals = [0, 0];
    for (let r = 0; r < m; r++) {
      if (basis[r] === 0 || basis[r] === 1) {
        vals[basis[r]] = tab[r][cols - 1];
      }
    }
    return { x: Number(vals[0].toFixed(3)), y: Number(vals[1].toFixed(3)) };
  };

  const steps: SimplexStep[] = [{ iter: 0, x: 0, y: 0, z: 0, note: 'Origin BFS (Slacks basic)' }];
  let unbounded = false;

  for (let it = 1; it <= 12; it++) {
    // Most negative reduced cost in zRow (excluding RHS)
    let enter = -1;
    let minRC = -1e-7;
    for (let j = 0; j < cols - 1; j++) {
      if (tab[m][j] < minRC) {
        minRC = tab[m][j];
        enter = j;
      }
    }
    if (enter === -1) break; // Optimal!

    let leave = -1;
    let minRatio = Infinity;
    for (let r = 0; r < m; r++) {
      const a = tab[r][enter];
      if (a > 1e-8) {
        const ratio = tab[r][cols - 1] / a;
        if (ratio < minRatio - 1e-9) {
          minRatio = ratio;
          leave = r;
        }
      }
    }
    if (leave === -1) {
      unbounded = true;
      break;
    }

    const piv = tab[leave][enter];
    for (let j = 0; j < cols; j++) tab[leave][j] /= piv;
    for (let r = 0; r <= m; r++) {
      if (r === leave) continue;
      const factor = tab[r][enter];
      if (Math.abs(factor) < 1e-12) continue;
      for (let j = 0; j < cols; j++) tab[r][j] -= factor * tab[leave][j];
    }
    basis[leave] = enter;
    const pt = readXY();
    const varName = enter === 0 ? 'x' : enter === 1 ? 'y' : `s${enter - 1}`;
    steps.push({
      iter: it,
      x: pt.x,
      y: pt.y,
      z: Number(tab[m][cols - 1].toFixed(3)),
      note: `Enter ${varName} -> (${pt.x}, ${pt.y})`,
    });
  }

  const last = steps[steps.length - 1];
  const shadowPrices = Array.from({ length: m }, (_, i) => Number(Math.max(0, tab[m][2 + i]).toFixed(4)));

  return {
    polyVertices,
    steps,
    optX: last.x,
    optY: last.y,
    optZ: last.z,
    shadowPrices,
    unbounded,
  };
}

function solveLinearSys(A: number[][], b: number[]): number[] {
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i]]);
  for (let i = 0; i < n; i++) {
    let piv = i;
    for (let r = i + 1; r < n; r++) {
      if (Math.abs(M[r][i]) > Math.abs(M[piv][i])) piv = r;
    }
    [M[i], M[piv]] = [M[piv], M[i]];
    const d = Math.abs(M[i][i]) < 1e-12 ? 1e-12 : M[i][i];
    for (let j = i; j <= n; j++) M[i][j] /= d;
    for (let r = 0; r < n; r++) {
      if (r === i) continue;
      const f = M[r][i];
      for (let j = i; j <= n; j++) M[r][j] -= f * M[i][j];
    }
  }
  return M.map((r) => r[n]);
}

export interface MarkowitzResult {
  frontierRiskPct: number[];
  frontierReturnPct: number[];
  mvpRiskPct: number;
  mvpReturnPct: number;
  tangencyRiskPct: number;
  tangencyReturnPct: number;
  tangencyWeightsPct: number[];
  sharpeMax: number;
}

export function computeMarkowitzFrontier(volScale = 1.0, rfPct = 3.5): MarkowitzResult {
  // 3 Asset Classes: Equities, Corporate Bonds, Gold/Commodities
  const mu = [0.125, 0.068, 0.092];
  const covBase = [
    [0.036, 0.004, -0.005],
    [0.004, 0.009, 0.001],
    [-0.005, 0.001, 0.025],
  ];
  const cov = covBase.map((r) => r.map((v) => v * volScale * volScale));
  const n = 3;

  const solveTargetReturn = (targetR: number): number[] => {
    const K = Array.from({ length: n + 2 }, () => new Array(n + 2).fill(0));
    const rhs = new Array(n + 2).fill(0);
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) K[i][j] = 2 * cov[i][j];
      K[i][n] = -mu[i];
      K[i][n + 1] = -1;
      K[n][i] = mu[i];
      K[n + 1][i] = 1;
    }
    rhs[n] = targetR;
    rhs[n + 1] = 1;
    return solveLinearSys(K, rhs).slice(0, n);
  };

  const portStats = (w: number[]) => {
    let ret = 0;
    let variance = 0;
    for (let i = 0; i < n; i++) {
      ret += w[i] * mu[i];
      for (let j = 0; j < n; j++) variance += w[i] * w[j] * cov[i][j];
    }
    return { retPct: ret * 100, riskPct: Math.sqrt(Math.max(0, variance)) * 100 };
  };

  const frontierRiskPct: number[] = [];
  const frontierReturnPct: number[] = [];
  let minRisk = Infinity;
  let mvpRiskPct = 0;
  let mvpReturnPct = 0;
  let maxSharpe = -Infinity;
  let tangencyRiskPct = 0;
  let tangencyReturnPct = 0;
  let tangencyWeightsPct = [33, 34, 33];

  for (let i = 0; i <= 40; i++) {
    const r = 0.055 + (i / 40) * 0.085; // 5.5% .. 14.0%
    const w = solveTargetReturn(r);
    const { retPct, riskPct } = portStats(w);
    frontierRiskPct.push(Number(riskPct.toFixed(2)));
    frontierReturnPct.push(Number(retPct.toFixed(2)));

    if (riskPct < minRisk) {
      minRisk = riskPct;
      mvpRiskPct = Number(riskPct.toFixed(2));
      mvpReturnPct = Number(retPct.toFixed(2));
    }
    const sharpe = (retPct - rfPct) / Math.max(1e-4, riskPct);
    if (sharpe > maxSharpe) {
      maxSharpe = sharpe;
      tangencyRiskPct = Number(riskPct.toFixed(2));
      tangencyReturnPct = Number(retPct.toFixed(2));
      tangencyWeightsPct = w.map((v) => Number((v * 100).toFixed(1)));
    }
  }

  return {
    frontierRiskPct,
    frontierReturnPct,
    mvpRiskPct,
    mvpReturnPct,
    tangencyRiskPct,
    tangencyReturnPct,
    tangencyWeightsPct,
    sharpeMax: Number(maxSharpe.toFixed(3)),
  };
}

export interface FlowEdgeState {
  id: string;
  u: number;
  v: number;
  cap: number;
  flow: number;
  inCut: boolean;
}

export interface MaxFlowResult {
  nodes: string[];
  edges: FlowEdgeState[];
  maxFlow: number;
  minCutNodesS: number[];
  augmentingLog: string[];
}

export function runEdmondsKarp(bridgeCap = 5, topOutCap = 12): MaxFlowResult {
  const nodes = ['S', 'A', 'B', 'C', 'D', 'T'];
  const rawEdges: { id: string; u: number; v: number; cap: number }[] = [
    { id: 'e0', u: 0, v: 1, cap: 16 },
    { id: 'e1', u: 0, v: 2, cap: 13 },
    { id: 'e2', u: 1, v: 3, cap: 12 },
    { id: 'e3', u: 2, v: 1, cap: bridgeCap },
    { id: 'e4', u: 2, v: 4, cap: 14 },
    { id: 'e5', u: 3, v: 2, cap: 9 },
    { id: 'e6', u: 4, v: 3, cap: 7 },
    { id: 'e7', u: 3, v: 5, cap: topOutCap },
    { id: 'e8', u: 4, v: 5, cap: 10 },
  ];

  const n = nodes.length;
  const capMat = Array.from({ length: n }, () => new Array(n).fill(0));
  const flowMat = Array.from({ length: n }, () => new Array(n).fill(0));
  for (const e of rawEdges) capMat[e.u][e.v] += e.cap;

  const augmentingLog: string[] = [];
  let maxFlow = 0;

  while (true) {
    const parent = new Array(n).fill(-1);
    parent[0] = 0;
    const q = [0];
    while (q.length > 0 && parent[5] === -1) {
      const u = q.shift() as number;
      for (let v = 0; v < n; v++) {
        if (parent[v] === -1 && capMat[u][v] - flowMat[u][v] > 0) {
          parent[v] = u;
          q.push(v);
        }
      }
    }
    if (parent[5] === -1) break;

    let push = Infinity;
    const pathNames: string[] = [];
    let cur = 5;
    while (cur !== 0) {
      const prev = parent[cur];
      push = Math.min(push, capMat[prev][cur] - flowMat[prev][cur]);
      pathNames.unshift(nodes[cur]);
      cur = prev;
    }
    pathNames.unshift(nodes[0]);
    cur = 5;
    while (cur !== 0) {
      const prev = parent[cur];
      flowMat[prev][cur] += push;
      flowMat[cur][prev] -= push;
      cur = prev;
    }
    maxFlow += push;
    augmentingLog.push(`${pathNames.join(' → ')} (+${push})`);
  }

  // Min-cut reachable set S in residual graph
  const vis = new Array(n).fill(false);
  vis[0] = true;
  const bfsQ = [0];
  while (bfsQ.length > 0) {
    const u = bfsQ.shift() as number;
    for (let v = 0; v < n; v++) {
      if (!vis[v] && capMat[u][v] - flowMat[u][v] > 0) {
        vis[v] = true;
        bfsQ.push(v);
      }
    }
  }
  const minCutNodesS = nodes.map((_, i) => i).filter((i) => vis[i]);

  const edges: FlowEdgeState[] = rawEdges.map((e) => ({
    ...e,
    flow: Math.max(0, flowMat[e.u][e.v]),
    inCut: vis[e.u] && !vis[e.v],
  }));

  return { nodes, edges, maxFlow, minCutNodesS, augmentingLog };
}
