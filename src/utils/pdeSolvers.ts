/**
 * Real-Time PDE & Fluid Dynamics Solvers
 * 1) 2D Incompressible Navier-Stokes (Jos Stam Stable Fluids + Obstacles + Vorticity)
 * 2) 2D Heat Diffusion / Poisson Thermal Solver (Dirichlet Plates + Neumann Insulators)
 * 3) Chladni Plate Standing-Wave Eigenmodes + Nodal Sand Particle Migration
 */

export class NavierStokes2D {
  readonly n: number;
  vx: Float32Array;
  vy: Float32Array;
  vx0: Float32Array;
  vy0: Float32Array;
  dye: Float32Array;
  dye0: Float32Array;
  p: Float32Array;
  div: Float32Array;
  curl: Float32Array;
  solid: Uint8Array;

  constructor(n = 68) {
    this.n = n;
    const len = n * n;
    this.vx = new Float32Array(len);
    this.vy = new Float32Array(len);
    this.vx0 = new Float32Array(len);
    this.vy0 = new Float32Array(len);
    this.dye = new Float32Array(len);
    this.dye0 = new Float32Array(len);
    this.p = new Float32Array(len);
    this.div = new Float32Array(len);
    this.curl = new Float32Array(len);
    this.solid = new Uint8Array(len);
    this.loadObstaclePreset('cylinder');
  }

  idx(x: number, y: number): number {
    const cx = Math.max(0, Math.min(this.n - 1, x));
    const cy = Math.max(0, Math.min(this.n - 1, y));
    return cy * this.n + cx;
  }

  clearFluid(): void {
    this.vx.fill(0);
    this.vy.fill(0);
    this.vx0.fill(0);
    this.vy0.fill(0);
    this.dye.fill(0);
    this.dye0.fill(0);
    this.p.fill(0);
    this.div.fill(0);
    this.curl.fill(0);
  }

  loadObstaclePreset(preset: 'cylinder' | 'airfoil' | 'double' | 'empty'): void {
    this.solid.fill(0);
    this.clearFluid();
    const n = this.n;
    // Top and bottom wind-tunnel walls
    for (let x = 0; x < n; x++) {
      this.solid[this.idx(x, 0)] = 1;
      this.solid[this.idx(x, n - 1)] = 1;
    }
    if (preset === 'cylinder') {
      this.paintDisk(Math.floor(n * 0.28), Math.floor(n * 0.5), Math.max(4, Math.floor(n * 0.085)), true);
    } else if (preset === 'double') {
      this.paintDisk(Math.floor(n * 0.26), Math.floor(n * 0.36), Math.max(3, Math.floor(n * 0.065)), true);
      this.paintDisk(Math.floor(n * 0.44), Math.floor(n * 0.64), Math.max(3, Math.floor(n * 0.065)), true);
    } else if (preset === 'airfoil') {
      const cx0 = Math.floor(n * 0.22);
      const cy0 = Math.floor(n * 0.5);
      const chord = Math.floor(n * 0.3);
      for (let y = 1; y < n - 1; y++) {
        for (let x = cx0; x < cx0 + chord; x++) {
          const t = (x - cx0) / chord;
          // NACA-style thickness distribution angled slightly (-10 deg)
          const halfThick = 0.28 * chord * (0.2969 * Math.sqrt(t) - 0.126 * t - 0.3516 * t * t + 0.2843 * t * t * t);
          const camberY = cy0 + (t - 0.3) * chord * 0.18;
          if (Math.abs(y - camberY) <= Math.max(1.1, halfThick)) {
            this.solid[this.idx(x, y)] = 1;
          }
        }
      }
    }
  }

  paintDisk(cx: number, cy: number, radius: number, makeSolid: boolean): void {
    const r2 = radius * radius;
    for (let y = 1; y < this.n - 1; y++) {
      for (let x = 1; x < this.n - 1; x++) {
        const dx = x - cx;
        const dy = y - cy;
        if (dx * dx + dy * dy <= r2) {
          const i = this.idx(x, y);
          this.solid[i] = makeSolid ? 1 : 0;
          if (makeSolid) {
            this.vx[i] = 0;
            this.vy[i] = 0;
            this.dye[i] = 0;
          }
        }
      }
    }
  }

  addImpulse(gx: number, gy: number, dvx: number, dvy: number, dyeAmt: number, radius = 3): void {
    const r2 = radius * radius;
    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++) {
        if (dx * dx + dy * dy > r2) continue;
        const x = Math.round(gx + dx);
        const y = Math.round(gy + dy);
        if (x <= 0 || x >= this.n - 1 || y <= 0 || y >= this.n - 1) continue;
        const i = this.idx(x, y);
        if (this.solid[i]) continue;
        const w = 1 - Math.sqrt(dx * dx + dy * dy) / (radius + 0.5);
        this.vx[i] += dvx * w;
        this.vy[i] += dvy * w;
        this.dye[i] = Math.min(2.4, this.dye[i] + dyeAmt * w);
      }
    }
  }

  injectWindTunnel(inflowSpeed: number, phase = 0): void {
    const n = this.n;
    const mid = n * 0.5;
    for (let y = 2; y < n - 2; y++) {
      const i1 = this.idx(1, y);
      const i2 = this.idx(2, y);
      if (!this.solid[i1]) {
        // Tiny asymmetric trigger perturbs laminar symmetry so Karman vortices blossom naturally
        const jitter = 0.04 * inflowSpeed * Math.sin(phase * 0.14 + y * 0.35);
        this.vx[i1] = inflowSpeed;
        this.vy[i1] = jitter;
      }
      if (!this.solid[i2]) {
        this.vx[i2] = inflowSpeed * 0.96;
      }
      const dist = Math.abs(y - mid);
      const jetBand = dist < n * 0.24 && (Math.floor(y / 3) % 2 === 0 || dist < n * 0.08);
      if (jetBand && !this.solid[i1]) {
        this.dye[i1] = Math.min(1.6, this.dye[i1] + 0.65);
      }
    }
  }

  private enforceObstacles(vx: Float32Array, vy: Float32Array): void {
    const n = this.n;
    for (let i = 0; i < n * n; i++) {
      if (this.solid[i]) {
        vx[i] = 0;
        vy[i] = 0;
      }
    }
    // Open outflow on right boundary, zero vertical at top/bottom walls
    for (let y = 1; y < n - 1; y++) {
      vx[this.idx(n - 1, y)] = vx[this.idx(n - 2, y)];
      vy[this.idx(n - 1, y)] = vy[this.idx(n - 2, y)] * 0.92;
    }
  }

  private linearSolve(b: Float32Array, b0: Float32Array, a: number, c: number, iter: number): void {
    const n = this.n;
    const invC = 1 / c;
    for (let k = 0; k < iter; k++) {
      for (let y = 1; y < n - 1; y++) {
        for (let x = 1; x < n - 1; x++) {
          const i = y * n + x;
          if (this.solid[i]) {
            b[i] = 0;
            continue;
          }
          b[i] = (b0[i] + a * (b[i - 1] + b[i + 1] + b[i - n] + b[i + n])) * invC;
        }
      }
    }
  }

  private project(vx: Float32Array, vy: Float32Array, iter = 16): void {
    const n = this.n;
    for (let y = 1; y < n - 1; y++) {
      for (let x = 1; x < n - 1; x++) {
        const i = y * n + x;
        if (this.solid[i]) {
          this.div[i] = 0;
          this.p[i] = 0;
          continue;
        }
        const vL = this.solid[i - 1] ? 0 : vx[i - 1];
        const vR = this.solid[i + 1] ? 0 : vx[i + 1];
        const vD = this.solid[i - n] ? 0 : vy[i - n];
        const vU = this.solid[i + n] ? 0 : vy[i + n];
        this.div[i] = -0.5 * (vR - vL + vU - vD) / n;
        this.p[i] = 0;
      }
    }

    for (let k = 0; k < iter; k++) {
      for (let y = 1; y < n - 1; y++) {
        for (let x = 1; x < n - 1; x++) {
          const i = y * n + x;
          if (this.solid[i]) {
            this.p[i] = 0;
            continue;
          }
          const pL = this.solid[i - 1] ? this.p[i] : this.p[i - 1];
          const pR = this.solid[i + 1] ? this.p[i] : this.p[i + 1];
          const pD = this.solid[i - n] ? this.p[i] : this.p[i - n];
          const pU = this.solid[i + n] ? this.p[i] : this.p[i + n];
          this.p[i] = (this.div[i] + pL + pR + pD + pU) * 0.25;
        }
      }
    }

    for (let y = 1; y < n - 1; y++) {
      for (let x = 1; x < n - 1; x++) {
        const i = y * n + x;
        if (this.solid[i]) continue;
        const pL = this.solid[i - 1] ? this.p[i] : this.p[i - 1];
        const pR = this.solid[i + 1] ? this.p[i] : this.p[i + 1];
        const pD = this.solid[i - n] ? this.p[i] : this.p[i - n];
        const pU = this.solid[i + n] ? this.p[i] : this.p[i + n];
        vx[i] -= 0.5 * (pR - pL) * n;
        vy[i] -= 0.5 * (pU - pD) * n;
      }
    }
    this.enforceObstacles(vx, vy);
  }

  private advect(d: Float32Array, d0: Float32Array, vx: Float32Array, vy: Float32Array, dt: number): void {
    const n = this.n;
    const dt0 = dt * (n - 2);
    for (let y = 1; y < n - 1; y++) {
      for (let x = 1; x < n - 1; x++) {
        const i = y * n + x;
        if (this.solid[i]) {
          d[i] = 0;
          continue;
        }
        let px = x - dt0 * vx[i];
        let py = y - dt0 * vy[i];
        if (px < 0.5) px = 0.5;
        if (px > n - 1.5) px = n - 1.5;
        if (py < 0.5) py = 0.5;
        if (py > n - 1.5) py = n - 1.5;

        const i0 = Math.floor(px);
        const i1 = i0 + 1;
        const j0 = Math.floor(py);
        const j1 = j0 + 1;
        const s1 = px - i0;
        const s0 = 1 - s1;
        const t1 = py - j0;
        const t0 = 1 - t1;

        d[i] =
          s0 * (t0 * d0[j0 * n + i0] + t1 * d0[j1 * n + i0]) +
          s1 * (t0 * d0[j0 * n + i1] + t1 * d0[j1 * n + i1]);
      }
    }
  }

  step(dt = 0.08, viscosity = 0.00015, inflowSpeed = 0.85, frameCount = 0): void {
    const n = this.n;
    if (inflowSpeed > 0.01) {
      this.injectWindTunnel(inflowSpeed, frameCount);
    }

    // Diffuse velocity
    const aV = dt * viscosity * (n - 2) * (n - 2);
    if (aV > 1e-6) {
      this.vx0.set(this.vx);
      this.vy0.set(this.vy);
      this.linearSolve(this.vx, this.vx0, aV, 1 + 4 * aV, 8);
      this.linearSolve(this.vy, this.vy0, aV, 1 + 4 * aV, 8);
    }

    this.project(this.vx, this.vy, 14);
    this.vx0.set(this.vx);
    this.vy0.set(this.vy);
    this.advect(this.vx, this.vx0, this.vx0, this.vy0, dt);
    this.advect(this.vy, this.vy0, this.vx0, this.vy0, dt);
    this.project(this.vx, this.vy, 16);

    // Advect dye with gentle dissipation
    this.dye0.set(this.dye);
    this.advect(this.dye, this.dye0, this.vx, this.vy, dt);
    for (let i = 0; i < n * n; i++) {
      this.dye[i] = Math.max(0, this.dye[i] * 0.992);
    }

    // Compute vorticity curl = dvy/dx - dvx/dy
    for (let y = 1; y < n - 1; y++) {
      for (let x = 1; x < n - 1; x++) {
        const i = y * n + x;
        if (this.solid[i]) {
          this.curl[i] = 0;
          continue;
        }
        this.curl[i] = 0.5 * ((this.vy[i + 1] - this.vy[i - 1]) - (this.vx[i + n] - this.vx[i - n])) * n * 0.25;
      }
    }
  }

  getMetrics(): { maxSpeed: number; maxVorticity: number; totalDye: number } {
    let maxSpeed = 0;
    let maxVorticity = 0;
    let totalDye = 0;
    for (let i = 0; i < this.n * this.n; i++) {
      if (this.solid[i]) continue;
      const spd = Math.hypot(this.vx[i], this.vy[i]);
      if (spd > maxSpeed) maxSpeed = spd;
      const c = Math.abs(this.curl[i]);
      if (c > maxVorticity) maxVorticity = c;
      totalDye += this.dye[i];
    }
    return {
      maxSpeed: Number(maxSpeed.toFixed(3)),
      maxVorticity: Number(maxVorticity.toFixed(2)),
      totalDye: Number(totalDye.toFixed(1)),
    };
  }
}

export type HeatCellKind = 'free' | 'hot' | 'cold' | 'insulator';

export class HeatDiffusion2D {
  readonly n: number;
  temp: Float32Array;
  next: Float32Array;
  kind: Int8Array; // 0=free, 1=hot (+100), -1=cold (-50), 2=insulator wall

  constructor(n = 64) {
    this.n = n;
    this.temp = new Float32Array(n * n);
    this.next = new Float32Array(n * n);
    this.kind = new Int8Array(n * n);
    this.loadPreset('dipole');
  }

  idx(x: number, y: number): number {
    return y * this.n + x;
  }

  loadPreset(preset: 'dipole' | 'ring' | 'chamber'): void {
    this.temp.fill(20);
    this.next.fill(20);
    this.kind.fill(0);
    const n = this.n;
    if (preset === 'dipole') {
      this.paintCell(Math.floor(n * 0.25), Math.floor(n * 0.5), 5, 'hot');
      this.paintCell(Math.floor(n * 0.75), Math.floor(n * 0.5), 5, 'cold');
      for (let y = Math.floor(n * 0.22); y < Math.floor(n * 0.78); y++) {
        if (Math.abs(y - n * 0.5) > 5) {
          this.kind[this.idx(Math.floor(n * 0.5), y)] = 2;
        }
      }
    } else if (preset === 'ring') {
      const cx = n * 0.5;
      const cy = n * 0.5;
      for (let y = 1; y < n - 1; y++) {
        for (let x = 1; x < n - 1; x++) {
          const r = Math.hypot(x - cx, y - cy);
          if (r < 5) {
            this.kind[this.idx(x, y)] = 1;
            this.temp[this.idx(x, y)] = 100;
          } else if (r > n * 0.38 && r < n * 0.43) {
            this.kind[this.idx(x, y)] = -1;
            this.temp[this.idx(x, y)] = -40;
          }
        }
      }
    } else if (preset === 'chamber') {
      for (let y = 4; y < n - 4; y++) {
        this.kind[this.idx(3, y)] = 1;
        this.temp[this.idx(3, y)] = 100;
        this.kind[this.idx(n - 4, y)] = -1;
        this.temp[this.idx(n - 4, y)] = -50;
      }
    }
  }

  paintCell(cx: number, cy: number, radius: number, brush: HeatCellKind): void {
    const code = brush === 'hot' ? 1 : brush === 'cold' ? -1 : brush === 'insulator' ? 2 : 0;
    const r2 = radius * radius;
    for (let y = 1; y < this.n - 1; y++) {
      for (let x = 1; x < this.n - 1; x++) {
        if ((x - cx) * (x - cx) + (y - cy) * (y - cy) <= r2) {
          const i = this.idx(x, y);
          this.kind[i] = code;
          if (code === 1) this.temp[i] = 100;
          else if (code === -1) this.temp[i] = -50;
          else if (code === 0) this.temp[i] = 20;
        }
      }
    }
  }

  step(alpha = 0.22, substeps = 4): void {
    const n = this.n;
    const c = Math.max(0.01, Math.min(0.24, alpha)); // Explicit FTCS stability <= 0.25
    for (let s = 0; s < substeps; s++) {
      for (let y = 0; y < n; y++) {
        for (let x = 0; x < n; x++) {
          const i = y * n + x;
          const k = this.kind[i];
          if (k === 1) {
            this.next[i] = 100;
            continue;
          }
          if (k === -1) {
            this.next[i] = -50;
            continue;
          }
          if (k === 2) {
            this.next[i] = this.temp[i];
            continue;
          }
          // Insulated outer walls & internal insulator walls use Neumann reflection
          const tC = this.temp[i];
          const tL = x > 0 && this.kind[i - 1] !== 2 ? this.temp[i - 1] : tC;
          const tR = x < n - 1 && this.kind[i + 1] !== 2 ? this.temp[i + 1] : tC;
          const tD = y > 0 && this.kind[i - n] !== 2 ? this.temp[i - n] : tC;
          const tU = y < n - 1 && this.kind[i + n] !== 2 ? this.temp[i + n] : tC;
          this.next[i] = tC + c * (tL + tR + tD + tU - 4 * tC);
        }
      }
      this.temp.set(this.next);
    }
  }

  getStats(): { minT: number; maxT: number; meanT: number } {
    let minT = Infinity;
    let maxT = -Infinity;
    let sum = 0;
    let count = 0;
    for (let i = 0; i < this.n * this.n; i++) {
      if (this.kind[i] === 2) continue;
      const t = this.temp[i];
      if (t < minT) minT = t;
      if (t > maxT) maxT = t;
      sum += t;
      count++;
    }
    return {
      minT: Number((count ? minT : 0).toFixed(1)),
      maxT: Number((count ? maxT : 0).toFixed(1)),
      meanT: Number((count ? sum / count : 0).toFixed(1)),
    };
  }
}

export function evalChladniValue(xNorm: number, yNorm: number, m: number, n: number, a = 1, b = -1): number {
  return (
    a * Math.cos(n * Math.PI * xNorm) * Math.cos(m * Math.PI * yNorm) +
    b * Math.cos(m * Math.PI * xNorm) * Math.cos(n * Math.PI * yNorm)
  );
}

export interface SandGrain {
  x: number; // -1..1
  y: number;
}

export function createSandGrains(count = 2400): SandGrain[] {
  const grains: SandGrain[] = [];
  // Deterministic quasi-random distribution for clean initial spread
  let seed = 1337;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < count; i++) {
    grains.push({ x: rand() * 2 - 1, y: rand() * 2 - 1 });
  }
  return grains;
}

export function stepSandGrains(grains: SandGrain[], m: number, n: number, a = 1, b = -1, drive = 1): void {
  const eps = 0.015;
  for (let i = 0; i < grains.length; i++) {
    const g = grains[i];
    const z = evalChladniValue(g.x, g.y, m, n, a, b);
    const amp = Math.abs(z);
    if (amp < 0.03) continue;
    // Gradient descent on z^2 plus stochastic vibration proportional to |z|
    const zx = (evalChladniValue(g.x + eps, g.y, m, n, a, b) - evalChladniValue(g.x - eps, g.y, m, n, a, b)) / (2 * eps);
    const zy = (evalChladniValue(g.x, g.y + eps, m, n, a, b) - evalChladniValue(g.x, g.y - eps, m, n, a, b)) / (2 * eps);
    const gMag = Math.hypot(zx, zy) + 1e-4;
    const stepSize = 0.012 * drive * amp;
    // Move opposite to grad(z^2) = 2*z*grad(z)
    const dirX = (-Math.sign(z) * zx) / gMag;
    const dirY = (-Math.sign(z) * zy) / gMag;
    const jitter = 0.016 * amp * drive;
    g.x += dirX * stepSize + (Math.random() - 0.5) * jitter;
    g.y += dirY * stepSize + (Math.random() - 0.5) * jitter;
    if (g.x < -0.99) g.x = -0.99;
    if (g.x > 0.99) g.x = 0.99;
    if (g.y < -0.99) g.y = -0.99;
    if (g.y > 0.99) g.y = 0.99;
  }
}
