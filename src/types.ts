export type AccentKey = 'math' | 'science' | 'society' | 'life';

export interface ElementRecord {
  z: number;
  symbol: string;
  name: string;
  mass: number;
  category: string;
  period: number;
  group: number;
  block: string;
  phase: string;
  en: number | null;
  melt_k: number | null;
  boil_k: number | null;
  density: number | null;
  config: string;
  shells: number[];
  discovered: string;
}

export interface MapMarker {
  name: string;
  lat: number;
  lon: number;
  subtitle?: string;
}

export interface MapRoute {
  from: [number, number]; // [lon, lat]
  to: [number, number];
  label: string;
}

export interface Pod {
  id: string;
  title: string;
  type: 'result' | 'steps' | 'table' | 'plotly' | 'map' | 'element' | 'periodic_table';
  primary?: string;
  latex?: string;
  subtitle?: string;
  precision_value?: string | null;
  steps?: string[];
  headers?: string[];
  rows?: string[][];
  plot_kind?: '2d' | '3d' | 'bar' | 'pie' | 'histogram';
  data?: Record<string, unknown>[];
  layout?: Record<string, unknown>;
  interactive_expr?: string | null;
  interactive_params?: string[];
  mode?: 'country' | 'city' | 'route' | 'world';
  focus?: { lat: number; lon: number; zoom: number };
  highlighted_iso?: string[];
  markers?: MapMarker[];
  routes?: MapRoute[];
  element?: ElementRecord;
  elements?: ElementRecord[];
}

export interface ComputeResult {
  query: string;
  domain: string;
  accent: AccentKey;
  input_interpretation: string;
  input_latex?: string;
  precision?: number;
  pods: Pod[];
  suggestions?: string[];
}

export interface TopicItem {
  id: string;
  label: string;
  icon: string;
  query: string;
  examples: string[];
}

export interface MoreTopicItem {
  label: string;
  query: string;
  examples: string[];
}

export interface Pillar {
  id: string;
  title: string;
  accent: AccentKey;
  color: string;
  topics: TopicItem[];
  more_topics: MoreTopicItem[];
}

export interface PinnedNote {
  id: string;
  query: string;
  domain: string;
  title: string;
  primary?: string;
  latex?: string;
  timestamp: string;
}

export interface QuizItem {
  topic: string;
  question: string;
  latex: string;
  answer: string;
  hint: string;
  compute_query: string;
}

export interface TopicExampleLink {
  label: string;
  query: string;
}

export interface TopicSection {
  title: string;
  desc: string;
  examples: TopicExampleLink[];
}

export interface TopicFormula {
  title: string;
  latex: string;
  note: string;
}

export interface TopicDetail {
  id: string;
  pillar_id: string;
  pillar_title: string;
  title: string;
  accent: AccentKey;
  color: string;
  description: string;
  key_formulas?: TopicFormula[];
  sections: TopicSection[];
}

