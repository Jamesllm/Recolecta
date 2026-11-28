/**
 * Acceso al panel municipal (US-10)
 * Módulo: src/middlewares/panelAuth.js
 *
 * requirePanel()                 → cualquier rol del panel (administrador, gestor o inspector)
 * requirePanel('admin')          → solo esos roles
 * El rol y el estado se leen de la base en cada petición: un cambio de rol o una cuenta
 * desactivada tienen efecto de inmediato, aunque la sesión (token) siga vigente.
 */

const { query } = require('../config/db');
const { requireAuth } = require('./auth');
const { PANEL_ROLES, ROLE_LABEL } = require('../services/accounts');

const checkPanel = (roles, { allowPendingPassword = false } = {}) => async (req, res, next) => {
  try {
    const user = (await query('SELECT id, role, active, must_change_password FROM users WHERE id = $1', [req.user.id])).rows[0];
    if (!user) return res.status(401).json({ success: false, code: 'session_invalid', message: 'La cuenta ya no existe. Inicie sesión de nuevo.' });
    if (!user.active) return res.status(401).json({ success: false, code: 'account_disabled', message: 'Su acceso al panel fue desactivado. Comuníquese con el administrador.' });
    if (!PANEL_ROLES.includes(user.role)) return res.status(403).json({ success: false, code: 'not_panel', message: 'Esta cuenta no tiene acceso al panel municipal.' });
    if (user.must_change_password && !allowPendingPassword) {
      return res.status(403).json({ success: false, code: 'password_change_required', message: 'Debe cambiar su contraseña temporal antes de continuar.' });
    }
    if (roles.length && !roles.includes(user.role)) {
      return res.status(403).json({ success: false, code: 'forbidden', message: `Su rol (${ROLE_LABEL[user.role]}) no tiene permiso para esta acción.` });
    }
    req.user.role = user.role;
    return next();
  } catch (error) {
    return next(error);
  }
};

const requirePanel = (...roles) => [requireAuth, checkPanel(roles)];
/** Para «Mi sesión» y «Cambiar contraseña»: se permiten aunque falte cambiar la contraseña temporal */
const requirePanelSession = [requireAuth, checkPanel([], { allowPendingPassword: true })];

module.exports = { requirePanel, requirePanelSession };
