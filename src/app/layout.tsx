import type { Metadata } from 'next';
import { ProveedorTema } from '@/components/tema/proveedor-tema';
import './globals.css';

export const metadata: Metadata = {
  title: {
    default: 'Registro de asistencia',
    template: '%s | Asistencia RH',
  },
  description: 'Sistema de captura y administración de asistencia de personal.',
};

/** Aplica el tema antes de la primera pintura para evitar un destello de tema claro. */
const guionTema = `
(function () {
  try {
    var elegido = localStorage.getItem('tema-asistencia') || 'sistema';
    var oscuro = elegido === 'oscuro' ||
      (elegido === 'sistema' && window.matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.classList.toggle('dark', oscuro);
    document.documentElement.style.colorScheme = oscuro ? 'dark' : 'light';
  } catch (error) {}
})();
`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-MX" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: guionTema }} />
      </head>
      <body className="min-h-screen">
        <ProveedorTema>{children}</ProveedorTema>
      </body>
    </html>
  );
}
