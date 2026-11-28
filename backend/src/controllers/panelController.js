/**
 * Acceso al panel municipal y gestión del equipo (pantallas A1 y A8 · US-10)
 * Módulo: src/controllers/panelController.js
 *
 * - Ingreso con la cuenta institucional (solo administradores, gestores e inspectores activos).
 * - Cambio de la contraseña temporal en el primer ingreso.
 * - «Usuarios y roles»: lista del equipo, invitación, cambio de rol, desactivación y nueva contraseña temporal.
 * - Registro de actividad del panel.
 */

const bcrypt = require('bcryptjs');
const { query } = require('../config/db');
const { signToken } = require('../middlewares/auth');
const { sendMail, smtpConfigured } = require('../services/mailer');
const { logActivity } = require('../services/activity');
const { EMAIL_RE, PASSWORD_RE, PASSWORD_RULE, PANEL_ROLES, ROLE_LABEL, tempPassword } = require('../services/accounts');

const STAFF_UBIGEO = process.env.DRIVER_UBIGEO || '140101'; // distrito de las cuentas municipales (Chiclayo)
const PANEL_URL = () => (process.env.PANEL_URL || 'http://localhost:3000').replace(/\/$/, '');

const panelUser = (u) => ({
  id: u.id,
  full_name: u.full_name,
  email: u.email,
  role: u.role,
  role_label: ROLE_LABEL[u.role],
  must_change_password: u.must_change_password,
  last_login_at: u.last_login_at,
});

/**
 * Ingreso al panel (A1).
 * Endpoint: POST /api/panel/login   Payload: { email, password }
 */
const login = async (req, res, next) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');
    const errors = {};
    if (!email) errors.email = 'Ingrese su correo institucional.';
    else if (!EMAIL_RE.test(email)) errors.email = 'Ingrese un correo válido.';
    if (!password) errors.password = 'Ingrese su contraseña.';
    if (Object.keys(errors).length) return res.status(400).json({ success: false, message: 'Complete los campos obligatorios.', errors });

    const user = (await query('SELECT * FROM users WHERE LOWER(email) = $1', [email])).rows[0];
    if (!user || !(await bcrypt.compare(password, user.password_hash))) {
      await logActivity(user?.id, 'login_failed', email);
      return res.status(401).json({ success: false, message: 'Correo o contraseña incorrectos.' });
    }
    if (!PANEL_ROLES.includes(user.role)) {
      return res.status(403).json({ success: false, message: 'Esta cuenta no tiene acceso al panel. El panel es solo para el personal municipal autorizado.' });
    }
    if (!user.active) {
      return res.status(403).json({ success: false, message: 'Su acceso al panel está desactivado. Comuníquese con el administrador.' });
    }

    const updated = (await query('UPDATE users SET last_login_at = NOW() WHERE id = $1 RETURNING *', [user.id])).rows[0];
    await logActivity(user.id, 'login');
    return res.status(200).json({ success: true, data: { user: panelUser(updated), token: signToken(updated) } });
  } catch (error) {
    return next(error);
  }
};

/** GET /api/panel/me — usuario de la sesión del panel */
const me = async (req, res, next) => {
  try {
    const user = (await query('SELECT * FROM users WHERE id = $1', [req.user.id])).rows[0];
    return res.status(200).json({ success: true, data: panelUser(user) });
  } catch (error) {
    return next(error);
  }
};

/**
 * «Mi perfil»: la persona de la sesión cambia su nombre.
 * Endpoint: PATCH /api/panel/me   Payload: { full_name }
 */
const updateMe = async (req, res, next) => {
  try {
    const fullName = String(req.body.full_name || '').trim();
    if (fullName.length < 3) {
      return res.status(400).json({ success: false, message: 'Revise su nombre.', errors: { full_name: 'Ingrese su nombre completo (mínimo 3 caracteres).' } });
    }
    const before = (await query('SELECT full_name FROM users WHERE id = $1', [req.user.id])).rows[0];
    const user = (await query('UPDATE users SET full_name = $2 WHERE id = $1 RETURNING *', [req.user.id, fullName])).rows[0];
    if (before.full_name !== fullName) await logActivity(req.user.id, 'profile_updated', `«${before.full_name}» → «${fullName}»`);
    return res.status(200).json({ success: true, message: 'Datos guardados.', data: panelUser(user) });
  } catch (error) {
    return next(error);
  }
};

/**
 * Cambio de contraseña de la cuenta de la sesión (panel y app).
 * Endpoint: POST /api/password/change   Payload: { current_password, new_password }
 */
const changePassword = async (req, res, next) => {
  try {
    const current = String(req.body.current_password || '');
    const next_ = String(req.body.new_password || '');
    const errors = {};
    if (!current) errors.current_password = 'Ingrese su contraseña actual.';
    if (!PASSWORD_RE.test(next_)) errors.new_password = PASSWORD_RULE;
    else if (next_ === current) errors.new_password = 'La nueva contraseña debe ser distinta de la actual.';
    if (Object.keys(errors).length) return res.status(400).json({ success: false, message: 'Revise las contraseñas.', errors });

    const user = (await query('SELECT id, password_hash, role FROM users WHERE id = $1', [req.user.id])).rows[0];
    if (!user || !(await bcrypt.compare(current, user.password_hash))) {
      return res.status(400).json({ success: false, message: 'La contraseña actual no es correcta.', errors: { current_password: 'La contraseña actual no es correcta.' } });
    }
    await query('UPDATE users SET password_hash = $2, must_change_password = FALSE WHERE id = $1', [user.id, await bcrypt.hash(next_, 10)]);
    if (PANEL_ROLES.includes(user.role)) await logActivity(user.id, 'password_changed');
    return res.status(200).json({ success: true, message: 'Contraseña actualizada.' });
  } catch (error) {
    return next(error);
  }
};

// ── Usuarios y roles (solo administrador) ─────────────────────────────────────────

const SELECT_STAFF = `
  SELECT u.id, u.full_name, u.email, u.role, u.active, u.must_change_password, u.last_login_at, u.created_at,
         inv.full_name AS invited_by_name, t.plate AS truck_plate
    FROM users u
    LEFT JOIN users inv ON inv.id = u.invited_by
    LEFT JOIN trucks t ON t.driver_user_id = u.id
   WHERE u.role IN ('admin', 'manager', 'inspector', 'driver')`;

const staffRow = (u) => ({
  id: u.id,
  full_name: u.full_name,
  email: u.email,
  role: u.role,
  role_label: ROLE_LABEL[u.role],
  active: u.active,
  pending_password: u.must_change_password,
  last_login_at: u.last_login_at,
  created_at: u.created_at,
  invited_by: u.invited_by_name,
  truck_plate: u.truck_plate,
});

const findStaff = async (id) => (await query(`${SELECT_STAFF} AND u.id = $1`, [id])).rows[0];

/** GET /api/users — personas con acceso al panel y conductores de la flota */
const listUsers = async (req, res, next) => {
  try {
    const rows = (await query(`${SELECT_STAFF}
      ORDER BY CASE u.role WHEN 'admin' THEN 0 WHEN 'manager' THEN 1 WHEN 'inspector' THEN 2 ELSE 3 END, u.full_name`)).rows;
    return res.status(200).json({
      success: true,
      data: rows.map(staffRow),
      roles: PANEL_ROLES.map((r) => ({ value: r, label: ROLE_LABEL[r] })),
      email_enabled: smtpConfigured(),
    });
  } catch (error) {
    return next(error);
  }
};

const inviteMail = (user, password, by) =>
  sendMail({
    to: user.email,
    subject: 'Invitación al panel municipal de Recolecta+',
    title: `Hola, ${user.full_name.split(' ')[0]}: ya tienes acceso al panel`,
    paragraphs: [
      `${by} te dio acceso al panel municipal de Recolecta+ con el rol «${ROLE_LABEL[user.role]}».`,
      `Ingresa con tu correo ${user.email} y esta contraseña temporal: ${password}`,
      'Al ingresar por primera vez, el panel te pedirá crear tu propia contraseña.',
      'Si no esperabas esta invitación, ignora este mensaje.',
    ],
    action: { label: 'Ingresar al panel', url: `${PANEL_URL()}/login` },
  }).catch((error) => {
    console.error('[Invitación al panel]:', error.message);
    return false;
  });

/**
 * Invita a una persona del equipo municipal.
 * Endpoint: POST /api/users   Payload: { full_name, email, role }
 */
const inviteUser = async (req, res, next) => {
  try {
    const full_name = String(req.body.full_name || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const role = String(req.body.role || '');
    const errors = {};
    if (full_name.length < 3) errors.full_name = 'Ingrese el nombre completo.';
    if (!EMAIL_RE.test(email)) errors.email = 'Ingrese un correo válido.';
    if (!PANEL_ROLES.includes(role)) errors.role = 'Seleccione un rol.';
    if (Object.keys(errors).length) return res.status(400).json({ success: false, message: 'Revise los datos de la invitación.', errors });

    const existing = (await query('SELECT role FROM users WHERE LOWER(email) = $1', [email])).rows[0];
    if (existing) {
      const msg = PANEL_ROLES.includes(existing.role) || existing.role === 'driver'
        ? 'Esa persona ya está en la lista de usuarios.'
        : 'Ese correo pertenece a una cuenta de vecino de la app. Use el correo institucional.';
      return res.status(409).json({ success: false, message: msg, errors: { email: msg } });
    }

    const password = tempPassword();
    const id = (await query(
      `INSERT INTO users (full_name, email, password_hash, ubigeo, role, terms_accepted_at, must_change_password, invited_by)
       VALUES ($1, $2, $3, $4, $5, NOW(), TRUE, $6) RETURNING id`,
      [full_name, email, await bcrypt.hash(password, 10), STAFF_UBIGEO, role, req.user.id]
    )).rows[0].id;
    const user = await findStaff(id);
    const by = (await query('SELECT full_name FROM users WHERE id = $1', [req.user.id])).rows[0]?.full_name || 'El administrador';
    const emailed = await inviteMail(user, password, by);
    await logActivity(req.user.id, 'user_invited', `${full_name} (${ROLE_LABEL[role]})`);
    return res.status(201).json({
      success: true,
      message: emailed
        ? `Invitación enviada a ${email}.`
        : `Usuario creado. El correo no está configurado: entréguele a ${full_name.split(' ')[0]} la contraseña temporal.`,
      data: { user: staffRow(user), temp_password: password, emailed },
    });
  } catch (error) {
    return next(error);
  }
};

const activeAdmins = async (exceptId) =>
  (await query("SELECT COUNT(*)::int n FROM users WHERE role = 'admin' AND active AND id <> $1", [exceptId])).rows[0].n;

/**
 * Cambia los datos, el rol o el estado de una persona.
 * Endpoint: PATCH /api/users/:id   Payload: { full_name?, email?, role?, active? }
 */
const updateUser = async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    const user = await findStaff(id);
    if (!user) return res.status(404).json({ success: false, message: 'No se encontró a esa persona.' });
    const { role, active } = req.body;
    const fullName = req.body.full_name !== undefined ? String(req.body.full_name).trim() : undefined;
    const email = req.body.email !== undefined ? String(req.body.email).trim().toLowerCase() : undefined;
    const errors = {};
    if (fullName !== undefined && fullName.length < 3) errors.full_name = 'Ingrese el nombre completo (mínimo 3 caracteres).';
    if (email !== undefined && !EMAIL_RE.test(email)) errors.email = 'Ingrese un correo válido.';
    if (Object.keys(errors).length) return res.status(400).json({ success: false, message: 'Revise los datos de la persona.', errors });
    if (email !== undefined && email !== user.email.toLowerCase()) {
      const taken = await query('SELECT 1 FROM users WHERE LOWER(email) = $1 AND id <> $2', [email, id]);
      if (taken.rowCount) return res.status(409).json({ success: false, message: 'Ese correo ya pertenece a otra cuenta.', errors: { email: 'Ese correo ya está en uso.' } });
    }

    if (role !== undefined) {
      if (user.role === 'driver') return res.status(400).json({ success: false, message: 'El rol de los conductores no se cambia: su acceso se gestiona en «Flota de recogida».' });
      if (!PANEL_ROLES.includes(role)) return res.status(400).json({ success: false, message: 'Seleccione un rol válido.', errors: { role: 'Rol no válido.' } });
    }
    if (active !== undefined && typeof active !== 'boolean') return res.status(400).json({ success: false, message: 'Estado no válido.' });
    if (id === req.user.id && ((role && role !== user.role) || active === false)) {
      return res.status(400).json({ success: false, message: 'No puede cambiar su propio rol ni desactivar su propia cuenta.' });
    }
    const losesAdmin = user.role === 'admin' && user.active && ((role && role !== 'admin') || active === false);
    if (losesAdmin && (await activeAdmins(id)) === 0) {
      return res.status(400).json({ success: false, message: 'Debe quedar al menos un administrador activo.' });
    }

    await query(
      'UPDATE users SET role = COALESCE($2, role), active = COALESCE($3, active), full_name = COALESCE($4, full_name), email = COALESCE($5, email) WHERE id = $1',
      [id, role ?? null, active ?? null, fullName ?? null, email ?? null]
    );
    // El nombre del conductor también se muestra en su camión
    if (fullName && user.role === 'driver') await query('UPDATE trucks SET driver_name = $2, updated_at = NOW() WHERE driver_user_id = $1', [id, fullName]);
    const after = await findStaff(id);
    const changes = [];
    if (after.full_name !== user.full_name) changes.push(`nombre «${user.full_name}» → «${after.full_name}»`);
    if (after.email !== user.email) changes.push(`correo ${user.email} → ${after.email}`);
    if (after.role !== user.role) changes.push(`rol ${ROLE_LABEL[user.role]} → ${ROLE_LABEL[after.role]}`);
    if (after.active !== user.active) changes.push(after.active ? 'acceso reactivado' : 'acceso desactivado');
    if (changes.length) await logActivity(req.user.id, 'user_updated', `${after.full_name}: ${changes.join(', ')}`);
    return res.status(200).json({ success: true, message: changes.length ? `Cambios guardados para ${after.full_name}.` : 'No hubo cambios.', data: staffRow(after) });
  } catch (error) {
    return next(error);
  }
};

/** POST /api/users/:id/reset-password — nueva contraseña temporal (se pide cambiarla al ingresar) */
const resetPassword = async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    const user = await findStaff(id);
    if (!user) return res.status(404).json({ success: false, message: 'No se encontró a esa persona.' });
    if (id === req.user.id) return res.status(400).json({ success: false, message: 'Para su propia cuenta use «Cambiar contraseña».' });
    const password = tempPassword();
    await query('UPDATE users SET password_hash = $2, must_change_password = TRUE WHERE id = $1', [id, await bcrypt.hash(password, 10)]);
    await logActivity(req.user.id, 'password_reset', user.full_name);
    return res.status(200).json({ success: true, message: `Nueva contraseña temporal para ${user.email}.`, data: { email: user.email, temp_password: password } });
  } catch (error) {
    return next(error);
  }
};

const ACTION_LABEL = {
  login: 'Ingresó al panel',
  login_failed: 'Intento de ingreso fallido',
  password_changed: 'Cambió su contraseña',
  profile_updated: 'Cambió su nombre',
  password_reset: 'Generó una contraseña temporal para',
  user_invited: 'Invitó a',
  user_updated: 'Actualizó a',
  settings_updated: 'Cambió la configuración',
  incident_status: 'Cambió el estado de',
  clusters_run: 'Ejecutó la optimización con IA',
  truck_created: 'Registró el camión',
  truck_updated: 'Editó el camión',
  truck_deleted: 'Eliminó el camión',
  truck_assigned: 'Asignó una ruta al camión',
  truck_released: 'Liberó el camión',
  driver_account: 'Gestionó el acceso del conductor del camión',
  summary_exported: 'Exportó el resumen del día',
  incidents_exported: 'Exportó incidentes a CSV',
  analytics_exported: 'Descargó el informe de análisis',
};

/** GET /api/activity — últimas acciones del equipo municipal */
const listActivity = async (req, res, next) => {
  try {
    const limit = Math.min(parseInt(req.query.limit, 10) || 30, 100);
    const rows = (await query(
      `SELECT a.id, a.action, a.detail, a.created_at, u.full_name, u.role
         FROM panel_activity a LEFT JOIN users u ON u.id = a.user_id
        ORDER BY a.created_at DESC LIMIT $1`,
      [limit]
    )).rows;
    return res.status(200).json({
      success: true,
      data: rows.map((r) => ({
        id: r.id,
        action: r.action,
        label: ACTION_LABEL[r.action] || r.action,
        detail: r.detail,
        created_at: r.created_at,
        user: r.full_name ? { full_name: r.full_name, role_label: ROLE_LABEL[r.role] } : null,
      })),
    });
  } catch (error) {
    return next(error);
  }
};

/** POST /api/activity — el panel registra las descargas (resumen, CSV, informe) */
const EXPORT_ACTIONS = ['summary_exported', 'incidents_exported', 'analytics_exported'];
const recordActivity = async (req, res, next) => {
  try {
    const action = String(req.body.action || '');
    if (!EXPORT_ACTIONS.includes(action)) return res.status(400).json({ success: false, message: 'Acción no válida.' });
    await logActivity(req.user.id, action, req.body.detail ? String(req.body.detail) : null);
    return res.status(201).json({ success: true });
  } catch (error) {
    return next(error);
  }
};

module.exports = { login, me, updateMe, changePassword, listUsers, inviteUser, updateUser, resetPassword, listActivity, recordActivity };
