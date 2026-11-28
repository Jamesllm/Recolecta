/**
 * Rutas de clústeres K-Means (panel municipal)
 * Módulo: src/routes/clusterRoutes.js
 */

const express = require('express');
const router = express.Router();
const clusterController = require('../controllers/clusterController');
const { requirePanel } = require('../middlewares/panelAuth');
const { track } = require('../services/activity');

// GET /api/clusters - Clústeres activos con sus reportes
router.get('/', requirePanel(), clusterController.getClusters);

// POST /api/clusters/run - Ejecutar K-Means sobre los reportes pendientes (administrador o gestor)
router.post(
  '/run',
  requirePanel('admin', 'manager'),
  track('clusters_run', (req) => (parseInt(req.body.k, 10) ? `K = ${parseInt(req.body.k, 10)}` : 'K automático')),
  clusterController.runClustering
);

// GET /api/clusters/:id/route - Ruta por calles (OSRM) de las paradas pendientes del clúster
router.get('/:id/route', requirePanel(), clusterController.getClusterRoute);

module.exports = router;
