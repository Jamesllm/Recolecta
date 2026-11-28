/**
 * Registro de actividad del panel (US-10): quién hizo qué y cuándo
 * Módulo: src/services/activity.js
 */

const { query } = require('../config/db');

/** Guarda una acción; un fallo del registro nunca interrumpe la operación principal. */
const logActivity = async (userId, action, detail = null) => {
  try {
    await query('INSERT INTO panel_activity (user_id, action, detail) VALUES ($1, $2, $3)', [userId || null, action, detail ? String(detail).slice(0, 500) : null]);
  } catch (error) {
    console.error('[Registro de actividad]:', error.message);
  }
};

/**
 * Middleware: registra la acción cuando la respuesta termina bien (código < 400).
 * detail(req) se calcula antes de ejecutar la acción (puede ser asíncrono, p. ej. leer la placa
 * de un camión que se va a eliminar) y devuelve un texto breve, p. ej. «ABC-123».
 */
const track = (action, detail) => async (req, res, next) => {
  let text = null;
  try {
    text = detail ? await detail(req) : null;
  } catch {
    text = null;
  }
  res.on('finish', () => {
    if (res.statusCode < 400 && req.user) logActivity(req.user.id, action, text);
  });
  next();
};

module.exports = { logActivity, track };
