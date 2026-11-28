'use client';

import React, { useState } from 'react';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { errorMessage, fieldErrors, panelAuthService } from '@/services/api';
import { PanelUser } from '@/lib/session';

/** «Mi perfil» (US-10): la persona de la sesión cambia su nombre; el correo y el rol los gestiona el administrador */
export const ProfileForm: React.FC<{ user: PanelUser; onSaved: (u: PanelUser) => void; onCancel: () => void }> = ({ user, onSaved, onCancel }) => {
  const [name, setName] = useState(user.full_name);
  const [error, setError] = useState<string | null>(null);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const changed = name.trim() !== user.full_name;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setDone(null);
    if (name.trim().length < 3) {
      setFieldError('Ingrese su nombre completo (mínimo 3 caracteres).');
      return;
    }
    setFieldError(null);
    setSaving(true);
    try {
      const result = await panelAuthService.updateMe(name.trim());
      setDone(result.message);
      onSaved(result.user);
    } catch (err) {
      setFieldError(fieldErrors(err).full_name ?? null);
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      {error && (
        <p role="alert" className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-rose-50 text-rose-800 text-sm">
          <AlertCircle className="w-4 h-4 shrink-0" /> {error}
        </p>
      )}
      {done && (
        <p role="status" className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-emerald-50 text-emerald-900 text-sm">
          <CheckCircle2 className="w-4 h-4 shrink-0" /> {done}
        </p>
      )}
      <label htmlFor="profile-name" className="block space-y-1.5 text-sm font-medium text-slate-700">
        <span>Nombre completo <span className="text-rose-600" aria-hidden="true">*</span></span>
        <input
          id="profile-name"
          value={name}
          maxLength={120}
          autoComplete="name"
          onChange={(e) => setName(e.target.value)}
          aria-invalid={!!fieldError}
          className={`w-full h-11 px-3.5 bg-slate-50 border rounded-xl text-sm ${fieldError ? 'border-rose-400 bg-rose-50/40' : 'border-slate-200'}`}
        />
        {fieldError && <span className="block text-xs text-rose-700">{fieldError}</span>}
      </label>
      <div className="rounded-xl border border-slate-200 p-3.5 space-y-2 text-xs text-slate-600">
        <p className="flex justify-between gap-3"><span>Correo institucional</span><b className="text-slate-800">{user.email}</b></p>
        <p className="flex justify-between gap-3"><span>Rol</span><b className="text-slate-800">{user.role_label}</b></p>
      </div>
      <p className="text-xs text-slate-500">El correo y el rol los cambia el administrador en Configuración › Usuarios y roles.</p>
      <div className="flex gap-2 pt-1">
        <button type="button" onClick={onCancel} className="h-11 px-5 rounded-full bg-slate-100 hover:bg-slate-200 text-sm font-semibold cursor-pointer">Cerrar</button>
        <button type="submit" disabled={saving || !changed} className="flex-1 h-11 rounded-full bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-sm font-semibold cursor-pointer">
          {saving ? 'Guardando…' : 'Guardar cambios'}
        </button>
      </div>
    </form>
  );
};
