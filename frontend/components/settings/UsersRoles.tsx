'use client';

/**
 * Usuarios y roles (pantalla A8 · US-10): personas con acceso al panel, invitación, cambio de rol,
 * desactivación y contraseña temporal; y el registro de actividad del panel. Solo el administrador.
 */

import React, { useCallback, useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Copy, History, KeyRound, MoreHorizontal, ShieldCheck, Truck, UserPlus, Users } from 'lucide-react';
import { SlideOver } from '@/components/layout/SlideOver';
import { ActivityEntry, StaffRole, StaffUser, errorMessage, fieldErrors, usersService } from '@/services/api';
import { useSession } from '@/components/auth/SessionProvider';
import { initials } from '@/lib/session';

const ROLE_HELP: Record<Exclude<StaffRole, 'driver'>, string> = {
  admin: 'Todo el panel, incluida la gestión de usuarios y roles.',
  manager: 'Todo el panel: incidentes, rutas con IA, flota y configuración. No gestiona usuarios.',
  inspector: 'Consulta el panel y cambia el estado de los incidentes. No modifica la flota ni la configuración.',
};
const ROLE_STYLE: Record<StaffRole, string> = {
  admin: 'bg-emerald-50 text-emerald-800',
  manager: 'bg-sky-50 text-sky-800',
  inspector: 'bg-amber-50 text-amber-900',
  driver: 'bg-slate-100 text-slate-700',
};

const dateTime = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString('es-PE', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : 'Nunca';

type Notice = { ok: boolean; text: string } | null;
type Credentials = { name: string; email: string; temp_password: string; emailed?: boolean };

export const UsersRoles: React.FC = () => {
  const { user: me, setUser: setMe } = useSession();
  const [users, setUsers] = useState<StaffUser[] | null>(null);
  const [roles, setRoles] = useState<{ value: StaffRole; label: string }[]>([]);
  const [emailEnabled, setEmailEnabled] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [editing, setEditing] = useState<StaffUser | null>(null);
  const [credentials, setCredentials] = useState<Credentials | null>(null);

  const load = useCallback(async () => {
    try {
      const list = await usersService.list();
      setUsers(list.users);
      setRoles(list.roles);
      setEmailEnabled(list.emailEnabled);
    } catch (err) {
      setNotice({ ok: false, text: errorMessage(err) });
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const panelPeople = users?.filter((u) => u.role !== 'driver') ?? [];
  const drivers = users?.filter((u) => u.role === 'driver') ?? [];

  return (
    <section className="bg-white rounded-[20px] shadow-[0_8px_30px_rgba(15,23,42,0.06)] p-6 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-bold text-slate-900 flex items-center gap-2"><Users className="w-4 h-4 text-emerald-600" /> Usuarios y roles</h3>
          <p className="text-xs text-slate-500 mt-1">Personas con acceso al panel municipal y conductores de la flota.</p>
        </div>
        <button
          type="button"
          onClick={() => setInviteOpen(true)}
          className="h-10 px-4 rounded-full bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold flex items-center gap-2 cursor-pointer"
        >
          <UserPlus className="w-4 h-4" /> Invitar usuario
        </button>
      </div>

      {notice && (
        <div role={notice.ok ? 'status' : 'alert'} className={`flex items-center gap-2 px-4 py-3 rounded-2xl text-sm font-medium ${notice.ok ? 'bg-emerald-50 text-emerald-900' : 'bg-rose-50 text-rose-800'}`}>
          {notice.ok ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
          <span>{notice.text}</span>
        </div>
      )}

      {!users ? (
        <div className="h-40 rounded-2xl bg-slate-50 animate-pulse" aria-hidden="true" />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm min-w-[720px]">
            <thead className="text-xs text-slate-500 text-left">
              <tr className="border-b border-slate-100">
                <th className="py-2 font-semibold">Nombre</th>
                <th className="font-semibold">Correo</th>
                <th className="font-semibold">Rol</th>
                <th className="font-semibold">Estado</th>
                <th className="font-semibold">Último ingreso</th>
                <th className="w-12"><span className="sr-only">Opciones</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {[...panelPeople, ...drivers].map((u) => (
                <tr key={u.id} className={u.active ? '' : 'opacity-60'}>
                  <td className="py-2.5">
                    <div className="flex items-center gap-2.5">
                      <span className="w-8 h-8 rounded-full bg-slate-100 text-slate-700 text-[11px] font-bold flex items-center justify-center shrink-0">{initials(u.full_name)}</span>
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-900 truncate">
                          {u.full_name} {u.id === me?.id && <span className="text-xs font-normal text-slate-500">(tú)</span>}
                        </p>
                        {u.pending_password && <p className="text-[11px] text-amber-700">Aún no crea su contraseña</p>}
                        {u.truck_plate && <p className="text-[11px] text-slate-500 flex items-center gap-1"><Truck className="w-3 h-3" /> Camión {u.truck_plate}</p>}
                      </div>
                    </div>
                  </td>
                  <td className="text-slate-600">{u.email}</td>
                  <td><span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${ROLE_STYLE[u.role]}`}>{u.role_label}</span></td>
                  <td>
                    <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${u.active ? 'text-emerald-800' : 'text-slate-500'}`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${u.active ? 'bg-emerald-500' : 'bg-slate-400'}`} />
                      {u.active ? 'Activo' : 'Desactivado'}
                    </span>
                  </td>
                  <td className="text-xs text-slate-500">{dateTime(u.last_login_at)}</td>
                  <td className="text-right">
                    <button
                      type="button"
                      onClick={() => setEditing(u)}
                      aria-label={`Opciones de ${u.full_name}`}
                      className="w-9 h-9 rounded-full hover:bg-slate-100 text-slate-600 flex items-center justify-center cursor-pointer"
                    >
                      <MoreHorizontal className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {drivers.length === 0 && <p className="text-[11px] text-slate-400 mt-2">Las cuentas de conductor se crean desde «Flota de recogida».</p>}
        </div>
      )}

      <InviteSlideOver
        open={inviteOpen}
        roles={roles}
        emailEnabled={emailEnabled}
        onClose={() => setInviteOpen(false)}
        onInvited={(result) => {
          setInviteOpen(false);
          setNotice({ ok: true, text: result.message });
          setCredentials({ name: result.user.full_name, email: result.user.email, temp_password: result.temp_password, emailed: result.emailed });
          load();
        }}
      />

      <EditSlideOver
        user={editing}
        roles={roles}
        isMe={editing?.id === me?.id}
        onClose={() => setEditing(null)}
        onSaved={(message, saved) => {
          setEditing(null);
          // Si el administrador editó sus propios datos, el menú de la cuenta se actualiza al momento
          if (me && saved.id === me.id) setMe({ ...me, full_name: saved.full_name, email: saved.email });
          setNotice({ ok: true, text: message });
          load();
        }}
        onReset={(c) => {
          setEditing(null);
          setCredentials(c);
          load();
        }}
      />

      <SlideOver open={!!credentials} onClose={() => setCredentials(null)} title="Acceso creado" subtitle={credentials?.name}>
        {credentials && <CredentialsCard credentials={credentials} />}
      </SlideOver>
    </section>
  );
};

// ── Actividad del panel (sección propia de Configuración) ─────────────────────────────

const ACTIVITY_FILTERS: { key: string; label: string; match: (action: string) => boolean }[] = [
  { key: 'all', label: 'Todo', match: () => true },
  { key: 'access', label: 'Ingresos', match: (a) => a.startsWith('login') || a.startsWith('password') },
  { key: 'users', label: 'Usuarios', match: (a) => a.startsWith('user_') || a === 'profile_updated' },
  { key: 'ops', label: 'Operación', match: (a) => a.startsWith('incident') || a.startsWith('truck') || a.startsWith('driver') || a === 'clusters_run' || a === 'settings_updated' },
  { key: 'exports', label: 'Descargas', match: (a) => a.endsWith('_exported') },
];
const PAGE = 25;

export const ActivityLog: React.FC = () => {
  const [entries, setEntries] = useState<ActivityEntry[] | null>(null);
  const [limit, setLimit] = useState(PAGE);
  const [filter, setFilter] = useState('all');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    usersService
      .activity(Math.min(limit, 100))
      .then((rows) => !cancelled && (setEntries(rows), setError(null)))
      .catch((err) => !cancelled && setError(errorMessage(err)))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [limit]);

  const match = ACTIVITY_FILTERS.find((f) => f.key === filter)!.match;
  const visible = (entries ?? []).filter((e) => match(e.action));
  const canLoadMore = !!entries && entries.length >= limit && limit < 100;

  return (
    <section className="bg-white rounded-[20px] shadow-[0_8px_30px_rgba(15,23,42,0.06)] p-6 space-y-4">
      <div>
        <h3 className="font-bold text-slate-900 flex items-center gap-2"><History className="w-4 h-4 text-emerald-600" /> Actividad del panel</h3>
        <p className="text-xs text-slate-500 mt-1">Ingresos, intentos fallidos y cambios hechos por el equipo municipal, del más reciente al más antiguo.</p>
      </div>

      <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Tipo de actividad">
        {ACTIVITY_FILTERS.map((f) => (
          <button
            key={f.key}
            type="button"
            role="tab"
            aria-selected={filter === f.key}
            onClick={() => setFilter(f.key)}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${filter === f.key ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {error && <p role="alert" className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-rose-50 text-rose-800 text-sm"><AlertCircle className="w-4 h-4 shrink-0" /> {error}</p>}

      {!entries ? (
        <div className="h-40 rounded-2xl bg-slate-50 animate-pulse" aria-hidden="true" />
      ) : visible.length === 0 ? (
        <p className="text-sm text-slate-500 py-4">Sin actividad de este tipo en los registros cargados.</p>
      ) : (
        <ul className="divide-y divide-slate-100 text-sm">
          {visible.map((a) => (
            <li key={a.id} className="py-2.5 flex justify-between gap-4">
              <span className="text-slate-700 min-w-0">
                <b className="text-slate-900">{a.user?.full_name ?? 'Desconocido'}</b>
                {a.user && <span className="text-xs text-slate-400"> · {a.user.role_label}</span>}
                <span className="block text-[13px]">
                  {a.label}
                  {a.detail ? <span className="text-slate-500"> {a.detail}</span> : null}
                </span>
              </span>
              <span className="text-xs text-slate-400 shrink-0">{dateTime(a.created_at)}</span>
            </li>
          ))}
        </ul>
      )}

      {canLoadMore && (
        <button
          type="button"
          onClick={() => setLimit((l) => Math.min(l + PAGE, 100))}
          disabled={loading}
          className="w-full h-10 rounded-full border border-slate-200 bg-white hover:bg-slate-50 text-sm font-semibold cursor-pointer disabled:opacity-60"
        >
          {loading ? 'Cargando…' : 'Cargar más'}
        </button>
      )}
    </section>
  );
};

/** Correo y contraseña temporal, que se muestran una sola vez */
const CredentialsCard: React.FC<{ credentials: Credentials }> = ({ credentials }) => {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`Recolecta+ · Panel municipal\nCorreo: ${credentials.email}\nContraseña temporal: ${credentials.temp_password}`);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };
  return (
    <div className="space-y-4 text-sm">
      <p className="text-slate-600">
        {credentials.emailed
          ? 'Se envió la invitación por correo. También puede entregarle estos datos directamente:'
          : 'Entréguele estos datos. Al ingresar, el panel le pedirá crear su propia contraseña.'}
      </p>
      <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-2">
        <p className="flex justify-between gap-3"><span className="text-slate-500">Correo</span><b className="text-slate-900">{credentials.email}</b></p>
        <p className="flex justify-between gap-3"><span className="text-slate-500">Contraseña temporal</span><b className="font-mono text-base text-slate-900 tracking-wide">{credentials.temp_password}</b></p>
      </div>
      <button type="button" onClick={copy} className="w-full h-10 rounded-full border border-slate-200 bg-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer hover:bg-slate-50">
        <Copy className="w-4 h-4" /> {copied ? 'Copiado' : 'Copiar datos de acceso'}
      </button>
      <p className="text-xs text-amber-800 bg-amber-50 rounded-xl px-3 py-2">Por seguridad, esta contraseña no se vuelve a mostrar.</p>
    </div>
  );
};

const RolePicker: React.FC<{ roles: { value: StaffRole; label: string }[]; value: StaffRole | ''; onChange: (r: StaffRole) => void; error?: string; disabled?: boolean }> = ({ roles, value, onChange, error, disabled }) => (
  <fieldset className="space-y-2" disabled={disabled}>
    <legend className="text-sm font-medium text-slate-700 mb-1.5">Rol <span className="text-rose-600" aria-hidden="true">*</span></legend>
    {roles.map((r) => (
      <label
        key={r.value}
        className={`flex gap-3 p-3 rounded-xl border cursor-pointer ${value === r.value ? 'border-emerald-600 bg-emerald-50/60' : error ? 'border-rose-300' : 'border-slate-200 hover:bg-slate-50'} ${disabled ? 'opacity-60 cursor-not-allowed' : ''}`}
      >
        <input type="radio" name="role" value={r.value} checked={value === r.value} onChange={() => onChange(r.value)} className="mt-1 accent-emerald-700" />
        <span>
          <span className="block text-sm font-semibold text-slate-900">{r.label}</span>
          <span className="block text-xs text-slate-500">{ROLE_HELP[r.value as keyof typeof ROLE_HELP]}</span>
        </span>
      </label>
    ))}
    {error && <p className="text-xs text-rose-700">{error}</p>}
  </fieldset>
);

const InviteSlideOver: React.FC<{
  open: boolean;
  roles: { value: StaffRole; label: string }[];
  emailEnabled: boolean;
  onClose: () => void;
  onInvited: (r: { message: string; user: StaffUser; temp_password: string; emailed: boolean }) => void;
}> = ({ open, roles, emailEnabled, onClose, onInvited }) => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<StaffRole | ''>('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (open) {
      setName('');
      setEmail('');
      setRole('');
      setErrors({});
      setError(null);
    }
  }, [open]);

  const submit = async () => {
    const local: Record<string, string> = {};
    if (name.trim().length < 3) local.full_name = 'Ingrese el nombre completo.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) local.email = 'Ingrese un correo válido.';
    if (!role) local.role = 'Seleccione un rol.';
    setErrors(local);
    setError(null);
    if (Object.keys(local).length) return;
    setSending(true);
    try {
      onInvited(await usersService.invite({ full_name: name.trim(), email: email.trim(), role: role as StaffRole }));
    } catch (err) {
      setErrors(fieldErrors(err));
      setError(errorMessage(err));
    } finally {
      setSending(false);
    }
  };

  return (
    <SlideOver
      open={open}
      onClose={onClose}
      title="Invitar usuario"
      subtitle="Dar acceso al panel a una persona del equipo municipal"
      footer={
        <div className="flex gap-2">
          <button type="button" onClick={onClose} className="h-11 px-5 rounded-full bg-slate-100 hover:bg-slate-200 text-sm font-semibold cursor-pointer">Cancelar</button>
          <button type="button" onClick={submit} disabled={sending} className="flex-1 h-11 rounded-full bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white text-sm font-semibold cursor-pointer">
            {sending ? 'Enviando…' : 'Enviar invitación'}
          </button>
        </div>
      }
    >
      <div className="space-y-4">
        {error && <p role="alert" className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-rose-50 text-rose-800 text-sm"><AlertCircle className="w-4 h-4 shrink-0" /> {error}</p>}
        <TextField id="invite-name" label="Nombre completo" value={name} onChange={setName} error={errors.full_name} placeholder="Por ejemplo, María Torres Díaz" />
        <TextField id="invite-email" label="Correo institucional" type="email" value={email} onChange={setEmail} error={errors.email} placeholder="nombre@muni.gob.pe" />
        <RolePicker roles={roles} value={role} onChange={setRole} error={errors.role} />
        <p className="text-xs text-slate-500">
          {emailEnabled
            ? 'Recibirá un correo con una contraseña temporal; al ingresar, el panel le pedirá crear la suya.'
            : 'El correo no está configurado: al invitar verá una contraseña temporal para entregársela.'}
        </p>
      </div>
    </SlideOver>
  );
};

const EditSlideOver: React.FC<{
  user: StaffUser | null;
  roles: { value: StaffRole; label: string }[];
  isMe: boolean;
  onClose: () => void;
  onSaved: (message: string, saved: StaffUser) => void;
  onReset: (c: Credentials) => void;
}> = ({ user, roles, isMe, onClose, onSaved, onReset }) => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [role, setRole] = useState<StaffRole | ''>('');
  const [active, setActive] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (user) {
      setName(user.full_name);
      setEmail(user.email);
      setErrors({});
      setRole(user.role);
      setActive(user.active);
      setError(null);
    }
  }, [user]);

  if (!user) return null;
  const isDriver = user.role === 'driver';
  const nameChanged = name.trim() !== user.full_name;
  const emailChanged = email.trim().toLowerCase() !== user.email.toLowerCase();
  const changed = nameChanged || emailChanged || role !== user.role || active !== user.active;

  const save = async () => {
    const local: Record<string, string> = {};
    if (name.trim().length < 3) local.full_name = 'Ingrese el nombre completo (mínimo 3 caracteres).';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) local.email = 'Ingrese un correo válido.';
    setErrors(local);
    setError(null);
    if (Object.keys(local).length) return;
    setSaving(true);
    try {
      const patch: { full_name?: string; email?: string; role?: StaffRole; active?: boolean } = {};
      if (nameChanged) patch.full_name = name.trim();
      if (emailChanged) patch.email = email.trim().toLowerCase();
      if (role && role !== user.role) patch.role = role;
      if (active !== user.active) patch.active = active;
      const result = await usersService.update(user.id, patch);
      onSaved(result.message, result.user);
    } catch (err) {
      setErrors(fieldErrors(err));
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const reset = async () => {
    setSaving(true);
    setError(null);
    try {
      const r = await usersService.resetPassword(user.id);
      onReset({ name: user.full_name, email: r.email, temp_password: r.temp_password });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <SlideOver
      open
      onClose={onClose}
      title={user.full_name}
      subtitle={user.email}
      footer={
        <div className="flex gap-2">
          <button type="button" onClick={onClose} className="h-11 px-5 rounded-full bg-slate-100 hover:bg-slate-200 text-sm font-semibold cursor-pointer">Cancelar</button>
          <button type="button" onClick={save} disabled={saving || !changed} className="flex-1 h-11 rounded-full bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-sm font-semibold cursor-pointer">
            {saving ? 'Guardando…' : 'Guardar cambios'}
          </button>
        </div>
      }
    >
      <div className="space-y-5">
        {error && <p role="alert" className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-rose-50 text-rose-800 text-sm"><AlertCircle className="w-4 h-4 shrink-0" /> {error}</p>}
        {isMe && (
          <p className="flex items-start gap-2 text-xs text-slate-600 bg-slate-50 rounded-xl px-3 py-2.5">
            <ShieldCheck className="w-4 h-4 shrink-0 text-emerald-700" /> Es su propia cuenta: puede cambiar su nombre y correo, pero no su rol ni desactivarla.
          </p>
        )}

        <TextField id="edit-name" label="Nombre completo" value={name} onChange={setName} error={errors.full_name} />
        <TextField id="edit-email" label={isDriver ? 'Correo (con el que entra a la app)' : 'Correo institucional (con el que ingresa al panel)'} type="email" value={email} onChange={setEmail} error={errors.email} />
        {emailChanged && <p className="-mt-3 text-xs text-amber-800">Desde ahora deberá ingresar con el nuevo correo; su contraseña no cambia.</p>}

        {isDriver ? (
          <p className="text-sm text-slate-600 bg-slate-50 rounded-xl px-3.5 py-3">
            Conductor{user.truck_plate ? ` del camión ${user.truck_plate}` : ''}. Usa la app móvil («Mi ruta») y no entra al panel; su camión se gestiona en «Flota de recogida».
          </p>
        ) : (
          <RolePicker roles={roles} value={role} onChange={setRole} disabled={isMe} />
        )}

        <label className={`flex items-center justify-between gap-4 text-sm ${isMe ? 'opacity-60' : 'cursor-pointer'}`}>
          <span>
            <span className="font-semibold text-slate-800 block">Acceso activo</span>
            <span className="text-xs text-slate-500">Si lo desactiva, la persona sale del sistema de inmediato y no puede volver a ingresar.</span>
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={active}
            aria-label="Acceso activo"
            disabled={isMe}
            onClick={() => setActive((v) => !v)}
            className={`relative w-11 h-6 shrink-0 rounded-full transition-colors cursor-pointer disabled:cursor-not-allowed ${active ? 'bg-emerald-600' : 'bg-slate-300'}`}
          >
            <span className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${active ? 'translate-x-5' : ''}`} />
          </button>
        </label>

        <div className="rounded-xl border border-slate-200 p-3.5 space-y-2 text-xs text-slate-600">
          <p className="flex justify-between"><span>Último ingreso</span><b className="text-slate-800">{dateTime(user.last_login_at)}</b></p>
          <p className="flex justify-between"><span>Alta</span><b className="text-slate-800">{dateTime(user.created_at)}</b></p>
          {user.invited_by && <p className="flex justify-between"><span>Invitado por</span><b className="text-slate-800">{user.invited_by}</b></p>}
        </div>

        {!isMe && !isDriver && (
          <button type="button" onClick={reset} disabled={saving} className="w-full h-10 rounded-full border border-slate-200 bg-white hover:bg-slate-50 text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60">
            <KeyRound className="w-4 h-4" /> Generar contraseña temporal
          </button>
        )}
      </div>
    </SlideOver>
  );
};

const TextField: React.FC<{ id: string; label: string; value: string; onChange: (v: string) => void; error?: string; placeholder?: string; type?: string }> = ({ id, label, value, onChange, error, placeholder, type = 'text' }) => (
  <label htmlFor={id} className="block space-y-1.5 text-sm font-medium text-slate-700">
    <span>{label} <span className="text-rose-600" aria-hidden="true">*</span></span>
    <input
      id={id}
      type={type}
      value={value}
      placeholder={placeholder}
      onChange={(e) => onChange(e.target.value)}
      aria-invalid={!!error}
      className={`w-full h-11 px-3.5 bg-slate-50 border rounded-xl text-sm ${error ? 'border-rose-400 bg-rose-50/40' : 'border-slate-200'}`}
    />
    {error && <span className="block text-xs text-rose-700">{error}</span>}
  </label>
);
