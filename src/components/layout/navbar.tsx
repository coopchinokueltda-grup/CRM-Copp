'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { Menu, X, LogOut, Sprout } from 'lucide-react'
import { cn } from '@/lib/utils'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { groups } from './sidebar'

export function MobileNav({ nombre, rol }: { nombre: string; rol: string }) {
  const [open, setOpen] = useState(false)
  const pathname = usePathname()
  const router = useRouter()

  useEffect(() => {
    if (!open) return
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', onKey)
    }
  }, [open])

  async function signOut() {
    const supabase = createClient()
    await supabase.auth.signOut()
    router.push('/login')
    router.refresh()
  }

  return (
    <>
      <header className="sticky top-0 z-40 flex h-14 items-center justify-between border-b border-line bg-paper/95 px-4 backdrop-blur lg:hidden">
        <div className="flex items-center gap-2">
          <Sprout className="h-5 w-5 text-accent" strokeWidth={1.5} />
          <span className="text-sm font-semibold">CoopCRM</span>
        </div>
        <Button variant="ghost" size="icon" onClick={() => setOpen(true)} aria-label="Abrir menú">
          <Menu className="h-5 w-5" strokeWidth={1.5} />
        </Button>
      </header>

      {open && (
        <div
          className="fixed inset-0 z-50 lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Menú de navegación"
        >
          <div className="absolute inset-0 bg-ink/30" onClick={() => setOpen(false)} aria-hidden="true" />
          <div className="absolute inset-y-0 left-0 flex w-72 flex-col bg-paper shadow-xl">
            <div className="flex h-14 items-center justify-between border-b border-line px-4">
              <span className="text-sm font-semibold">CoopCRM</span>
              <Button variant="ghost" size="icon" onClick={() => setOpen(false)} aria-label="Cerrar menú">
                <X className="h-5 w-5" strokeWidth={1.5} />
              </Button>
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
                            onClick={() => setOpen(false)}
                            className={cn(
                              'flex h-9 items-center gap-2.5 rounded-control px-2 text-sm',
                              active
                                ? 'bg-accent-soft font-medium text-accent'
                                : 'text-ink-secondary hover:bg-paper-sunken'
                            )}
                          >
                            <Icon className="h-4 w-4" strokeWidth={1.5} />
                            {item.label}
                          </Link>
                        </li>
                      )
                    })}
                  </ul>
                </div>
              ))}
            </nav>
            <div className="border-t border-line p-3">
              <p className="truncate px-2 text-sm font-medium">{nombre}</p>
              <p className="mb-2 px-2 text-xs capitalize text-ink-muted">{rol.replace(/_/g, ' ')}</p>
              <Button variant="outline" size="sm" className="w-full" onClick={signOut}>
                <LogOut className="h-4 w-4" strokeWidth={1.5} /> Cerrar sesión
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}

export function Topbar({ nombre, rol }: { nombre: string; rol: string }) {
  const router = useRouter()

  async function signOut() {
    const supabase = createClient()
    await supabase.auth.signOut()
    router.push('/login')
    router.refresh()
  }

  return (
    <header className="hidden h-14 items-center justify-end gap-4 border-b border-line px-8 lg:flex">
      <div className="text-right">
        <p className="text-[13px] font-medium leading-tight">{nombre}</p>
        <p className="text-xs capitalize text-ink-muted">{rol.replace(/_/g, ' ')}</p>
      </div>
      <Button variant="ghost" size="icon" onClick={signOut} aria-label="Cerrar sesión" title="Cerrar sesión">
        <LogOut className="h-4 w-4" strokeWidth={1.5} />
      </Button>
    </header>
  )
}
