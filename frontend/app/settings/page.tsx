'use client';

/**
 * Configuración (pantalla A8): menú de secciones a la izquierda y una sección a la vez, sin desplazamiento largo.
 * Cada sección tiene su enlace (/settings?seccion=usuarios) y el menú muestra solo lo que el rol puede usar.
 */

import React, { useCallback, useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { Header } from '@/components/layout/Header';
import { FleetBase, PanelSettings, UsersSummary, errorMessage, settingsService } from '@/services/api';
import { formatDate } from '@/lib/utils';
import { AlertCircle, BrainCircuit, CheckCircle2, History, Home, Lock, Mail, MapPin, Users } from 'lucide-react';
import { ActivityLog, UsersRoles } from '@/components/settings/UsersRoles';
import { useSession } from '@/components/auth/SessionProvider';
import { can } from '@/lib/session';

const BasePicker = dynamic(() => import('@/components/maps/LeafletBasePicker'), {
  ssr: false,
  loading: () => <div className="w-full h-full bg-[#e9eee6] animate-pulse" aria-hidden="true" />,
});

type SectionKey = 'ia' | 'automatizacion' | 'base' | 'usuarios' | 'actividad' | 'vecinos';
interface Section {
  key: SectionKey;
  label: string;
  hint: string;
  icon: React.ElementType;
  adminOnly?: boolean;
}

const SECTIONS: Section[] = [
  { key: 'ia', label: 'Optimización con IA', hint: 'Parámetros de K-Means', icon: BrainCircuit },
  { key: 'automatizacion', label: 'Automatización', hint: 'Correos a los vecinos', icon: Mail },
  { key: 'base', label: 'Base de la flota', hint: 'De dónde salen los camiones', icon: MapPin },
  { key: 'usuarios', label: 'Usuarios y roles', hint: 'Equipo municipal y conductores', icon: Users, adminOnly: true },
  { key: 'actividad', label: 'Actividad', hint: 'Ingresos y cambios en el panel', icon: History, adminOnly: true },
  { key: 'vecinos', label: 'Vecinos de la app', hint: 'Registros y participación', icon: Home },
];

const CARD = 'bg-white rounded-[20px] shadow-[0_8px_30px_rgba(15,23,42,0.06)] p-6';

export default function SettingsPage() {
  const { user } = useSession();
  if (!can(user, 'edit')) {
    return (
      <div className="flex flex-col min-h-screen">
        <Header title="Configuración" subtitle="Parámetros de optimización con IA, reglas de automatización y usuarios" />
        <div className="py-6 max-w-[640px]">
          <p className={`flex items-start gap-3 ${CARD} text-sm text-slate-600`}>
            <Lock className="w-5 h-5 text-slate-400 shrink-0" />
            Su rol ({user?.role_label}) no tiene acceso a la configuración del panel. Pida al administrador que cambie su rol si lo necesita.
          </p>
        </div>
      </div>
    );
  }
  return <SettingsContent isAdmin={can(user, 'users')} />;
}

function SettingsContent({ isAdmin }: { isAdmin: boolean }) {
  const sections = SECTIONS.filter((s) => !s.adminOnly || isAdmin);
  const [section, setSection] = useState<SectionKey>('ia');
  const [settings, setSettings] = useState<PanelSettings | null>(null);
  const [emailEnabled, setEmailEnabled] = useState(false);
  const [users, setUsers] = useState<UsersSummary | null>(null);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [saving, setSaving] = useState<keyof PanelSettings | null>(null);
  // Base elegida en el mapa, antes de guardarla
  const [draftBase, setDraftBase] = useState<FleetBase | null>(null);

  // Sección inicial desde el enlace (?seccion=base) y botón Atrás del navegador
  useEffect(() => {
    const fromUrl = () => {
      const key = new URLSearchParams(window.location.search).get('seccion') as SectionKey | null;
      setSection(key && sections.some((s) => s.key === key) ? key : 'ia');
    };
    fromUrl();
    window.addEventListener('popstate', fromUrl);
    return () => window.removeEventListener('popstate', fromUrl);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAdmin]);

  const go = useCallback((key: SectionKey) => {
    setSection(key);
    setNotice(null);
    window.history.pushState(null, '', `/settings?seccion=${key}`);
  }, []);

  useEffect(() => {
    Promise.all([settingsService.get(), settingsService.users()])
      .then(([s, u]) => {
        setSettings(s.settings);
        setDraftBase(s.settings.fleet_base);
        setEmailEnabled(s.emailEnabled);
        setUsers(u);
      })
      .catch((err) => setNotice({ ok: false, text: errorMessage(err) }));
  }, []);

  // Cada cambio se guarda al momento
  const save = async <K extends keyof PanelSettings>(key: K, value: PanelSettings[K]) => {
    if (!settings) return;
    const before = settings;
    setSettings({ ...settings, [key]: value });
    setSaving(key);
    try {
      setSettings(await settingsService.update({ [key]: value }));
      setNotice({ ok: true, text: 'Configuración guardada.' });
    } catch (err) {
      setSettings(before);
      setNotice({ ok: false, text: errorMessage(err) });
    } finally {
      setSaving(null);
    }
  };

  const current = sections.find((s) => s.key === section) ?? sections[0];

  return (
    <div className="flex flex-col min-h-screen">
      <Header title="Configuración" subtitle="Parámetros de optimización con IA, reglas de automatización y usuarios" />

      <div className="py-6 grid grid-cols-1 lg:grid-cols-[260px_minmax(0,1fr)] gap-6 max-w-[1280px] w-full items-start">
        {/* Menú de secciones */}
        <nav aria-label="Secciones de configuración" className="lg:sticky lg:top-28 bg-white rounded-[20px] shadow-[0_8px_30px_rgba(15,23,42,0.06)] p-2 flex lg:flex-col gap-1 overflow-x-auto">
          {sections.map((s) => {
            const Icon = s.icon;
            const active = s.key === current.key;
            return (
              <button
                key={s.key}
                type="button"
                onClick={() => go(s.key)}
                aria-current={active ? 'page' : undefined}
                className={`shrink-0 lg:w-full text-left flex items-center gap-3 px-3 py-2.5 rounded-xl cursor-pointer transition-colors ${active ? 'bg-emerald-50 text-emerald-900' : 'text-slate-700 hover:bg-slate-50'}`}
              >
                <span className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${active ? 'bg-emerald-700 text-white' : 'bg-slate-100 text-slate-600'}`}>
                  <Icon className="w-4 h-4" aria-hidden="true" />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold whitespace-nowrap">{s.label}</span>
                  <span className="hidden lg:block text-[11px] text-slate-500 truncate">{s.hint}</span>
                </span>
              </button>
            );
          })}
          {!isAdmin && (
            <p className="hidden lg:flex items-start gap-2 px-3 py-2.5 text-[11px] text-slate-500">
              <Lock className="w-3.5 h-3.5 shrink-0 mt-px" /> Usuarios, roles y actividad: solo el administrador.
            </p>
          )}
        </nav>

        {/* Sección elegida */}
        <div className="space-y-4 min-w-0">
          {notice && (
            <div role={notice.ok ? 'status' : 'alert'} className={`flex items-center gap-2 px-4 py-3 rounded-2xl text-sm font-medium ${notice.ok ? 'bg-emerald-50 text-emerald-900' : 'bg-rose-50 text-rose-800'}`}>
              {notice.ok ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
              <span>{notice.text}</span>
            </div>
          )}

          {current.key === 'ia' && settings && (
            <section className={`${CARD} space-y-5`}>
              <SectionTitle icon={BrainCircuit} title="Optimización con IA (K-Means)" text="Cómo se agrupan los reportes pendientes en zonas al tocar «Optimizar rutas con IA»." />
              <label className="flex items-center justify-between gap-4 text-sm">
                <span>
                  <span className="font-semibold text-slate-800 block">K máximo en la elección automática</span>
                  <span className="text-xs text-slate-500">Con «Automático (IA)» se prueba K desde 2 hasta este valor y se usa el de mayor silueta.</span>
                </span>
                <select
                  value={settings.clusters_k_max}
                  disabled={saving !== null}
                  onChange={(e) => save('clusters_k_max', Number(e.target.value))}
                  className="px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white font-semibold"
                >
                  {Array.from({ length: 14 }, (_, i) => i + 2).map((k) => <option key={k} value={k}>{k}</option>)}
                </select>
              </label>
              <Toggle
                label="Ponderar por carga estimada"
                help="Los reportes de camión completo pesan más que los de una bolsa al ubicar los centros de las zonas."
                checked={settings.clusters_weighted}
                disabled={saving !== null}
                onChange={(v) => save('clusters_weighted', v)}
              />
              <p className="text-[11px] text-slate-400">Se aplican en la próxima ejecución de «Optimizar rutas con IA».</p>
            </section>
          )}

          {current.key === 'automatizacion' && settings && (
            <section className={`${CARD} space-y-5`}>
              <SectionTitle icon={Mail} title="Reglas de automatización" text="Correos que el sistema envía solo, sin que nadie los escriba." />
              <Toggle
                label="Avisar al vecino por correo cuando se resuelva su reporte"
                help="Además del aviso en la app, que siempre se envía."
                checked={settings.notify_email_on_resolved}
                disabled={saving !== null}
                onChange={(v) => save('notify_email_on_resolved', v)}
              />
              <Toggle
                label="Enviar correo de bienvenida al crear una cuenta"
                checked={settings.welcome_email}
                disabled={saving !== null}
                onChange={(v) => save('welcome_email', v)}
              />
              <p className={`text-[11px] ${emailEnabled ? 'text-emerald-700' : 'text-amber-700'}`}>
                {emailEnabled ? 'Servidor de correo configurado.' : 'El servidor de correo no está configurado (SMTP_HOST en backend/.env): los correos solo se muestran en la consola.'}
              </p>
            </section>
          )}

          {current.key === 'base' && settings && (
            <section className={`${CARD} space-y-4`}>
              <SectionTitle icon={MapPin} title="Base de la flota" text="Punto desde el que salen los camiones en el recorrido simulado (cochera o planta municipal). Toque el mapa para ubicarla." />
              <div className="h-[min(420px,50vh)] min-h-[280px] rounded-2xl overflow-hidden">
                <BasePicker value={draftBase} onPick={(p) => setDraftBase({ ...p, label: draftBase?.label ?? '' })} />
              </div>
              <div className="flex flex-wrap items-end gap-3">
                <label className="flex-1 min-w-[220px] space-y-1.5 text-sm font-medium text-slate-700">
                  <span>Nombre de la base</span>
                  <input
                    value={draftBase?.label ?? ''}
                    disabled={!draftBase}
                    maxLength={80}
                    onChange={(e) => draftBase && setDraftBase({ ...draftBase, label: e.target.value })}
                    placeholder={draftBase ? 'Por ejemplo, cochera municipal' : 'Primero toque el mapa'}
                    className="w-full h-11 px-3.5 bg-slate-50 border border-slate-200 rounded-xl text-sm disabled:opacity-60"
                  />
                </label>
                <button
                  type="button"
                  disabled={!draftBase || saving !== null}
                  onClick={() => draftBase && save('fleet_base', { latitude: draftBase.latitude, longitude: draftBase.longitude, label: draftBase.label?.trim() || 'Base de la flota' })}
                  className="h-11 px-5 rounded-full bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-sm font-semibold cursor-pointer"
                >
                  Guardar base
                </button>
                {settings.fleet_base && (
                  <button
                    type="button"
                    disabled={saving !== null}
                    onClick={() => { setDraftBase(null); save('fleet_base', null); }}
                    className="h-11 px-5 rounded-full bg-slate-100 hover:bg-slate-200 text-sm font-semibold cursor-pointer"
                  >
                    Quitar base
                  </button>
                )}
              </div>
              <p className="text-xs text-slate-500">
                {settings.fleet_base
                  ? `Guardada: ${settings.fleet_base.label || 'Base de la flota'} (${settings.fleet_base.latitude.toFixed(5)}, ${settings.fleet_base.longitude.toFixed(5)}). Se usa en las próximas asignaciones de camión.`
                  : 'Sin base guardada: los camiones salen de la primera parada de su ruta.'}
              </p>
            </section>
          )}

          {/* Usuarios y roles del equipo municipal (US-10): solo el administrador */}
          {current.key === 'usuarios' && isAdmin && <UsersRoles />}
          {current.key === 'actividad' && isAdmin && <ActivityLog />}

          {current.key === 'vecinos' && users && (
            <section className={`${CARD} space-y-5`}>
              <SectionTitle icon={Home} title="Vecinos de la app" text="Quiénes se registran en la app y cuántos ya reportaron." />
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <Tile label="Vecinos registrados" value={users.citizens.total} />
                <Tile label="Nuevos en 30 días" value={users.citizens.last_30_days} />
                <Tile label="Con al menos un reporte" value={users.citizens.with_reports} />
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-700 mb-2">Últimos vecinos registrados</p>
                {users.recent.length === 0 ? (
                  <p className="text-xs text-slate-500">Aún no hay vecinos registrados.</p>
                ) : (
                  <table className="w-full text-xs">
                    <thead className="text-slate-500 text-left">
                      <tr><th className="py-1.5">Nombre</th><th>Distrito</th><th className="text-right">Reportes</th><th className="text-right">Registro</th></tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-slate-700">
                      {users.recent.map((u) => (
                        <tr key={u.id}>
                          <td className="py-1.5 font-semibold text-slate-800">{u.full_name}</td>
                          <td className="capitalize">{u.distrito.toLowerCase()}</td>
                          <td className="text-right">{u.reports}</td>
                          <td className="text-right">{formatDate(u.created_at)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
                <p className="text-[11px] text-slate-400 mt-2">Por privacidad, el panel no muestra el correo de los vecinos.</p>
              </div>
            </section>
          )}

          {!settings && !notice && ['ia', 'automatizacion', 'base', 'vecinos'].includes(current.key) && (
            <div className={`${CARD} h-48 animate-pulse`} aria-hidden="true" />
          )}
        </div>
      </div>
    </div>
  );
}

const SectionTitle: React.FC<{ icon: React.ElementType; title: string; text: string }> = ({ icon: Icon, title, text }) => (
  <div>
    <h3 className="font-bold text-slate-900 flex items-center gap-2"><Icon className="w-4 h-4 text-emerald-600" /> {title}</h3>
    <p className="text-xs text-slate-500 mt-1">{text}</p>
  </div>
);

const Toggle: React.FC<{ label: string; help?: string; checked: boolean; disabled?: boolean; onChange: (v: boolean) => void }> = ({ label, help, checked, disabled, onChange }) => (
  <label className="flex items-center justify-between gap-4 text-sm cursor-pointer">
    <span>
      <span className="font-semibold text-slate-800 block">{label}</span>
      {help && <span className="text-xs text-slate-500">{help}</span>}
    </span>
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative w-11 h-6 shrink-0 rounded-full transition-colors cursor-pointer disabled:opacity-60 ${checked ? 'bg-emerald-600' : 'bg-slate-300'}`}
    >
      <span className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${checked ? 'translate-x-5' : ''}`} />
    </button>
  </label>
);

const Tile: React.FC<{ label: string; value: number }> = ({ label, value }) => (
  <div className="rounded-xl bg-slate-50 border border-slate-100 p-3">
    <p className="text-[11px] text-slate-500">{label}</p>
    <p className="text-xl font-bold text-slate-900">{value}</p>
  </div>
);
