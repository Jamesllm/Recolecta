'use client';

/**
 * Sesión del panel municipal (US-10)
 * Archivo: components/auth/SessionProvider.tsx
 *
 * Sin sesión, cualquier pantalla lleva a «Ingresa al panel» (/login) y vuelve a la pantalla pedida al ingresar.
 * Con contraseña temporal, el panel pide crear una propia antes de mostrar el resto.
 */

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import axios from 'axios';
import { Sidebar } from '@/components/layout/Sidebar';
import { ChangePasswordForm } from '@/components/auth/ChangePasswordForm';
import { panelAuthService } from '@/services/api';
import { PanelUser, SESSION_EVENT, SessionReason, clearSession, getStoredUser, getToken, updateStoredUser } from '@/lib/session';

interface SessionValue {
  user: PanelUser | null;
  logout: () => void;
  setUser: (u: PanelUser) => void;
}

const SessionContext = createContext<SessionValue>({ user: null, logout: () => undefined, setUser: () => undefined });
export const useSession = () => useContext(SessionContext);

/** Mensaje que la pantalla de ingreso muestra tras cerrar la sesión (vencida o desactivada) */
export const LOGIN_NOTICE_KEY = 'recolecta.panel.notice';

type Status = 'loading' | 'ready' | 'anon';

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const pathname = usePathname();
  const router = useRouter();
  const isLogin = pathname === '/login';
  const [status, setStatus] = useState<Status>('loading');
  const [user, setUserState] = useState<PanelUser | null>(null);
  const [forcePassword, setForcePassword] = useState(false);

  const setUser = useCallback((u: PanelUser) => {
    updateStoredUser(u);
    setUserState(u);
    setForcePassword(u.must_change_password);
  }, []);

  // Al abrir el panel: valida la sesión guardada con la API
  useEffect(() => {
    if (!getToken()) {
      setStatus('anon');
      return;
    }
    const stored = getStoredUser();
    if (stored) {
      setUserState(stored);
      setForcePassword(stored.must_change_password);
    }
    panelAuthService
      .me()
      .then((u) => {
        setUser(u);
        setStatus('ready');
      })
      .catch((err) => {
        // Sin conexión con la API se mantiene la sesión guardada (el panel muestra «Sin conexión»)
        if (axios.isAxiosError(err) && !err.response && stored) setStatus('ready');
        else if (axios.isAxiosError(err) && err.response?.status === 403 && err.response.data?.code === 'password_change_required' && stored) {
          setForcePassword(true);
          setStatus('ready');
        } else setStatus('anon');
      });
  }, [setUser]);

  // Cambios de sesión desde la API (401, contraseña temporal) o desde otra pantalla
  useEffect(() => {
    const onSession = (e: Event) => {
      const { reason, message } = (e as CustomEvent<{ reason: SessionReason; message?: string }>).detail;
      if (reason === 'login') {
        const u = getStoredUser();
        setUserState(u);
        setForcePassword(!!u?.must_change_password);
        setStatus('ready');
      } else if (reason === 'password') {
        setForcePassword(true);
      } else {
        if (message && reason !== 'logout') {
          try {
            window.sessionStorage.setItem(LOGIN_NOTICE_KEY, message);
          } catch {
            /* sin almacenamiento: se omite el aviso */
          }
        }
        setUserState(null);
        setStatus('anon');
      }
    };
    window.addEventListener(SESSION_EVENT, onSession);
    return () => window.removeEventListener(SESSION_EVENT, onSession);
  }, []);

  // Redirecciones: sin sesión → /login?next=…; con sesión en /login → a la pantalla pedida
  useEffect(() => {
    if (status === 'anon' && !isLogin) {
      const next = `${window.location.pathname}${window.location.search}`;
      router.replace(next && next !== '/' ? `/login?next=${encodeURIComponent(next)}` : '/login');
    } else if (status === 'ready' && isLogin) {
      const next = new URLSearchParams(window.location.search).get('next');
      router.replace(next && next.startsWith('/') && !next.startsWith('//') ? next : '/');
    }
  }, [status, isLogin, router]);

  const logout = useCallback(() => clearSession('logout'), []);
  const value = { user, logout, setUser };

  if (isLogin) return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;

  if (status !== 'ready' || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center" aria-busy="true">
        <div className="flex flex-col items-center gap-3 text-sm text-slate-500">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.png" alt="" width={48} height={48} className="w-12 h-12 object-contain animate-pulse" />
          Verificando su sesión…
        </div>
      </div>
    );
  }

  if (forcePassword) {
    return (
      <SessionContext.Provider value={value}>
        <div className="min-h-screen flex items-center justify-center p-4">
          <div className="w-full max-w-[440px] bg-white rounded-[24px] shadow-[0_24px_60px_rgba(15,23,42,0.12)] p-7 space-y-5">
            <div className="flex items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/logo.png" alt="" width={44} height={44} className="w-11 h-11 object-contain" />
              <div>
                <h1 className="font-display text-xl font-bold text-slate-900">Crea tu contraseña</h1>
                <p className="text-xs text-slate-500">Hola, {user.full_name.split(' ')[0]}. Ingresaste con una contraseña temporal.</p>
              </div>
            </div>
            <ChangePasswordForm
              forced
              onDone={() => setUser({ ...user, must_change_password: false })}
              onCancel={logout}
            />
          </div>
        </div>
      </SessionContext.Provider>
    );
  }

  return (
    <SessionContext.Provider value={value}>
      {/* Riel de navegación flotante */}
      <Sidebar />
      {/* Contenido: deja libre el ancho del riel */}
      <div className="app-content min-h-screen pl-[104px] pr-4 flex flex-col min-w-0 overflow-x-hidden">
        <main className="flex-1 flex flex-col">{children}</main>
      </div>
    </SessionContext.Provider>
  );
};
