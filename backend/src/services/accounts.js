/**
 * Utilidades de cuentas: contraseñas temporales, reglas de contraseña y roles del panel (US-10)
 * Módulo: src/services/accounts.js
 */

const crypto = require('crypto');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PASSWORD_RE = /^(?=.*[A-Za-zÁÉÍÓÚáéíóúÑñ])(?=.*\d).{8,}$/;
const PASSWORD_RULE = 'Mínimo 8 caracteres, con al menos una letra y un número.';

// Roles con acceso al panel municipal y su nombre visible
const PANEL_ROLES = ['admin', 'manager', 'inspector'];
const ROLE_LABEL = {
  admin: 'Administrador',
  manager: 'Gestor municipal',
  inspector: 'Inspector',
  driver: 'Conductor',
  citizen: 'Vecino',
};

/** Contraseña temporal legible (8 letras y 2 números) que se entrega una sola vez */
const tempPassword = () => {
  const letters = 'abcdefghjkmnpqrstuvwxyz';
  const bytes = crypto.randomBytes(10);
  const word = Array.from(bytes.subarray(0, 8), (b) => letters[b % letters.length]).join('');
  return word.charAt(0).toUpperCase() + word.slice(1) + String(bytes[8] % 10) + String(bytes[9] % 10);
};

module.exports = { EMAIL_RE, PASSWORD_RE, PASSWORD_RULE, PANEL_ROLES, ROLE_LABEL, tempPassword };
