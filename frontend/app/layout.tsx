import type { Metadata } from 'next';
import { Inter, Space_Grotesk } from 'next/font/google';
import './globals.css';
import { AppShell } from '@/components/auth/SessionProvider';

// Texto en Inter y cifras y títulos en Space Grotesk (propuesta «Mapa primero»)
const inter = Inter({ variable: '--font-inter', subsets: ['latin'], display: 'swap' });
const display = Space_Grotesk({ variable: '--font-display-face', subsets: ['latin'], display: 'swap' });

export const metadata: Metadata = {
  title: 'Recolecta+ | Panel municipal',
  description: 'Sistema inteligente de gestión de residuos urbanos y optimización geoespacial con IA y PostGIS.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="es" className={`${inter.variable} ${display.variable} h-full antialiased`}>
      <body className="min-h-full bg-[#f4f6f3] text-slate-900 font-sans">
        {/* Sesión del panel (US-10): sin sesión lleva a «Ingresa al panel»; con sesión muestra el riel y la pantalla */}
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
