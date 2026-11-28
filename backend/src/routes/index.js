/**
 * Enrutador Central de la API (/api)
 * Módulo: src/routes/index.js
 */

const express = require('express');
const router = express.Router();
const { requireAuth } = require('../middlewares/auth');
const authController = require('../controllers/authController');
const passwordController = require('../controllers/passwordController');
const notificationController = require('../controllers/notificationController');
const analyticsController = require('../controllers/analyticsController');
const fleetController = require('../controllers/fleetController');
const settingsController = require('../controllers/settingsController');
const driverController = require('../controllers/driverController');
const panelController = require('../controllers/panelController');
const { requirePanel, requirePanelSession } = require('../middlewares/panelAuth');
const { track } = require('../services/activity');
const { query } = require('../config/db');
const incidentRoutes = require('./incidentRoutes');
const reportRoutes = require('./reportRoutes');
const clusterRoutes = require('./clusterRoutes');
const ubigeoRoutes = require('./ubigeoRoutes');

// Endpoint de verificación de salud del servicio
router.get('/health', (req, res) => {
  res.status(200).json({
    success: true,
    status: 'online',
    timestamp: new Date().toISOString(),
    service: 'Recolecta+ REST API',
  });
});

// Departamentos, provincias y distritos para el registro
router.use('/ubigeo', ubigeoRoutes);

// Cuentas de usuario (US-01)
router.post('/register', authController.register);
router.post('/login', authController.login);
router.get('/me', requireAuth, authController.me);
router.post('/password/forgot', passwordController.forgotPassword);
router.post('/password/reset', passwordController.resetPassword);
router.post('/password/change', requireAuth, panelController.changePassword);

// Ingreso al panel municipal con la cuenta institucional (A1, US-10)
router.post('/panel/login', panelController.login);
router.get('/panel/me', requirePanelSession, panelController.me);
router.patch('/panel/me', requirePanel(), panelController.updateMe);

// Avisos del vecino sobre sus reportes (US-06)
router.get('/notifications', requireAuth, notificationController.getNotifications);
router.get('/notifications/unread-count', requireAuth, notificationController.getUnreadCount);
router.post('/notifications/read-all', requireAuth, notificationController.markAllRead);
router.post('/notifications/:id/read', requireAuth, notificationController.markRead);

// Reportes de la app del vecino (US-02 y US-03)
router.use('/reports', reportRoutes);

// Incidentes para el panel municipal
router.use('/incidents', incidentRoutes); // requiere sesión del panel (ver incidentRoutes)

// Clústeres K-Means para el panel municipal
router.use('/clusters', clusterRoutes); // requiere sesión del panel (ver clusterRoutes)

// Permisos del panel (US-10): todos los roles consultan; administrador y gestor modifican la flota,
// la configuración y ejecutan la IA; solo el administrador gestiona «Usuarios y roles».
const anyPanel = requirePanel();
const editors = requirePanel('admin', 'manager');
const adminOnly = requirePanel('admin');
const plateOf = async (req) =>
  (await query('SELECT plate FROM trucks WHERE id = $1', [parseInt(req.params.id, 10) || 0])).rows[0]?.plate || `#${req.params.id}`;

// Análisis (A7, US-09), flota (A6) y configuración (A8) del panel municipal
router.get('/analytics', anyPanel, analyticsController.getAnalytics);
router.get('/fleet', anyPanel, fleetController.getFleet);
router.get('/fleet/live', anyPanel, fleetController.getLive);
router.post('/fleet', editors, track('truck_created', (req) => String(req.body.plate || '').toUpperCase()), fleetController.createTruck);
router.patch('/fleet/:id', editors, track('truck_updated', plateOf), fleetController.updateTruck);
router.post('/fleet/:id/assign', editors, track('truck_assigned', plateOf), fleetController.assignTruck);
router.post('/fleet/:id/release', editors, track('truck_released', plateOf), fleetController.releaseTruck);
router.delete('/fleet/:id', editors, track('truck_deleted', plateOf), fleetController.deleteTruck);
router.post('/fleet/:id/driver-account', editors, track('driver_account', plateOf), fleetController.createDriverAccount);
router.post('/fleet/:id/driver-account/reset', editors, track('driver_account', plateOf), fleetController.resetDriverPassword);
router.delete('/fleet/:id/driver-account', editors, track('driver_account', plateOf), fleetController.removeDriverAccount);

// Perfil del conductor en la app móvil («Mi ruta»): ruta asignada, GPS en vivo y paradas recogidas
const driverOnly = [requireAuth, driverController.requireDriver];
router.get('/driver/me', driverOnly, driverController.me);
router.post('/driver/start', driverOnly, driverController.start);
router.post('/driver/position', driverOnly, driverController.position);
router.post('/driver/stops/:incidentId/collect', driverOnly, driverController.collect);
router.post('/driver/finish', driverOnly, driverController.finish);
router.get('/settings', anyPanel, settingsController.getAll);
router.patch('/settings', editors, track('settings_updated', (req) => Object.keys(req.body || {}).join(', ')), settingsController.update);
router.get('/users/summary', anyPanel, settingsController.usersSummary);

// Usuarios y roles (A8, US-10): solo el administrador
router.get('/users', adminOnly, panelController.listUsers);
router.post('/users', adminOnly, panelController.inviteUser);
router.patch('/users/:id', adminOnly, panelController.updateUser);
router.post('/users/:id/reset-password', adminOnly, panelController.resetPassword);
router.get('/activity', adminOnly, panelController.listActivity);
router.post('/activity', anyPanel, panelController.recordActivity);

module.exports = router;
