/**
 * Crea el primer administrador del panel municipal (US-10), o convierte en administrador una cuenta existente.
 * Uso:
 *   npm run admin:create -- --email admin@muni.gob.pe --name "Nombre Apellido"
 *   npm run admin:create -- --email admin@muni.gob.pe --reset      (nueva contraseña temporal)
 * La contraseña temporal se muestra una sola vez; el panel pide cambiarla en el primer ingreso.
 */

require('dotenv').config();
const bcrypt = require('bcryptjs');
const { query, pool } = require('../src/config/db');
const { EMAIL_RE, tempPassword } = require('../src/services/accounts');

const arg = (name) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : undefined;
};

(async () => {
  const email = String(arg('email') || '').trim().toLowerCase();
  const name = String(arg('name') || '').trim();
  const reset = process.argv.includes('--reset');
  if (!EMAIL_RE.test(email)) {
    console.error('Indique un correo válido: npm run admin:create -- --email admin@muni.gob.pe --name "Nombre Apellido"');
    process.exit(1);
  }

  const existing = (await query('SELECT id, full_name, role FROM users WHERE LOWER(email) = $1', [email])).rows[0];
  let password = null;
  if (existing) {
    const sets = ["role = 'admin'", 'active = TRUE'];
    const params = [existing.id];
    if (reset) {
      password = tempPassword();
      params.push(await bcrypt.hash(password, 10));
      sets.push(`password_hash = $${params.length}`, 'must_change_password = TRUE');
    }
    if (name) {
      params.push(name);
      sets.push(`full_name = $${params.length}`);
    }
    await query(`UPDATE users SET ${sets.join(', ')} WHERE id = $1`, params);
    console.log(`La cuenta ${email} (antes: ${existing.role}) ahora es administradora del panel.`);
  } else {
    if (name.length < 3) {
      console.error('Para una cuenta nueva indique también el nombre: --name "Nombre Apellido"');
      process.exit(1);
    }
    password = tempPassword();
    await query(
      `INSERT INTO users (full_name, email, password_hash, ubigeo, role, terms_accepted_at, must_change_password)
       VALUES ($1, $2, $3, $4, 'admin', NOW(), TRUE)`,
      [name, email, await bcrypt.hash(password, 10), process.env.DRIVER_UBIGEO || '140101']
    );
    console.log(`Administrador creado: ${name} <${email}>.`);
  }
  if (password) console.log(`Contraseña temporal (se pedirá cambiarla al ingresar): ${password}`);
  else console.log('Conserva su contraseña actual (use --reset para generar una temporal).');
  await pool.end();
})().catch((error) => {
  console.error('No se pudo crear el administrador:', error.message);
  process.exit(1);
});
