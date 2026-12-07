import {useMemo, useState} from 'react';
import {GitHubAnalyticsPayload} from '../types/github';
import {
  computeEventBreakdown,
  computeHourlyAndPunchcard,
  computeWeekdayContributions,
  formatDateES,
  formatHour12h,
  formatHourRange12h,
  formatHourTime12h,
  formatNumber,
} from '../utils/analytics';

interface ActivityChartsProps {
  data: GitHubAnalyticsPayload;
}

const WEEKDAYS_FULL = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];

export function ActivityCharts({data}: ActivityChartsProps) {
  const [hourViewMode, setHourViewMode] = useState<'radial' | 'bars'>('radial');
  const [eventFilter, setEventFilter] = useState<string>('ALL');
  const [hoveredHour, setHoveredHour] = useState<number | null>(null);
  const [hoveredCell, setHoveredCell] = useState<{day: number; hour: number; val: number} | null>(null);

  const weekdayStats = useMemo(
    () => computeWeekdayContributions(data.contributions.days),
    [data.contributions.days]
  );
  const maxWeekday = useMemo(
    () => Math.max(1, ...weekdayStats.map((w) => w.count)),
    [weekdayStats]
  );

  const {hourly, punchcard, peakHour, chronotype, weekendShare} = useMemo(
    () => computeHourlyAndPunchcard(data.events),
    [data.events]
  );
  const maxHourCount = useMemo(
    () => Math.max(1, ...hourly.map((h) => h.count)),
    [hourly]
  );
  const maxPunchVal = useMemo(
    () => Math.max(1, ...punchcard.flat()),
    [punchcard]
  );

  const eventBreakdown = useMemo(
    () => computeEventBreakdown(data.events),
    [data.events]
  );

  const filteredEvents = useMemo(() => {
    const list =
      eventFilter === 'ALL'
        ? data.events
        : data.events.filter((e) => e.type === eventFilter);
    return list.slice(0, 25);
  }, [data.events, eventFilter]);

  return (
    <div className="space-y-6">
      {/* Row 1: Weekday Distribution + 24-Hour Clock / Histogram */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Weekday Analysis */}
        <section className="lg:col-span-5 obsidian-card p-6">
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
            Ritmo por Día de la Semana
          </h2>
          <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5 mb-5">
            Distribución de tus {formatNumber(data.contributions.totalContributions)} contribuciones del período
          </p>

          <div className="space-y-3.5">
            {weekdayStats.map((w) => {
              const widthPct = (w.count / maxWeekday) * 100;
              const isPeak = w.count === maxWeekday && w.count > 0;
              return (
                <div key={w.label} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700 dark:text-zinc-200">
                      {WEEKDAYS_FULL[w.dayIndex]}
                    </span>
                    <span className="font-mono tabular-nums text-slate-600 dark:text-zinc-300">
                      {formatNumber(w.count)} ({w.percent.toFixed(1)}%)
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-[#16181D] overflow-hidden">
                    <div
                      style={{width: `${Math.max(w.count > 0 ? 2 : 0, widthPct)}%`}}
                      className={`h-full rounded-full transition-all duration-200 ${
                        isPeak
                          ? 'bg-emerald-600 dark:bg-emerald-400'
                          : 'bg-slate-400 dark:bg-zinc-600'
                      }`}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-6 pt-4 border-t border-slate-100 dark:border-white/[0.06] grid grid-cols-2 gap-4 text-xs">
            <div>
              <span className="text-slate-500 dark:text-zinc-400">Cronotipo reciente</span>
              <p className="font-medium text-slate-900 dark:text-white mt-0.5">
                {chronotype}
              </p>
            </div>
            <div>
              <span className="text-slate-500 dark:text-zinc-400">Actividad fin de semana</span>
              <p className="font-mono tabular-nums font-medium text-slate-900 dark:text-white mt-0.5">
                {weekendShare.toFixed(1)}% de eventos
              </p>
            </div>
          </div>
        </section>

        {/* 24-Hour Clock / Histogram */}
        <section className="lg:col-span-7 obsidian-card p-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
            <div>
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                Actividad por Hora del Día
              </h2>
              <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
                Basado en {data.events.length} eventos públicos recientes (formato 12h) · Hora pico:{' '}
                <span className="font-mono font-semibold text-slate-900 dark:text-emerald-400">
                  {formatHourTime12h(peakHour)}
                </span>
              </p>
            </div>

            <div className="inline-flex items-center p-1 bg-slate-100 dark:bg-[#13151A] border border-transparent dark:border-white/[0.06] rounded-lg self-start">
              <button
                type="button"
                onClick={() => setHourViewMode('radial')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  hourViewMode === 'radial'
                    ? 'bg-white dark:bg-[#1F222A] text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-zinc-400'
                }`}
              >
                Reloj 12h
              </button>
              <button
                type="button"
                onClick={() => setHourViewMode('bars')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  hourViewMode === 'bars'
                    ? 'bg-white dark:bg-[#1F222A] text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-zinc-400'
                }`}
              >
                Histograma
              </button>
            </div>
          </div>

          {data.events.length === 0 ? (
            <div className="py-16 text-center text-sm text-slate-500 dark:text-zinc-400">
              No hay eventos públicos recientes disponibles para calcular la distribución horaria.
            </div>
          ) : hourViewMode === 'radial' ? (
            <div className="flex flex-col sm:flex-row items-center justify-center gap-6 py-2">
              <svg viewBox="0 0 300 300" className="w-64 h-64 overflow-visible">
                <circle
                  cx="150"
                  cy="150"
                  r="48"
                  fill="none"
                  className="stroke-slate-200 dark:stroke-white/[0.1]"
                />
                <circle
                  cx="150"
                  cy="150"
                  r="105"
                  fill="none"
                  className="stroke-slate-100 dark:stroke-white/[0.06]"
                  strokeDasharray="3 3"
                />
                {hourly.map((h) => {
                  const angle = (h.hour / 24) * Math.PI * 2 - Math.PI / 2;
                  const innerR = 52;
                  const outerR = innerR + (h.count / maxHourCount) * 60;
                  const x1 = 150 + innerR * Math.cos(angle);
                  const y1 = 150 + innerR * Math.sin(angle);
                  const x2 = 150 + Math.max(innerR + 3, outerR) * Math.cos(angle);
                  const y2 = 150 + Math.max(innerR + 3, outerR) * Math.sin(angle);
                  const labelR = 128;
                  const lx = 150 + labelR * Math.cos(angle);
                  const ly = 150 + labelR * Math.sin(angle);
                  const isActive = hoveredHour === h.hour || h.hour === peakHour;

                  return (
                    <g
                      key={h.hour}
                      onMouseEnter={() => setHoveredHour(h.hour)}
                      onMouseLeave={() => setHoveredHour(null)}
                      className="cursor-pointer"
                    >
                      <line
                        x1={x1}
                        y1={y1}
                        x2={x2}
                        y2={y2}
                        strokeWidth="8"
                        strokeLinecap="round"
                        className={
                          h.count === 0
                            ? 'stroke-slate-200 dark:stroke-[#1B1E24]'
                            : isActive
                            ? 'stroke-emerald-500 dark:stroke-emerald-300'
                            : 'stroke-emerald-600/80 dark:stroke-emerald-500/75'
                        }
                      />
                      {h.hour % 3 === 0 && (
                        <text
                          x={lx}
                          y={ly}
                          textAnchor="middle"
                          dominantBaseline="middle"
                          className="fill-slate-500 dark:fill-zinc-400 text-[10px] font-mono"
                        >
                          {formatHour12h(h.hour, true)}
                        </text>
                      )}
                    </g>
                  );
                })}
                <text
                  x="150"
                  y="144"
                  textAnchor="middle"
                  className="fill-slate-900 dark:fill-white text-base font-mono font-bold"
                >
                  {hoveredHour !== null
                    ? formatHourTime12h(hoveredHour)
                    : formatHourTime12h(peakHour)}
                </text>
                <text
                  x="150"
                  y="164"
                  textAnchor="middle"
                  className="fill-slate-500 dark:fill-zinc-400 text-[11px] font-mono"
                >
                  {hoveredHour !== null
                    ? `${hourly[hoveredHour].count} acciones`
                    : 'hora pico'}
                </text>
              </svg>

              <div className="text-xs space-y-2 max-w-[210px] text-slate-600 dark:text-zinc-300">
                <p className="font-medium text-slate-900 dark:text-white">
                  Lectura del Reloj
                </p>
                <p className="leading-relaxed text-slate-500 dark:text-zinc-400">
                  Cada barra representa una hora del día en tu zona horaria local. Los picos largos indican tus franjas de mayor flujo de commits, PRs e issues.
                </p>
              </div>
            </div>
          ) : (
            <div>
              <div className="h-56 flex items-end gap-1 pt-6 pb-2">
                {hourly.map((h) => {
                  const pct = (h.count / maxHourCount) * 100;
                  const isHover = hoveredHour === h.hour;
                  return (
                    <div
                      key={h.hour}
                      onMouseEnter={() => setHoveredHour(h.hour)}
                      onMouseLeave={() => setHoveredHour(null)}
                      className="flex-1 flex flex-col items-center h-full justify-end cursor-pointer"
                    >
                      <div className="w-full flex-1 flex items-end">
                        <div
                          style={{height: `${Math.max(h.count > 0 ? 5 : 2, pct)}%`}}
                          className={`w-full rounded-t transition-colors ${
                            h.count === 0
                              ? 'bg-slate-200 dark:bg-[#1B1E24]'
                              : isHover
                              ? 'bg-emerald-500 dark:bg-emerald-300'
                              : 'bg-emerald-600/80 dark:bg-emerald-500/80'
                          }`}
                        />
                      </div>
                      <span className="text-[10px] font-mono text-slate-400 dark:text-zinc-500 mt-1.5">
                        {h.hour % 3 === 0 ? formatHour12h(h.hour, true) : ''}
                      </span>
                    </div>
                  );
                })}
              </div>
              <p className="text-xs font-mono tabular-nums text-slate-500 dark:text-zinc-400 mt-2">
                {hoveredHour !== null
                  ? `${formatHourRange12h(hoveredHour)}: ${hourly[hoveredHour].count} acciones registradas`
                  : `Franja más activa: ${formatHourTime12h(peakHour)} (${hourly[peakHour].count} acciones)`}
              </p>
            </div>
          )}
        </section>
      </div>

      {/* Row 2: 7x24 Punchcard Matrix */}
      <section className="obsidian-card p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-5">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              Matriz Hora × Día (Punchcard)
            </h2>
            <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
              Cruce exacto entre el día de la semana y la hora del día según tus eventos recientes
            </p>
          </div>
          <div className="text-xs font-mono tabular-nums text-slate-600 dark:text-zinc-300">
            {hoveredCell
              ? `${WEEKDAYS_FULL[hoveredCell.day]} a las ${formatHourTime12h(hoveredCell.hour)} — ${hoveredCell.val} acciones`
              : 'Pasa el cursor sobre cualquier círculo'}
          </div>
        </div>

        <div className="overflow-x-auto custom-scrollbar pb-2">
          <div className="min-w-[680px]">
            <div className="grid grid-cols-[90px_repeat(24,minmax(0,1fr))] gap-1 items-center">
              <div />
              {Array.from({length: 24}, (_, h) => (
                <div
                  key={h}
                  className="text-center text-[10px] font-mono text-slate-400 dark:text-zinc-500 pb-1"
                >
                  {formatHour12h(h, true)}
                </div>
              ))}

              {punchcard.map((row, dayIdx) => (
                <div key={dayIdx} className="contents">
                  <div className="text-xs font-medium text-slate-600 dark:text-zinc-300 pr-2 py-1.5">
                    {WEEKDAYS_FULL[dayIdx]}
                  </div>
                  {row.map((val, hourIdx) => {
                    const ratio = val / maxPunchVal;
                    const sizePx = val === 0 ? 4 : Math.max(7, Math.round(7 + ratio * 15));
                    return (
                      <div
                        key={hourIdx}
                        onMouseEnter={() => setHoveredCell({day: dayIdx, hour: hourIdx, val})}
                        onMouseLeave={() => setHoveredCell(null)}
                        className="h-7 flex items-center justify-center cursor-pointer"
                      >
                        <span
                          style={{width: `${sizePx}px`, height: `${sizePx}px`}}
                          className={`rounded-full transition-transform duration-100 hover:scale-125 ${
                            val === 0
                              ? 'bg-slate-200 dark:bg-[#1C1F26]'
                              : ratio > 0.65
                              ? 'bg-emerald-600 dark:bg-emerald-300'
                              : ratio > 0.3
                              ? 'bg-emerald-500/80 dark:bg-emerald-500'
                              : 'bg-emerald-400/60 dark:bg-emerald-800'
                          }`}
                        />
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Row 3: Event Type Breakdown + Recent Event Timeline */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-5 obsidian-card p-6">
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
            Tipos de Eventos Recientes
          </h2>
          <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5 mb-5">
            Últimos {data.events.length} eventos públicos registrados
          </p>

          {eventBreakdown.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-zinc-400 py-8 text-center">
              Sin eventos recientes.
            </p>
          ) : (
            <div className="space-y-3">
              {eventBreakdown.map((ev) => (
                <button
                  key={ev.type}
                  type="button"
                  onClick={() => setEventFilter(eventFilter === ev.type ? 'ALL' : ev.type)}
                  className={`w-full text-left p-2 -mx-2 rounded-lg transition-colors cursor-pointer ${
                    eventFilter === ev.type
                      ? 'bg-slate-100 dark:bg-white/[0.06]'
                      : 'hover:bg-slate-50 dark:hover:bg-white/[0.03]'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-medium text-slate-800 dark:text-zinc-200">
                      {ev.label}
                    </span>
                    <span className="font-mono tabular-nums text-slate-600 dark:text-zinc-300">
                      {ev.count} ({ev.percent.toFixed(1)}%)
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-[#16181D] overflow-hidden">
                    <div
                      style={{
                        width: `${Math.max(3, ev.percent)}%`,
                        backgroundColor: ev.color,
                      }}
                      className="h-full rounded-full"
                    />
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>

        <section className="lg:col-span-7 obsidian-card p-6">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                Cronología de Actividad
              </h2>
              <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
                {eventFilter === 'ALL'
                  ? 'Mostrando los últimos 25 eventos'
                  : `Filtrado por ${eventBreakdown.find((e) => e.type === eventFilter)?.label ?? eventFilter}`}
              </p>
            </div>
            {eventFilter !== 'ALL' && (
              <button
                type="button"
                onClick={() => setEventFilter('ALL')}
                className="text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
              >
                Ver todos
              </button>
            )}
          </div>

          <div className="max-h-[380px] overflow-y-auto custom-scrollbar divide-y divide-slate-100 dark:divide-white/[0.06] pr-1">
            {filteredEvents.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-zinc-400 py-8 text-center">
                No hay eventos recientes en esta categoría.
              </p>
            ) : (
              filteredEvents.map((ev) => {
                const detail =
                  ev.type === 'PushEvent'
                    ? `${ev.payload?.commits?.length ?? ev.payload?.size ?? 1} commit(s)${
                        ev.payload?.commits?.[0]?.message
                          ? `: "${ev.payload.commits[0].message.split('\n')[0]}"`
                          : ''
                      }`
                    : ev.type === 'PullRequestEvent'
                    ? `PR #${ev.payload?.pull_request?.number ?? ''} (${ev.payload?.action ?? ''}): ${
                        ev.payload?.pull_request?.title ?? ''
                      }`
                    : ev.type === 'IssuesEvent'
                    ? `Issue #${ev.payload?.issue?.number ?? ''} (${ev.payload?.action ?? ''}): ${
                        ev.payload?.issue?.title ?? ''
                      }`
                    : ev.type === 'CreateEvent'
                    ? `Creó ${ev.payload?.ref_type ?? 'recurso'} ${ev.payload?.ref ?? ''}`
                    : ev.type.replace(/Event$/, '');

                return (
                  <div key={ev.id} className="py-3 flex items-start justify-between gap-4 text-xs">
                    <div className="min-w-0">
                      <a
                        href={`https://github.com/${ev.repo.name}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-mono font-medium text-slate-900 dark:text-zinc-100 hover:text-emerald-700 dark:hover:text-emerald-400 truncate block"
                      >
                        {ev.repo.name}
                      </a>
                      <p className="text-slate-600 dark:text-zinc-400 mt-0.5 truncate">
                        {detail}
                      </p>
                    </div>
                    <span className="font-mono tabular-nums text-[11px] text-slate-400 dark:text-zinc-500 whitespace-nowrap shrink-0">
                      {formatDateES(ev.created_at)}
                    </span>
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
