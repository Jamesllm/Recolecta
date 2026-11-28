/**
 * Configuración del panel (pantalla A8, US-10): parámetros de la IA, reglas de automatización y usuarios
 * Módulo: src/controllers/settingsController.js
 */

const { query } = require('../config/db');
const { getSettings, updateSettings } = require('../services/settings');
const { smtpConfigured } = require('../services/mailer');

/** GET /api/settings */
const getAll = async (req, res, next) => {
  try {
    return res.status(200).json({ success: true, data: await getSettings(), email_enabled: smtpConfigured() });
  } catch (error) {
    return next(error);
  }
};

/** PATCH /api/settings  Payload: { clusters_k_max?, clusters_weighted?, notify_email_on_resolved?, welcome_email? } */
const update = async (req, res, next) => {
  try {
    const { errors, settings } = await updateSettings(req.body);
    if (errors) return res.status(400).json({ success: false, message: Object.values(errors)[0], errors });
    return res.status(200).json({ success: true, message: 'Configuración guardada.', data: settings });
  } catch (error) {
    return next(error);
  }
};

/**
 * Resumen de vecinos registrados (el equipo municipal se gestiona en GET /api/users, solo administrador).
 * Por privacidad, de los vecinos no se devuelve el correo.
 * Endpoint: GET /api/users/summary
 */
const usersSummary = async (req, res, next) => {
  try {
    const citizens = await query(`
      SELECT COUNT(*)::int AS total,
             COUNT(*) FILTER (WHERE u.created_at >= NOW() - INTERVAL '30 days')::int AS last_30_days,
             COUNT(*) FILTER (WHERE EXISTS (SELECT 1 FROM incidents i WHERE i.user_id = u.id))::int AS with_reports
        FROM users u WHERE u.role = 'citizen'`);
    const recent = await query(`
      SELECT u.id, u.full_name, d.nombre AS distrito, u.created_at,
             (SELECT COUNT(*)::int FROM incidents i WHERE i.user_id = u.id) AS reports
        FROM users u JOIN distritos d ON d.ubigeo = u.ubigeo
       WHERE u.role = 'citizen'
       ORDER BY u.created_at DESC LIMIT 10`);
    return res.status(200).json({ success: true, data: { citizens: citizens.rows[0], recent: recent.rows } });
  } catch (error) {
    return next(error);
  }
};

module.exports = { getAll, update, usersSummary };
