'use client';

import React, { useState } from 'react';
import { AlertCircle, CheckCircle2, Eye, EyeOff } from 'lucide-react';
import { errorMessage, fieldErrors, panelAuthService } from '@/services/api';

const RULE = /^(?=.*[A-Za-zÁÉÍÓÚáéíóúÑñ])(?=.*\d).{8,}$/;

/** Cambio de contraseña del panel: obligatorio con contraseña temporal o desde el menú de la cuenta */
export const ChangePasswordForm: React.FC<{ forced?: boolean; onDone: () => void; onCancel?: () => void }> = ({ forced, onDone, onCancel }) => {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const local: Record<string, string> = {};
    if (!current) local.current_password = forced ? 'Ingrese la contraseña temporal.' : 'Ingrese su contraseña actual.';
    if (!RULE.test(next)) local.new_password = 'Mínimo 8 caracteres, con al menos una letra y un número.';
    if (next && confirm !== next) local.confirm = 'Las contraseñas no coinciden.';
    setErrors(local);
    setError(null);
    if (Object.keys(local).length) return;
    setSaving(true);
    try {
      setDone(await panelAuthService.changePassword(current, next));
      setTimeout(onDone, 900);
    } catch (err) {
      setErrors(fieldErrors(err));
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const field = (id: string, label: string, value: string, set: (v: string) => void, auto: string) => (
    <label className="block space-y-1.5 text-sm font-medium text-slate-700" htmlFor={id}>
      <span>{label} <span className="text-rose-600" aria-hidden="true">*</span></span>
      <input
        id={id}
        type={show ? 'text' : 'password'}
        value={value}
        autoComplete={auto}
        onChange={(e) => set(e.target.value)}
        aria-invalid={!!errors[id]}
        className={`w-full h-11 px-3.5 bg-slate-50 border rounded-xl text-sm ${errors[id] ? 'border-rose-400 bg-rose-50/40' : 'border-slate-200'}`}
      />
      {errors[id] && <span className="block text-xs text-rose-700">{errors[id]}</span>}
    </label>
  );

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
      {field('current_password', forced ? 'Contraseña temporal' : 'Contraseña actual', current, setCurrent, 'current-password')}
      {field('new_password', 'Nueva contraseña', next, setNext, 'new-password')}
      {field('confirm', 'Repite la nueva contraseña', confirm, setConfirm, 'new-password')}
      <p className="text-xs text-slate-500">Mínimo 8 caracteres, con al menos una letra y un número.</p>
      <button type="button" onClick={() => setShow((v) => !v)} className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 cursor-pointer">
        {show ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />} {show ? 'Ocultar contraseñas' : 'Mostrar contraseñas'}
      </button>
      <div className="flex gap-2 pt-1">
        {onCancel && (
          <button type="button" onClick={onCancel} className="h-11 px-5 rounded-full bg-slate-100 hover:bg-slate-200 text-sm font-semibold cursor-pointer">
            {forced ? 'Cerrar sesión' : 'Cancelar'}
          </button>
        )}
        <button type="submit" disabled={saving || !!done} className="flex-1 h-11 rounded-full bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white text-sm font-semibold cursor-pointer">
          {saving ? 'Guardando…' : 'Guardar contraseña'}
        </button>
      </div>
    </form>
  );
};
