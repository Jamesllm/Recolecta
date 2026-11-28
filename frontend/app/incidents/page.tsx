'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Header, HeaderButton } from '@/components/layout/Header';
import { NOTICE_ERROR, NOTICE_OK } from '@/lib/ui';
import { downloadFile, limaDateTime, limaToday, toCsv } from '@/lib/csv';
import { EMPTY_FILTERS, IncidentFilters, IncidentFilterValues } from '@/components/incidents/IncidentFilters';
import { IncidentTable } from '@/components/incidents/IncidentTable';
import { IncidentDetailDrawer } from '@/components/incidents/IncidentDetailDrawer';
import { incidentService, Incident, IncidentStatus, errorMessage, STATUS_LABELS, URGENCY_LABELS, usersService } from '@/services/api';
import { AlertCircle, CheckCircle2, Download, RefreshCw } from 'lucide-react';

const DAY_MS = 24 * 60 * 60 * 1000;

/** Fecha mínima del periodo elegido (null: sin límite) */
const periodStart = (period: string): number | null => {
  if (period === 'today') {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d.getTime();
  }
  const days = Number(period);
  return days > 0 ? Date.now() - days * DAY_MS : null;
};

/** Aplica la búsqueda y los filtros de categoría, urgencia, estado y periodo (US-05) */
const applyFilters = (list: Incident[], f: IncidentFilterValues) => {
  const q = f.search.trim().toLowerCase();
  const since = periodStart(f.period);
  return list.filter(
    (i) =>
      (!q ||
        i.code.toLowerCase().includes(q) ||
        i.category.toLowerCase().includes(q) ||
        (i.description ?? '').toLowerCase().includes(q) ||
        (i.address ?? '').toLowerCase().includes(q) ||
        i.reporter_name.toLowerCase().includes(q)) &&
      (f.category === 'all' || i.category === f.category) &&
      (f.urgency === 'all' || i.urgency === f.urgency) &&
      (f.status === 'all' || i.status === f.status) &&
      (since === null || new Date(i.created_at).getTime() >= since)
  );
};

export default function IncidentsPage() {
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [filters, setFilters] = useState<IncidentFilterValues>(EMPTY_FILTERS);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<number | null>(null);

  const filteredIncidents = useMemo(() => applyFilters(incidents, filters), [incidents, filters]);
  const selectedIncident = incidents.find((i) => i.id === selectedId) ?? null;

  const loadData = async () => {
    try {
      setIsLoading(true);
      setError(null);
      setIncidents(await incidentService.getIncidents());
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  /** Reemplaza en la lista los incidentes que devolvió la API */
  const mergeUpdated = (updated: Incident[]) => {
    const byId = new Map(updated.map((u) => [u.id, u]));
    setIncidents((list) => list.map((i) => byId.get(i.id) ?? i));
  };

  const handleUpdateStatus = async (id: number, status: IncidentStatus, reason?: string) => {
    try {
      setError(null);
      mergeUpdated([await incidentService.updateStatus(id, status, reason)]);
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  // Barra de selección: «Cambiar estado» y «Asignar a ruta» para varios incidentes a la vez
  const handleBulkStatus = async (ids: number[], status: IncidentStatus) => {
    try {
      setError(null);
      const { message, data } = await incidentService.updateStatusMany(ids, status);
      mergeUpdated(data);
      setNotice(message);
      return true;
    } catch (err) {
      setError(errorMessage(err));
      return false;
    }
  };

  // US-07: exporta los incidentes de la lista (con los filtros aplicados)
  const handleExportCSV = () => {
    if (filteredIncidents.length === 0) {
      setError('No hay incidentes para exportar con los filtros aplicados. Cambie o limpie los filtros.');
      return;
    }
    const rows = [
      ['ID', 'Fecha y hora', 'Dirección', 'Latitud', 'Longitud', 'Categoría', 'Urgencia', 'Estado', 'Zona', 'Vecino'],
      ...filteredIncidents.map((i) => [
        i.code,
        limaDateTime(i.created_at),
        i.address ?? '',
        i.latitude.toFixed(6),
        i.longitude.toFixed(6),
        i.category,
        URGENCY_LABELS[i.urgency],
        STATUS_LABELS[i.status],
        i.cluster_code ?? '',
        i.reporter_name,
      ]),
    ];
    downloadFile(`recolecta_incidentes_${limaToday()}.csv`, toCsv(rows));
    usersService.record('incidents_exported', `${filteredIncidents.length} incidentes`);
    setNotice(`Se descargó el CSV con ${filteredIncidents.length} ${filteredIncidents.length === 1 ? 'incidente' : 'incidentes'}.`);
  };

  const pendingCount = incidents.filter((i) => i.status === 'pending').length;

  return (
    <div className="flex flex-col min-h-screen">
      <Header
        title="Incidentes"
        subtitle="Búsqueda, filtros y revisión de los reportes ciudadanos antes de asignarlos a una ruta"
        actions={
          <>
            <span className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-full text-xs font-bold bg-rose-50 text-rose-800">
              <span className="w-2 h-2 rounded-full bg-rose-500" aria-hidden="true" />
              {pendingCount} pendientes
            </span>
            <HeaderButton onClick={loadData} disabled={isLoading} aria-label="Recargar" title="Recargar" className="!px-0 w-10 justify-center">
              <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin text-emerald-700' : ''}`} />
            </HeaderButton>
            <HeaderButton
              primary
              onClick={handleExportCSV}
              disabled={filteredIncidents.length === 0}
              title={filteredIncidents.length === 0 ? 'No hay incidentes para exportar con los filtros aplicados' : `Descarga los ${filteredIncidents.length} incidentes de la lista en CSV`}
            >
              <Download className="w-4 h-4" /> Exportar CSV
            </HeaderButton>
          </>
        }
      />

      <div className="py-4 space-y-4 w-full">
        {error && (
          <div role="alert" className={NOTICE_ERROR}>
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {notice && (
          <div role="status" className={NOTICE_OK}>
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span className="flex-1">{notice}</span>
            <button onClick={() => setNotice(null)} className="text-xs font-semibold underline cursor-pointer">Cerrar</button>
          </div>
        )}

        <IncidentFilters
          values={filters}
          onChange={setFilters}
          onResetFilters={() => setFilters(EMPTY_FILTERS)}
        />

        <IncidentTable
          incidents={filteredIncidents}
          totalCount={incidents.length}
          onViewDetail={(incident) => setSelectedId(incident.id)}
          onAssignRoute={(incident) => handleUpdateStatus(incident.id, 'assigned')}
          onBulkStatus={handleBulkStatus}
        />

        <IncidentDetailDrawer
          incident={selectedIncident}
          isOpen={selectedIncident !== null}
          onClose={() => setSelectedId(null)}
          onUpdateStatus={handleUpdateStatus}
        />
      </div>
    </div>
  );
}
