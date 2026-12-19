import * as React from 'react'
import { cn } from '@/lib/utils'

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...props }, ref) => (
    <input ref={ref} className={cn('field-input', className)} {...props} />
  )
)
Input.displayName = 'Input'

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => (
  <textarea ref={ref} className={cn('field-input min-h-[80px]', className)} {...props} />
))
Textarea.displayName = 'Textarea'

export const Select = React.forwardRef<
  HTMLSelectElement,
  React.SelectHTMLAttributes<HTMLSelectElement>
>(({ className, children, ...props }, ref) => (
  <select ref={ref} className={cn('field-select', className)} {...props}>
    {children}
  </select>
))
Select.displayName = 'Select'

export function Label({
  className,
  children,
  ...props
}: React.LabelHTMLAttributes<HTMLLabelElement>) {
  return (
    <label className={cn('field-label', className)} {...props}>
      {children}
    </label>
  )
}

export function Field({
  label,
  required,
  children,
  hint,
  className,
}: {
  label: string
  required?: boolean
  children: React.ReactNode
  hint?: string
  className?: string
}) {
  const autoId = React.useId()
  const singleChild = React.isValidElement<{ id?: string; 'aria-describedby'?: string }>(children)
    ? children
    : null
  const isNativeControl =
    singleChild &&
    (singleChild.type === Input ||
      singleChild.type === Select ||
      singleChild.type === Textarea ||
      singleChild.type === 'input' ||
      singleChild.type === 'select' ||
      singleChild.type === 'textarea')
  const controlId = isNativeControl ? singleChild.props.id ?? autoId : undefined
  const hintId = hint && controlId ? `${controlId}-hint` : undefined
  const enhancedChild =
    isNativeControl && singleChild
      ? React.cloneElement(singleChild, {
          id: controlId,
          ...(hintId
            ? {
                'aria-describedby': [singleChild.props['aria-describedby'], hintId]
                  .filter(Boolean)
                  .join(' '),
              }
            : {}),
        })
      : children

  return (
    <div className={className}>
      <Label htmlFor={controlId}>
        {label}
        {required && <span className="ml-0.5 text-danger" aria-hidden="true">*</span>}
      </Label>
      {enhancedChild}
      {hint && (
        <p id={hintId} className="mt-1 text-xs text-ink-muted">
          {hint}
        </p>
      )}
    </div>
  )
}
