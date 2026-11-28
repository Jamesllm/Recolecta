/**
 * Exportación a CSV del panel (US-07 y US-09): UTF-8 con BOM para que Excel muestre bien las tildes.
 * Archivo: lib/csv.ts
 */

type Cell = string | number | boolean | null | undefined;

const quote = (v: Cell) => {
  if (v === null || v === undefined) return '';
  const s = String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export const toCsv = (rows: Cell[][]) => rows.map((r) => r.map(quote).join(',')).join('\r\n');

/** Descarga un archivo generado en el navegador */
export const downloadFile = (filename: string, content: string, mime = 'text/csv;charset=utf-8') => {
  const blob = new Blob([mime.startsWith('text/csv') ? '﻿' + content : content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

/** Fecha y hora legibles en Lima: 27/11/2026 18:05 */
export const limaDateTime = (iso: string) =>
  new Date(iso).toLocaleString('es-PE', { timeZone: 'America/Lima', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false });

/** Hoy en Lima como AAAA-MM-DD */
export const limaToday = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Lima' });
