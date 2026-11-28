/**
 * Rutas de la entidad Incidentes (panel municipal: cualquier rol del panel)
 * Módulo: src/routes/incidentRoutes.js
 */

const express = require('express');
const router = express.Router();
const incidentController = require('../controllers/incidentController');
const { getDailyReport } = require('../controllers/dailyReportController');
const { requirePanel } = require('../middlewares/panelAuth');
const { track } = require('../services/activity');

const STATUS_LABEL = { pending: 'Pendiente', assigned: 'Asignado', resolved: 'Resuelto', rejected: 'Rechazado' };
const statusOf = (req) => STATUS_LABEL[String(req.body.status || '').toLowerCase()] || req.body.status;
const codeOf = (id) => `RL-${String(id).padStart(4, '0')}`;

router.use(requirePanel());

// GET /api/incidents - Obtener incidentes con coordenadas decimales (ST_X, ST_Y)
router.get('/', incidentController.getIncidents);

// GET /api/incidents/summary - Indicadores del día del panel general (US-04)
router.get('/summary', incidentController.getSummary);

// GET /api/incidents/daily-report?date=AAAA-MM-DD - Resumen operativo del día (US-07)
router.get('/daily-report', getDailyReport);

// PATCH /api/incidents/status - Cambiar el estado de varios incidentes seleccionados (US-05)
router.patch(
  '/status',
  track('incident_status', (req) => {
    const ids = Array.isArray(req.body.ids) ? req.body.ids : [];
    return `${ids.length === 1 ? codeOf(ids[0]) : `${ids.length} incidentes`} → ${statusOf(req)}`;
  }),
  incidentController.updateManyStatus
);

// PATCH /api/incidents/:id/status - Actualizar estado (pending, assigned, resolved)
router.patch('/:id/status', track('incident_status', (req) => `${codeOf(req.params.id)} → ${statusOf(req)}`), incidentController.updateIncidentStatus);

module.exports = router;
