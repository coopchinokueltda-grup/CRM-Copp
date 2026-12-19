'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { createClient } from '@/lib/supabase/client'
import { traducirErrorSupabase } from '@/lib/supabase/errors'
import { toast } from 'sonner'

export function DeleteButton({
  table,
  id,
  label = 'registro',
  redirectTo,
}: {
  table: string
  id: string
  label?: string
  redirectTo?: string
}) {
  const [confirming, setConfirming] = useState(false)
  const [pending, startTransition] = useTransition()
  const router = useRouter()

  async function handleDelete() {
    const supabase = createClient()
    const { error } = await supabase.from(table).delete().eq('id', id)
    if (error) {
      toast.error(`No se pudo eliminar el ${label}: ${traducirErrorSupabase(error)}`)
      return
    }
    toast.success(`${label.charAt(0).toUpperCase() + label.slice(1)} eliminado`)
    setConfirming(false)
    startTransition(() => {
      if (redirectTo) router.push(redirectTo)
      router.refresh()
    })
  }

  if (!confirming) {
    return (
      <Button
        variant="ghost"
        size="icon"
        aria-label={`Eliminar ${label}`}
        title={`Eliminar ${label}`}
        onClick={() => setConfirming(true)}
      >
        <Trash2 className="h-4 w-4" strokeWidth={1.5} />
      </Button>
    )
  }

  return (
    <div className="flex items-center gap-1">
      <Button variant="danger" size="sm" onClick={handleDelete} disabled={pending}>
        {pending ? 'Eliminando…' : 'Confirmar'}
      </Button>
      <Button variant="ghost" size="sm" onClick={() => setConfirming(false)} disabled={pending}>
        Cancelar
      </Button>
    </div>
  )
}
