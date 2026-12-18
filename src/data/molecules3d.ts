/**
 * 3D VSEPR Molecular Geometry Coordinates & Exact Acid-Base Equilibrium Titration Solver
 */

export interface Atom3D {
  element: string;
  x: number;
  y: number;
  z: number;
  color: string;
  radius: number;
}

export interface Bond3D {
  a: number;
  b: number;
  order: 1 | 2;
}

export interface MoleculeSpec {
  id: string;
  formula: string;
  name: string;
  geometry: string;
  hybridization: string;
  bondAngle: string;
  dipoleMoment: string;
  atoms: Atom3D[];
  bonds: Bond3D[];
  dipoleVec?: [number, number, number];
}

const CPK = {
  C: { color: '#475569', radius: 0.42 },
  H: { color: '#f1f5f9', radius: 0.25 },
  N: { color: '#3b82f6', radius: 0.40 },
  O: { color: '#ef4444', radius: 0.39 },
  F: { color: '#22c55e', radius: 0.36 },
  B: { color: '#f472b6', radius: 0.41 },
  S: { color: '#eab308', radius: 0.48 },
};

const tetAngle = (109.47 * Math.PI) / 180;
const sinTet = Math.sin(tetAngle);
const cosTet = Math.cos(tetAngle);

export const MOLECULES_3D: MoleculeSpec[] = [
  {
    id: 'ch4',
    formula: 'CH₄',
    name: 'Methane',
    geometry: 'Tetrahedral (AX₄)',
    hybridization: 'sp³',
    bondAngle: '109.5°',
    dipoleMoment: '0.00 D (Non-Polar)',
    atoms: [
      { element: 'C', x: 0, y: 0, z: 0, ...CPK.C },
      { element: 'H', x: 0, y: 1.09, z: 0, ...CPK.H },
      { element: 'H', x: 1.09 * sinTet, y: 1.09 * cosTet, z: 0, ...CPK.H },
      { element: 'H', x: -0.545 * sinTet, y: 1.09 * cosTet, z: 0.944 * sinTet, ...CPK.H },
      { element: 'H', x: -0.545 * sinTet, y: 1.09 * cosTet, z: -0.944 * sinTet, ...CPK.H },
    ],
    bonds: [
      { a: 0, b: 1, order: 1 },
      { a: 0, b: 2, order: 1 },
      { a: 0, b: 3, order: 1 },
      { a: 0, b: 4, order: 1 },
    ],
  },
  {
    id: 'h2o',
    formula: 'H₂O',
    name: 'Water',
    geometry: 'Bent / V-Shaped (AX₂E₂)',
    hybridization: 'sp³',
    bondAngle: '104.5°',
    dipoleMoment: '1.85 D (Polar)',
    dipoleVec: [0, 1.35, 0],
    atoms: [
      { element: 'O', x: 0, y: 0.25, z: 0, ...CPK.O },
      { element: 'H', x: 0.757, y: -0.34, z: 0, ...CPK.H },
      { element: 'H', x: -0.757, y: -0.34, z: 0, ...CPK.H },
    ],
    bonds: [
      { a: 0, b: 1, order: 1 },
      { a: 0, b: 2, order: 1 },
    ],
  },
  {
    id: 'nh3',
    formula: 'NH₃',
    name: 'Ammonia',
    geometry: 'Trigonal Pyramidal (AX₃E)',
    hybridization: 'sp³',
    bondAngle: '107.0°',
    dipoleMoment: '1.47 D (Polar)',
    dipoleVec: [0, 1.25, 0],
    atoms: [
      { element: 'N', x: 0, y: 0.35, z: 0, ...CPK.N },
      { element: 'H', x: 0.94, y: -0.04, z: 0, ...CPK.H },
      { element: 'H', x: -0.47, y: -0.04, z: 0.814, ...CPK.H },
      { element: 'H', x: -0.47, y: -0.04, z: -0.814, ...CPK.H },
    ],
    bonds: [
      { a: 0, b: 1, order: 1 },
      { a: 0, b: 2, order: 1 },
      { a: 0, b: 3, order: 1 },
    ],
  },
  {
    id: 'co2',
    formula: 'CO₂',
    name: 'Carbon Dioxide',
    geometry: 'Linear (AX₂)',
    hybridization: 'sp',
    bondAngle: '180.0°',
    dipoleMoment: '0.00 D (Symmetric)',
    atoms: [
      { element: 'C', x: 0, y: 0, z: 0, ...CPK.C },
      { element: 'O', x: -1.16, y: 0, z: 0, ...CPK.O },
      { element: 'O', x: 1.16, y: 0, z: 0, ...CPK.O },
    ],
    bonds: [
      { a: 0, b: 1, order: 2 },
      { a: 0, b: 2, order: 2 },
    ],
  },
  {
    id: 'bf3',
    formula: 'BF₃',
    name: 'Boron Trifluoride',
    geometry: 'Trigonal Planar (AX₃)',
    hybridization: 'sp²',
    bondAngle: '120.0°',
    dipoleMoment: '0.00 D (Planar)',
    atoms: [
      { element: 'B', x: 0, y: 0, z: 0, ...CPK.B },
      { element: 'F', x: 1.31, y: 0, z: 0, ...CPK.F },
      { element: 'F', x: -0.655, y: 1.134, z: 0, ...CPK.F },
      { element: 'F', x: -0.655, y: -1.134, z: 0, ...CPK.F },
    ],
    bonds: [
      { a: 0, b: 1, order: 1 },
      { a: 0, b: 2, order: 1 },
      { a: 0, b: 3, order: 1 },
    ],
  },
  {
    id: 'sf6',
    formula: 'SF₆',
    name: 'Sulfur Hexafluoride',
    geometry: 'Octahedral (AX₆)',
    hybridization: 'sp³d²',
    bondAngle: '90.0°',
    dipoleMoment: '0.00 D (Symmetric)',
    atoms: [
      { element: 'S', x: 0, y: 0, z: 0, ...CPK.S },
      { element: 'F', x: 1.56, y: 0, z: 0, ...CPK.F },
      { element: 'F', x: -1.56, y: 0, z: 0, ...CPK.F },
      { element: 'F', x: 0, y: 1.56, z: 0, ...CPK.F },
      { element: 'F', x: 0, y: -1.56, z: 0, ...CPK.F },
      { element: 'F', x: 0, y: 0, z: 1.56, ...CPK.F },
      { element: 'F', x: 0, y: 0, z: -1.56, ...CPK.F },
    ],
    bonds: [
      { a: 0, b: 1, order: 1 },
      { a: 0, b: 2, order: 1 },
      { a: 0, b: 3, order: 1 },
      { a: 0, b: 4, order: 1 },
      { a: 0, b: 5, order: 1 },
      { a: 0, b: 6, order: 1 },
    ],
  },
  {
    id: 'c6h6',
    formula: 'C₆H₆',
    name: 'Benzene',
    geometry: 'Aromatic Planar Hexagonal',
    hybridization: 'sp²',
    bondAngle: '120.0°',
    dipoleMoment: '0.00 D (Aromatic Ring)',
    atoms: [
      ...Array.from({ length: 6 }, (_, k) => {
        const th = (k * Math.PI) / 3;
        return { element: 'C', x: 1.39 * Math.cos(th), y: 1.39 * Math.sin(th), z: 0, ...CPK.C };
      }),
      ...Array.from({ length: 6 }, (_, k) => {
        const th = (k * Math.PI) / 3;
        return { element: 'H', x: 2.47 * Math.cos(th), y: 2.47 * Math.sin(th), z: 0, ...CPK.H };
      }),
    ],
    bonds: [
      ...Array.from({ length: 6 }, (_, k): Bond3D => ({
        a: k,
        b: (k + 1) % 6,
        order: k % 2 === 0 ? 2 : 1,
      })),
      ...Array.from({ length: 6 }, (_, k): Bond3D => ({
        a: k,
        b: 6 + k,
        order: 1,
      })),
    ],
  },
];

export type AcidPresetKind = 'hcl' | 'acetic' | 'formic' | 'hf';
export type IndicatorKind = 'phenolphthalein' | 'bromothymol' | 'methyl_orange';

export interface TitrationCurveResult {
  volumesMl: number[];
  phValues: number[];
  equivalenceVolMl: number;
  equivalencePh: number;
  halfEquivPh: number | null;
  pka: number | null;
}

const ACID_PKA: Record<AcidPresetKind, number | null> = {
  hcl: null, // Strong acid
  acetic: 4.76,
  formic: 3.75,
  hf: 3.17,
};

export function solveExactPhAtVolume(
  acidKind: AcidPresetKind,
  acidConcM: number,
  acidVolMl: number,
  baseConcM: number,
  baseVolMl: number,
): number {
  const kw = 1e-14;
  const vTot = Math.max(1e-6, acidVolMl + baseVolMl);
  const cNa = (baseConcM * baseVolMl) / vTot;
  const cA = (acidConcM * acidVolMl) / vTot;
  const pka = ACID_PKA[acidKind];
  const ka = pka !== null ? Math.pow(10, -pka) : null;

  // Solve [H+] + [Na+] - Kw/[H+] - cA * alpha_A([H+]) = 0 via bisection on pH in [0, 14]
  let lo = 0;
  let hi = 14;
  for (let iter = 0; iter < 50; iter++) {
    const mid = 0.5 * (lo + hi);
    const h = Math.pow(10, -mid);
    const alpha = ka === null ? 1.0 : ka / (ka + h);
    const netCharge = h + cNa - kw / h - cA * alpha;
    // Note: h decreases as pH increases, while -Kw/h increases (less negative) and -alpha increases (more negative)
    // So netCharge decreases strictly with increasing pH!
    if (netCharge > 0) lo = mid;
    else hi = mid;
  }
  return Number((0.5 * (lo + hi)).toFixed(3));
}

export function computeTitrationCurve(
  acidKind: AcidPresetKind,
  acidConcM: number,
  acidVolMl: number,
  baseConcM: number,
  maxBaseVolMl = 60,
): TitrationCurveResult {
  const equivalenceVolMl = Number(((acidConcM * acidVolMl) / Math.max(1e-4, baseConcM)).toFixed(2));
  const volumesMl: number[] = [];
  const phValues: number[] = [];

  for (let i = 0; i <= 120; i++) {
    const v = (i / 120) * maxBaseVolMl;
    volumesMl.push(Number(v.toFixed(2)));
    phValues.push(solveExactPhAtVolume(acidKind, acidConcM, acidVolMl, baseConcM, v));
  }

  const equivalencePh = solveExactPhAtVolume(acidKind, acidConcM, acidVolMl, baseConcM, equivalenceVolMl);
  const pka = ACID_PKA[acidKind];
  const halfEquivPh =
    pka !== null
      ? solveExactPhAtVolume(acidKind, acidConcM, acidVolMl, baseConcM, equivalenceVolMl * 0.5)
      : null;

  return {
    volumesMl,
    phValues,
    equivalenceVolMl,
    equivalencePh,
    halfEquivPh,
    pka,
  };
}

export function indicatorColorForPh(indicator: IndicatorKind, ph: number): { color: string; label: string } {
  if (indicator === 'phenolphthalein') {
    if (ph < 8.2) return { color: 'rgba(226, 232, 240, 0.35)', label: 'Colorless (Acidic/Neutral)' };
    if (ph < 9.5) return { color: 'rgba(244, 114, 182, 0.55)', label: 'Faint Pale Pink (Endpoint)' };
    return { color: 'rgba(219, 39, 119, 0.85)', label: 'Vivid Magenta (Basic)' };
  }
  if (indicator === 'bromothymol') {
    if (ph < 6.0) return { color: 'rgba(250, 204, 21, 0.8)', label: 'Golden Yellow (Acidic)' };
    if (ph <= 7.6) return { color: 'rgba(16, 185, 129, 0.82)', label: 'Emerald Green (Neutral pH ~7)' };
    return { color: 'rgba(37, 99, 235, 0.85)', label: 'Cobalt Blue (Basic)' };
  }
  // Methyl orange
  if (ph < 3.1) return { color: 'rgba(239, 68, 68, 0.85)', label: 'Crimson Red (Strong Acid)' };
  if (ph <= 4.4) return { color: 'rgba(249, 115, 22, 0.82)', label: 'Amber Orange (Transition)' };
  return { color: 'rgba(250, 204, 21, 0.78)', label: 'Yellow (pH > 4.4)' };
}
