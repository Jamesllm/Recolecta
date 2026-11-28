/**
 * Resumen operativo del día (US-07): lo que pasó en un día y la situación actual, para el equipo de limpieza y logística
 * Módulo: src/controllers/dailyReportController.js
 * Endpoint: GET /api/incidents/daily-report?date=YYYY-MM-DD   (por defecto, hoy en hora de Lima)
 */

const { query } = require('../config/db');
const { urgencyOf, isCritical, sumTons, titleOf } = require('../services/incidentRules');
const { reportCode, clusterCode } = require('../services/reportStatus');

const TZ = 'America/Lima';
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const STATUS_LABEL = { pending: 'Pendiente', assigned: 'En ruta', resolved: 'Resuelto', rejected: 'Rechazado' };
const TRUCK_LABEL = { available: 'Disponible', on_route: 'En ruta', maintenance: 'En mantenimiento' };

const todayInLima = async () => (await query(`SELECT to_char((NOW() AT TIME ZONE '${TZ}')::date, 'YYYY-MM-DD') AS d`)).rows[0].d;

const getDailyReport = async (req, res, next) => {
  try {
    const today = await todayInLima();
    const date = req.query.date ? String(req.query.date) : today;
    if (!DATE_RE.test(date) || Number.isNaN(Date.parse(`${date}T00:00:00Z`))) {
      return res.status(400).json({ success: false, message: 'La fecha no es válida (use AAAA-MM-DD).' });
    }
    if (date > today) return res.status(400).json({ success: false, message: 'No se puede generar el resumen de una fecha futura.' });
    const isToday = date === today;
    const onDay = (col) => `(${col} AT TIME ZONE '${TZ}')::date = $1::date`;

    // Reportes recibidos en el día
    const received = (await query(
      `SELECT i.id, i.category, i.estimated_size, i.status, i.user_id, i.address, i.created_at
         FROM incidents i WHERE ${onDay('i.created_at')} ORDER BY i.created_at`,
      [date]
    )).rows;

    // Reportes resueltos y rechazados en el día (según su historial)
    const closed = (await query(
      `SELECT DISTINCT ON (i.id) i.id, i.category, i.estimated_size, e.status, e.created_at AS closed_at, i.created_at
         FROM incident_events e JOIN incidents i ON i.id = e.incident_id
        WHERE e.status IN ('resolved', 'rejected') AND ${onDay('e.created_at')}
        ORDER BY i.id, e.created_at DESC`,
      [date]
    )).rows;
    const resolved = closed.filter((r) => r.status === 'resolved');
    const rejected = closed.filter((r) => r.status === 'rejected');
    const avgHours = resolved.length
      ? Math.round((resolved.reduce((s, r) => s + (new Date(r.closed_at) - new Date(r.created_at)), 0) / resolved.length / 3600000) * 10) / 10
      : null;

    const assignedEvents = (await query(
      `SELECT COUNT(DISTINCT incident_id)::int n FROM incident_events e WHERE e.status = 'assigned' AND ${onDay('e.created_at')}`,
      [date]
    )).rows[0].n;

    const byCategory = {};
    received.forEach((r) => {
      byCategory[r.category] = (byCategory[r.category] || 0) + 1;
    });

    // Recorridos de camiones que salieron ese día
    const trucks = (await query(
      `SELECT t.plate, t.driver_name, t.status, t.cluster_id, t.trip
         FROM trucks t
        WHERE t.trip IS NOT NULL AND t.trip ? 'started_at'
          AND ((t.trip->>'started_at')::timestamptz AT TIME ZONE '${TZ}')::date = $1::date
        ORDER BY t.plate`,
      [date]
    )).rows.map((t) => {
      const stops = t.trip.stops || [];
      return {
        plate: t.plate,
        driver: t.driver_name,
        status: TRUCK_LABEL[t.status] || t.status,
        route: clusterCode(t.cluster_id),
        source: t.trip.source === 'gps' ? 'GPS del conductor' : 'Simulación',
        started_at: t.trip.started_at,
        finished_at: t.trip.finished_at || null,
        stops_total: stops.length,
        stops_collected: stops.filter((s) => s.collected_at).length,
        stops_skipped: stops.filter((s) => s.skipped).length,
        km: t.trip.length_m ? Math.round(t.trip.length_m / 100) / 10 : null,
      };
    });

    // Situación actual (solo en el resumen de hoy): pendientes, críticos y zonas con más carga
    let current = null;
    if (isToday) {
      const open = (await query(
        `SELECT i.id, i.category, i.estimated_size, i.status, i.cluster_id, i.address, i.created_at
           FROM incidents i WHERE i.status IN ('pending', 'assigned')`
      )).rows;
      const zones = {};
      open.filter((r) => r.cluster_id).forEach((r) => {
        const z = (zones[r.cluster_id] = zones[r.cluster_id] || { code: clusterCode(r.cluster_id), reports: 0, rows: [], address: null });
        z.reports += 1;
        z.rows.push(r);
        z.address = z.address || r.address;
      });
      current = {
        pending: open.filter((r) => r.status === 'pending').length,
        assigned: open.filter((r) => r.status === 'assigned').length,
        tons_open: sumTons(open),
        critical: open
          .filter(isCritical)
          .sort((a, b) => new Date(a.created_at) - new Date(b.created_at))
          .slice(0, 10)
          .map((r) => ({ code: reportCode(r.id), title: titleOf(r), address: r.address, created_at: r.created_at })),
        critical_total: open.filter(isCritical).length,
        zones: Object.values(zones)
          .map((z) => ({ code: z.code, reports: z.reports, tons: sumTons(z.rows), address: z.address }))
          .sort((a, b) => b.reports - a.reports)
          .slice(0, 5),
      };
    }

    return res.status(200).json({
      success: true,
      data: {
        date,
        is_today: isToday,
        generated_at: new Date().toISOString(),
        received: {
          total: received.length,
          with_account: received.filter((r) => r.user_id).length,
          guests: received.filter((r) => !r.user_id).length,
          high_urgency: received.filter((r) => urgencyOf(r) === 'high').length,
          tons: sumTons(received),
          by_category: Object.entries(byCategory)
            .map(([category, count]) => ({ category, count }))
            .sort((a, b) => b.count - a.count),
        },
        assigned: assignedEvents,
        resolved: { total: resolved.length, tons: sumTons(resolved), avg_hours: avgHours },
        rejected: rejected.length,
        trucks,
        current,
        incidents: received.map((r) => ({
          code: reportCode(r.id),
          title: titleOf(r),
          category: r.category,
          urgency: urgencyOf(r),
          status: STATUS_LABEL[r.status] || r.status,
          address: r.address,
          created_at: r.created_at,
        })),
      },
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = { getDailyReport };
