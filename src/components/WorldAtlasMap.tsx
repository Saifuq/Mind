import React, { useMemo, useRef, useState } from 'react';
import { geoCircle, geoGraticule10, geoNaturalEarth1, geoOrthographic, geoPath } from 'd3-geo';
import { feature } from 'topojson-client';
import countries110m from 'world-atlas/countries-110m.json';
import { Globe, Map as MapIcon, RotateCcw, SunMoon, ZoomIn, ZoomOut } from 'lucide-react';
import { Pod } from '../types';

interface WorldAtlasMapProps {
  pod: Pod;
  darkMode: boolean;
  onSelectCountry: (countryName: string) => void;
}

interface GeoFeature {
  type: string;
  id?: string | number;
  properties: { name?: string };
  geometry: unknown;
}

function getSubsolarPoint(): [number, number] {
  const now = new Date();
  const start = new Date(Date.UTC(now.getUTCFullYear(), 0, 0));
  const diff = now.getTime() - start.getTime();
  const dayOfYear = diff / 86400000;
  const decl = -23.44 * Math.cos((2 * Math.PI * (dayOfYear + 10)) / 365.25);
  const utcHours = now.getUTCHours() + now.getUTCMinutes() / 60 + now.getUTCSeconds() / 3600;
  const lon = (12 - utcHours) * 15;
  return [lon, decl];
}

export const WorldAtlasMap: React.FC<WorldAtlasMapProps> = ({
  pod,
  darkMode,
  onSelectCountry,
}) => {
  const [projectionMode, setProjectionMode] = useState<'natural' | 'globe'>(
    pod.mode === 'world' ? 'globe' : 'natural'
  );
  const [zoom, setZoom] = useState<number>(pod.focus?.zoom ?? 1.15);
  const [rotation, setRotation] = useState<[number, number]>([
    -(pod.focus?.lon ?? 15),
    -(pod.focus?.lat ?? 20),
  ]);
  const [showDayNight, setShowDayNight] = useState<boolean>(true);
  const [hoveredName, setHoveredName] = useState<string | null>(null);
  const draggingRef = useRef<{ x: number; y: number; rot: [number, number] } | null>(null);

  const countries = useMemo(() => {
    const topo = countries110m as unknown as Parameters<typeof feature>[0];
    const obj = (countries110m as unknown as { objects: { countries: Parameters<typeof feature>[1] } }).objects.countries;
    const fc = feature(topo, obj) as unknown as { features: GeoFeature[] };
    return fc.features;
  }, []);

  const width = 760;
  const height = 400;

  const projection = useMemo(() => {
    if (projectionMode === 'globe') {
      return geoOrthographic()
        .scale(165 * Math.min(2.6, Math.max(0.75, zoom)))
        .translate([width / 2, height / 2])
        .rotate([rotation[0], rotation[1], 0])
        .clipAngle(90);
    }
    return geoNaturalEarth1()
      .scale(140 * Math.min(3.5, Math.max(0.85, zoom)))
      .translate([width / 2, height / 2])
      .rotate(zoom > 1.35 ? [rotation[0], 0, 0] : [0, 0, 0]);
  }, [projectionMode, zoom, rotation]);

  const pathGen = useMemo(() => geoPath(projection as never), [projection]);
  const graticule = useMemo(() => pathGen(geoGraticule10() as never) || '', [pathGen]);

  const nightPath = useMemo(() => {
    if (!showDayNight) return null;
    const [sunLon, sunLat] = getSubsolarPoint();
    const antiSun: [number, number] = [sunLon >= 0 ? sunLon - 180 : sunLon + 180, -sunLat];
    const circle = geoCircle().center(antiSun).radius(90)();
    return pathGen(circle as never);
  }, [showDayNight, pathGen]);

  const highlightedSet = useMemo(
    () => new Set((pod.highlighted_iso ?? []).map((id) => String(id).padStart(3, '0'))),
    [pod.highlighted_iso]
  );

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    draggingRef.current = { x: e.clientX, y: e.clientY, rot: rotation };
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!draggingRef.current) return;
    const dx = e.clientX - draggingRef.current.x;
    const dy = e.clientY - draggingRef.current.y;
    setRotation([
      draggingRef.current.rot[0] + dx * 0.38,
      Math.max(-80, Math.min(80, draggingRef.current.rot[1] - dy * 0.35)),
    ]);
  };

  const handlePointerUp = () => {
    draggingRef.current = null;
  };

  const oceanFill = darkMode ? '#0b1324' : '#e0f2fe';
  const landFill = darkMode ? '#1e293b' : '#f1f5f9';
  const landStroke = darkMode ? '#334155' : '#cbd5e1';
  const hiFill = darkMode ? '#e11d48' : '#f43f5e';

  return (
    <div className="atlas-wrap">
      <div className="atlas-toolbar">
        <div className="atlas-btn-group">
          <button
            type="button"
            className={`atlas-btn ${projectionMode === 'natural' ? 'active' : ''}`}
            onClick={() => setProjectionMode('natural')}
          >
            <MapIcon size={14} />
            <span>2D Atlas</span>
          </button>
          <button
            type="button"
            className={`atlas-btn ${projectionMode === 'globe' ? 'active' : ''}`}
            onClick={() => setProjectionMode('globe')}
          >
            <Globe size={14} />
            <span>3D Globe</span>
          </button>
          <button
            type="button"
            className={`atlas-btn ${showDayNight ? 'active' : ''}`}
            onClick={() => setShowDayNight((s) => !s)}
            title="Toggle real-time solar day/night terminator"
          >
            <SunMoon size={14} />
            <span>Day/Night</span>
          </button>
        </div>

        <div className="atlas-btn-group">
          <button type="button" className="atlas-btn" onClick={() => setZoom((z) => Math.min(3.4, z * 1.25))} title="Zoom in">
            <ZoomIn size={14} />
          </button>
          <button type="button" className="atlas-btn" onClick={() => setZoom((z) => Math.max(0.85, z / 1.25))} title="Zoom out">
            <ZoomOut size={14} />
          </button>
          <button
            type="button"
            className="atlas-btn"
            onClick={() => {
              setZoom(pod.focus?.zoom ?? 1.15);
              setRotation([-(pod.focus?.lon ?? 15), -(pod.focus?.lat ?? 20)]);
            }}
            title="Reset view"
          >
            <RotateCcw size={14} />
          </button>
        </div>
      </div>

      <div className="atlas-canvas-box">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="atlas-svg"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={handlePointerUp}
        >
          <defs>
            <radialGradient id="globeGlow" cx="45%" cy="40%" r="60%">
              <stop offset="0%" stopColor={darkMode ? '#132240' : '#f0f9ff'} />
              <stop offset="100%" stopColor={oceanFill} />
            </radialGradient>
          </defs>

          {/* Sphere / Ocean background */}
          <path
            d={pathGen({ type: 'Sphere' } as never) || ''}
            fill="url(#globeGlow)"
            stroke={darkMode ? '#334155' : '#94a3b8'}
            strokeWidth={1.2}
          />

          {/* Graticule grid */}
          <path
            d={graticule}
            fill="none"
            stroke={darkMode ? 'rgba(148,163,184,0.14)' : 'rgba(15,23,42,0.08)'}
            strokeWidth={0.6}
          />

          {/* Countries */}
          {countries.map((feat, i) => {
            const isoStr = feat.id !== undefined ? String(feat.id).padStart(3, '0') : '';
            const isHi = highlightedSet.has(isoStr);
            const name = feat.properties?.name || 'Territory';
            const d = pathGen(feat as never);
            if (!d) return null;
            return (
              <path
                key={isoStr || i}
                d={d}
                fill={isHi ? hiFill : landFill}
                fillOpacity={isHi ? 0.85 : 1}
                stroke={isHi ? '#be123c' : landStroke}
                strokeWidth={isHi ? 1.1 : 0.6}
                className="atlas-country"
                onMouseEnter={() => setHoveredName(name)}
                onMouseLeave={() => setHoveredName(null)}
                onClick={() => {
                  if (feat.properties?.name) onSelectCountry(feat.properties.name);
                }}
              />
            );
          })}

          {/* Real-time solar terminator night shade */}
          {nightPath && (
            <path
              d={nightPath}
              fill={darkMode ? 'rgba(2, 6, 23, 0.42)' : 'rgba(15, 23, 42, 0.16)'}
              pointerEvents="none"
            />
          )}

          {/* Great-Circle Geodesic Routes */}
          {(pod.routes ?? []).map((rt, idx) => {
            const geoLine = {
              type: 'LineString',
              coordinates: [rt.from, rt.to],
            };
            const lineD = pathGen(geoLine as never);
            if (!lineD) return null;
            const midPt = projection([
              (rt.from[0] + rt.to[0]) / 2,
              (rt.from[1] + rt.to[1]) / 2,
            ]);
            return (
              <g key={idx}>
                <path
                  d={lineD}
                  fill="none"
                  stroke="#f59e0b"
                  strokeWidth={2.6}
                  strokeDasharray="6 4"
                />
                {midPt && (
                  <g transform={`translate(${midPt[0]}, ${midPt[1]})`}>
                    <rect x={-36} y={-11} width={72} height={20} rx={10} fill="#0f172a" fillOpacity={0.85} />
                    <text
                      textAnchor="middle"
                      y={3}
                      fill="#fbbf24"
                      fontSize={10}
                      fontWeight={600}
                    >
                      {rt.label}
                    </text>
                  </g>
                )}
              </g>
            );
          })}

          {/* Pin Markers */}
          {(pod.markers ?? []).map((m, idx) => {
            const pt = projection([m.lon, m.lat]);
            if (!pt) return null;
            // For orthographic globe, hide points on back hemisphere
            if (projectionMode === 'globe') {
              const distAngle = Math.hypot(
                ((m.lon + rotation[0] + 540) % 360) - 180,
                m.lat + rotation[1]
              );
              if (distAngle > 92) return null;
            }
            return (
              <g key={idx} transform={`translate(${pt[0]}, ${pt[1]})`}>
                <circle r={7} fill="#e11d48" fillOpacity={0.28} />
                <circle r={4} fill="#e11d48" stroke="#ffffff" strokeWidth={1.4} />
                <text
                  x={8}
                  y={4}
                  fontSize={11}
                  fontWeight={600}
                  fill={darkMode ? '#f8fafc' : '#0f172a'}
                  style={{ paintOrder: 'stroke', stroke: darkMode ? '#0b1324' : '#ffffff', strokeWidth: 3 }}
                >
                  {m.name}
                </text>
              </g>
            );
          })}
        </svg>

        <div className="atlas-footer-bar">
          <span>{hoveredName ? `Click to compute: ${hoveredName}` : 'Drag to rotate/pan • Click any country to explore'}</span>
          {showDayNight && <span className="atlas-tag">Live UTC Solar Terminator</span>}
        </div>
      </div>
    </div>
  );
};
