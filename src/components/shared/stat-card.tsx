import { cn } from '@/lib/utils'

export function StatCard({
  label,
  value,
  detail,
  className,
}: {
  label: string
  value: React.ReactNode
  detail?: React.ReactNode
  className?: string
}) {
  return (
    <div className={cn('card-base flex flex-col gap-1.5 px-5 py-4', className)}>
      <p className="text-[13px] text-ink-secondary">{label}</p>
      <p className="num text-2xl font-medium tracking-tight text-ink">{value}</p>
      {detail && <p className="text-xs text-ink-muted">{detail}</p>}
    </div>
  )
}
