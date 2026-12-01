import { type FormEvent } from 'react'
import { toast } from 'sonner'
import AvisoDiploma, { type TipoAviso } from './AvisoDiploma'

export function notificar({ id, tipo, titulo, mensaje }: {
  id: string
  tipo: TipoAviso
  titulo: string
  mensaje: string
}) {
  toast.custom(aviso => <AvisoDiploma tipo={tipo} titulo={titulo} mensaje={mensaje}
    cerrar={() => toast.dismiss(aviso)}/>, { id, duration: 6000 })
}

export function cerrarAvisoConEscape(evento: KeyboardEvent) {
  if (evento.key !== 'Escape' || evento.defaultPrevented) return
  const aviso = toast.getToasts().at(-1)
  if (!aviso) return
  evento.preventDefault()
  evento.stopPropagation()
  toast.dismiss(aviso.id)
}

export function avisarCampoInvalido(evento: FormEvent<HTMLFormElement>, id: string) {
  const campo = evento.currentTarget.querySelector<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>(
    ':is(input, select, textarea):invalid',
  )
  if (!campo || evento.target !== campo) return
  const nombre = campo.labels?.[0]?.textContent?.trim()
  notificar({
    id, tipo: 'aviso', titulo: campo.validity.valueMissing ? 'Faltan datos' : 'Revisá el formulario',
    mensaje: nombre ? 'Revisá el campo «' + nombre + '» antes de continuar.' : 'Revisá los campos indicados antes de continuar.',
  })
}
