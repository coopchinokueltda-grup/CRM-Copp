'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  LayoutDashboard, Users, FolderKanban, FileSignature, MapPin,
  UserCog, CalendarCheck, QrCode, Clock4, ClipboardList,
  CreditCard, HandCoins, Scale, Wallet,
  Building2, BookOpen, ListTree, ShoppingCart, ReceiptText, Landmark,
  Package, Warehouse, Truck, PackageCheck, ArrowLeftRight,
  Sprout, Eye, Wheat,
  BarChart3, ScanLine, Settings, History, FileSpreadsheet, FileBarChart, CalendarDays,
  type LucideIcon,
} from 'lucide-react'
import { cn } from '@/lib/utils'

type NavItem = { href: string; label: string; icon: LucideIcon }
type NavGroup = { label: string; items: NavItem[] }

const groups: NavGroup[] = [
  {
    label: '',
    items: [{ href: '/dashboard', label: 'Panel', icon: LayoutDashboard }],
  },
  {
    label: 'Socios',
    items: [
      { href: '/socios', label: 'Socios', icon: Users },
      { href: '/proyectos', label: 'Proyectos', icon: FolderKanban },
      { href: '/contratos', label: 'Contratos', icon: FileSignature },
      { href: '/mapas', label: 'Mapas', icon: MapPin },
    ],
  },
  {
    label: 'Personal',
    items: [
      { href: '/empleados', label: 'Empleados', icon: UserCog },
      { href: '/asistencia', label: 'Asistencia', icon: CalendarCheck },
      { href: '/asistencia/qr', label: 'Terminal QR', icon: QrCode },
      { href: '/turnos', label: 'Turnos', icon: Clock4 },
      { href: '/permisos', label: 'Permisos', icon: ClipboardList },
    ],
  },
  {
    label: 'Finanzas',
    items: [
      { href: '/pagos', label: 'Pagos', icon: CreditCard },
      { href: '/financiamiento', label: 'Financiamiento', icon: HandCoins },
      { href: '/liquidaciones', label: 'Liquidaciones', icon: Scale },
      { href: '/caja', label: 'Caja', icon: Wallet },
    ],
  },
  {
    label: 'Contabilidad',
    items: [
      { href: '/contribuyentes', label: 'Contribuyentes', icon: Building2 },
      { href: '/asientos', label: 'Asientos', icon: BookOpen },
      { href: '/cuentas', label: 'Plan de cuentas', icon: ListTree },
      { href: '/compras', label: 'Compras', icon: ShoppingCart },
      { href: '/ventas', label: 'Ventas', icon: ReceiptText },
      { href: '/f120', label: 'F120 IVA', icon: Landmark },
      { href: '/cumplimiento/fiscal', label: 'Libros fiscales', icon: FileSpreadsheet },
      { href: '/cumplimiento/balances', label: 'Balances', icon: FileBarChart },
      { href: '/calendario', label: 'Calendario fiscal', icon: CalendarDays },
    ],
  },
  {
    label: 'Inventario',
    items: [
      { href: '/productos', label: 'Productos', icon: Package },
      { href: '/almacenes', label: 'Almacenes', icon: Warehouse },
      { href: '/proveedores', label: 'Proveedores', icon: Truck },
      { href: '/movimientos', label: 'Movimientos', icon: ArrowLeftRight },
      { href: '/entregas', label: 'Entregas de insumos', icon: PackageCheck },
    ],
  },
  {
    label: 'Agrícola',
    items: [
      { href: '/visitas', label: 'Visitas técnicas', icon: Eye },
      { href: '/cosechas', label: 'Cosechas', icon: Wheat },
    ],
  },
  {
    label: 'Análisis',
    items: [
      { href: '/reportes', label: 'Reportes', icon: BarChart3 },
      { href: '/reportes/complementarios', label: 'Informe INCOOP', icon: FileSpreadsheet },
      { href: '/ocr', label: 'OCR de comprobantes', icon: ScanLine },
    ],
  },
  {
    label: 'Sistema',
    items: [
      { href: '/configuracion', label: 'Configuración', icon: Settings },
      { href: '/auditoria', label: 'Auditoría', icon: History },
    ],
  },
]

export function Sidebar({ period }: { period: string }) {
  const pathname = usePathname()

  return (
    <aside className="hidden w-64 shrink-0 border-r border-line bg-paper lg:flex lg:flex-col">
      <div className="flex h-14 items-center gap-2 border-b border-line px-5">
        <Sprout className="h-5 w-5 text-accent" strokeWidth={1.5} />
        <div className="flex items-baseline gap-2">
          <span className="text-sm font-semibold tracking-tight">CoopCRM</span>
          <span className="num text-[11px] text-ink-muted">{period}</span>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-3">
        {groups.map((group, gi) => (
          <div key={gi} className={gi > 0 ? 'mt-4' : ''}>
            {group.label && (
              <p className="mb-1 px-2 text-[11px] font-medium text-ink-muted">{group.label}</p>
            )}
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const active =
                  pathname === item.href ||
                  (item.href !== '/dashboard' && pathname.startsWith(item.href + '/'))
                const Icon = item.icon
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      className={cn(
                        'flex h-8 items-center gap-2.5 rounded-control px-2 text-[13px] transition-colors',
                        active
                          ? 'bg-accent-soft font-medium text-accent'
                          : 'text-ink-secondary hover:bg-paper-sunken hover:text-ink'
                      )}
                    >
                      <Icon className="h-4 w-4 shrink-0" strokeWidth={1.5} />
                      <span className="truncate">{item.label}</span>
                    </Link>
                  </li>
                )
              })}
            </ul>
          </div>
        ))}
      </nav>
    </aside>
  )
}

export { groups }
