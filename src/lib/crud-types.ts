export type FieldType =
  | 'text'
  | 'number'
  | 'date'
  | 'time'
  | 'month'
  | 'select'
  | 'textarea'
  | 'checkbox'
  | 'email'
  | 'tel'

export interface FieldOption {
  value: string | number
  label: string
}

export interface FieldDef {
  name: string
  label: string
  type?: FieldType
  required?: boolean
  options?: FieldOption[]
  placeholder?: string
  hint?: string
  step?: string
  colSpan?: 1 | 2
  defaultValue?: any
  allowEmpty?: boolean
}

export type BadgeVariant = 'default' | 'success' | 'warning' | 'danger' | 'neutral'

export type ColumnFormat =
  | 'text'
  | 'number'
  | 'money'
  | 'date'
  | 'badge'
  | 'boolean'
  | 'mono'
  | 'link'

export interface ColumnDef {
  key: string
  label: string
  format?: ColumnFormat
  align?: 'left' | 'right'
  badgeMap?: Record<string, BadgeVariant>
  emptyText?: string
}

export interface Derivation {
  target: string
  op: 'mul' | 'div' | 'add' | 'sub'
  a: string
  b?: string | number
  c?: string | number
  round?: number
}
