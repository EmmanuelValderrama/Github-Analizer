import {useMemo, useState} from 'react';
import {ContributionDay} from '../../types/github';
import {
  computeMonthlyContributions,
  computeStreaks,
  formatDateES,
  formatNumber,
} from '../../utils/analytics';

interface ContributionChartsProps {
  days: ContributionDay[];
  totalContributions: number;
  yearLabel: string;
}

type ContribMode = 'heatmap' | 'monthly' | 'cumulative';
type PaletteKey = 'emerald' | 'sky' | 'amber' | 'mono';

const PALETTES: Record<PaletteKey, {label: string; classes: [string, string, string, string, string]}> = {
  emerald: {
    label: 'Esmeralda',
    classes: [
      'bg-slate-100 dark:bg-[#16181D]',
      'bg-emerald-200 dark:bg-emerald-950/90 dark:ring-1 dark:ring-emerald-900/60',
      'bg-emerald-400 dark:bg-emerald-800',
      'bg-emerald-500 dark:bg-emerald-500',
      'bg-emerald-700 dark:bg-emerald-300',
    ],
  },
  sky: {
    label: 'Océano',
    classes: [
      'bg-slate-100 dark:bg-[#16181D]',
      'bg-sky-200 dark:bg-sky-950/90 dark:ring-1 dark:ring-sky-900/60',
      'bg-sky-400 dark:bg-sky-800',
      'bg-sky-500 dark:bg-sky-500',
      'bg-sky-700 dark:bg-sky-300',
    ],
  },
  amber: {
    label: 'Ámbar',
    classes: [
      'bg-slate-100 dark:bg-[#16181D]',
      'bg-amber-200 dark:bg-amber-950/90 dark:ring-1 dark:ring-amber-900/60',
      'bg-amber-400 dark:bg-amber-700',
      'bg-amber-500 dark:bg-amber-500',
      'bg-amber-700 dark:bg-amber-300',
    ],
  },
  mono: {
    label: 'Platino',
    classes: [
      'bg-slate-100 dark:bg-[#16181D]',
      'bg-slate-300 dark:bg-zinc-800',
      'bg-slate-500 dark:bg-zinc-600',
      'bg-slate-700 dark:bg-zinc-300',
      'bg-slate-900 dark:bg-white',
    ],
  },
};

const MONTHS_SHORT = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

export function ContributionCharts({
  days,
  totalContributions,
  yearLabel,
}: ContributionChartsProps) {
  const [mode, setMode] = useState<ContribMode>('heatmap');
  const [palette, setPalette] = useState<PaletteKey>('emerald');
  const [hoveredDay, setHoveredDay] = useState<ContributionDay | null>(null);
  const [hoveredMonthIdx, setHoveredMonthIdx] = useState<number | null>(null);

  const streaks = useMemo(() => computeStreaks(days), [days]);
  const monthly = useMemo(() => computeMonthlyContributions(days), [days]);

  const {weeks, monthLabels} = useMemo(() => {
    if (days.length === 0) return {weeks: [] as Array<Array<ContributionDay | null>>, monthLabels: [] as Array<{col: number; label: string}>};
    const firstDate = new Date(`${days[0].date}T12:00:00`);
    const startPad = Number.isNaN(firstDate.getTime()) ? 0 : firstDate.getDay();

    const padded: Array<ContributionDay | null> = [
      ...new Array<null>(startPad).fill(null),
      ...days,
    ];

    const cols: Array<Array<ContributionDay | null>> = [];
    for (let i = 0; i < padded.length; i += 7) {
      const slice = padded.slice(i, i + 7);
      while (slice.length < 7) slice.push(null);
      cols.push(slice);
    }

    const labels: Array<{col: number; label: string}> = [];
    let lastMonth = -1;
    cols.forEach((col, colIdx) => {
      const firstReal = col.find((d) => d !== null);
      if (firstReal) {
        const m = Number(firstReal.date.split('-')[1]) - 1;
        if (m !== lastMonth) {
          labels.push({col: colIdx, label: MONTHS_SHORT[m] ?? ''});
          lastMonth = m;
        }
      }
    });

    return {weeks: cols, monthLabels: labels};
  }, [days]);

  const maxMonthly = useMemo(
    () => Math.max(1, ...monthly.map((m) => m.count)),
    [monthly]
  );

  const maxCumulative = useMemo(
    () => Math.max(1, monthly[monthly.length - 1]?.cumulative ?? 1),
    [monthly]
  );

  const activePalette = PALETTES[palette].classes;

  return (
    <div className="obsidian-card p-6">
      {/* Header + Multi-mode controls */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 pb-5 border-b border-slate-100 dark:border-white/[0.06]">
        <div>
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
            Actividad de Contribuciones ({yearLabel === 'last' ? 'Últimos 365 días' : yearLabel})
          </h2>
          <p className="text-sm text-slate-500 dark:text-zinc-400 mt-0.5 tabular-nums">
            <span className="font-mono font-semibold text-slate-900 dark:text-emerald-400">
              {formatNumber(totalContributions)}
            </span>{' '}
            contribuciones totales ·{' '}
            <span className="font-mono text-slate-700 dark:text-zinc-200">{streaks.activeDays}</span> días activos ({streaks.activeRatio.toFixed(1)}%)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {mode === 'heatmap' && (
            <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-zinc-400">
              <span>Tema:</span>
              <select
                value={palette}
                onChange={(e) => setPalette(e.target.value as PaletteKey)}
                aria-label="Paleta del mapa de calor"
                className="h-8 px-2.5 rounded-md bg-slate-50 dark:bg-[#050507] border border-slate-200 dark:border-white/[0.1] text-slate-700 dark:text-zinc-200 text-xs cursor-pointer focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                {Object.entries(PALETTES).map(([key, val]) => (
                  <option key={key} value={key}>
                    {val.label}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Mode Segmented Control */}
          <div
            role="tablist"
            aria-label="Modo de visualización de contribuciones"
            className="inline-flex items-center p-1 bg-slate-100 dark:bg-[#13151A] rounded-lg border border-transparent dark:border-white/[0.06]"
          >
            {(
              [
                {id: 'heatmap', label: 'Mapa de Calor'},
                {id: 'monthly', label: 'Barras Mensuales'},
                {id: 'cumulative', label: 'Curva Acumulada'},
              ] as Array<{id: ContribMode; label: string}>
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={mode === tab.id}
                onClick={() => setMode(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  mode === tab.id
                    ? 'bg-white dark:bg-[#1F222A] text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Chart Body */}
      <div className="pt-5">
        {days.length === 0 ? (
          <div className="py-12 text-center text-sm text-slate-500 dark:text-zinc-400">
            No se encontraron datos de calendario para este período.
          </div>
        ) : mode === 'heatmap' ? (
          <div>
            <div className="overflow-x-auto custom-scrollbar pb-2">
              <div className="min-w-[740px]">
                {/* Month header row */}
                <div className="flex items-center text-[11px] text-slate-400 dark:text-zinc-500 pl-8 mb-1.5 relative h-4">
                  {monthLabels.map((m, idx) => (
                    <span
                      key={`${m.label}-${idx}`}
                      style={{left: `${32 + m.col * 14}px`}}
                      className="absolute"
                    >
                      {m.label}
                    </span>
                  ))}
                </div>

                {/* Grid + Day Labels */}
                <div className="flex gap-2">
                  <div className="grid grid-rows-7 gap-[3px] text-[10px] text-slate-400 dark:text-zinc-500 pr-1 select-none w-6">
                    <span className="h-[11px]" />
                    <span className="h-[11px] leading-[11px]">Lun</span>
                    <span className="h-[11px]" />
                    <span className="h-[11px] leading-[11px]">Mié</span>
                    <span className="h-[11px]" />
                    <span className="h-[11px] leading-[11px]">Vie</span>
                    <span className="h-[11px]" />
                  </div>

                  <div className="flex gap-[3px]">
                    {weeks.map((week, wIdx) => (
                      <div key={wIdx} className="grid grid-rows-7 gap-[3px]">
                        {week.map((day, dIdx) =>
                          day ? (
                            <button
                              key={day.date}
                              type="button"
                              onMouseEnter={() => setHoveredDay(day)}
                              onFocus={() => setHoveredDay(day)}
                              aria-label={`${day.count} contribuciones el ${day.date}`}
                              className={`w-[11px] h-[11px] rounded-[2px] transition-transform duration-100 hover:scale-125 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-slate-900 dark:focus-visible:ring-white ${activePalette[day.level]}`}
                            />
                          ) : (
                            <span key={`empty-${wIdx}-${dIdx}`} className="w-[11px] h-[11px]" />
                          )
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Footer readout + legend */}
            <div className="mt-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs text-slate-500 dark:text-zinc-400">
              <div className="font-mono tabular-nums min-h-[18px]">
                {hoveredDay ? (
                  <span>
                    <strong className="text-slate-900 dark:text-white">
                      {formatNumber(hoveredDay.count)}
                    </strong>{' '}
                    contribuciones el {formatDateES(hoveredDay.date)}
                  </span>
                ) : (
                  <span>Pasa el cursor sobre cualquier día para ver el detalle exacto.</span>
                )}
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <span>Menos</span>
                {activePalette.map((cls, i) => (
                  <span key={i} className={`w-[11px] h-[11px] rounded-[2px] ${cls}`} />
                ))}
                <span>Más</span>
              </div>
            </div>
          </div>
        ) : mode === 'monthly' ? (
          <div>
            <div className="h-56 flex items-end gap-2 sm:gap-3 pt-6 pb-2">
              {monthly.map((m, idx) => {
                const heightPct = Math.max(3, (m.count / maxMonthly) * 100);
                const isHovered = hoveredMonthIdx === idx;
                return (
                  <div
                    key={m.key}
                    onMouseEnter={() => setHoveredMonthIdx(idx)}
                    onMouseLeave={() => setHoveredMonthIdx(null)}
                    className="flex-1 flex flex-col items-center h-full justify-end group cursor-pointer"
                  >
                    <span
                      className={`text-[11px] font-mono tabular-nums mb-1 transition-opacity ${
                        isHovered
                          ? 'opacity-100 text-slate-900 dark:text-white font-semibold'
                          : 'opacity-70 text-slate-500 dark:text-zinc-500'
                      }`}
                    >
                      {m.count}
                    </span>
                    <div className="w-full flex-1 flex items-end">
                      <div
                        style={{height: `${heightPct}%`}}
                        className={`w-full rounded-t-md transition-colors duration-150 ${
                          isHovered
                            ? 'bg-emerald-500 dark:bg-emerald-300'
                            : 'bg-emerald-600/85 dark:bg-emerald-500/80'
                        }`}
                      />
                    </div>
                    <span className="text-[11px] text-slate-500 dark:text-zinc-500 mt-2 truncate max-w-full">
                      {m.label}
                    </span>
                  </div>
                );
              })}
            </div>
            <div className="mt-2 text-xs text-slate-500 dark:text-zinc-400 font-mono tabular-nums">
              {hoveredMonthIdx !== null && monthly[hoveredMonthIdx]
                ? `${monthly[hoveredMonthIdx].label}: ${formatNumber(monthly[hoveredMonthIdx].count)} contribuciones en ${monthly[hoveredMonthIdx].activeDays} días activos`
                : `Promedio mensual: ${formatNumber(Math.round(totalContributions / Math.max(1, monthly.length)))} contribuciones`}
            </div>
          </div>
        ) : (
          <div>
            <svg viewBox="0 0 760 220" className="w-full h-56 overflow-visible">
              <defs>
                <linearGradient id="cumAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#10B981" stopOpacity="0.32" />
                  <stop offset="100%" stopColor="#10B981" stopOpacity="0.01" />
                </linearGradient>
              </defs>

              {[0.25, 0.5, 0.75, 1].map((ratio) => {
                const y = 180 - ratio * 155;
                return (
                  <g key={ratio}>
                    <line
                      x1="44"
                      y1={y}
                      x2="740"
                      y2={y}
                      className="stroke-slate-200 dark:stroke-white/[0.06]"
                      strokeDasharray="3 3"
                    />
                    <text
                      x="38"
                      y={y + 4}
                      textAnchor="end"
                      className="fill-slate-400 dark:fill-zinc-500 text-[10px] font-mono"
                    >
                      {formatNumber(Math.round(maxCumulative * ratio))}
                    </text>
                  </g>
                );
              })}

              {monthly.length > 1 && (() => {
                const pts = monthly.map((m, i) => {
                  const x = 44 + (i / (monthly.length - 1)) * (740 - 44);
                  const y = 180 - (m.cumulative / maxCumulative) * 155;
                  return {x, y, m};
                });
                const linePath = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
                const areaPath = `${linePath} L ${pts[pts.length - 1].x.toFixed(1)} 180 L ${pts[0].x.toFixed(1)} 180 Z`;

                return (
                  <>
                    <path d={areaPath} fill="url(#cumAreaGrad)" />
                    <path
                      d={linePath}
                      fill="none"
                      stroke="#10B981"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    {pts.map((p, idx) => (
                      <g
                        key={p.m.key}
                        onMouseEnter={() => setHoveredMonthIdx(idx)}
                        onMouseLeave={() => setHoveredMonthIdx(null)}
                        className="cursor-pointer"
                      >
                        <circle
                          cx={p.x}
                          cy={p.y}
                          r={hoveredMonthIdx === idx ? 5.5 : 3.5}
                          className="fill-emerald-600 dark:fill-emerald-400 stroke-white dark:stroke-[#0B0C0E]"
                          strokeWidth="2"
                        />
                        <text
                          x={p.x}
                          y="202"
                          textAnchor="middle"
                          className="fill-slate-500 dark:fill-zinc-500 text-[10px]"
                        >
                          {p.m.label.split(' ')[0]}
                        </text>
                      </g>
                    ))}
                  </>
                );
              })()}
            </svg>

            <div className="mt-1 text-xs text-slate-500 dark:text-zinc-400 font-mono tabular-nums">
              {hoveredMonthIdx !== null && monthly[hoveredMonthIdx]
                ? `Acumulado hasta ${monthly[hoveredMonthIdx].label}: ${formatNumber(monthly[hoveredMonthIdx].cumulative)} contribuciones (+${monthly[hoveredMonthIdx].count} ese mes)`
                : `Total acumulado en el período: ${formatNumber(monthly[monthly.length - 1]?.cumulative ?? 0)} contribuciones`}
            </div>
          </div>
        )}
      </div>

      {/* Streak & Consistency Strip */}
      <div className="mt-6 pt-5 border-t border-slate-200 dark:border-white/[0.06] grid grid-cols-2 sm:grid-cols-4 gap-6">
        <div>
          <p className="text-xs text-slate-500 dark:text-zinc-400">Racha Actual</p>
          <p className="font-mono tabular-nums text-xl font-semibold text-slate-900 dark:text-white mt-1">
            {streaks.currentStreak} días
          </p>
        </div>
        <div>
          <p className="text-xs text-slate-500 dark:text-zinc-400">Racha Máxima</p>
          <p className="font-mono tabular-nums text-xl font-semibold text-slate-900 dark:text-white mt-1">
            {streaks.longestStreak} días
          </p>
          {streaks.longestStreakStart && streaks.longestStreakEnd && (
            <p className="text-[11px] text-slate-400 dark:text-zinc-500 mt-0.5">
              {formatDateES(streaks.longestStreakStart)} – {formatDateES(streaks.longestStreakEnd)}
            </p>
          )}
        </div>
        <div>
          <p className="text-xs text-slate-500 dark:text-zinc-400">Día Más Productivo</p>
          <p className="font-mono tabular-nums text-xl font-semibold text-slate-900 dark:text-white mt-1">
            {formatNumber(streaks.bestDayCount)} aportes
          </p>
          {streaks.bestDayDate && (
            <p className="text-[11px] text-slate-400 dark:text-zinc-500 mt-0.5">
              {formatDateES(streaks.bestDayDate)}
            </p>
          )}
        </div>
        <div>
          <p className="text-xs text-slate-500 dark:text-zinc-400">Promedio Diario</p>
          <p className="font-mono tabular-nums text-xl font-semibold text-slate-900 dark:text-white mt-1">
            {streaks.averagePerDay.toFixed(2)} / día
          </p>
          <p className="text-[11px] text-slate-400 dark:text-zinc-500 mt-0.5 font-mono tabular-nums">
            {streaks.averagePerActiveDay.toFixed(1)} por día activo
          </p>
        </div>
      </div>
    </div>
  );
}
