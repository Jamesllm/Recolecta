/**
 * Sesión del panel municipal (US-10): token y usuario guardados en este navegador.
 * Archivo: lib/session.ts
 */

export type PanelRole = 'admin' | 'manager' | 'inspector';

export interface PanelUser {
  id: number;
  full_name: string;
  email: string;
  role: PanelRole;
  role_label: string;
  must_change_password: boolean;
  last_login_at: string | null;
}

const TOKEN_KEY = 'recolecta.panel.token';
const USER_KEY = 'recolecta.panel.user';
/** Evento que avisa a la interfaz que la sesión cambió: 'login', 'logout', 'expired', 'disabled' o 'password' */
export const SESSION_EVENT = 'recolecta:session';
export type SessionReason = 'login' | 'logout' | 'expired' | 'disabled' | 'password';

const safe = <T,>(fn: () => T, fallback: T): T => {
  try {
    return fn();
  } catch {
    return fallback;
  }
};

export const getToken = (): string | null =>
  typeof window === 'undefined' ? null : safe(() => window.localStorage.getItem(TOKEN_KEY), null);

export const getStoredUser = (): PanelUser | null =>
  typeof window === 'undefined' ? null : safe(() => JSON.parse(window.localStorage.getItem(USER_KEY) || 'null'), null);

const emit = (reason: SessionReason, message?: string) =>
  window.dispatchEvent(new CustomEvent(SESSION_EVENT, { detail: { reason, message } }));

export const saveSession = (token: string, user: PanelUser) => {
  safe(() => {
    window.localStorage.setItem(TOKEN_KEY, token);
    window.localStorage.setItem(USER_KEY, JSON.stringify(user));
  }, undefined);
  emit('login');
};

export const updateStoredUser = (user: PanelUser) =>
  safe(() => window.localStorage.setItem(USER_KEY, JSON.stringify(user)), undefined);

export const clearSession = (reason: SessionReason = 'logout', message?: string) => {
  safe(() => {
    window.localStorage.removeItem(TOKEN_KEY);
    window.localStorage.removeItem(USER_KEY);
  }, undefined);
  emit(reason, message);
};

/** El panel pide cambiar la contraseña temporal (respuesta 403 de la API) */
export const requirePasswordChange = () => emit('password');

// ── Permisos por rol (los mismos que aplica la API) ──
export type Permission = 'edit' | 'users';
const PERMISSIONS: Record<PanelRole, Permission[]> = {
  admin: ['edit', 'users'],
  manager: ['edit'],
  inspector: [],
};
export const can = (user: PanelUser | null, permission: Permission) => !!user && PERMISSIONS[user.role]?.includes(permission);

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join('');
