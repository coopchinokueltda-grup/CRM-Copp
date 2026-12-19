'use client'

import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid,
} from 'recharts'
import { formatGs } from '@/lib/utils'

export function IngresosChart({ data }: { data: { mes: string; monto: number }[] }) {
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="ingreso" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1f5c3d" stopOpacity={0.12} />
              <stop offset="100%" stopColor="#1f5c3d" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="rgba(28,25,20,0.06)" vertical={false} />
          <XAxis
            dataKey="mes"
            tickLine={false}
            axisLine={false}
            tick={{ fontSize: 11, fill: '#666055' }}
            dy={6}
          />
          <YAxis
            tickLine={false}
            axisLine={false}
            tick={{ fontSize: 11, fill: '#666055' }}
            width={64}
            tickFormatter={(v) => (v >= 1_000_000 ? `${(v / 1_000_000).toFixed(1)}M` : `${(v / 1000).toFixed(0)}k`)}
          />
          <Tooltip
            cursor={{ stroke: 'rgba(28,25,20,0.12)' }}
            contentStyle={{
              background: '#ffffff',
              border: '1px solid rgba(28,25,20,0.09)',
              borderRadius: 8,
              fontSize: 12,
              boxShadow: '0 2px 8px rgba(28,25,20,0.06)',
            }}
            formatter={(value: any) => [formatGs(Number(value)), 'Ingresos']}
          />
          <Area
            type="monotone"
            dataKey="monto"
            stroke="#1f5c3d"
            strokeWidth={1.75}
            fill="url(#ingreso)"
            dot={false}
            activeDot={{ r: 3.5, fill: '#1f5c3d', strokeWidth: 0 }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}
