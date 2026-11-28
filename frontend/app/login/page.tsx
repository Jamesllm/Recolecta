'use client';

/**
 * Ingresa al panel (pantalla A1 · US-10): acceso institucional del personal municipal.
 */

import React, { useEffect, useState } from 'react';
import { AlertCircle, Eye, EyeOff, Lock, Mail, ShieldCheck } from 'lucide-react';
import { errorMessage, fieldErrors, panelAuthService } from '@/services/api';
import { saveSession } from '@/lib/session';
import { LOGIN_NOTICE_KEY } from '@/components/auth/SessionProvider';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  // Aviso de la sesión anterior (vencida o desactivada)
  useEffect(() => {
    try {
      const msg = window.sessionStorage.getItem(LOGIN_NOTICE_KEY);
      if (msg) {
        setNotice(msg);
        window.sessionStorage.removeItem(LOGIN_NOTICE_KEY);
      }
    } catch {
      /* sin almacenamiento */
    }
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const local: Record<string, string> = {};
    if (!email.trim()) local.email = 'Ingrese su correo institucional.';
    else if (!EMAIL_RE.test(email.trim())) local.email = 'Ingrese un correo válido, por ejemplo nombre@muni.gob.pe.';
    if (!password) local.password = 'Ingrese su contraseña.';
    setErrors(local);
    setError(null);
    setNotice(null);
    if (Object.keys(local).length) return;
    setSending(true);
    try {
      const { user, token } = await panelAuthService.login(email.trim(), password);
      saveSession(token, user); // el AppShell lleva a la pantalla pedida (o a crear la contraseña)
    } catch (err) {
      setErrors(fieldErrors(err));
      setError(errorMessage(err));
      setSending(false);
    }
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-[1.05fr_1fr]">
      {/* Marca */}
      <section className="hidden lg:flex relative overflow-hidden bg-[#0a5c2e] text-white p-12 flex-col justify-between">
        <div
          aria-hidden="true"
          className="absolute inset-0 opacity-[0.12]"
          style={{ backgroundImage: 'radial-gradient(#ffffff 1.2px, transparent 1.2px)', backgroundSize: '22px 22px' }}
        />
        <div className="relative flex items-center gap-3">
          <span className="w-14 h-14 rounded-2xl bg-white flex items-center justify-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo.png" alt="" width={44} height={44} className="w-11 h-11 object-contain" />
          </span>
          <div>
            <p className="font-display text-2xl font-bold">Recolecta+</p>
            <p className="text-sm text-emerald-100">Panel municipal</p>
          </div>
        </div>
        <div className="relative max-w-[460px] space-y-4">
          <h2 className="font-display text-4xl font-bold leading-tight">Los reportes de los vecinos, convertidos en rutas de recojo.</h2>
          <p className="text-emerald-100">Revisa los puntos críticos en el mapa, agrúpalos con IA y sigue a la flota en tiempo real.</p>
        </div>
        <p className="relative text-xs text-emerald-200">Recolecta+ · Grupo 3 · Innovación y Transformación Digital</p>
      </section>

      {/* Formulario */}
      <section className="flex items-center justify-center p-6">
        <div className="w-full max-w-[420px] space-y-6">
          <div className="lg:hidden flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo.png" alt="" width={44} height={44} className="w-11 h-11 object-contain" />
            <p className="font-display text-xl font-bold text-slate-900">Recolecta+ · Panel municipal</p>
          </div>
          <div>
            <h1 className="font-display text-3xl font-bold text-slate-900">Ingresa al panel</h1>
            <p className="text-sm text-slate-500 mt-1">Usa tu cuenta institucional de la municipalidad.</p>
          </div>

          {notice && (
            <p role="status" className="flex items-start gap-2 px-4 py-3 rounded-2xl bg-amber-50 text-amber-900 text-sm">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" /> {notice}
            </p>
          )}
          {error && (
            <p role="alert" className="flex items-start gap-2 px-4 py-3 rounded-2xl bg-rose-50 text-rose-800 text-sm">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" /> {error}
            </p>
          )}

          <form onSubmit={submit} noValidate className="space-y-4">
            <label htmlFor="email" className="block space-y-1.5 text-sm font-medium text-slate-700">
              <span>Correo institucional <span className="text-rose-600" aria-hidden="true">*</span></span>
              <span className="relative block">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
                <input
                  id="email"
                  type="email"
                  autoComplete="username"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nombre@muni.gob.pe"
                  aria-invalid={!!errors.email}
                  className={`w-full h-12 pl-10 pr-3.5 bg-white border rounded-xl text-sm ${errors.email ? 'border-rose-400 bg-rose-50/40' : 'border-slate-200'}`}
                />
              </span>
              {errors.email && <span className="block text-xs text-rose-700">{errors.email}</span>}
            </label>

            <label htmlFor="password" className="block space-y-1.5 text-sm font-medium text-slate-700">
              <span>Contraseña <span className="text-rose-600" aria-hidden="true">*</span></span>
              <span className="relative block">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
                <input
                  id="password"
                  type={show ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  aria-invalid={!!errors.password}
                  className={`w-full h-12 pl-10 pr-12 bg-white border rounded-xl text-sm ${errors.password ? 'border-rose-400 bg-rose-50/40' : 'border-slate-200'}`}
                />
                <button
                  type="button"
                  onClick={() => setShow((v) => !v)}
                  aria-label={show ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-lg text-slate-500 hover:bg-slate-100 flex items-center justify-center cursor-pointer"
                >
                  {show ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </span>
              {errors.password && <span className="block text-xs text-rose-700">{errors.password}</span>}
            </label>

            <button type="submit" disabled={sending} className="w-full h-12 rounded-full bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white font-semibold cursor-pointer">
              {sending ? 'Ingresando…' : 'Ingresar al panel'}
            </button>
          </form>

          <p className="text-xs text-slate-500">¿Olvidaste tu contraseña? Pide al administrador del panel una contraseña temporal.</p>

          <div className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3.5">
            <ShieldCheck className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
            <p className="text-xs text-slate-600">
              <b className="text-slate-800">Acceso exclusivo para personal municipal autorizado.</b> Toda la actividad en el panel queda registrada.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
