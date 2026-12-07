import {useState} from 'react';
import {RadarAxis} from '../../types/github';

interface RadarChartProps {
  axes: RadarAxis[];
  primaryName: string;
  secondaryAxes?: RadarAxis[];
  secondaryName?: string;
}

export function RadarChart({
  axes,
  primaryName,
  secondaryAxes,
  secondaryName,
}: RadarChartProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const size = 320;
  const cx = size / 2;
  const cy = size / 2;
  const radius = 104;
  const levels = [25, 50, 75, 100];
  const count = axes.length;

  const angleFor = (idx: number) => (Math.PI * 2 * idx) / count - Math.PI / 2;

  const pointAt = (idx: number, val: number) => {
    const angle = angleFor(idx);
    const r = (Math.max(4, val) / 100) * radius;
    return {
      x: cx + r * Math.cos(angle),
      y: cy + r * Math.sin(angle),
    };
  };

  const toPolygonPoints = (items: RadarAxis[]) =>
    items
      .map((item, idx) => {
        const pt = pointAt(idx, item.value);
        return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
      })
      .join(' ');

  return (
    <div className="flex flex-col items-center">
      <svg
        viewBox={`0 0 ${size} ${size}`}
        className="w-full max-w-[310px] h-auto overflow-visible"
        role="img"
        aria-label={`Gráfico radar del perfil ${primaryName}`}
      >
        {/* Concentric grid rings */}
        {levels.map((lvl) => {
          const pts = axes
            .map((_, idx) => {
              const p = pointAt(idx, lvl);
              return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
            })
            .join(' ');
          return (
            <polygon
              key={lvl}
              points={pts}
              fill="none"
              className="stroke-slate-200 dark:stroke-white/[0.08]"
              strokeWidth="1"
            />
          );
        })}

        {/* Radial spoke lines */}
        {axes.map((axis, idx) => {
          const outer = pointAt(idx, 100);
          const labelPt = pointAt(idx, 124);
          return (
            <g key={axis.label}>
              <line
                x1={cx}
                y1={cy}
                x2={outer.x}
                y2={outer.y}
                className="stroke-slate-200 dark:stroke-white/[0.08]"
                strokeWidth="1"
              />
              <text
                x={labelPt.x}
                y={labelPt.y}
                textAnchor="middle"
                dominantBaseline="middle"
                className="fill-slate-600 dark:fill-zinc-300 text-[11px] font-medium"
              >
                {axis.label}
              </text>
            </g>
          );
        })}

        {/* Secondary polygon */}
        {secondaryAxes && secondaryAxes.length === axes.length && (
          <polygon
            points={toPolygonPoints(secondaryAxes)}
            className="fill-sky-500/20 stroke-sky-600 dark:stroke-sky-400"
            strokeWidth="2"
          />
        )}

        {/* Primary polygon */}
        <polygon
          points={toPolygonPoints(axes)}
          className="fill-emerald-500/20 stroke-emerald-600 dark:stroke-emerald-400"
          strokeWidth="2"
        />

        {/* Interactive vertices */}
        {axes.map((axis, idx) => {
          const pt = pointAt(idx, axis.value);
          const secPt = secondaryAxes?.[idx] ? pointAt(idx, secondaryAxes[idx].value) : null;
          const isHovered = hoveredIdx === idx;
          return (
            <g
              key={axis.label}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              className="cursor-pointer"
            >
              <circle
                cx={pt.x}
                cy={pt.y}
                r={isHovered ? 6 : 4}
                className="fill-emerald-600 dark:fill-emerald-400 stroke-white dark:stroke-[#0B0C0E]"
                strokeWidth="2"
              />
              {secPt && (
                <circle
                  cx={secPt.x}
                  cy={secPt.y}
                  r={isHovered ? 6 : 4}
                  className="fill-sky-600 dark:fill-sky-400 stroke-white dark:stroke-[#0B0C0E]"
                  strokeWidth="2"
                />
              )}
            </g>
          );
        })}
      </svg>

      {secondaryName && (
        <div className="flex items-center gap-5 text-xs text-slate-600 dark:text-zinc-300 mt-1 mb-2">
          <span className="inline-flex items-center gap-1.5 font-mono">
            <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500" aria-hidden="true" />
            @{primaryName}
          </span>
          <span className="inline-flex items-center gap-1.5 font-mono">
            <span className="w-2.5 h-2.5 rounded-sm bg-sky-500" aria-hidden="true" />
            @{secondaryName}
          </span>
        </div>
      )}

      {/* Axis breakdown table */}
      <div className="w-full mt-2 divide-y divide-slate-100 dark:divide-white/[0.06] text-xs">
        {axes.map((axis, idx) => {
          const sec = secondaryAxes?.[idx];
          return (
            <div
              key={axis.label}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              title={axis.formulaHint}
              className={`py-2 px-1.5 rounded flex items-center justify-between gap-2 transition-colors ${
                hoveredIdx === idx ? 'bg-slate-50 dark:bg-white/[0.04]' : ''
              }`}
            >
              <div className="min-w-0">
                <span className="font-medium text-slate-800 dark:text-zinc-200">{axis.label}</span>
                <span className="text-slate-400 dark:text-zinc-500 ml-2">{axis.rawLabel}</span>
              </div>
              <div className="font-mono tabular-nums shrink-0 flex items-center gap-2">
                <span className="text-emerald-700 dark:text-emerald-400 font-semibold">{axis.value}%</span>
                {sec && (
                  <>
                    <span className="text-slate-300 dark:text-zinc-700">/</span>
                    <span className="text-sky-700 dark:text-sky-400 font-semibold">{sec.value}%</span>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
