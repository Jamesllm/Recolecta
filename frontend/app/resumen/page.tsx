'use client';

/**
 * Resumen operativo del día (US-07): lo recibido, atendido y recolectado en un día, la flota y la situación actual.
 * Se imprime o guarda como PDF desde el navegador y se descarga en CSV para el equipo de limpieza y logística.
 */

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { AlertCircle, ArrowLeft, FileDown, Printer, RefreshCw } from 'lucide-react';
import { DailyReport, URGENCY_LABELS, dailyReportService, errorMessage, formatTons, usersService } from '@/services/api';
import { useSession } from '@/components/auth/SessionProvider';
import { downloadFile, limaDateTime, limaToday, toCsv } from '@/lib/csv';

const longDate = (d: string) => {
  const s = new Date(`${d}T12:00:00`).toLocaleDateString('es-PE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  return s.charAt(0).toUpperCase() + s.slice(1);
};
const clock = (iso: string | null) =>
  iso ? new Date(iso).toLocaleTimeString('es-PE', { timeZone: 'America/Lima', hour: '2-digit', minute: '2-digit', hour12: false }) : '—';
const hours = (h: number | null) => (h === null ? '—' : h < 24 ? `${String(h).replace('.', ',')} h` : `${String(Math.round((h / 24) * 10) / 10).replace('.', ',')} días`);

export default function DailyReportPage() {
  const { user } = useSession();
  const [date, setDate] = useState(limaToday);
  const [report, setReport] = useState<DailyReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async (d: string) => {
    setLoading(true);
    setError(null);
    try {
      setReport(await dailyReportService.get(d));
    } catch (err) {
      setReport(null);
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load(date);
  }, [date, load]);

  const empty = !!report && report.received.total === 0 && report.resolved.total === 0 && report.trucks.length === 0 && report.assigned === 0;

  const print = () => {
    usersService.record('summary_exported', `${date} (PDF)`);
    window.print();
  };

  const downloadCsv = () => {
    if (!report) return;
    const r = report;
    const rows: (string | number | null)[][] = [
      ['Resumen operativo del día', longDate(r.date)],
      ['Generado', limaDateTime(r.generated_at), user?.full_name ?? ''],
      [],
      ['Indicador', 'Valor'],
      ['Reportes recibidos', r.received.total],
      ['  con cuenta', r.received.with_account],
      ['  como invitado', r.received.guests],
      ['  urgencia alta', r.received.high_urgency],
      ['Reportes asignados a ruta', r.assigned],
      ['Reportes recolectados', r.resolved.total],
      ['Toneladas recolectadas (estimadas)', r.resolved.tons],
      ['Tiempo medio de atención (h)', r.resolved.avg_hours],
      ['Reportes rechazados', r.rejected],
    ];
    if (r.current) {
      rows.push(
        [],
        ['Situación al momento del resumen'],
        ['Pendientes', r.current.pending],
        ['En ruta', r.current.assigned],
        ['Carga abierta (t)', r.current.tons_open],
        ['Críticos sin asignar', r.current.critical_total],
        [],
        ['Zona', 'Reportes abiertos', 'Toneladas', 'Referencia'],
        ...r.current.zones.map((z) => [z.code, z.reports, z.tons, z.address]),
      );
    }
    rows.push(
      [],
      ['Recorridos de la flota'],
      ['Camión', 'Conductor', 'Ruta', 'Origen de la posición', 'Salida', 'Fin', 'Paradas recogidas', 'Paradas omitidas', 'Paradas totales', 'Km de ruta'],
      ...r.trucks.map((t) => [t.plate, t.driver, t.route, t.source, clock(t.started_at), clock(t.finished_at), t.stops_collected, t.stops_skipped, t.stops_total, t.km]),
      [],
      ['Reportes recibidos en el día'],
      ['ID', 'Hora', 'Tipo', 'Urgencia', 'Estado actual', 'Dirección'],
      ...r.incidents.map((i) => [i.code, clock(i.created_at), i.title, URGENCY_LABELS[i.urgency], i.status, i.address]),
    );
    downloadFile(`recolecta_resumen_${r.date}.csv`, toCsv(rows));
    usersService.record('summary_exported', `${r.date} (CSV)`);
  };

  return (
    <div className="flex flex-col min-h-screen py-4 gap-4">
      {/* Barra de acciones (no se imprime) */}
      <div className="no-print sticky top-4 z-30 bg-white/95 backdrop-blur rounded-[20px] shadow-[0_8px_30px_rgba(15,23,42,0.08)] px-6 py-4 flex flex-wrap items-center gap-3">
        <Link href="/" className="w-10 h-10 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center" aria-label="Volver al panel general">
          <ArrowLeft className="w-4 h-4" />
        </Link>
        <div className="mr-auto">
          <h1 className="font-display text-2xl font-bold text-slate-900">Resumen operativo del día</h1>
          <p className="text-sm text-slate-500">Para compartir con el equipo de limpieza y logística</p>
        </div>
        <label className="flex items-center gap-2 text-sm text-slate-600">
          Día
          <input
            type="date"
            value={date}
            max={limaToday()}
            onChange={(e) => e.target.value && setDate(e.target.value)}
            className="h-10 px-3 border border-slate-200 rounded-full bg-white text-sm font-semibold text-slate-800"
          />
        </label>
        <button type="button" onClick={() => load(date)} aria-label="Actualizar" className="w-10 h-10 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center cursor-pointer">
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-emerald-700' : ''}`} />
        </button>
        <button type="button" onClick={downloadCsv} disabled={!report || loading} className="h-10 px-4 rounded-full bg-slate-100 hover:bg-slate-200 disabled:opacity-50 text-sm font-semibold flex items-center gap-2 cursor-pointer">
          <FileDown className="w-4 h-4" /> Descargar CSV
        </button>
        <button type="button" onClick={print} disabled={!report || loading} className="h-10 px-4 rounded-full bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-sm font-semibold flex items-center gap-2 cursor-pointer">
          <Printer className="w-4 h-4" /> Imprimir o guardar PDF
        </button>
      </div>

      {error && (
        <p role="alert" className="no-print flex items-center gap-2 px-4 py-3 rounded-2xl bg-rose-50 text-rose-800 text-sm font-medium">
          <AlertCircle className="w-4 h-4 shrink-0" /> {error}
        </p>
      )}

      {report && (
        <article className="print-sheet bg-white rounded-[20px] shadow-[0_8px_30px_rgba(15,23,42,0.06)] p-8 max-w-[980px] w-full mx-auto space-y-7 text-slate-800">
          <header className="flex items-start justify-between gap-6 border-b border-slate-200 pb-5">
            <div className="flex items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/logo.png" alt="" width={48} height={48} className="w-12 h-12 object-contain" />
              <div>
                <p className="text-xs font-semibold text-emerald-800 uppercase tracking-wide">Recolecta+ · Municipalidad</p>
                <h2 className="font-display text-2xl font-bold text-slate-900">Resumen operativo del día</h2>
                <p className="text-sm text-slate-600">{longDate(report.date)}</p>
              </div>
            </div>
            <p className="text-right text-xs text-slate-500">
              Generado el {limaDateTime(report.generated_at)}
              <br />
              por {user?.full_name} ({user?.role_label})
            </p>
          </header>

          {empty && (
            <p className="px-4 py-3 rounded-xl bg-slate-50 text-sm text-slate-600">
              Sin actividad registrada este día: no se recibieron, asignaron ni recolectaron reportes, y ningún camión salió a ruta.
            </p>
          )}

          {/* Indicadores del día */}
          <section className="grid grid-cols-2 md:grid-cols-5 gap-3">
            <Kpi label="Reportes recibidos" value={report.received.total} hint={`${report.received.high_urgency} de urgencia alta`} />
            <Kpi label="Asignados a ruta" value={report.assigned} />
            <Kpi label="Recolectados" value={report.resolved.total} hint={`≈ ${formatTons(report.resolved.tons)}`} />
            <Kpi label="Tiempo medio de atención" value={hours(report.resolved.avg_hours)} hint="desde el reporte hasta el recojo" />
            <Kpi label="Rechazados" value={report.rejected} />
          </section>

          {/* Situación actual (solo hoy) */}
          {report.current && (
            <section className="space-y-3">
              <h3 className="font-bold text-slate-900">Situación al momento del resumen</h3>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <Kpi label="Pendientes" value={report.current.pending} small />
                <Kpi label="En ruta" value={report.current.assigned} small />
                <Kpi label="Carga abierta" value={formatTons(report.current.tons_open)} small />
                <Kpi label="Críticos sin asignar" value={report.current.critical_total} small tone={report.current.critical_total ? 'danger' : undefined} />
              </div>
              <div className="grid md:grid-cols-2 gap-5">
                <Table
                  title="Zonas con más reportes abiertos"
                  head={['Zona', 'Reportes', 'Carga', 'Referencia']}
                  rows={report.current.zones.map((z) => [z.code, z.reports, formatTons(z.tons), z.address ?? '—'])}
                  empty="No hay reportes abiertos agrupados en zonas."
                />
                <Table
                  title={`Críticos sin asignar${report.current.critical_total > 10 ? ' (los 10 más antiguos)' : ''}`}
                  head={['ID', 'Tipo', 'Desde', 'Dirección']}
                  rows={report.current.critical.map((c) => [c.code, c.title, limaDateTime(c.created_at).slice(0, 5), c.address ?? '—'])}
                  empty="Sin reportes críticos pendientes."
                />
              </div>
            </section>
          )}

          {/* Reportes por categoría */}
          <section className="space-y-3">
            <h3 className="font-bold text-slate-900">Reportes recibidos por tipo</h3>
            {report.received.by_category.length === 0 ? (
              <p className="text-sm text-slate-500">Sin reportes recibidos este día.</p>
            ) : (
              <div className="space-y-2">
                {report.received.by_category.map((c) => (
                  <div key={c.category} className="grid grid-cols-[110px_1fr_40px] items-center gap-3 text-sm">
                    <span className="text-slate-700">{c.category}</span>
                    <span className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
                      <span className="block h-full bg-emerald-700 rounded-full" style={{ width: `${(c.count / report.received.total) * 100}%` }} />
                    </span>
                    <b className="text-right tabular-nums">{c.count}</b>
                  </div>
                ))}
                <p className="text-xs text-slate-500">{report.received.with_account} con cuenta · {report.received.guests} como invitado · carga estimada {formatTons(report.received.tons)}</p>
              </div>
            )}
          </section>

          {/* Flota */}
          <Table
            title="Recorridos de la flota"
            head={['Camión', 'Conductor', 'Ruta', 'Salida', 'Fin', 'Paradas', 'Km', 'Posición']}
            rows={report.trucks.map((t) => [
              t.plate,
              t.driver ?? '—',
              t.route ?? '—',
              clock(t.started_at),
              t.finished_at ? clock(t.finished_at) : t.status,
              `${t.stops_collected}/${t.stops_total}${t.stops_skipped ? ` (${t.stops_skipped} omitidas)` : ''}`,
              t.km === null ? '—' : String(t.km).replace('.', ','),
              t.source,
            ])}
            empty="Ningún camión salió a ruta este día."
          />

          {/* Detalle */}
          <Table
            title={`Reportes recibidos (${report.incidents.length})`}
            head={['ID', 'Hora', 'Tipo', 'Urgencia', 'Estado actual', 'Dirección']}
            rows={report.incidents.map((i) => [i.code, clock(i.created_at), i.title, URGENCY_LABELS[i.urgency], i.status, i.address ?? '—'])}
            empty="Sin reportes recibidos este día."
          />

          <footer className="pt-4 border-t border-slate-200 text-[11px] text-slate-400 flex justify-between">
            <span>Toneladas estimadas según el tamaño declarado en cada reporte.</span>
            <span>Recolecta+ · Panel municipal</span>
          </footer>
        </article>
      )}
    </div>
  );
}

const Kpi: React.FC<{ label: string; value: React.ReactNode; hint?: string; small?: boolean; tone?: 'danger' }> = ({ label, value, hint, small, tone }) => (
  <div className="rounded-xl border border-slate-200 p-3.5 break-inside-avoid">
    <p className="text-[11px] text-slate-500">{label}</p>
    <p className={`font-display font-bold tabular-nums ${small ? 'text-xl' : 'text-2xl'} ${tone === 'danger' ? 'text-rose-700' : 'text-slate-900'}`}>{value}</p>
    {hint && <p className="text-[11px] text-slate-500">{hint}</p>}
  </div>
);

const Table: React.FC<{ title: string; head: string[]; rows: React.ReactNode[][]; empty: string }> = ({ title, head, rows, empty }) => (
  <section className="space-y-2 break-inside-avoid">
    <h3 className="font-bold text-slate-900">{title}</h3>
    {rows.length === 0 ? (
      <p className="text-sm text-slate-500">{empty}</p>
    ) : (
      <table className="w-full text-xs">
        <thead className="text-left text-slate-500 bg-slate-50">
          <tr>{head.map((h) => <th key={h} className="px-2 py-1.5 font-semibold">{h}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map((r, i) => (
            <tr key={i}>{r.map((c, j) => <td key={j} className={`px-2 py-1.5 align-top ${j === 0 ? 'whitespace-nowrap font-semibold' : ''}`}>{c}</td>)}</tr>
          ))}
        </tbody>
      </table>
    )}
  </section>
);
