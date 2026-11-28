/**
 * Estilos compartidos del panel (mismo lenguaje en todas las pantallas):
 * tarjetas blancas sin borde, esquinas de 20 px y sombra suave; avisos con esquinas de 16 px.
 * Archivo: lib/ui.ts
 */

/** Tarjeta de contenido */
export const CARD = 'bg-white rounded-[20px] shadow-[0_8px_30px_rgba(15,23,42,0.06)]';

/** Aviso de éxito o de error, debajo de la cabecera */
export const NOTICE_OK = 'flex items-center gap-2 px-4 py-3 rounded-2xl text-sm font-medium bg-emerald-50 text-emerald-900';
export const NOTICE_ERROR = 'flex items-center gap-2 px-4 py-3 rounded-2xl text-sm font-medium bg-rose-50 text-rose-800';
