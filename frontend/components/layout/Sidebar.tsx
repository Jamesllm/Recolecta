'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LayoutDashboard, Route, AlertTriangle, Truck, BarChart3, Settings, KeyRound, LogOut, UserRound } from 'lucide-react';
import { ProfileForm } from '@/components/auth/ProfileForm';
import { useSession } from '@/components/auth/SessionProvider';
import { ChangePasswordForm } from '@/components/auth/ChangePasswordForm';
import { SlideOver } from '@/components/layout/SlideOver';
import { can, initials } from '@/lib/session';
import { useDataSource } from '@/lib/useDataSource';
import { cn } from '@/lib/utils';

interface NavItem {
  name: string;
  href: string;
  icon: React.ElementType;
  /** Solo para los roles que pueden modificar (administrador y gestor) */
  editorsOnly?: boolean;
}

const navItems: NavItem[] = [
  { name: 'Panel general', href: '/', icon: LayoutDashboard },
  { name: 'Rutas con IA', href: '/routes', icon: Route },
  { name: 'Incidentes', href: '/incidents', icon: AlertTriangle },
  { name: 'Flota de recogida', href: '/fleet', icon: Truck },
  { name: 'Análisis', href: '/analytics', icon: BarChart3 },
  { name: 'Configuración', href: '/settings', icon: Settings, editorsOnly: true },
];

/** Riel de navegación flotante (propuesta «Mapa primero»): iconos con su nombre al pasar el cursor. */
export const Sidebar: React.FC = () => {
  const pathname = usePathname();
  const source = useDataSource();
  const live = source === 'api';
  const { user, logout, setUser } = useSession();
  const [menu, setMenu] = useState(false);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  // El menú de la cuenta se cierra al hacer clic fuera o con Escape
  useEffect(() => {
    if (!menu) return undefined;
    const onDown = (e: MouseEvent) => menuRef.current && !menuRef.current.contains(e.target as Node) && setMenu(false);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMenu(false);
    window.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [menu]);

  return (
    <nav
      aria-label="Menú principal"
      className="app-rail fixed left-4 top-4 bottom-4 z-[1100] w-[76px] bg-white rounded-[22px] shadow-[0_8px_30px_rgba(15,23,42,0.12)] flex flex-col items-center py-4 gap-2"
    >
      <Link href="/" aria-label="Recolecta+, panel general" className="w-12 h-12 flex items-center justify-center mb-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.png" alt="" width={44} height={44} className="w-11 h-11 object-contain" />
      </Link>

      {navItems.filter((item) => !item.editorsOnly || can(user, 'edit')).map((item) => {
        const isActive = item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
        const Icon = item.icon;
        return (
          <Link
            key={item.name}
            href={item.href}
            aria-label={item.name}
            aria-current={isActive ? 'page' : undefined}
            className={cn(
              'group relative w-12 h-12 rounded-xl flex items-center justify-center transition-colors',
              isActive ? 'bg-emerald-50 text-emerald-800' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            )}
          >
            <Icon className="w-5 h-5" aria-hidden="true" />
            <span className="pointer-events-none absolute left-full ml-3 whitespace-nowrap rounded-lg bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-white opacity-0 shadow-lg transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
              {item.name}
            </span>
          </Link>
        );
      })}

      <div className="mt-auto flex flex-col items-center gap-3">
        <span
          title={live ? 'Conectado a la API' : 'Sin conexión con la API'}
          aria-label={live ? 'Conectado a la API' : 'Sin conexión con la API'}
          className={cn('w-2.5 h-2.5 rounded-full', live ? 'bg-emerald-500' : 'bg-rose-500')}
        />
        <div ref={menuRef} className="relative">
          <button
            type="button"
            onClick={() => setMenu((v) => !v)}
            aria-haspopup="menu"
            aria-expanded={menu}
            aria-label={`Cuenta de ${user?.full_name ?? 'usuario'}`}
            title={user ? `${user.full_name} · ${user.role_label}` : undefined}
            className="w-10 h-10 rounded-full bg-emerald-100 hover:bg-emerald-200 text-emerald-800 text-xs font-bold flex items-center justify-center cursor-pointer"
          >
            {user ? initials(user.full_name) : '··'}
          </button>
          {menu && user && (
            <div role="menu" className="absolute left-full bottom-0 ml-3 w-64 bg-white rounded-2xl shadow-[0_18px_50px_rgba(15,23,42,0.22)] border border-slate-100 p-2">
              <div className="px-3 py-2.5 border-b border-slate-100 mb-1">
                <p className="text-sm font-bold text-slate-900 truncate">{user.full_name}</p>
                <p className="text-xs text-slate-500 truncate">{user.email}</p>
                <span className="inline-block mt-1.5 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 text-[11px] font-semibold">{user.role_label}</span>
              </div>
              <button
                type="button"
                role="menuitem"
                onClick={() => { setMenu(false); setProfileOpen(true); }}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <UserRound className="w-4 h-4" /> Mi perfil
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => { setMenu(false); setPasswordOpen(true); }}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <KeyRound className="w-4 h-4" /> Cambiar contraseña
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={logout}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm text-rose-700 hover:bg-rose-50 cursor-pointer"
              >
                <LogOut className="w-4 h-4" /> Cerrar sesión
              </button>
            </div>
          )}
        </div>
      </div>

      <SlideOver open={profileOpen} onClose={() => setProfileOpen(false)} title="Mi perfil" subtitle="Sus datos en el panel municipal">
        {user && <ProfileForm user={user} onSaved={setUser} onCancel={() => setProfileOpen(false)} />}
      </SlideOver>
      <SlideOver open={passwordOpen} onClose={() => setPasswordOpen(false)} title="Cambiar contraseña" subtitle={user?.email}>
        <ChangePasswordForm onDone={() => setPasswordOpen(false)} onCancel={() => setPasswordOpen(false)} />
      </SlideOver>
    </nav>
  );
};
