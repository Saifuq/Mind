import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ChevronRight,
  Cpu,
  Download,
  FileCode2,
  Pause,
  Play,
  RotateCcw,
  Search,
  Share2,
  Sigma,
  Sliders,
  Trash2,
  Wrench,
  Zap,
} from 'lucide-react';
import {
  CircuitComponent,
  CircuitCompType,
  CircuitMenuNode,
  CircuitPreset,
  ScopeChannel,
  stepCircuitSimulation,
} from '../utils/circuitSolver';
import { CIRCUIT_CATEGORIES, CIRCUIT_PRESETS } from '../data/circuitPresets';
import { CIRCUIT_QUESTS, CircuitQuest } from '../data/circuitQuests';
import {
  AcBodePanel,
  LogicAnalyzerPanel,
  NodalKclPanel,
  QuestsPanel,
  SpiceReportPanel,
} from './CircuitLabPanels';

interface CircuitSimulatorProps {
  onSolveInMind: (query: string) => void;
  initialSharedCircuit?: { name: string; components: CircuitComponent[] } | null;
  onShareCircuit?: (name: string, components: CircuitComponent[]) => void;
}

const GRID = 44;
const COLS = 17;
const ROWS = 13;
const CANVAS_W = COLS * GRID;
const CANVAS_H = ROWS * GRID;
const DPR = typeof window !== 'undefined' ? Math.min(2, Math.max(1.5, window.devicePixelRatio || 1)) : 2;

const DEFAULT_PRESET = CIRCUIT_PRESETS.find((p) => p.id === 'rlc-switch') ?? CIRCUIT_PRESETS[0];

type DrawMode = 'select' | CircuitCompType;

const DRAW_ITEMS: { type: DrawMode; label: string; defaultVal: number; defaultFreq?: number }[] = [
  { type: 'select', label: 'Select / Toggle / Inspect', defaultVal: 0 },
  { type: 'wire', label: 'Add Wire', defaultVal: 0 },
  { type: 'resistor', label: 'Add Resistor (100 Ω)', defaultVal: 100 },
  { type: 'potentiometer', label: 'Add Potentiometer (1 kΩ)', defaultVal: 1000 },
  { type: 'capacitor', label: 'Add Capacitor (15 μF)', defaultVal: 15e-6 },
  { type: 'inductor', label: 'Add Inductor (1 H)', defaultVal: 1.0 },
  { type: 'transformer', label: 'Add Transformer (1:2)', defaultVal: 100, defaultFreq: 2.0 },
  { type: 'dc_source', label: 'Add DC Voltage Source (6 V)', defaultVal: 6 },
  { type: 'ac_source', label: 'Add AC Voltage Source (5 V, 60 Hz)', defaultVal: 5, defaultFreq: 60 },
  { type: 'current_source', label: 'Add Current Source (20 mA)', defaultVal: 0.02 },
  { type: 'clock_source', label: 'Add Clock / Pulse Source (5 Hz)', defaultVal: 5, defaultFreq: 5 },
  { type: 'logic_input', label: 'Add Logic Input (0 / 1)', defaultVal: 5 },
  { type: 'ground', label: 'Add Ground', defaultVal: 0 },
  { type: 'switch', label: 'Add Toggle Switch', defaultVal: 0 },
  { type: 'diode', label: 'Add Diode', defaultVal: 0.65 },
  { type: 'zener', label: 'Add Zener Diode (5.1 V)', defaultVal: 5.1 },
  { type: 'led', label: 'Add LED', defaultVal: 1.9 },
  { type: 'lamp', label: 'Add Lamp / Light Bulb', defaultVal: 100 },
  { type: 'npn', label: 'Add NPN Transistor', defaultVal: 100 },
  { type: 'pnp', label: 'Add PNP Transistor', defaultVal: 100 },
  { type: 'mosfet', label: 'Add N-MOSFET', defaultVal: 1.5 },
  { type: 'pmos', label: 'Add P-MOSFET', defaultVal: 1.5 },
  { type: 'opamp', label: 'Add Op-Amp', defaultVal: 15 },
  { type: 'motor', label: 'Add DC Brushed Motor', defaultVal: 4 },
  { type: 'gate_and', label: 'Add AND Gate', defaultVal: 2 },
  { type: 'gate_or', label: 'Add OR Gate', defaultVal: 2 },
  { type: 'gate_xor', label: 'Add XOR Gate', defaultVal: 2 },
  { type: 'gate_nand', label: 'Add NAND Gate', defaultVal: 2 },
  { type: 'gate_nor', label: 'Add NOR Gate', defaultVal: 2 },
  { type: 'gate_not', label: 'Add Inverter (NOT)', defaultVal: 0 },
  { type: 'dff', label: 'Add D Flip-Flop', defaultVal: 0 },
];

interface ViewTransform {
  scale: number;
  offX: number;
  offY: number;
  stepPx: number;
}

function computeViewTransform(list: CircuitComponent[]): ViewTransform {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const c of list) {
    if (c.type === 'text') continue;
    const coords: [number, number][] = [
      [c.x1, c.y1],
      [c.x2, c.y2],
    ];
    if (c.x3 !== undefined && c.y3 !== undefined) coords.push([c.x3, c.y3]);
    if (c.pins) {
      for (const p of c.pins) coords.push([p.x, p.y]);
    }
    for (const [x, y] of coords) {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      const effY = c.type === 'ground' ? y + 22 : y;
      if (effY > maxY) maxY = effY;
    }
  }
  if (!Number.isFinite(minX)) {
    return { scale: GRID, offX: 0, offY: 0, stepPx: 1 };
  }
  const isSmallGrid = maxX - minX <= 30 && maxY - minY <= 30 && minX <= 25 && minY <= 25;
  if (isSmallGrid) {
    return { scale: GRID, offX: 0, offY: 0, stepPx: 1 };
  }
  const spanX = Math.max(80, maxX - minX);
  const spanY = Math.max(80, maxY - minY);
  const padX = 64;
  const padY = 64;
  const scale = Math.min((CANVAS_W - padX * 2) / spanX, (CANVAS_H - padY * 2) / spanY, 1.38);
  const offX = CANVAS_W / 2 - ((minX + maxX) / 2) * scale;
  const offY = CANVAS_H / 2 - ((minY + maxY) / 2) * scale;
  return { scale, offX, offY, stepPx: 16 };
}

function buildFallbackMenu(): { menu: CircuitMenuNode[]; circuits: Record<string, CircuitPreset> } {
  const circuits: Record<string, CircuitPreset> = {};
  for (const p of CIRCUIT_PRESETS) {
    circuits[p.id] = p;
  }
  const menu: CircuitMenuNode[] = CIRCUIT_CATEGORIES.map((cat) => ({
    type: 'submenu',
    name: cat,
    items: CIRCUIT_PRESETS.filter((p) => p.category === cat).map((p) => ({
      type: 'circuit',
      id: p.id,
      name: p.name,
    })),
  }));
  const blank = CIRCUIT_PRESETS.find((p) => p.id === 'blank');
  if (blank) {
    menu.push({ type: 'circuit', id: 'blank', name: 'Blank Circuit' });
  }
  return { menu, circuits };
}

function describeCircuit(p: CircuitPreset): string {
  if (p.description) return p.description;
  const pathStr = p.categoryPath && p.categoryPath.length > 0 ? p.categoryPath.join(' › ') : p.category;
  return `${p.name} (${pathStr}) — interactive schematic with live MNA waveforms.`;
}

function clonePresetComponents(preset: CircuitPreset): CircuitComponent[] {
  return preset.components.map((c) => ({
    ...c,
    pins: c.pins ? c.pins.map((pin) => ({ ...pin })) : undefined,
  }));
}

function formatVal(c: CircuitComponent): string {
  if (c.label) return c.label;
  if (c.type === 'resistor') {
    if (c.value >= 1e6) return `${(c.value / 1e6).toPrecision(3)}MΩ`;
    if (c.value >= 1000) return `${(c.value / 1000).toPrecision(3)}kΩ`;
    return `${c.value}Ω`;
  }
  if (c.type === 'potentiometer') {
    const rTxt = c.value >= 1e6 ? `${(c.value / 1e6).toPrecision(2)}MΩ` : c.value >= 1000 ? `${(c.value / 1000).toPrecision(2)}kΩ` : `${c.value}Ω`;
    return `${rTxt} (${Math.round((c.wiper ?? 0.5) * 100)}%)`;
  }
  if (c.type === 'capacitor') {
    const uf = c.value * 1e6;
    if (uf >= 1) return `${uf.toPrecision(3)}μF`;
    const nf = c.value * 1e9;
    return nf >= 1 ? `${nf.toPrecision(3)}nF` : `${(c.value * 1e12).toPrecision(3)}pF`;
  }
  if (c.type === 'inductor') return c.value >= 0.01 ? `${c.value}H` : `${(c.value * 1000).toPrecision(3)}mH`;
  if (c.type === 'transformer') return `XFMR 1:${c.freq ?? 1}`;
  if (c.type === 'dc_source' || c.type === 'rail') return `${c.value}V`;
  if (c.type === 'ac_source') return `${c.value}V ${c.freq ?? 60}Hz`;
  if (c.type === 'current_source') return c.value >= 0.5 ? `${c.value.toPrecision(2)}A` : `${Math.round(c.value * 1000)}mA`;
  if (c.type === 'clock_source') return `CLK ${c.freq ?? 5}Hz`;
  if (c.type === 'zener') return `${c.value}V Z`;
  if (c.type === 'lamp') return 'Lamp';
  if (c.type === 'motor') return 'Motor';
  return c.type.replace('gate_', '').toUpperCase();
}

function voltageColor(v: number): string {
  if (v > 0.22) {
    const t = Math.min(1, v / 6.0);
    const g = Math.round(165 + t * 80);
    return `rgb(34, ${g}, 94)`;
  }
  if (v < -0.22) {
    const t = Math.min(1, Math.abs(v) / 6.0);
    const r = Math.round(180 + t * 70);
    return `rgb(${r}, 68, 68)`;
  }
  return '#94a3b8';
}

export const CircuitSimulator: React.FC<CircuitSimulatorProps> = ({
  onSolveInMind,
  initialSharedCircuit,
  onShareCircuit,
}) => {
  const initialBundle = useMemo(() => buildFallbackMenu(), []);
  const [menuTree, setMenuTree] = useState<CircuitMenuNode[]>(initialBundle.menu);
  const [circuitMap, setCircuitMap] = useState<Record<string, CircuitPreset>>(initialBundle.circuits);
  const [catalogCount, setCatalogCount] = useState<number>(Object.keys(initialBundle.circuits).length);

  const startPreset = useMemo<CircuitPreset>(() => {
    if (initialSharedCircuit && initialSharedCircuit.components.length > 0) {
      return {
        id: 'shared-circuit',
        category: 'Shared',
        name: initialSharedCircuit.name || 'Shared Schematic',
        description: 'Loaded from shareable Mind Circuit Lab permalink.',
        timeStep: 0.0004,
        scopeIds: [],
        components: initialSharedCircuit.components,
      };
    }
    return DEFAULT_PRESET;
  }, [initialSharedCircuit]);

  const [preset, setPreset] = useState<CircuitPreset>(startPreset);
  const [comps, setComps] = useState<CircuitComponent[]>(() => clonePresetComponents(startPreset));
  const [copiedShare, setCopiedShare] = useState<boolean>(false);
  const [undoStack, setUndoStack] = useState<CircuitComponent[][]>([]);
  const [redoStack, setRedoStack] = useState<CircuitComponent[][]>([]);
  const [scopeIds, setScopeIds] = useState<string[]>(DEFAULT_PRESET.scopeIds);

  const [running, setRunning] = useState<boolean>(true);
  const [speedMult, setSpeedMult] = useState<number>(2);
  const [dt, setDt] = useState<number>(DEFAULT_PRESET.timeStep);
  const [simTime, setSimTime] = useState<number>(0);

  const [drawMode, setDrawMode] = useState<DrawMode>('select');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [hoveredPath, setHoveredPath] = useState<string[]>(['Basics']);
  const [circuitSearch, setCircuitSearch] = useState<string>('');

  const [showCurrentDots, setShowCurrentDots] = useState<boolean>(true);
  const [showVoltageColor, setShowVoltageColor] = useState<boolean>(true);
  const [showGrid, setShowGrid] = useState<boolean>(true);
  const [showScopes, setShowScopes] = useState<boolean>(true);
  const [show2DScope, setShow2DScope] = useState<boolean>(false);
  const [activeLabTab, setActiveLabTab] = useState<'none' | 'bode' | 'logic' | 'quests' | 'kcl' | 'spice'>('none');
  const [activeQuest, setActiveQuest] = useState<CircuitQuest>(CIRCUIT_QUESTS[0]);
  const [completedQuests, setCompletedQuests] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('mind_circuit_quests') || '[]');
    } catch {
      return [];
    }
  });

  const compsRef = useRef<CircuitComponent[]>(comps);
  compsRef.current = comps;
  const view = useMemo(() => computeViewTransform(comps), [comps]);
  const viewRef = useRef<ViewTransform>(view);
  viewRef.current = view;

  const simTimeRef = useRef<number>(0);
  const dotOffsetRef = useRef<number>(0);
  const scopesMapRef = useRef<Map<string, ScopeChannel>>(new Map());
  const [scopeSnapshot, setScopeSnapshot] = useState<ScopeChannel[]>([]);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dragStartRef = useRef<{ gx: number; gy: number } | null>(null);
  const [dragPreview, setDragPreview] = useState<{ x1: number; y1: number; x2: number; y2: number } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Load full 367 Falstad circuit bundle dynamically on mount
  useEffect(() => {
    let alive = true;
    fetch('/data/falstad-circuits.json')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!alive || !data || !Array.isArray(data.menu) || !data.circuits) return;
        const normalized: Record<string, CircuitPreset> = {};
        for (const [k, rawP] of Object.entries(data.circuits as Record<string, CircuitPreset>)) {
          normalized[k] = {
            ...rawP,
            description: rawP.description || describeCircuit(rawP),
          };
        }
        setMenuTree(data.menu);
        setCircuitMap(normalized);
        setCatalogCount(Object.keys(normalized).length);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const loadPreset = useCallback((p: CircuitPreset) => {
    setPreset(p);
    const nextComps = clonePresetComponents(p);
    setComps(nextComps);
    compsRef.current = nextComps;
    setScopeIds(p.scopeIds);
    setDt(p.timeStep || 0.0004);
    simTimeRef.current = 0;
    setSimTime(0);
    scopesMapRef.current.clear();
    setScopeSnapshot([]);
    setSelectedId(null);
    setOpenMenu(null);
    setDrawMode('select');
    setUndoStack([]);
    setRedoStack([]);
  }, []);

  const handleStartQuest = useCallback(
    (q: CircuitQuest) => {
      const basePreset = circuitMap[q.presetId] || q.fallbackPreset || DEFAULT_PRESET;
      const clonedComps = clonePresetComponents(basePreset);
      q.setupChallenge?.(clonedComps);
      const patchedPreset: CircuitPreset = {
        ...basePreset,
        components: clonedComps,
      };
      setActiveQuest(q);
      setActiveLabTab('quests');
      loadPreset(patchedPreset);
      setRunning(true);
    },
    [circuitMap, loadPreset]
  );

  const handleMarkQuestCompleted = useCallback((id: string) => {
    setCompletedQuests((prev) => {
      if (prev.includes(id)) return prev;
      const next = [...prev, id];
      localStorage.setItem('mind_circuit_quests', JSON.stringify(next));
      return next;
    });
  }, []);

  const pushUndo = useCallback((snapshot: CircuitComponent[]) => {
    setUndoStack((u) => [...u.slice(-20), snapshot.map((c) => ({ ...c }))]);
    setRedoStack([]);
  }, []);

  // Main throttled simulation + oscilloscope + canvas rendering loop (keeps browser event loop responsive)
  useEffect(() => {
    let rafId = 0;
    let timerId: number | null = null;
    let cancelled = false;
    let lastUiSync = 0;

    const renderCanvas = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const vt = viewRef.current;
      const sx = (wx: number) => wx * vt.scale + vt.offX;
      const sy = (wy: number) => wy * vt.scale + vt.offY;

      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      ctx.fillStyle = '#05070a';
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

      if (showGrid) {
        ctx.fillStyle = '#1e293b';
        for (let gx = 1; gx < COLS; gx++) {
          for (let gy = 1; gy < ROWS; gy++) {
            ctx.beginPath();
            ctx.arc(gx * GRID, gy * GRID, 1.1, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      const list = compsRef.current;
      const dotShift = dotOffsetRef.current;
      const isDense = list.length > 42;

      const pinCounts = new Map<string, number>();
      const bumpPin = (x: number, y: number) => {
        const k = `${Math.round(x)},${Math.round(y)}`;
        pinCounts.set(k, (pinCounts.get(k) ?? 0) + 1);
      };
      for (const comp of list) {
        if (comp.type === 'text') continue;
        bumpPin(comp.x1, comp.y1);
        if (comp.type !== 'ground' && comp.type !== 'rail' && comp.type !== 'net_label') bumpPin(comp.x2, comp.y2);
        if (comp.x3 !== undefined && comp.y3 !== undefined) bumpPin(comp.x3, comp.y3);
        if (comp.pins) {
          for (const pin of comp.pins) bumpPin(pin.x, pin.y);
        }
      }

      for (const c of list) {
        const px1 = sx(c.x1);
        const py1 = sy(c.y1);
        const px2 = sx(c.x2);
        const py2 = sy(c.y2);
        const isSel = c.id === selectedId;
        const col1 = showVoltageColor ? voltageColor(c.v1 ?? 0) : '#cbd5e1';
        const col2 = showVoltageColor ? voltageColor(c.v2 ?? 0) : '#cbd5e1';

        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        if (c.type === 'text') {
          ctx.fillStyle = '#cbd5e1';
          ctx.font = '600 12px "Segoe UI", sans-serif';
          ctx.textAlign = 'left';
          ctx.fillText(c.label || '', px1, py1 + 4);
          continue;
        }

        const dx = px2 - px1;
        const dy = py2 - py1;
        const len = Math.hypot(dx, dy) || 1;
        const ux = dx / len;
        const uy = dy / len;
        const nx = -uy;
        const ny = ux;
        const mx = (px1 + px2) / 2;
        const my = (py1 + py2) / 2;

        if (isSel) {
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.38)';
          ctx.lineWidth = 9;
          ctx.beginPath();
          ctx.moveTo(px1, py1);
          ctx.lineTo(px2, py2);
          ctx.stroke();
        }

        if (c.type === 'wire' || c.type === 'probe' || c.type === 'tline') {
          ctx.strokeStyle = c.type === 'tline' ? '#38bdf8' : col1;
          ctx.lineWidth = c.type === 'tline' ? 4.5 : 2.3;
          ctx.beginPath();
          ctx.moveTo(px1, py1);
          ctx.lineTo(px2, py2);
          ctx.stroke();
          if (c.type === 'tline' && c.pins && c.pins.length >= 4) {
            ctx.strokeStyle = '#64748b';
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.moveTo(sx(c.pins[1].x), sy(c.pins[1].y));
            ctx.lineTo(sx(c.pins[3].x), sy(c.pins[3].y));
            ctx.stroke();
          } else if (c.type === 'probe') {
            ctx.fillStyle = col1;
            ctx.beginPath();
            ctx.arc(px2, py2, 4.5, 0, Math.PI * 2);
            ctx.fill();
          }
        } else if (c.type === 'net_label') {
          ctx.strokeStyle = col1;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(px1, py1);
          ctx.lineTo(px2, py2);
          ctx.stroke();
          ctx.fillStyle = '#0f172a';
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 1.4;
          const tag = c.netTag || c.label || 'NET';
          ctx.font = 'bold 10px "Consolas", monospace';
          const tw = ctx.measureText(tag).width + 8;
          ctx.fillRect(px2 - tw / 2, py2 - 8, tw, 15);
          ctx.strokeRect(px2 - tw / 2, py2 - 8, tw, 15);
          ctx.fillStyle = '#38bdf8';
          ctx.textAlign = 'center';
          ctx.fillText(tag, px2, py2 + 3);
        } else if (c.type === 'ground') {
          ctx.strokeStyle = '#94a3b8';
          ctx.lineWidth = 2.1;
          ctx.beginPath();
          ctx.moveTo(px1, py1);
          ctx.lineTo(px1, py1 + 11);
          ctx.moveTo(px1 - 9, py1 + 11);
          ctx.lineTo(px1 + 9, py1 + 11);
          ctx.moveTo(px1 - 6, py1 + 15);
          ctx.lineTo(px1 + 6, py1 + 15);
          ctx.moveTo(px1 - 3, py1 + 19);
          ctx.lineTo(px1 + 3, py1 + 19);
          ctx.stroke();
        } else if (c.type === 'rail') {
          ctx.strokeStyle = col1;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(px1, py1);
          ctx.lineTo(px2, py2);
          ctx.stroke();
          ctx.fillStyle = '#0b0e14';
          ctx.strokeStyle = c.wave === 'ac' ? '#22c55e' : col1;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(px2, py2, 10, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#f8fafc';
          ctx.font = 'bold 9.5px "Consolas", monospace';
          ctx.textAlign = 'center';
          ctx.fillText(c.wave === 'ac' ? '~' : `${c.value}V`, px2, py2 + 3.5);
        } else if (c.type === 'resistor') {
          const span = Math.min(14, len * 0.36);
          ctx.strokeStyle = col1;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(px1, py1);
          ctx.lineTo(mx - ux * span, my - uy * span);
          ctx.stroke();
          ctx.strokeStyle = col2;
          ctx.beginPath();
          ctx.moveTo(mx + ux * span, my + uy * span);
          ctx.lineTo(px2, py2);
          ctx.stroke();

          ctx.strokeStyle = '#e2e8f0';
          ctx.lineWidth = 1.9;
          ctx.beginPath();
          ctx.moveTo(mx - ux * span, my - uy * span);
          const zigSteps = 5;
          for (let s = 0; s < zigSteps; s++) {
            const frac = (s + 0.5) / zigSteps;
            const along = -span + frac * 2 * span;
            const sign = s % 2 === 0 ? 1 : -1;
            ctx.lineTo(mx + ux * along + nx * (sign * 5), my + uy * along + ny * (sign * 5));
          }
          ctx.lineTo(mx + ux * span, my + uy * span);
          ctx.stroke();
        } else if (c.type === 'lamp') {
          const pwr = Math.abs((c.v1 ?? 0) - (c.v2 ?? 0)) * Math.abs(c.current ?? 0);
          const glow = Math.min(1, pwr / 0.25);
          ctx.strokeStyle = col1;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(px1, py1);
          ctx.lineTo(mx - ux * 13, my - uy * 13);
          ctx.stroke();
          ctx.strokeStyle = col2;
          ctx.beginPath();
          ctx.moveTo(mx + ux * 13, my + uy * 13);
          ctx.lineTo(px2, py2);
          ctx.stroke();
          if (glow > 0.05) {
            ctx.fillStyle = `rgba(250, 204, 21, ${(0.18 + glow * 0.5).toFixed(2)})`;
            ctx.beginPath();
            ctx.arc(mx, my, 16, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.strokeStyle = '#e2e8f0';
          ctx.beginPath();
          ctx.arc(mx, my, 12, 0, Math.PI * 2);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(mx - 6, my - 6);
          ctx.lineTo(mx + 6, my + 6);
          ctx.moveTo(mx + 6, my - 6);
          ctx.lineTo(mx - 6, my + 6);
          ctx.stroke();
        } else if (c.type === 'potentiometer') {
          const span = Math.min(14, len * 0.36);
          ctx.strokeStyle = col1;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(px1, py1);
          ctx.lineTo(mx - ux * span, my - uy * span);
          ctx.stroke();
          ctx.strokeStyle = col2;
          ctx.beginPath();
          ctx.moveTo(mx + ux * span, my + uy * span);
          ctx.lineTo(px2, py2);
          ctx.stroke();
          ctx.strokeStyle = '#e2e8f0';
          ctx.lineWidth = 1.9;
          ctx.beginPath();
          ctx.moveTo(mx - ux * span, my - uy * span);
          for (let s = 0; s < 5; s++) {
            const along = -span + ((s + 0.5) / 5) * 2 * span;
            const sign = s % 2 === 0 ? 1 : -1;
            ctx.lineTo(mx + ux * along + nx * (sign * 5.5), my + uy * along + ny * (sign * 5.5));
          }
          ctx.lineTo(mx + ux * span, my + uy * span);
          ctx.stroke();

          const px3 = sx(c.x3 ?? c.x2 + 2);
          const py3 = sy(c.y3 ?? (c.y1 + c.y2) / 2);
          const wx = mx + ux * (((c.wiper ?? 0.5) - 0.5) * 2 * span);
          const wy = my + uy * (((c.wiper ?? 0.5) - 0.5) * 2 * span);
          const wvx = wx - px3;
          const wvy = wy - py3;
          const wlen = Math.hypot(wvx, wvy) || 1;
          const wux = wvx / wlen;
          const wuy = wvy / wlen;
          ctx.strokeStyle = voltageColor(c.v3 ?? 0);
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(px3, py3);
          ctx.lineTo(wx, wy);
          ctx.stroke();
          ctx.fillStyle = '#38bdf8';
          ctx.beginPath();
          ctx.moveTo(wx, wy);
          ctx.lineTo(wx - wux * 7 - wuy * 3.5, wy - wuy * 7 + wux * 3.5);
          ctx.lineTo(wx - wux * 7 + wuy * 3.5, wy - wuy * 7 - wux * 3.5);
          ctx.closePath();
          ctx.fill();
        } else if (c.type === 'current_source') {
          const rad = Math.min(13, len * 0.35);
          ctx.strokeStyle = col1;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(px1, py1);
          ctx.lineTo(mx - ux * rad, my - uy * rad);
          ctx.stroke();
          ctx.strokeStyle = col2;
          ctx.beginPath();
          ctx.moveTo(mx + ux * rad, my + uy * rad);
          ctx.lineTo(px2, py2);
          ctx.stroke();
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(mx, my, rad, 0, Math.PI * 2);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(mx - ux * (rad * 0.6), my - uy * (rad * 0.6));
          ctx.lineTo(mx + ux * (rad * 0.6), my + uy * (rad * 0.6));
          ctx.stroke();
        } else if (c.type === 'transformer') {
          const sP1x = px1;
          const sP1y = py1;
          const sP2x = px2;
          const sP2y = py2;
          const sS1x = c.pins && c.pins.length >= 4 ? sx(c.pins[2].x) : sx(c.x3 ?? c.x2 + 2);
          const sS1y = c.pins && c.pins.length >= 4 ? sy(c.pins[2].y) : sy(c.y3 ?? c.y1);
          const sS2x = c.pins && c.pins.length >= 4 ? sx(c.pins[3].x) : sS1x;
          const sS2y = c.pins && c.pins.length >= 4 ? sy(c.pins[3].y) : sS1y + 24;
          ctx.strokeStyle = col1;
          ctx.lineWidth = 2.1;
          ctx.beginPath();
          ctx.moveTo(sP1x, sP1y);
          ctx.lineTo(sP2x, sP2y);
          ctx.stroke();
          ctx.strokeStyle = voltageColor(c.v3 ?? 0);
          ctx.beginPath();
          ctx.moveTo(sS1x, sS1y);
          ctx.lineTo(sS2x, sS2y);
          ctx.stroke();
          const cx = (sP1x + sS1x) / 2;
          const cy = (sP1y + sP2y) / 2;
          ctx.strokeStyle = '#94a3b8';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(cx - 2, Math.min(sP1y, sS1y));
          ctx.lineTo(cx - 2, Math.max(sP2y, sS2y));
          ctx.moveTo(cx + 3, Math.min(sP1y, sS1y));
          ctx.lineTo(cx + 3, Math.max(sP2y, sS2y));
          ctx.stroke();
          ctx.fillStyle = '#e2e8f0';
          ctx.beginPath();
          ctx.arc(cx - 6, cy - 4, 2.2, 0, Math.PI * 2);
          ctx.arc(cx + 7, cy - 4, 2.2, 0, Math.PI * 2);
          ctx.fill();
        } else if (c.type === 'capacitor') {
          const gap = Math.min(4.5, len * 0.14);
          const plate = Math.min(11, len * 0.35);
          ctx.strokeStyle = col1;
          ctx.lineWidth = 2.3;
          ctx.beginPath();
          ctx.moveTo(px1, py1);
          ctx.lineTo(mx - ux * gap, my - uy * gap);
          ctx.moveTo(mx - ux * gap - nx * plate, my - uy * gap - ny * plate);
          ctx.lineTo(mx - ux * gap + nx * plate, my - uy * gap + ny * plate);
          ctx.stroke();

          ctx.strokeStyle = col2;
          ctx.beginPath();
          ctx.moveTo(mx + ux * gap - nx * plate, my + uy * gap - ny * plate);
          ctx.lineTo(mx + ux * gap + nx * plate, my + uy * gap + ny * plate);
          ctx.moveTo(mx + ux * gap, my + uy * gap);
          ctx.lineTo(px2, py2);
          ctx.stroke();
        } else if (c.type === 'inductor') {
          const span = Math.min(16, len * 0.38);
          ctx.strokeStyle = col1;
          ctx.lineWidth = 2.3;
          ctx.beginPath();
          ctx.moveTo(px1, py1);
          ctx.lineTo(mx - ux * span, my - uy * span);
          ctx.stroke();
          ctx.strokeStyle = col2;
          ctx.beginPath();
          ctx.moveTo(mx + ux * span, my + uy * span);
          ctx.lineTo(px2, py2);
          ctx.stroke();
          ctx.strokeStyle = '#e2e8f0';
          ctx.lineWidth = 2;
          const ang = Math.atan2(dy, dx);
          const rad = (2 * span) / 8;
          for (let k = 0; k < 4; k++) {
            const cxArc = mx + ux * (-span + rad + k * 2 * rad);
            const cyArc = my + uy * (-span + rad + k * 2 * rad);
            ctx.beginPath();
            ctx.arc(cxArc, cyArc, rad, ang + Math.PI, ang, false);
            ctx.stroke();
          }
        } else if (c.type === 'dc_source') {
          const gap = Math.min(4.5, len * 0.14);
          ctx.strokeStyle = col1;
          ctx.lineWidth = 2.3;
          ctx.beginPath();
          ctx.moveTo(px1, py1);
          ctx.lineTo(mx - ux * gap, my - uy * gap);
          ctx.moveTo(mx - ux * gap - nx * 7, my - uy * gap - ny * 7);
          ctx.lineTo(mx - ux * gap + nx * 7, my - uy * gap + ny * 7);
          ctx.stroke();
          ctx.strokeStyle = col2;
          ctx.lineWidth = 2.8;
          ctx.beginPath();
          ctx.moveTo(mx + ux * gap - nx * 13, my + uy * gap - ny * 13);
          ctx.lineTo(mx + ux * gap + nx * 13, my + uy * gap + ny * 13);
          ctx.moveTo(mx + ux * gap, my + uy * gap);
          ctx.lineTo(px2, py2);
          ctx.stroke();
        } else if (c.type === 'ac_source' || c.type === 'clock_source') {
          const rad = Math.min(13, len * 0.34);
          ctx.strokeStyle = col1;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(px1, py1);
          ctx.lineTo(mx - ux * rad, my - uy * rad);
          ctx.stroke();
          ctx.strokeStyle = col2;
          ctx.beginPath();
          ctx.moveTo(mx + ux * rad, my + uy * rad);
          ctx.lineTo(px2, py2);
          ctx.stroke();
          ctx.strokeStyle = c.type === 'clock_source' ? '#38bdf8' : '#22c55e';
          ctx.beginPath();
          ctx.arc(mx, my, rad, 0, Math.PI * 2);
          ctx.stroke();
          ctx.beginPath();
          if (c.type === 'ac_source') {
            ctx.moveTo(mx - rad * 0.55, my);
            ctx.quadraticCurveTo(mx - rad * 0.25, my - rad * 0.5, mx, my);
            ctx.quadraticCurveTo(mx + rad * 0.25, my + rad * 0.5, mx + rad * 0.55, my);
          } else {
            ctx.moveTo(mx - 6, my + 3);
            ctx.lineTo(mx - 3, my + 3);
            ctx.lineTo(mx - 3, my - 4);
            ctx.lineTo(mx + 3, my - 4);
            ctx.lineTo(mx + 3, my + 3);
            ctx.lineTo(mx + 6, my + 3);
          }
          ctx.stroke();
        } else if (c.type === 'logic_input' || c.type === 'logic_output') {
          const hi = c.type === 'logic_input' ? Boolean(c.state) : (c.v1 ?? 0) >= 2.5;
          ctx.strokeStyle = hi ? '#22c55e' : '#64748b';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(px1, py1);
          ctx.lineTo(px2, py2);
          ctx.stroke();
          ctx.fillStyle = hi ? '#16a34a' : '#1e293b';
          ctx.strokeStyle = '#94a3b8';
          ctx.fillRect(px2 - 10, py2 - 10, 20, 20);
          ctx.strokeRect(px2 - 10, py2 - 10, 20, 20);
          ctx.fillStyle = '#ffffff';
          ctx.font = 'bold 11px monospace';
          ctx.textAlign = 'center';
          ctx.fillText(c.type === 'logic_input' ? (hi ? '1' : '0') : hi ? 'H' : 'L', px2, py2 + 4);
        } else if (c.type === 'switch') {
          const span = Math.min(12, len * 0.35);
          ctx.strokeStyle = col1;
          ctx.lineWidth = 2.3;
          ctx.beginPath();
          ctx.moveTo(px1, py1);
          ctx.lineTo(mx - ux * span, my - uy * span);
          ctx.stroke();
          ctx.strokeStyle = col2;
          ctx.beginPath();
          ctx.moveTo(mx + ux * span, my + uy * span);
          ctx.lineTo(px2, py2);
          ctx.stroke();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.moveTo(mx - ux * span, my - uy * span);
          if (c.state) ctx.lineTo(mx + ux * span, my + uy * span);
          else ctx.lineTo(mx + ux * span * 0.8 + nx * 11, my + uy * span * 0.8 + ny * 11);
          ctx.stroke();
        } else if (c.type === 'spdt') {
          const px3 = sx(c.x3 ?? c.x2);
          const py3 = sy(c.y3 ?? c.y2 + 16);
          ctx.strokeStyle = col1;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(px1, py1);
          ctx.lineTo(c.state ? px2 : px3, c.state ? py2 : py3);
          ctx.stroke();
          ctx.fillStyle = '#e2e8f0';
          ctx.beginPath();
          ctx.arc(px2, py2, 3, 0, Math.PI * 2);
          ctx.arc(px3, py3, 3, 0, Math.PI * 2);
          ctx.fill();
        } else if (c.type === 'relay' && c.pins && c.pins.length >= 5) {
          const p = c.pins.map((pt) => [sx(pt.x), sy(pt.y)]);
          ctx.strokeStyle = col1;
          ctx.lineWidth = 2.1;
          ctx.beginPath();
          ctx.moveTo(p[0][0], p[0][1]);
          ctx.lineTo(p[1][0], p[1][1]);
          ctx.stroke();
          ctx.setLineDash([3, 3]);
          ctx.strokeStyle = '#64748b';
          ctx.beginPath();
          ctx.moveTo((p[0][0] + p[1][0]) / 2, (p[0][1] + p[1][1]) / 2);
          ctx.lineTo(p[2][0], p[2][1]);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.strokeStyle = '#f8fafc';
          ctx.lineWidth = 2.3;
          ctx.beginPath();
          ctx.moveTo(p[2][0], p[2][1]);
          ctx.lineTo(c.state ? p[4][0] : p[3][0], c.state ? p[4][1] : p[3][1]);
          ctx.stroke();
        } else if (c.type === 'diode' || c.type === 'zener' || c.type === 'led') {
          const h = Math.min(8, len * 0.25);
          ctx.strokeStyle = col1;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(px1, py1);
          ctx.lineTo(mx - ux * h, my - uy * h);
          ctx.stroke();
          ctx.strokeStyle = col2;
          ctx.beginPath();
          ctx.moveTo(mx + ux * h, my + uy * h);
          ctx.lineTo(px2, py2);
          ctx.stroke();
          const lit = c.type === 'led' && (c.current ?? 0) > 0.0015;
          if (lit) {
            ctx.fillStyle = 'rgba(250, 204, 21, 0.35)';
            ctx.beginPath();
            ctx.arc(mx, my, 15, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.fillStyle = c.type === 'led' ? (lit ? '#facc15' : '#713f12') : '#cbd5e1';
          ctx.beginPath();
          ctx.moveTo(mx - ux * h - nx * h, my - uy * h - ny * h);
          ctx.lineTo(mx - ux * h + nx * h, my - uy * h + ny * h);
          ctx.lineTo(mx + ux * h, my + uy * h);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = '#f8fafc';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(mx + ux * h - nx * h, my + uy * h - ny * h);
          ctx.lineTo(mx + ux * h + nx * h, my + uy * h + ny * h);
          if (c.type === 'zener') ctx.lineTo(mx + ux * (h + 3) + nx * (h + 3), my + uy * (h + 3) + ny * (h + 3));
          ctx.stroke();
        } else if (c.type === 'motor') {
          const rad = Math.min(16, len * 0.38);
          ctx.strokeStyle = col1;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(px1, py1);
          ctx.lineTo(mx - ux * rad, my - uy * rad);
          ctx.stroke();
          ctx.strokeStyle = col2;
          ctx.beginPath();
          ctx.moveTo(mx + ux * rad, my + uy * rad);
          ctx.lineTo(px2, py2);
          ctx.stroke();
          ctx.fillStyle = '#0f172a';
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 2.1;
          ctx.beginPath();
          ctx.arc(mx, my, rad, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          const ang = c.motorAngle ?? 0;
          ctx.strokeStyle = '#facc15';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(mx - rad * 0.65 * Math.cos(ang), my - rad * 0.65 * Math.sin(ang));
          ctx.lineTo(mx + rad * 0.65 * Math.cos(ang), my + rad * 0.65 * Math.sin(ang));
          ctx.stroke();
        } else if (c.type === 'opamp') {
          const px3 = sx(c.x3 ?? c.x2 + 2);
          const py3 = sy(c.y3 ?? c.y2);
          const pMidInX = (px1 + px2) / 2;
          const pMidInY = (py1 + py2) / 2;
          const oDx = px3 - pMidInX;
          const oDy = py3 - pMidInY;
          const oLen = Math.hypot(oDx, oDy) || 1;
          const oUx = oDx / oLen;
          const oUy = oDy / oLen;
          const oNx = -oUy;
          const oNy = oUx;
          const bx = pMidInX + oUx * (oLen * 0.25);
          const by = pMidInY + oUy * (oLen * 0.25);
          const tipX = pMidInX + oUx * (oLen * 0.78);
          const tipY = pMidInY + oUy * (oLen * 0.78);
          const halfH = Math.max(15, Math.min(26, Math.hypot(px2 - px1, py2 - py1) * 0.72));

          ctx.strokeStyle = col1;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(px1, py1);
          ctx.lineTo(bx + (px1 - pMidInX), by + (py1 - pMidInY));
          ctx.stroke();
          ctx.strokeStyle = col2;
          ctx.beginPath();
          ctx.moveTo(px2, py2);
          ctx.lineTo(bx + (px2 - pMidInX), by + (py2 - pMidInY));
          ctx.stroke();
          ctx.strokeStyle = voltageColor(c.v3 ?? 0);
          ctx.beginPath();
          ctx.moveTo(tipX, tipY);
          ctx.lineTo(px3, py3);
          ctx.stroke();

          ctx.fillStyle = '#0f172a';
          ctx.strokeStyle = '#e2e8f0';
          ctx.beginPath();
          ctx.moveTo(bx - oNx * halfH, by - oNy * halfH);
          ctx.lineTo(bx + oNx * halfH, by + oNy * halfH);
          ctx.lineTo(tipX, tipY);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#cbd5e1';
          ctx.font = 'bold 10px monospace';
          ctx.textAlign = 'center';
          ctx.fillText('+', bx + oUx * 6 + (px1 - pMidInX) * 0.45, by + oUy * 6 + (py1 - pMidInY) * 0.45 + 3);
          ctx.fillText('−', bx + oUx * 6 + (px2 - pMidInX) * 0.45, by + oUy * 6 + (py2 - pMidInY) * 0.45 + 3);
        } else if (c.type === 'npn' || c.type === 'pnp' || c.type === 'mosfet' || c.type === 'pmos') {
          const px3 = sx(c.x3 ?? c.x2);
          const py3 = sy(c.y3 ?? c.y2 + 16);
          const cxT = (px1 + (px2 + px3) / 2) / 2;
          const cyT = (py1 + (py2 + py3) / 2) / 2;
          ctx.strokeStyle = col1;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(px1, py1);
          ctx.lineTo(cxT, cyT);
          ctx.stroke();
          ctx.strokeStyle = c.type === 'pnp' || c.type === 'pmos' ? '#fb7185' : '#38bdf8';
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.moveTo(cxT, cyT - 10);
          ctx.lineTo(cxT, cyT + 10);
          ctx.stroke();
          ctx.strokeStyle = col2;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(cxT, cyT - 4);
          ctx.lineTo(px2, py2);
          ctx.stroke();
          ctx.strokeStyle = voltageColor(c.v3 ?? 0);
          ctx.beginPath();
          ctx.moveTo(cxT, cyT + 4);
          ctx.lineTo(px3, py3);
          ctx.stroke();
        } else if (c.type === 'timer555' && c.pins && c.pins.length >= 6) {
          const minPx = Math.min(...c.pins.map((p) => sx(p.x)));
          const maxPx = Math.max(...c.pins.map((p) => sx(p.x)));
          const minPy = Math.min(...c.pins.map((p) => sy(p.y)));
          const maxPy = Math.max(...c.pins.map((p) => sy(p.y)));
          ctx.fillStyle = '#0f172a';
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 2;
          ctx.fillRect(minPx + 4, minPy + 4, maxPx - minPx - 8, maxPy - minPy - 8);
          ctx.strokeRect(minPx + 4, minPy + 4, maxPx - minPx - 8, maxPy - minPy - 8);
          ctx.fillStyle = '#f8fafc';
          ctx.font = 'bold 13px "Consolas", monospace';
          ctx.textAlign = 'center';
          ctx.fillText('NE555', (minPx + maxPx) / 2, (minPy + maxPy) / 2 + 4);
        } else if (
          c.type === 'gate_and' ||
          c.type === 'gate_or' ||
          c.type === 'gate_xor' ||
          c.type === 'gate_nand' ||
          c.type === 'gate_nor' ||
          c.type === 'gate_not' ||
          c.type === 'dff' ||
          c.type === 'ic_chip'
        ) {
          const px3 = c.x3 !== undefined ? sx(c.x3) : px2;
          const py3 = c.y3 !== undefined ? sy(c.y3) : py2;
          const midX = c.type === 'gate_not' || c.type === 'ic_chip' ? mx : (px1 + px3) / 2;
          const midY = c.type === 'gate_not' || c.type === 'ic_chip' ? my : (py1 + py2) / 2;
          const boxW = isDense ? 28 : 42;
          const boxH = isDense ? 24 : 36;
          ctx.fillStyle = '#0f172a';
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 1.8;
          ctx.fillRect(midX - boxW / 2, midY - boxH / 2, boxW, boxH);
          ctx.strokeRect(midX - boxW / 2, midY - boxH / 2, boxW, boxH);
          ctx.strokeStyle = col1;
          ctx.beginPath();
          ctx.moveTo(px1, py1);
          ctx.lineTo(midX, py1);
          ctx.stroke();
          if (c.type !== 'gate_not' && c.type !== 'ic_chip') {
            ctx.strokeStyle = col2;
            ctx.beginPath();
            ctx.moveTo(px2, py2);
            ctx.lineTo(midX, py2);
            ctx.stroke();
          }
          ctx.strokeStyle = voltageColor(c.type === 'gate_not' || c.type === 'ic_chip' ? c.v2 ?? 0 : c.v3 ?? 0);
          ctx.beginPath();
          ctx.moveTo(midX, midY);
          ctx.lineTo(px3, py3);
          ctx.stroke();
          ctx.fillStyle = '#f8fafc';
          ctx.font = `bold ${isDense ? 8.5 : 10}px monospace`;
          ctx.textAlign = 'center';
          const tag = c.label || (c.type === 'dff' ? 'D-FF' : c.type.replace('gate_', '').toUpperCase());
          ctx.fillText(tag.slice(0, 7), midX, midY + 3.5);
        }

        // Endpoint junction solder nodes
        const deg1 = pinCounts.get(`${Math.round(c.x1)},${Math.round(c.y1)}`) ?? 1;
        ctx.fillStyle = deg1 >= 3 ? '#f8fafc' : 'rgba(226, 232, 240, 0.78)';
        ctx.beginPath();
        ctx.arc(px1, py1, deg1 >= 3 ? 3.3 : 1.9, 0, Math.PI * 2);
        ctx.fill();
        if (c.type !== 'ground' && c.type !== 'rail' && c.type !== 'net_label') {
          const deg2 = pinCounts.get(`${Math.round(c.x2)},${Math.round(c.y2)}`) ?? 1;
          ctx.fillStyle = deg2 >= 3 ? '#f8fafc' : 'rgba(226, 232, 240, 0.78)';
          ctx.beginPath();
          ctx.arc(px2, py2, deg2 >= 3 ? 3.3 : 1.9, 0, Math.PI * 2);
          ctx.fill();
        }

        // Component value label (compact mode avoids clutter on 50+ element ICs)
        const showLabel =
          c.type !== 'wire' &&
          c.type !== 'ground' &&
          c.type !== 'net_label' &&
          c.type !== 'probe' &&
          c.type !== 'ic_chip' &&
          c.type !== 'timer555' &&
          (!isDense || c.type === 'potentiometer' || c.type === 'rail' || c.type === 'dc_source' || c.type === 'ac_source');
        if (showLabel) {
          const txt = formatVal(c);
          const lx = mx + nx * 16;
          const ly = my + ny * 16 + 4;
          ctx.font = '600 10.5px "Consolas", monospace';
          const tw = ctx.measureText(txt).width;
          ctx.fillStyle = 'rgba(5, 7, 10, 0.85)';
          ctx.fillRect(lx - tw / 2 - 3, ly - 10, tw + 6, 13);
          ctx.fillStyle = '#f1f5f9';
          ctx.textAlign = 'center';
          ctx.fillText(txt, lx, ly);
        }

        // Animated yellow current dots (skip synthetic diagonal IC boxes)
        const cur = c.current ?? 0;
        const skipDots =
          c.type === 'ground' ||
          c.type === 'rail' ||
          c.type === 'opamp' ||
          c.type === 'timer555' ||
          c.type === 'ic_chip' ||
          c.type === 'dff' ||
          c.type === 'relay' ||
          c.type === 'spdt' ||
          c.type.startsWith('gate_');
        if (showCurrentDots && !skipDots && Math.abs(cur) > 1e-4) {
          const dir = cur >= 0 ? 1 : -1;
          const spacing = 22;
          const phase = (((dotShift * dir * Math.min(3, Math.max(0.4, Math.abs(cur) * 25))) % spacing) + spacing) % spacing;
          ctx.fillStyle = '#facc15';
          for (let d = phase; d < len; d += spacing) {
            ctx.fillRect(px1 + ux * d - 2, py1 + uy * d - 2, 4, 4);
          }
        }
      }

      if (dragPreview) {
        ctx.strokeStyle = '#38bdf8';
        ctx.setLineDash([5, 4]);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(sx(dragPreview.x1), sy(dragPreview.y1));
        ctx.lineTo(sx(dragPreview.x2), sy(dragPreview.y2));
        ctx.stroke();
        ctx.setLineDash([]);
      }
    };

    const tick = () => {
      if (cancelled) return;
      const now = performance.now();
      if (running) {
        const heavy = compsRef.current.length > 75;
        const subSteps = heavy ? 1 : speedMult * 2;
        for (let s = 0; s < subSteps; s++) {
          simTimeRef.current += dt;
          stepCircuitSimulation(compsRef.current, simTimeRef.current, dt);
          if (performance.now() - now > 5) break;
        }
        dotOffsetRef.current += 0.55 * speedMult;

        for (const sid of scopeIds) {
          const target = compsRef.current.find((c) => c.id === sid);
          if (!target) continue;
          let ch = scopesMapRef.current.get(sid);
          if (!ch) {
            ch = {
              compId: sid,
              label: `${formatVal(target)} (${target.type.replace('_', ' ')})`,
              voltageTrace: [],
              currentTrace: [],
              maxV: 0,
              maxI: 0,
            };
            scopesMapRef.current.set(sid, ch);
          }
          const vDrop =
            target.type === 'rail' || target.type === 'probe' || target.type === 'logic_output'
              ? target.v1 ?? 0
              : target.v3 !== undefined
                ? target.v3
                : (target.v1 ?? 0) - (target.v2 ?? 0);
          const iVal = target.current ?? 0;
          ch.voltageTrace.push(vDrop);
          ch.currentTrace.push(iVal);
          if (ch.voltageTrace.length > 180) ch.voltageTrace.shift();
          if (ch.currentTrace.length > 180) ch.currentTrace.shift();
          ch.maxV = Math.max(0.001, ...ch.voltageTrace.map((v) => Math.abs(v)));
          ch.maxI = Math.max(0.0001, ...ch.currentTrace.map((v) => Math.abs(v)));
        }

        if (now - lastUiSync >= 140) {
          lastUiSync = now;
          setSimTime(simTimeRef.current);
          setScopeSnapshot(
            scopeIds
              .map((id) => scopesMapRef.current.get(id))
              .filter((x): x is ScopeChannel => Boolean(x))
          );
        }
      }
      renderCanvas();
      timerId = window.setTimeout(() => {
        if (!cancelled) rafId = window.requestAnimationFrame(tick);
      }, 24);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
      if (timerId !== null) window.clearTimeout(timerId);
    };
  }, [running, speedMult, dt, scopeIds, selectedId, showCurrentDots, showVoltageColor, showGrid, dragPreview]);

  const toGrid = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const rawX = ((e.clientX - rect.left) * CANVAS_W) / rect.width;
    const rawY = ((e.clientY - rect.top) * CANVAS_H) / rect.height;
    const vt = viewRef.current;
    const wx = (rawX - vt.offX) / vt.scale;
    const wy = (rawY - vt.offY) / vt.scale;
    const snap = (v: number) => Math.round(v / vt.stepPx) * vt.stepPx;
    return {
      gx: vt.stepPx === 1 ? Math.max(1, Math.min(COLS - 1, Math.round(wx))) : snap(wx),
      gy: vt.stepPx === 1 ? Math.max(1, Math.min(ROWS - 1, Math.round(wy))) : snap(wy),
      rawX,
      rawY,
    };
  };

  const findHitComponent = (rawX: number, rawY: number): CircuitComponent | null => {
    const vt = viewRef.current;
    const sx = (wx: number) => wx * vt.scale + vt.offX;
    const sy = (wy: number) => wy * vt.scale + vt.offY;
    let best: CircuitComponent | null = null;
    let bestDist = 20;
    for (const c of comps) {
      if (c.type === 'text') continue;
      const x1 = sx(c.x1);
      const y1 = sy(c.y1);
      const x2 = sx(c.x2);
      const y2 = sy(c.y2);
      const l2 = (x2 - x1) ** 2 + (y2 - y1) ** 2;
      let d = Math.hypot(rawX - x1, rawY - y1);
      if (l2 > 0) {
        const t = Math.max(0, Math.min(1, ((rawX - x1) * (x2 - x1) + (rawY - y1) * (y2 - y1)) / l2));
        d = Math.hypot(rawX - (x1 + t * (x2 - x1)), rawY - (y1 + t * (y2 - y1)));
      }
      if (d < bestDist) {
        bestDist = d;
        best = c;
      }
    }
    return best;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    setOpenMenu(null);
    const pt = toGrid(e);
    if (drawMode === 'select') {
      const hit = findHitComponent(pt.rawX, pt.rawY);
      if (hit) {
        setSelectedId(hit.id);
        if (hit.type === 'switch' || hit.type === 'spdt' || hit.type === 'logic_input') {
          pushUndo(comps);
          setComps((prev) =>
            prev.map((c) => (c.id === hit.id ? { ...c, state: !c.state } : c))
          );
        }
      } else {
        setSelectedId(null);
      }
      return;
    }
    dragStartRef.current = { gx: pt.gx, gy: pt.gy };
    setDragPreview({ x1: pt.gx, y1: pt.gy, x2: pt.gx, y2: pt.gy });
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragStartRef.current) return;
    const pt = toGrid(e);
    setDragPreview({
      x1: dragStartRef.current.gx,
      y1: dragStartRef.current.gy,
      x2: pt.gx,
      y2: pt.gy,
    });
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragStartRef.current || drawMode === 'select') return;
    const pt = toGrid(e);
    const { gx: x1, gy: y1 } = dragStartRef.current;
    const x2 = pt.gx;
    const y2 = pt.gy;
    dragStartRef.current = null;
    setDragPreview(null);

    if (drawMode !== 'ground' && x1 === x2 && y1 === y2) return;
    const step = view.stepPx;
    const meta = DRAW_ITEMS.find((d) => d.type === drawMode);
    const newComp: CircuitComponent = {
      id: `c_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      type: drawMode,
      x1,
      y1,
      x2: drawMode === 'ground' ? x1 : x2,
      y2: drawMode === 'ground' ? y1 + step : y2,
      value: meta?.defaultVal ?? 100,
      freq: meta?.defaultFreq,
      state: drawMode === 'switch' || drawMode === 'spdt' || drawMode === 'logic_input' ? true : undefined,
    };
    if (
      drawMode === 'opamp' ||
      drawMode === 'npn' ||
      drawMode === 'pnp' ||
      drawMode === 'mosfet' ||
      drawMode === 'pmos' ||
      drawMode === 'gate_and' ||
      drawMode === 'gate_or' ||
      drawMode === 'gate_xor' ||
      drawMode === 'gate_nand' ||
      drawMode === 'gate_nor' ||
      drawMode === 'dff'
    ) {
      newComp.x2 = x1;
      newComp.y2 = y1 + 2 * step;
      newComp.x3 = x2 === x1 ? x1 + 4 * step : x2;
      newComp.y3 = y1 + step;
    } else if (drawMode === 'potentiometer') {
      newComp.x3 = x1 + 2 * step;
      newComp.y3 = Math.round((y1 + y2) / 2);
      newComp.wiper = 0.5;
    } else if (drawMode === 'transformer') {
      newComp.x3 = x1 + 3 * step;
      newComp.y3 = y1;
    }

    pushUndo(comps);
    setComps((prev) => [...prev, newComp]);
    setSelectedId(newComp.id);
  };

  const selectedComp = comps.find((c) => c.id === selectedId) || null;

  const filteredPresets = useMemo(() => {
    const q = circuitSearch.trim().toLowerCase();
    if (!q) return [];
    return Object.values(circuitMap)
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          (p.categoryPath && p.categoryPath.join(' ').toLowerCase().includes(q))
      )
      .slice(0, 32);
  }, [circuitSearch, circuitMap]);

  // Compute cascading submenu columns from hoveredPath
  const menuColumns = useMemo(() => {
    const cols: { title: string; depth: number; nodes: CircuitMenuNode[] }[] = [
      { title: 'All Categories', depth: 0, nodes: menuTree },
    ];
    let curList = menuTree;
    for (let d = 0; d < hoveredPath.length; d++) {
      const match = curList.find((n) => n.type === 'submenu' && n.name === hoveredPath[d]);
      if (match && match.items) {
        cols.push({ title: match.name, depth: d + 1, nodes: match.items });
        curList = match.items;
      } else {
        break;
      }
    }
    return cols;
  }, [menuTree, hoveredPath]);

  const compStats = useMemo(() => {
    let passive = 0;
    let active = 0;
    let logic = 0;
    for (const c of comps) {
      if (c.type === 'resistor' || c.type === 'capacitor' || c.type === 'inductor' || c.type === 'potentiometer' || c.type === 'transformer') passive++;
      else if (c.type === 'diode' || c.type === 'zener' || c.type === 'led' || c.type === 'opamp' || c.type === 'npn' || c.type === 'pnp' || c.type === 'mosfet' || c.type === 'pmos' || c.type === 'timer555') active++;
      else if (c.type.startsWith('gate_') || c.type === 'dff' || c.type === 'ic_chip' || c.type === 'logic_input' || c.type === 'logic_output') logic++;
    }
    return { passive, active, logic };
  }, [comps]);

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify({ preset: preset.name, timeStep: dt, components: comps, scopeIds }, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${preset.id || 'mind-circuit'}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setOpenMenu(null);
  };

  const handleExportPng = () => {
    if (!canvasRef.current) return;
    const url = canvasRef.current.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `${preset.id || 'mind-circuit'}.png`;
    a.click();
    setOpenMenu(null);
  };

  const handleExportCsv = () => {
    const rows = ['sample,channel,voltage_V,current_A'];
    scopeSnapshot.forEach((ch) => {
      ch.voltageTrace.forEach((v, idx) => {
        rows.push(`${idx},"${ch.label}",${v.toFixed(6)},${(ch.currentTrace[idx] ?? 0).toFixed(6)}`);
      });
    });
    const blob = new Blob([rows.join('\n')], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${preset.id || 'scope'}-waveforms.csv`;
    a.click();
    URL.revokeObjectURL(url);
    setOpenMenu(null);
  };

  const computeCircuitEquationsInMind = () => {
    const r = comps.find((c) => c.type === 'resistor');
    const l = comps.find((c) => c.type === 'inductor');
    const c = comps.find((c) => c.type === 'capacitor');
    if (r && l && c) {
      onSolveInMind(`bode rlc R=${r.value} L=${l.value} C=${c.value}`);
      return;
    }
    const v = comps.find((comp) => comp.type === 'dc_source' || comp.type === 'rail');
    if (v && r) {
      onSolveInMind(`ohms law V=${Math.abs(v.value) || 5} R=${r.value}`);
      return;
    }
    onSolveInMind('bode rlc R=100 L=1 C=15e-6');
  };

  return (
    <section className="circuit-lab-shell" aria-label="Electronics Circuit Simulator">
      <div className="cl-menubar">
        <div className="cl-menus">
          {/* File */}
          <div className="cl-menu-wrap">
            <button type="button" className={`cl-menu-btn ${openMenu === 'file' ? 'active' : ''}`} onClick={() => setOpenMenu((m) => (m === 'file' ? null : 'file'))}>
              File
            </button>
            {openMenu === 'file' && (
              <div className="cl-dropdown">
                <button type="button" onClick={() => loadPreset(circuitMap.blank || DEFAULT_PRESET)}>New Blank Circuit</button>
                <button type="button" onClick={() => loadPreset(preset)}>Reset Current Circuit</button>
                <button type="button" onClick={handleExportJson}>Export Circuit JSON</button>
                <button type="button" onClick={() => fileInputRef.current?.click()}>Import Circuit JSON…</button>
                <button type="button" onClick={handleExportPng}>Save Schematic PNG</button>
              </div>
            )}
          </div>

          {/* Edit */}
          <div className="cl-menu-wrap">
            <button type="button" className={`cl-menu-btn ${openMenu === 'edit' ? 'active' : ''}`} onClick={() => setOpenMenu((m) => (m === 'edit' ? null : 'edit'))}>
              Edit
            </button>
            {openMenu === 'edit' && (
              <div className="cl-dropdown">
                <button
                  type="button"
                  disabled={undoStack.length === 0}
                  onClick={() => {
                    const prev = undoStack[undoStack.length - 1];
                    if (!prev) return;
                    setRedoStack((r) => [...r, comps]);
                    setUndoStack((u) => u.slice(0, -1));
                    setComps(prev);
                    setOpenMenu(null);
                  }}
                >
                  Undo ({undoStack.length})
                </button>
                <button
                  type="button"
                  disabled={redoStack.length === 0}
                  onClick={() => {
                    const nxt = redoStack[redoStack.length - 1];
                    if (!nxt) return;
                    setUndoStack((u) => [...u, comps]);
                    setRedoStack((r) => r.slice(0, -1));
                    setComps(nxt);
                    setOpenMenu(null);
                  }}
                >
                  Redo ({redoStack.length})
                </button>
                <button type="button" onClick={() => { setDrawMode('select'); setOpenMenu(null); }}>Select / Toggle Mode</button>
                <button
                  type="button"
                  disabled={!selectedId}
                  onClick={() => {
                    if (!selectedId) return;
                    pushUndo(comps);
                    setComps((prev) => prev.filter((c) => c.id !== selectedId));
                    setSelectedId(null);
                    setOpenMenu(null);
                  }}
                >
                  Delete Selected Component
                </button>
              </div>
            )}
          </div>

          {/* Draw */}
          <div className="cl-menu-wrap">
            <button type="button" className={`cl-menu-btn ${openMenu === 'draw' ? 'active' : ''}`} onClick={() => setOpenMenu((m) => (m === 'draw' ? null : 'draw'))}>
              Draw
            </button>
            {openMenu === 'draw' && (
              <div className="cl-dropdown cl-dropdown-scroll">
                {DRAW_ITEMS.map((item) => (
                  <button
                    key={item.type}
                    type="button"
                    className={drawMode === item.type ? 'selected-item' : ''}
                    onClick={() => {
                      setDrawMode(item.type);
                      setOpenMenu(null);
                    }}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Scopes */}
          <div className="cl-menu-wrap">
            <button type="button" className={`cl-menu-btn ${openMenu === 'scopes' ? 'active' : ''}`} onClick={() => setOpenMenu((m) => (m === 'scopes' ? null : 'scopes'))}>
              Scopes
            </button>
            {openMenu === 'scopes' && (
              <div className="cl-dropdown">
                <button
                  type="button"
                  disabled={!selectedId}
                  onClick={() => {
                    if (selectedId && !scopeIds.includes(selectedId)) {
                      setScopeIds((s) => [...s, selectedId]);
                    }
                    setOpenMenu(null);
                  }}
                >
                  View Selected in Scope
                </button>
                <button type="button" onClick={() => { setShowScopes((s) => !s); setOpenMenu(null); }}>
                  {showScopes ? 'Hide Oscilloscopes' : 'Show Oscilloscopes'}
                </button>
                <button type="button" onClick={() => { setShowScopes(true); setShow2DScope((s) => !s); setOpenMenu(null); }}>
                  {show2DScope ? '✓ 2-D X-Y Lissajous Scope' : 'Enable 2-D X-Y Scope'}
                </button>
                <button type="button" onClick={() => { scopesMapRef.current.clear(); setScopeSnapshot([]); setOpenMenu(null); }}>
                  Reset Scope Buffers
                </button>
                <button type="button" onClick={handleExportCsv}>Export Waveforms CSV</button>
              </div>
            )}
          </div>

          {/* Options */}
          <div className="cl-menu-wrap">
            <button type="button" className={`cl-menu-btn ${openMenu === 'options' ? 'active' : ''}`} onClick={() => setOpenMenu((m) => (m === 'options' ? null : 'options'))}>
              Options
            </button>
            {openMenu === 'options' && (
              <div className="cl-dropdown">
                <button type="button" onClick={() => { setShowCurrentDots((v) => !v); setOpenMenu(null); }}>
                  {showCurrentDots ? '✓ ' : ''}Show Current Dots
                </button>
                <button type="button" onClick={() => { setShowVoltageColor((v) => !v); setOpenMenu(null); }}>
                  {showVoltageColor ? '✓ ' : ''}Show Voltage Color
                </button>
                <button type="button" onClick={() => { setShowGrid((v) => !v); setOpenMenu(null); }}>
                  {showGrid ? '✓ ' : ''}Show Snap Grid
                </button>
                <div className="cl-dropdown-divider" />
                {[0.0001, 0.0004, 0.0005, 0.001].map((stepVal) => (
                  <button
                    key={stepVal}
                    type="button"
                    onClick={() => {
                      setDt(stepVal);
                      setOpenMenu(null);
                    }}
                  >
                    {dt === stepVal ? '✓ ' : ''}Time step = {Math.round(stepVal * 1e6)} μs
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Tools */}
          <div className="cl-menu-wrap">
            <button type="button" className={`cl-menu-btn ${openMenu === 'tools' ? 'active' : ''}`} onClick={() => setOpenMenu((m) => (m === 'tools' ? null : 'tools'))}>
              Tools
            </button>
            {openMenu === 'tools' && (
              <div className="cl-dropdown">
                <button type="button" onClick={() => { setActiveLabTab('bode'); setOpenMenu(null); }}>
                  AC Frequency Sweep &amp; Bode Plotter
                </button>
                <button type="button" onClick={() => { setActiveLabTab('logic'); setOpenMenu(null); }}>
                  Digital Logic Timing &amp; Truth Table
                </button>
                <button type="button" onClick={() => { setActiveLabTab('kcl'); setOpenMenu(null); }}>
                  Symbolic KCL &amp; Thevenin Solver
                </button>
                <button type="button" onClick={() => { setActiveLabTab('spice'); setOpenMenu(null); }}>
                  SPICE (.cir) &amp; Lab Report Export
                </button>
                <button type="button" onClick={() => { handleStartQuest(activeQuest); setOpenMenu(null); }}>
                  Fault-Finding &amp; Tuning Quests ({completedQuests.length}/{CIRCUIT_QUESTS.length})
                </button>
                <div className="cl-dropdown-divider" />
                <button type="button" onClick={() => { computeCircuitEquationsInMind(); setOpenMenu(null); }}>
                  Analyze RLC / Bode in Mind →
                </button>
                <button type="button" onClick={() => { onSolveInMind('ohms law V=12 R=4'); setOpenMenu(null); }}>
                  Ohm&apos;s Law Solver in Mind →
                </button>
                <button type="button" onClick={() => { onSolveInMind("y'' + 2*y' + 5*y = 0"); setOpenMenu(null); }}>
                  RLC Differential Equation →
                </button>
              </div>
            )}
          </div>

          {/* Circuits — Complete Cascading Hierarchical Falstad Menu (367 Circuits) */}
          <div className="cl-menu-wrap">
            <button type="button" className={`cl-menu-btn ${openMenu === 'circuits' ? 'active' : ''}`} onClick={() => setOpenMenu((m) => (m === 'circuits' ? null : 'circuits'))}>
              Circuits ({catalogCount})
            </button>
            {openMenu === 'circuits' && (
              <div className="cl-circuits-mega">
                {menuColumns.map((col) => (
                  <div key={`${col.depth}-${col.title}`} className={col.depth === 0 ? 'cl-cats-col' : 'cl-casc-col'}>
                    {col.depth > 0 && <div className="cl-presets-heading">{col.title}</div>}
                    {col.nodes.map((node) => {
                      if (node.type === 'submenu') {
                        const isActiveSub = hoveredPath[col.depth] === node.name;
                        return (
                          <button
                            key={node.name}
                            type="button"
                            className={`cl-cat-item ${isActiveSub ? 'active' : ''}`}
                            onMouseEnter={() => {
                              setHoveredPath((prev) => [...prev.slice(0, col.depth), node.name]);
                            }}
                            onClick={() => {
                              setHoveredPath((prev) => [...prev.slice(0, col.depth), node.name]);
                            }}
                          >
                            <span>{node.name}</span>
                            <ChevronRight size={13} />
                          </button>
                        );
                      }
                      const cid = node.id || '';
                      const targetPreset = circuitMap[cid];
                      const isActive = preset.id === cid;
                      return (
                        <button
                          key={cid || node.name}
                          type="button"
                          className={`cl-cat-item cl-leaf-item ${isActive ? 'active' : ''}`}
                          onMouseEnter={() => {
                            setHoveredPath((prev) => prev.slice(0, col.depth));
                          }}
                          onClick={() => {
                            if (targetPreset) loadPreset(targetPreset);
                          }}
                        >
                          <span>{node.name}</span>
                        </button>
                      );
                    })}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="cl-search-wrap">
          <Search size={13} />
          <input
            type="text"
            placeholder={`Search all ${catalogCount} circuits…`}
            value={circuitSearch}
            onChange={(e) => setCircuitSearch(e.target.value)}
          />
          {filteredPresets.length > 0 && (
            <div className="cl-search-results">
              {filteredPresets.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    loadPreset(p);
                    setCircuitSearch('');
                  }}
                >
                  <span>{p.name}</span>
                  <small>{p.categoryPath ? p.categoryPath.join(' › ') : p.category}</small>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Interactive Toolbar + Quick Status */}
      <div className="cl-subbar">
        <div className="cl-subbar-left">
          <span className="cl-preset-title">{preset.name}</span>
          <span className="cl-mode-badge">
            {(preset.categoryPath && preset.categoryPath.join(' › ')) || preset.category} •{' '}
            <strong>{DRAW_ITEMS.find((d) => d.type === drawMode)?.label}</strong>
          </span>
        </div>
        <div className="cl-subbar-actions">
          <button type="button" className="cl-tool-btn" onClick={() => setRunning((r) => !r)}>
            {running ? <Pause size={14} /> : <Play size={14} />}
            <span>{running ? 'Pause' : 'Run'}</span>
          </button>
          <button type="button" className="cl-tool-btn" onClick={() => loadPreset(preset)}>
            <RotateCcw size={14} />
            <span>Reset</span>
          </button>
          <label className="cl-speed-wrap">
            <Sliders size={13} />
            <span>Speed {speedMult}×</span>
            <input type="range" min={1} max={6} value={speedMult} onChange={(e) => setSpeedMult(Number(e.target.value))} />
          </label>
          <button
            type="button"
            className={`cl-tool-btn cl-lab-toggle ${activeLabTab === 'bode' ? 'active' : ''}`}
            onClick={() => setActiveLabTab((t) => (t === 'bode' ? 'none' : 'bode'))}
            title="Sweep frequency 10 Hz – 100 kHz and plot Gain dB & Phase shift"
          >
            <Activity size={14} />
            <span>Bode Sweep</span>
          </button>
          <button
            type="button"
            className={`cl-tool-btn cl-lab-toggle ${activeLabTab === 'logic' ? 'active' : ''}`}
            onClick={() => setActiveLabTab((t) => (t === 'logic' ? 'none' : 'logic'))}
            title="Digital timing waveform traces and auto truth table"
          >
            <Cpu size={14} />
            <span>Logic Analyzer</span>
          </button>
          <button
            type="button"
            className={`cl-tool-btn cl-lab-toggle ${activeLabTab === 'kcl' ? 'active' : ''}`}
            onClick={() => setActiveLabTab((t) => (t === 'kcl' ? 'none' : 'kcl'))}
            title="Derive symbolic KCL nodal equations & Thevenin equivalent"
          >
            <Sigma size={14} />
            <span>KCL / Thevenin</span>
          </button>
          <button
            type="button"
            className={`cl-tool-btn cl-lab-toggle ${activeLabTab === 'spice' ? 'active' : ''}`}
            onClick={() => setActiveLabTab((t) => (t === 'spice' ? 'none' : 'spice'))}
            title="Import/export SPICE .cir netlist or download Markdown lab report"
          >
            <FileCode2 size={14} />
            <span>SPICE / Report</span>
          </button>
          <button
            type="button"
            className={`cl-tool-btn cl-lab-toggle ${activeLabTab === 'quests' ? 'active' : ''}`}
            onClick={() => {
              if (activeLabTab === 'quests') setActiveLabTab('none');
              else handleStartQuest(activeQuest);
            }}
            title="Open hands-on circuit tuning and fault diagnosis challenges"
          >
            <Wrench size={14} />
            <span>Quests ({completedQuests.length}/{CIRCUIT_QUESTS.length})</span>
          </button>
          {onShareCircuit && (
            <button
              type="button"
              className="cl-tool-btn"
              onClick={() => {
                onShareCircuit(preset.name, comps);
                setCopiedShare(true);
                window.setTimeout(() => setCopiedShare(false), 1800);
              }}
              title="Copy shareable URL permalink for this exact circuit"
            >
              <Share2 size={14} />
              <span>{copiedShare ? 'Copied!' : 'Share'}</span>
            </button>
          )}
          <button type="button" className="cl-solve-btn" onClick={computeCircuitEquationsInMind}>
            <Zap size={14} />
            <span>Solve in Mind</span>
          </button>
        </div>
      </div>

      {/* Main Canvas + Inspector */}
      <div className="cl-stage-grid">
        <div className="cl-canvas-frame">
          <canvas
            ref={canvasRef}
            width={CANVAS_W * DPR}
            height={CANVAS_H * DPR}
            className="cl-canvas"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
          />
        </div>

        <aside className="cl-inspector">
          <h4>Component Inspector</h4>
          {selectedComp ? (
            <div className="cl-insp-card">
              <div className="cl-insp-title">{selectedComp.type.replace('_', ' ').toUpperCase()}</div>
              <div className="cl-insp-stats mono">
                <div>V₁: {(selectedComp.v1 ?? 0).toFixed(3)} V</div>
                <div>V₂: {(selectedComp.v2 ?? 0).toFixed(3)} V</div>
                {selectedComp.v3 !== undefined && <div>V₃: {selectedComp.v3.toFixed(3)} V</div>}
                <div>I: {((selectedComp.current ?? 0) * 1000).toFixed(2)} mA</div>
                {selectedComp.type === 'motor' && (
                  <div>Speed: {((selectedComp.motorOmega ?? 0) * 9.55).toFixed(0)} RPM</div>
                )}
              </div>

              {(selectedComp.type === 'switch' || selectedComp.type === 'spdt' || selectedComp.type === 'logic_input') && (
                <button
                  type="button"
                  className="cl-insp-btn"
                  onClick={() =>
                    setComps((prev) =>
                      prev.map((c) => (c.id === selectedComp.id ? { ...c, state: !c.state } : c))
                    )
                  }
                >
                  Toggle State ({selectedComp.state ? 'ON / 1' : 'OFF / 0'})
                </button>
              )}

              {selectedComp.type !== 'wire' && selectedComp.type !== 'ground' && selectedComp.value > 0 && (
                <label className="cl-insp-field">
                  <span>
                    Value (
                    {selectedComp.type === 'capacitor'
                      ? 'F'
                      : selectedComp.type === 'inductor'
                        ? 'H'
                        : selectedComp.type === 'resistor' || selectedComp.type === 'potentiometer'
                          ? 'Ω'
                          : selectedComp.type === 'current_source'
                            ? 'A'
                            : 'V'}
                    )
                  </span>
                  <input
                    type="number"
                    step="any"
                    value={selectedComp.value}
                    onChange={(e) => {
                      const val = parseFloat(e.target.value);
                      if (!Number.isFinite(val)) return;
                      setComps((prev) =>
                        prev.map((c) => (c.id === selectedComp.id ? { ...c, value: val, label: undefined } : c))
                      );
                    }}
                  />
                </label>
              )}

              {selectedComp.type === 'potentiometer' && (
                <label className="cl-insp-field">
                  <span>Potentiometer Wiper ({Math.round((selectedComp.wiper ?? 0.5) * 100)}%)</span>
                  <input
                    type="range"
                    min={0.05}
                    max={0.95}
                    step={0.05}
                    value={selectedComp.wiper ?? 0.5}
                    onChange={(e) => {
                      const w = parseFloat(e.target.value);
                      setComps((prev) =>
                        prev.map((c) => (c.id === selectedComp.id ? { ...c, wiper: w, label: undefined } : c))
                      );
                    }}
                  />
                </label>
              )}

              {selectedComp.freq !== undefined && (
                <label className="cl-insp-field">
                  <span>{selectedComp.type === 'transformer' ? 'Turns Ratio' : 'Frequency (Hz)'}</span>
                  <input
                    type="number"
                    step="any"
                    value={selectedComp.freq}
                    onChange={(e) => {
                      const f = parseFloat(e.target.value);
                      if (!Number.isFinite(f)) return;
                      setComps((prev) =>
                        prev.map((c) => (c.id === selectedComp.id ? { ...c, freq: f, label: undefined } : c))
                      );
                    }}
                  />
                </label>
              )}

              <div className="cl-insp-actions">
                <button
                  type="button"
                  className="cl-insp-btn"
                  onClick={() => {
                    if (!scopeIds.includes(selectedComp.id)) {
                      setScopeIds((s) => [...s, selectedComp.id]);
                    }
                  }}
                >
                  <Activity size={13} />
                  <span>Add to Scope</span>
                </button>
                <button
                  type="button"
                  className="cl-insp-btn danger"
                  onClick={() => {
                    pushUndo(comps);
                    setComps((prev) => prev.filter((c) => c.id !== selectedId));
                    setSelectedId(null);
                  }}
                >
                  <Trash2 size={13} />
                  <span>Delete</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="cl-insp-study">
              <p className="cl-insp-empty">{preset.description || describeCircuit(preset)}</p>
              <div className="cl-bom-row mono">
                <span>Passive: {compStats.passive}</span>
                <span>Active: {compStats.active}</span>
                <span>Logic/IC: {compStats.logic}</span>
              </div>
              <p className="cl-insp-hint">
                Click any component, switch, logic input, or wire to inspect voltage/current or tune values. Browse all {catalogCount} Falstad schematics under <strong>Circuits</strong>.
              </p>
            </div>
          )}

          <div className="cl-quick-draw">
            <h5>Quick Draw Tools</h5>
            <div className="cl-quick-grid">
              {(['select', 'wire', 'resistor', 'potentiometer', 'capacitor', 'inductor', 'transformer', 'dc_source', 'ac_source', 'current_source', 'switch', 'diode', 'led', 'opamp', 'motor', 'ground'] as DrawMode[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  className={`cl-qbtn ${drawMode === t ? 'active' : ''}`}
                  onClick={() => setDrawMode(t)}
                >
                  {t === 'select' ? 'Select' : t === 'current_source' ? 'I source' : t.replace('_', ' ')}
                </button>
              ))}
            </div>
            <button type="button" className="cl-csv-btn" onClick={handleExportCsv}>
              <Download size={13} />
              <span>Export Scope CSV</span>
            </button>
          </div>
        </aside>
      </div>

      {activeLabTab === 'bode' && (
        <AcBodePanel comps={comps} selectedId={selectedId} presetName={preset.name} />
      )}
      {activeLabTab === 'logic' && <LogicAnalyzerPanel comps={comps} />}
      {activeLabTab === 'kcl' && <NodalKclPanel comps={comps} selectedId={selectedId} />}
      {activeLabTab === 'spice' && (
        <SpiceReportPanel
          comps={comps}
          presetName={preset.name}
          selectedId={selectedId}
          completedIds={completedQuests}
          onLoadSpiceComponents={(nextComps, title) => {
            loadPreset({
              id: 'spice-import',
              category: 'Misc Devices',
              name: title,
              description: 'SPICE .cir schematic imported into Mind Circuit Lab.',
              timeStep: 0.0003,
              scopeIds: [],
              components: nextComps,
            });
          }}
        />
      )}
      {activeLabTab === 'quests' && (
        <QuestsPanel
          comps={comps}
          simTime={simTime}
          activeQuest={activeQuest}
          completedIds={completedQuests}
          onSelectQuest={handleStartQuest}
          onMarkCompleted={handleMarkQuestCompleted}
        />
      )}

      {/* Bottom Live Multi-Channel Oscilloscopes */}
      {showScopes && (
        <div className="cl-scopes-strip">
          {scopeSnapshot.map((ch) => (
            <div key={ch.compId} className="cl-scope-card">
              <div className="cl-scope-meta mono">
                <div>Max={ch.maxV.toFixed(3)} V</div>
                <div>{ch.label}</div>
              </div>
              <svg viewBox="0 0 220 74" className="cl-scope-svg">
                <line x1={0} y1={37} x2={220} y2={37} stroke="#334155" strokeWidth={1} />
                <line x1={110} y1={0} x2={110} y2={74} stroke="#334155" strokeWidth={1} />
                <polyline
                  fill="none"
                  stroke="#22c55e"
                  strokeWidth={1.6}
                  points={ch.voltageTrace
                    .map((v, i) => {
                      const x = (i / Math.max(1, ch.voltageTrace.length - 1)) * 220;
                      const y = 37 - (v / ch.maxV) * 30;
                      return `${x.toFixed(1)},${y.toFixed(1)}`;
                    })
                    .join(' ')}
                />
                <polyline
                  fill="none"
                  stroke="#eab308"
                  strokeWidth={1.4}
                  points={ch.currentTrace
                    .map((curVal, i) => {
                      const x = (i / Math.max(1, ch.currentTrace.length - 1)) * 220;
                      const y = 37 - (curVal / ch.maxI) * 28;
                      return `${x.toFixed(1)},${y.toFixed(1)}`;
                    })
                    .join(' ')}
                />
              </svg>
            </div>
          ))}

          {(show2DScope || preset.category === '2-D Scope') && scopeSnapshot.length >= 2 && (
            <div className="cl-scope-card">
              <div className="cl-scope-meta mono">
                <div>2-D X-Y Lissajous</div>
                <div>{scopeSnapshot[0].label.split(' ')[0]} vs {scopeSnapshot[1].label.split(' ')[0]}</div>
              </div>
              <svg viewBox="0 0 110 74" className="cl-scope-svg">
                <line x1={0} y1={37} x2={110} y2={37} stroke="#334155" strokeWidth={1} />
                <line x1={55} y1={0} x2={55} y2={74} stroke="#334155" strokeWidth={1} />
                <polyline
                  fill="none"
                  stroke="#38bdf8"
                  strokeWidth={1.6}
                  points={scopeSnapshot[0].voltageTrace
                    .map((vx, i) => {
                      const vy = scopeSnapshot[1].voltageTrace[i] ?? 0;
                      const x = 55 + (vx / scopeSnapshot[0].maxV) * 44;
                      const y = 37 - (vy / scopeSnapshot[1].maxV) * 30;
                      return `${x.toFixed(1)},${y.toFixed(1)}`;
                    })
                    .join(' ')}
                />
              </svg>
            </div>
          )}

          <div className="cl-scope-telemetry mono">
            <div>t = {(simTime * 1000).toFixed(2)} ms</div>
            <div>time step = {Math.round(dt * 1e6)} μs</div>
            {preset.resonantInfo && <div>{preset.resonantInfo}</div>}
            <div style={{ color: '#22c55e' }}>V (green) • I (yellow)</div>
          </div>
        </div>
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept=".json"
        style={{ display: 'none' }}
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (!f) return;
          f.text().then((txt) => {
            try {
              const parsed = JSON.parse(txt);
              if (Array.isArray(parsed.components)) {
                setComps(parsed.components);
                if (Array.isArray(parsed.scopeIds)) setScopeIds(parsed.scopeIds);
                if (typeof parsed.timeStep === 'number') setDt(parsed.timeStep);
              }
            } catch {
              // ignore invalid JSON
            }
          });
        }}
      />
    </section>
  );
};
