type AnySupabase = any

export const DEFAULT_CUENTAS: {
  codigo: string
  nombre: string
  tipo: 'ACTIVO' | 'PASIVO' | 'PATRIMONIO' | 'INGRESO' | 'EGRESO'
  nivel: number
  imputable: boolean
}[] = [
  { codigo: '1', nombre: 'ACTIVO', tipo: 'ACTIVO', nivel: 1, imputable: false },
  { codigo: '1.1', nombre: 'ACTIVO CORRIENTE', tipo: 'ACTIVO', nivel: 2, imputable: false },
  { codigo: '1.1.1', nombre: 'DISPONIBILIDADES', tipo: 'ACTIVO', nivel: 3, imputable: false },
  { codigo: '1.1.1.01', nombre: 'Caja', tipo: 'ACTIVO', nivel: 4, imputable: true },
  { codigo: '1.1.1.02', nombre: 'Bancos', tipo: 'ACTIVO', nivel: 4, imputable: true },
  { codigo: '1.1.2', nombre: 'CREDITOS POR VENTAS', tipo: 'ACTIVO', nivel: 3, imputable: false },
  { codigo: '1.1.2.01', nombre: 'Clientes', tipo: 'ACTIVO', nivel: 4, imputable: true },
  { codigo: '1.1.3', nombre: 'CREDITOS FISCALES', tipo: 'ACTIVO', nivel: 3, imputable: false },
  { codigo: '1.1.3.01', nombre: 'IVA Crédito Fiscal 10%', tipo: 'ACTIVO', nivel: 4, imputable: true },
  { codigo: '1.1.3.02', nombre: 'IVA Crédito Fiscal 5%', tipo: 'ACTIVO', nivel: 4, imputable: true },

  { codigo: '2', nombre: 'PASIVO', tipo: 'PASIVO', nivel: 1, imputable: false },
  { codigo: '2.1', nombre: 'PASIVO CORRIENTE', tipo: 'PASIVO', nivel: 2, imputable: false },
  { codigo: '2.1.1', nombre: 'DEUDAS COMERCIALES', tipo: 'PASIVO', nivel: 3, imputable: false },
  { codigo: '2.1.1.01', nombre: 'Proveedores', tipo: 'PASIVO', nivel: 4, imputable: true },
  { codigo: '2.1.3', nombre: 'DEUDAS FISCALES', tipo: 'PASIVO', nivel: 3, imputable: false },
  { codigo: '2.1.3.01', nombre: 'IVA Débito Fiscal 10%', tipo: 'PASIVO', nivel: 4, imputable: true },
  { codigo: '2.1.3.02', nombre: 'IVA Débito Fiscal 5%', tipo: 'PASIVO', nivel: 4, imputable: true },

  { codigo: '3', nombre: 'PATRIMONIO NETO', tipo: 'PATRIMONIO', nivel: 1, imputable: false },
  { codigo: '3.1', nombre: 'CAPITAL', tipo: 'PATRIMONIO', nivel: 2, imputable: false },
  { codigo: '3.1.1', nombre: 'Capital Social', tipo: 'PATRIMONIO', nivel: 3, imputable: true },

  { codigo: '4', nombre: 'INGRESOS', tipo: 'INGRESO', nivel: 1, imputable: false },
  { codigo: '4.1', nombre: 'INGRESOS OPERATIVOS', tipo: 'INGRESO', nivel: 2, imputable: false },
  { codigo: '4.1.1', nombre: 'Ventas de Mercaderías', tipo: 'INGRESO', nivel: 3, imputable: true },

  { codigo: '5', nombre: 'EGRESOS', tipo: 'EGRESO', nivel: 1, imputable: false },
  { codigo: '5.1', nombre: 'COSTOS Y GASTOS', tipo: 'EGRESO', nivel: 2, imputable: false },
  { codigo: '5.1.1', nombre: 'Compras de Mercaderías', tipo: 'EGRESO', nivel: 3, imputable: true },
  { codigo: '5.1.2', nombre: 'Gastos Generales', tipo: 'EGRESO', nivel: 3, imputable: true },
]

/**
 * Crea el plan de cuentas estándar (Arandu) para un contribuyente que todavía no tiene cuentas.
 * Lanza un error si el contribuyente ya tiene un plan cargado.
 */
export async function inicializarPlanCuentas(
  supabase: AnySupabase,
  contribuyenteId: string
): Promise<number> {
  if (!contribuyenteId) throw new Error('Seleccione un contribuyente.')

  const { count, error: countError } = await supabase
    .from('cuentas')
    .select('id', { count: 'exact', head: true })
    .eq('contribuyente_id', contribuyenteId)
  if (countError) throw new Error(countError.message)
  if ((count ?? 0) > 0) {
    throw new Error('El contribuyente ya tiene un plan de cuentas cargado.')
  }

  const { error } = await supabase.from('cuentas').insert(
    DEFAULT_CUENTAS.map((c) => ({
      ...c,
      contribuyente_id: contribuyenteId,
    }))
  )
  if (error) throw new Error(error.message)
  return DEFAULT_CUENTAS.length
}
