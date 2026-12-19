import * as React from 'react'
import { cn } from '@/lib/utils'

type BadgeVariant = 'default' | 'success' | 'warning' | 'danger' | 'neutral'

const styles: Record<BadgeVariant, string> = {
  default: 'bg-accent-soft text-accent',
  success: 'bg-success-soft text-success',
  warning: 'bg-warning-soft text-warning',
  danger: 'bg-danger-soft text-danger',
  neutral: 'bg-paper-sunken text-ink-secondary',
}

export function Badge({
  variant = 'neutral',
  className,
  children,
}: {
  variant?: BadgeVariant
  className?: string
  children: React.ReactNode
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium',
        styles[variant],
        className
      )}
    >
      {children}
    </span>
  )
}

export function estadoBadge(estado: string) {
  const map: Record<string, BadgeVariant> = {
    activo: 'success',
    Activo: 'success',
    Presente: 'success',
    pagada: 'success',
    Aprobada: 'success',
    firmado: 'success',
    renunciado: 'neutral',
    Inactivo: 'neutral',
    Inactiva: 'neutral',
    cancelado: 'neutral',
    finalizado: 'neutral',
    Pendiente: 'warning',
    pendiente: 'warning',
    Tardanza: 'warning',
    borrador: 'neutral',
    expulsado: 'danger',
    vencida: 'danger',
    Ausente: 'danger',
    Rechazada: 'danger',
    Permiso: 'default',
    activa: 'success',
    suspendido: 'warning',
  }
  return <Badge variant={map[estado] ?? 'neutral'}>{estado}</Badge>
}
