import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export const runtime = 'nodejs'

export async function GET() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
  }

  const { data, error } = await supabase
    .from('ocr_documentos')
    .select('id, tipo_documento, recurso_destino, datos, creado_por, creado_en')
    .order('creado_en', { ascending: false })
    .limit(50)

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  const estados = (data ?? []).map((d: any) => ({
    id: d.id,
    tipo_documento: d.tipo_documento,
    recurso_destino: d.recurso_destino,
    estado: d.datos?.guardado ? 'guardado' : 'procesado',
    guardado_en: d.datos?.guardado_en ?? null,
    creado_en: d.creado_en,
  }))

  return NextResponse.json({ documentos: data ?? [], estados })
}
