'use client';

/**
 * Análisis (pantalla A7 · US-09): tablero que entra en una pantalla.
 * Arriba los 4 indicadores; al medio la tendencia y el cumplimiento; abajo categorías y el top 5 de zonas.
 * El detalle (todas las zonas, la tabla día por día, el desglose por categoría) se abre en un panel lateral.
 */

import React, { useEffect, useState } from 'react';
import { Header } from '@/components/layout/Header';
import { SlideOver } from '@/components/layout/SlideOver';
import { GroupedBars } from '@/components/analytics/GroupedBars';
import { Analytics, AnalyticsKpis, STATUS_BADGE, STATUS_LABELS, analyticsService, errorMessage, formatTons, usersService } from '@/services/api';
import { downloadFile, limaDateTime, limaToday, toCsv } from '@/lib/csv';
import { useSession } from '@/components/auth/SessionProvider';
import { AlertCircle, ArrowDownRight, ArrowUpRight, CheckCircle2, ChevronRight, Clock, Download, FileText, Minus, RefreshCw, Users, Weight } from 'lucide-react';

// Colores de las series (paleta categórica validada para daltonismo)
const RECEIVED = '#2a78d6';
const RESOLVED = '#eb6834';
const PERIODS: Array<{ days: 7 | 30 | 90; label: string; short: string }> = [
  { days: 7, label: 'Últimos 7 días', short: '7 días' },
  { days: 30, label: 'Últimos 30 días', short: '30 días' },
  { days: 90, label: 'Últimos 90 días', short: '90 días' },
];
const CARD = 'bg-white rounded-[20px] shadow-[0_8px_30px_rgba(15,23,42,0.06)]';

const fmt = (n: number | null, digits = 1) => (n == null ? 'n/d' : n.toFixed(digits).replace('.', ','));
const formatHours = (h: number | null) => (h == null ? 'n/d' : h < 48 ? `${fmt(h)} h` : `${fmt(h / 24)} días`);
const pct = (part: number, total: number) => (total ? Math.round((part / total) * 1000) / 10 : 0);

/**
 * Variación frente al periodo anterior. Si el periodo anterior casi no tuvo datos, el porcentaje se dispara
 * (p. ej., de 0,01 t a 31,9 t serían +318 800 %): a partir de +300 % se muestra como «×N».
 */
const variationText = (v: number | null) => {
  if (v == null) return 'Sin datos del periodo anterior';
  if (v >= 300) {
    const times = v / 100 + 1;
    return `×${times >= 100 ? String(Math.round(times)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') : fmt(times)} vs. periodo anterior`;
  }
  return `${v > 0 ? '+' : ''}${fmt(v)} % vs. periodo anterior`;
};

type Detail = 'zones' | 'categories' | 'series' | null;

export default function AnalyticsPage() {
  const { user } = useSession();
  const [days, setDays] = useState<7 | 30 | 90>(30);
  const [data, setData] = useState<Analytics | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [detail, setDetail] = useState<Detail>(null);

  const load = async (d = days) => {
    try {
      setIsLoading(true);
      setError(null);
      setData(await analyticsService.get(d));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    load(days);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [days]);

  const empty = !!data && data.kpis.received === 0 && data.kpis.resolved === 0;
  const periodLabel = PERIODS.find((p) => p.days === days)?.label ?? `${days} días`;

  // «Descargar informe» (US-09): indicadores, variación, serie, categorías y zonas del periodo en CSV
  const downloadReport = () => {
    if (!data) return;
    const v = (k: keyof AnalyticsKpis) => (data.variation[k] == null ? 'sin datos previos' : `${fmt(data.variation[k])} %`);
    const rows: (string | number | null)[][] = [
      ['Informe de indicadores del servicio de recolección', periodLabel],
      ['Periodo', `${limaDateTime(data.from)} a ${limaDateTime(data.to)}`],
      ['Generado por', user?.full_name ?? '', limaDateTime(new Date().toISOString())],
      [],
      ['Indicador', 'Periodo actual', 'Periodo anterior', 'Variación'],
      ['Reportes recibidos', data.kpis.received, data.previous.received, v('received')],
      ['Reportes atendidos', data.kpis.resolved, data.previous.resolved, v('resolved')],
      ['Reportes rechazados', data.kpis.rejected, data.previous.rejected, v('rejected')],
      ['Tiempo medio de resolución (h)', data.kpis.avg_resolution_hours, data.previous.avg_resolution_hours, v('avg_resolution_hours')],
      ['Toneladas recolectadas (estimadas)', data.kpis.tons_collected, data.previous.tons_collected, v('tons_collected')],
      ['Vecinos participantes', data.kpis.participants, data.previous.participants, v('participants')],
      [`Cumplimiento (atendidos en ${data.sla_hours} h) %`, data.kpis.compliance_pct, data.previous.compliance_pct, v('compliance_pct')],
      ['Meta de cumplimiento %', data.compliance_target],
      [],
      ['Categoría', 'Recibidos', '% del total', 'Atendidos', 'Toneladas recolectadas'],
      ...data.by_category.map((c) => [c.category, c.received, pct(c.received, data.kpis.received), c.resolved, c.tons_collected]),
      [],
      ['Ranking de zonas', 'Reportes abiertos', 'Toneladas estimadas', 'Espera media (h)', 'Atendidos en la zona', 'Referencia'],
      ...data.zones.map((z) => [z.code, z.open_count, z.estimated_tons, z.avg_wait_hours, z.resolved_count, z.zone]),
      [],
      [days === 90 ? 'Semana' : 'Día', 'Recibidos', 'Atendidos'],
      ...data.series.map((s) => [s.date, s.received, s.resolved]),
    ];
    downloadFile(`recolecta_informe_${days}d_${limaToday()}.csv`, toCsv(rows));
    usersService.record('analytics_exported', periodLabel);
  };

  const maxCategory = Math.max(1, ...(data?.by_category.map((c) => c.received) ?? [1]));
  const maxZone = Math.max(1, ...(data?.zones.map((z) => z.open_count) ?? [1]));

  return (
    <div className="flex flex-col min-h-screen">
      <Header
        title="Análisis"
        subtitle="Indicadores del servicio de recolección por periodo, categoría y zona"
        actions={
          <>
            <div className="inline-flex rounded-full bg-slate-100 p-1" role="tablist" aria-label="Periodo">
              {PERIODS.map((p) => (
                <button
                  key={p.days}
                  type="button"
                  role="tab"
                  aria-selected={days === p.days}
                  title={p.label}
                  onClick={() => setDays(p.days)}
                  className={`px-3.5 h-8 rounded-full text-xs font-semibold cursor-pointer ${days === p.days ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}
                >
                  {p.short}
                </button>
              ))}
            </div>
            <button type="button" onClick={() => load()} disabled={isLoading} aria-label="Recargar" title="Recargar" className="w-10 h-10 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center cursor-pointer">
              <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin text-emerald-700' : ''}`} />
            </button>
            <button
              type="button"
              onClick={downloadReport}
              disabled={!data || isLoading || empty}
              title={empty ? 'No hay reportes en este periodo' : 'Descarga los indicadores del periodo en CSV'}
              className="h-10 px-4 rounded-full bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-sm font-semibold flex items-center gap-2 cursor-pointer"
            >
              <Download className="w-4 h-4" /> Descargar informe
            </button>
          </>
        }
      />

      <div className="py-4 space-y-4 w-full">
        {error && (
          <div role="alert" className="flex items-center gap-2 px-4 py-3 rounded-2xl bg-rose-50 text-rose-800 text-sm font-medium">
            <AlertCircle className="w-4 h-4 shrink-0" /> <span>{error}</span>
          </div>
        )}
        {empty && (
          <div className="bg-white rounded-[20px] shadow-[0_8px_30px_rgba(15,23,42,0.06)] flex items-center gap-2 px-4 py-3 text-slate-600 text-sm">
            <AlertCircle className="w-4 h-4 shrink-0 text-slate-400" />
            <span>No se recibieron ni atendieron reportes en este periodo. Elija un periodo más amplio.</span>
          </div>
        )}

        {!data && !error && <div className={`${CARD} h-[60vh] animate-pulse`} aria-hidden="true" />}

        {data && (
          <>
            {/* 1 · Indicadores principales con variación */}
            <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
              <Kpi icon={<FileText className="w-4 h-4" />} label="Reportes recibidos" value={String(data.kpis.received)} v={data.variation.received} />
              <Kpi icon={<Clock className="w-4 h-4" />} label="Tiempo medio de resolución" value={formatHours(data.kpis.avg_resolution_hours)} v={data.variation.avg_resolution_hours} lowerIsBetter />
              <Kpi icon={<Weight className="w-4 h-4" />} label="Toneladas recolectadas" value={formatTons(data.kpis.tons_collected)} v={data.variation.tons_collected} />
              <Kpi icon={<Users className="w-4 h-4" />} label="Vecinos participantes" value={String(data.kpis.participants)} v={data.variation.participants} />
            </div>

            {/* 2 · Tendencia y cumplimiento */}
            <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
              <section className={`xl:col-span-2 ${CARD} p-5 space-y-2`}>
                <PanelHead
                  title="Reportes recibidos y atendidos"
                  subtitle={`${days === 90 ? 'Por semana' : 'Por día'} · ${periodLabel.toLowerCase()}`}
                  action="Ver tabla"
                  onAction={() => setDetail('series')}
                />
                <GroupedBars
                  data={data.series}
                  unit="reportes"
                  height={170}
                  series={[
                    { key: 'received', label: 'Recibidos', color: RECEIVED },
                    { key: 'resolved', label: 'Atendidos', color: RESOLVED },
                  ]}
                />
              </section>

              <section className={`${CARD} p-5 space-y-3`}>
                <PanelHead title="Cumplimiento" subtitle={`Atendidos en ${data.sla_hours} h o menos (sin rechazados)`} />
                <p className="font-display text-4xl font-bold text-slate-900">{data.kpis.compliance_pct == null ? 'n/d' : `${fmt(data.kpis.compliance_pct)} %`}</p>
                {data.kpis.compliance_pct != null && (
                  <div className="space-y-1.5">
                    <div className="relative h-2.5 bg-slate-100 rounded-full">
                      <div className="h-full rounded-full bg-slate-700" style={{ width: `${Math.min(100, data.kpis.compliance_pct)}%` }} />
                      <span className="absolute -top-1 h-[18px] w-0.5 bg-slate-900" style={{ left: `${data.compliance_target}%` }} aria-hidden="true" />
                    </div>
                    <p className={`flex items-center gap-1.5 text-xs font-semibold ${data.kpis.compliance_pct >= data.compliance_target ? 'text-emerald-800' : 'text-rose-700'}`}>
                      {data.kpis.compliance_pct >= data.compliance_target ? <CheckCircle2 className="w-3.5 h-3.5" /> : <AlertCircle className="w-3.5 h-3.5" />}
                      {data.kpis.compliance_pct >= data.compliance_target
                        ? `Cumple la meta de ${data.compliance_target} %`
                        : `Meta ${data.compliance_target} %: faltan ${fmt(data.compliance_target - data.kpis.compliance_pct)} puntos`}
                    </p>
                  </div>
                )}
                <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 pt-1">
                  {data.by_status.map((s) => (
                    <div key={s.status} className="flex items-center justify-between text-xs">
                      <span className={`px-2 py-0.5 rounded-full border font-semibold ${STATUS_BADGE[s.status]}`}>{STATUS_LABELS[s.status]}</span>
                      <span className="font-semibold text-slate-800 tabular-nums">{s.count}</span>
                    </div>
                  ))}
                </div>
              </section>
            </div>

            {/* 3 · Categorías y top 5 de zonas */}
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
              <section className={`${CARD} p-5 space-y-3`}>
                <PanelHead title="Reportes por categoría" subtitle="Porcentaje de los recibidos en el periodo" action="Ver detalle" onAction={() => setDetail('categories')} />
                <div className="space-y-2.5">
                  {data.by_category.map((c) => (
                    <div key={c.category} className="grid grid-cols-[88px_1fr_88px] items-center gap-3 text-xs">
                      <span className="font-semibold text-slate-800">{c.category}</span>
                      <span className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
                        <span className="block h-full rounded-full" style={{ width: `${(c.received / maxCategory) * 100}%`, background: RECEIVED }} />
                      </span>
                      <span className="text-right text-slate-500 tabular-nums"><b className="text-slate-900">{c.received}</b> · {fmt(pct(c.received, data.kpis.received))} %</span>
                    </div>
                  ))}
                </div>
              </section>

              <section className={`${CARD} p-5 space-y-3`}>
                <PanelHead
                  title="Zonas con más reportes abiertos"
                  subtitle="Top 5 de las zonas activas de K-Means"
                  action={data.zones.length > 5 ? `Ver las ${data.zones.length}` : 'Ver detalle'}
                  onAction={data.zones.length ? () => setDetail('zones') : undefined}
                />
                {data.zones.length === 0 ? (
                  <p className="text-xs text-slate-500">No hay zonas activas. Ejecute «Optimizar rutas con IA» en el panel general.</p>
                ) : (
                  <ol className="space-y-2">
                    {data.zones.slice(0, 5).map((z, i) => (
                      <li key={z.id} className="grid grid-cols-[18px_1fr_auto] items-center gap-3 text-xs">
                        <span className="text-right font-bold text-slate-400">{i + 1}</span>
                        <span className="min-w-0">
                          <span className="block font-semibold text-slate-800 truncate">{z.zone ?? 'Sin dirección'} <span className="text-slate-400 font-normal">· {z.code}</span></span>
                          <span className="block h-1.5 mt-1 bg-slate-100 rounded-full overflow-hidden">
                            <span className="block h-full rounded-full bg-slate-500" style={{ width: `${(z.open_count / maxZone) * 100}%` }} />
                          </span>
                        </span>
                        <span className="text-right text-slate-500 tabular-nums whitespace-nowrap"><b className="text-slate-900">{z.open_count}</b> · {formatTons(z.estimated_tons)} · {formatHours(z.avg_wait_hours)}</span>
                      </li>
                    ))}
                  </ol>
                )}
                {data.zones.length > 0 && <p className="text-[11px] text-slate-400">Abiertos · carga estimada · espera media</p>}
              </section>
            </div>
          </>
        )}
      </div>

      {/* Detalle en panel lateral */}
      {data && (
        <>
          <SlideOver open={detail === 'zones'} onClose={() => setDetail(null)} title="Ranking de zonas" subtitle="Zonas activas de K-Means ordenadas por reportes abiertos (pendientes o en ruta)" width={560}>
            <table className="w-full text-xs">
              <thead className="text-left text-slate-500">
                <tr className="border-b border-slate-100"><th className="py-2">#</th><th>Zona</th><th className="text-right">Abiertos</th><th className="text-right">Carga</th><th className="text-right">Espera media</th><th className="text-right">Atendidos</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {data.zones.map((z, i) => (
                  <tr key={z.id}>
                    <td className="py-2 text-slate-400 font-bold">{i + 1}</td>
                    <td className="py-2 pr-2"><b className="text-slate-900">{z.code}</b><span className="block text-slate-500">{z.zone ?? 'Sin dirección'}</span></td>
                    <td className="text-right font-semibold">{z.open_count}</td>
                    <td className="text-right">{formatTons(z.estimated_tons)}</td>
                    <td className="text-right">{formatHours(z.avg_wait_hours)}</td>
                    <td className="text-right">{z.resolved_count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="text-[11px] text-slate-400 mt-3">Espera media: tiempo que llevan abiertos los reportes de la zona. Atendidos: reportes de la zona ya recolectados.</p>
          </SlideOver>

          <SlideOver open={detail === 'categories'} onClose={() => setDetail(null)} title="Reportes por categoría" subtitle={periodLabel} width={520}>
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-slate-500">
                <tr className="border-b border-slate-100"><th className="py-2">Categoría</th><th className="text-right">Recibidos</th><th className="text-right">%</th><th className="text-right">Atendidos</th><th className="text-right">Recolectado</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {data.by_category.map((c) => (
                  <tr key={c.category}>
                    <td className="py-2 font-semibold text-slate-900">{c.category}</td>
                    <td className="text-right">{c.received}</td>
                    <td className="text-right">{fmt(pct(c.received, data.kpis.received))} %</td>
                    <td className="text-right">{c.resolved}</td>
                    <td className="text-right">{formatTons(c.tons_collected)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="text-slate-900 font-semibold border-t border-slate-200">
                <tr>
                  <td className="py-2">Total</td>
                  <td className="text-right">{data.kpis.received}</td>
                  <td className="text-right">100 %</td>
                  <td className="text-right">{data.by_category.reduce((s, c) => s + c.resolved, 0)}</td>
                  <td className="text-right">{formatTons(data.by_category.reduce((s, c) => s + c.tons_collected, 0))}</td>
                </tr>
              </tfoot>
            </table>
          </SlideOver>

          <SlideOver open={detail === 'series'} onClose={() => setDetail(null)} title="Recibidos y atendidos" subtitle={`${days === 90 ? 'Por semana' : 'Por día'} · ${periodLabel.toLowerCase()}`} width={440}>
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-slate-500">
                <tr className="border-b border-slate-100"><th className="py-2">{days === 90 ? 'Semana' : 'Día'}</th><th className="text-right">Recibidos</th><th className="text-right">Atendidos</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {data.series.map((s) => (
                  <tr key={s.date}><td className="py-1.5">{s.label}</td><td className="text-right tabular-nums">{s.received}</td><td className="text-right tabular-nums">{s.resolved}</td></tr>
                ))}
              </tbody>
            </table>
          </SlideOver>
        </>
      )}
    </div>
  );
}

const PanelHead: React.FC<{ title: string; subtitle: string; action?: string; onAction?: () => void }> = ({ title, subtitle, action, onAction }) => (
  <div className="flex items-start justify-between gap-3">
    <div className="min-w-0">
      <h3 className="font-bold text-slate-900 text-[15px]">{title}</h3>
      <p className="text-xs text-slate-500">{subtitle}</p>
    </div>
    {action && onAction && (
      <button type="button" onClick={onAction} className="shrink-0 flex items-center gap-0.5 text-xs font-semibold text-emerald-700 hover:text-emerald-900 cursor-pointer">
        {action} <ChevronRight className="w-3.5 h-3.5" />
      </button>
    )}
  </div>
);

const Kpi: React.FC<{ icon: React.ReactNode; label: string; value: string; v: number | null; lowerIsBetter?: boolean }> = ({ icon, label, value, v, lowerIsBetter }) => {
  const Arrow = v == null || v === 0 ? Minus : v > 0 ? ArrowUpRight : ArrowDownRight;
  const better = v == null || v === 0 ? null : lowerIsBetter ? v < 0 : v > 0;
  return (
    <div className={`${CARD} px-4 py-3`}>
      <div className="flex items-center gap-2 text-xs text-slate-500">
        <span className="w-6 h-6 rounded-md bg-slate-100 text-slate-600 flex items-center justify-center">{icon}</span>
        <span className="truncate">{label}</span>
      </div>
      <p className="font-display text-2xl font-bold text-slate-900 mt-1">{value}</p>
      <p className={`flex items-center gap-1 text-[11px] ${better === null ? 'text-slate-500' : better ? 'text-emerald-800' : 'text-rose-700'}`}>
        <Arrow className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span className="truncate">{variationText(v)}</span>
      </p>
    </div>
  );
};
