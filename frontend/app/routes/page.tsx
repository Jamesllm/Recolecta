'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Header } from '@/components/layout/Header';
import { ClusterCard } from '@/components/routes/ClusterCard';
import { RoutePanel } from '@/components/routes/RoutePanel';
import { DynamicRouteMap } from '@/components/maps/DynamicRouteMap';
import { Cluster, ClusterRun, RoadRoute, clusterService, errorMessage, formatDecimal, formatTons, silhouetteLevel } from '@/services/api';
import { AlertCircle, Gauge, RefreshCw, Sparkles, Zap } from 'lucide-react';

const TONE_CLASSES = {
  good: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  ok: 'bg-sky-50 text-sky-700 border-sky-200',
  weak: 'bg-amber-50 text-amber-700 border-amber-200',
  none: 'bg-slate-50 text-slate-600 border-slate-200',
};

export default function RoutesPage() {
  const [clusters, setClusters] = useState<Cluster[]>([]);
  const [run, setRun] = useState<ClusterRun | null>(null);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);
      const { clusters: data, run: lastRun } = await clusterService.getOverview();
      setClusters(data);
      setRun(lastRun);
      // Respeta el clúster elegido desde el panel general (/routes?cluster=ID)
      const requested = Number(new URLSearchParams(window.location.search).get('cluster'));
      setSelectedId((cur) => {
        const wanted = cur ?? requested;
        return data.some((c) => c.id === wanted) ? wanted : data[0]?.id ?? null;
      });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const selected = clusters.find((c) => c.id === selectedId) ?? null;

  // Ruta por calles (OSRM) del clúster elegido; se recalcula cuando cambian sus reportes
  const [route, setRoute] = useState<RoadRoute | null>(null);
  const [routeError, setRouteError] = useState<string | null>(null);
  const routeKey = selected ? `${selected.id}:${selected.incidents.map((i) => `${i.id}${i.status}`).join(',')}` : '';
  useEffect(() => {
    if (!selected) return;
    let cancelled = false;
    setRoute(null);
    setRouteError(null);
    clusterService
      .getRoute(selected.id)
      .then((r) => !cancelled && setRoute(r))
      .catch((err) => !cancelled && setRouteError(errorMessage(err)));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routeKey]);
  const maxCount = Math.max(1, ...clusters.map((c) => c.incident_count));
  const quality = silhouetteLevel(run?.silhouette ?? null);

  return (
    <div className="flex flex-col min-h-screen lg:h-screen">
      <Header
        title="Rutas con IA"
        subtitle="Agrupamiento espacial K-Means de los reportes pendientes y orden de recojo sugerido"
        actions={
          <>
            <span className="inline-flex items-center gap-2 h-10 px-3.5 rounded-full bg-emerald-50 text-emerald-800 text-xs font-bold">
              <Sparkles className="w-3.5 h-3.5" />
              {clusters.length} {clusters.length === 1 ? 'zona activa' : 'zonas activas'}
            </span>
            <button
              type="button"
              onClick={load}
              disabled={isLoading}
              aria-label="Recargar"
              title="Recargar"
              className="w-10 h-10 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin text-emerald-700' : ''}`} />
            </button>
          </>
        }
      />

      {/* Una pantalla: la fila de K-Means y las tres columnas llenan el alto; cada lista se desplaza por dentro */}
      <div className="py-4 flex flex-col gap-3 w-full flex-1 lg:min-h-0">
        {run && clusters.length > 0 && (
          <div className="bg-white rounded-[20px] shadow-[0_8px_30px_rgba(15,23,42,0.06)] flex flex-col md:flex-row md:items-center gap-2 md:gap-5 px-5 py-3 text-xs shrink-0">
            <div className="flex items-center gap-2 text-slate-700 whitespace-nowrap">
              <Gauge className="w-4 h-4 text-emerald-600 shrink-0" />
              <span className="font-bold text-slate-900">Última ejecución de K-Means</span>
            </div>
            <span className="text-slate-600">
              <b className="text-slate-900">K = {run.k}</b> · {run.k_mode === 'auto' ? 'elegido automáticamente por silueta' : 'indicado por el gestor'}
            </span>
            <span className="text-slate-600">
              {run.incident_count} reportes · {run.weighted ? 'ponderados por carga estimada' : 'sin ponderar'}
            </span>
            <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border font-semibold md:ml-auto ${TONE_CLASSES[quality.tone]}`}>
              Silueta {run.silhouette == null ? 'n/d' : formatDecimal(run.silhouette)} · {quality.label}
            </span>
            {run.davies_bouldin != null && (
              <span className="text-slate-500">Davies-Bouldin {formatDecimal(run.davies_bouldin)}</span>
            )}
          </div>
        )}

        {error && (
          <div role="alert" className="flex items-center gap-2 px-4 py-3 rounded-2xl bg-rose-50 text-rose-800 text-sm font-medium">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {!isLoading && !error && clusters.length === 0 && (
          <div className="bg-white rounded-[20px] shadow-[0_8px_30px_rgba(15,23,42,0.06)] p-10 text-center space-y-2">
            <Zap className="w-8 h-8 text-emerald-600 mx-auto" />
            <p className="font-bold text-slate-900">Aún no hay clústeres activos</p>
            <p className="text-sm text-slate-500">
              Ejecute el agrupamiento K-Means desde el <Link href="/" className="text-emerald-700 font-semibold">panel general</Link> cuando existan reportes pendientes.
            </p>
          </div>
        )}

        {selected && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:flex-1 lg:min-h-0">
            <div className="lg:col-span-3 bg-white rounded-[20px] shadow-[0_8px_30px_rgba(15,23,42,0.06)] p-4 flex flex-col gap-3 lg:min-h-0">
              <div>
                <h3 className="font-bold text-slate-900 flex items-center gap-2">
                  <Zap className="w-4 h-4 text-emerald-600" />
                  Zonas (K-Means)
                </h3>
                <p className="text-xs text-slate-500">Ordenadas por cantidad de reportes</p>
              </div>
              <div className="space-y-3 max-h-[420px] lg:max-h-none lg:flex-1 lg:min-h-0 overflow-y-auto pr-1">
                {clusters.map((cluster) => (
                  <ClusterCard
                    key={cluster.id}
                    cluster={cluster}
                    maxCount={maxCount}
                    isSelected={cluster.id === selected.id}
                    onSelect={(c) => setSelectedId(c.id)}
                  />
                ))}
              </div>
            </div>

            <div className="lg:col-span-6 bg-white rounded-[20px] shadow-[0_8px_30px_rgba(15,23,42,0.06)] p-4 flex flex-col gap-2 h-[520px] lg:h-auto lg:min-h-0">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-900">Zona {selected.code}</span>
                <span className="text-xs text-slate-500">
                  {selected.zone ? `${selected.zone} · ` : ''}{selected.incident_count} {selected.incident_count === 1 ? 'reporte' : 'reportes'} · ≈ {formatTons(selected.estimated_tons)} · ruta por calles
                </span>
              </div>
              {(routeError || route?.warning) && (
                <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">{routeError ?? route?.warning}</p>
              )}
              <div className="flex-1 min-h-0">
                <DynamicRouteMap cluster={selected} route={route} />
              </div>
            </div>

            <div className="lg:col-span-3 lg:min-h-0">
              <RoutePanel cluster={selected} route={route} onUpdated={load} />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
