'use client';

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { fechaAControl } from '@/lib/tiempo';

interface Dato {
  fecha: string;
  total: number;
}

export function GraficaAsistencias({ datos }: { datos: Dato[] }) {
  return (
    <div className="h-64 w-full rounded-card border border-border bg-surface p-4">
      <h2 className="mb-3 text-sm font-semibold">Asistencias de los últimos 14 días</h2>
      <ResponsiveContainer width="100%" height="85%">
        <BarChart data={datos}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--color-border)" />
          <XAxis dataKey="fecha" tickFormatter={fechaAControl} tick={{ fontSize: 11, fill: 'var(--color-foreground)' }} interval={2} />
          <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: 'var(--color-foreground)' }} />
          <Tooltip
            contentStyle={{
              background: 'var(--color-surface)',
              border: '1px solid var(--color-border)',
              borderRadius: '0.75rem',
              color: 'var(--color-foreground)',
            }}
          />
          <Bar dataKey="total" name="Asistencias" fill="var(--color-primary)" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
