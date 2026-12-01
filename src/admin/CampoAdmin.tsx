import { useId, type ReactNode } from 'react'

type AtributosCampo = { id: string; 'aria-invalid'?: true; 'aria-describedby'?: string }

export default function Campo({ etiqueta, error, children }: {
  etiqueta: string
  error?: string[]
  children: (atributos: AtributosCampo) => ReactNode
}) {
  const id = useId()
  const atributos: AtributosCampo = error?.length
    ? { id, 'aria-invalid': true, 'aria-describedby': id + '-error' } : { id }
  return <div className="campo-registro grid content-start gap-1.5 min-w-0">
    <label htmlFor={id}>{etiqueta}</label>
    {children(atributos)}
    {error && error.length > 0 && <small id={id + '-error'} className="error-registro">{error.join(' ')}</small>}
  </div>
}
