import { useLayoutEffect, useRef, useState } from 'react'

interface Opcion { clave: string; nombre: string }

function normalizar(texto: string) {
  return texto.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('es').trim()
}

export default function Desplegable({ id, etiqueta, opciones: items, valor, placeholder, disabled, cambiar, ...atributos }: {
  id: string
  etiqueta: string
  opciones: Opcion[]
  valor: string
  placeholder: string
  disabled?: boolean
  cambiar: (valor: string) => void
  'aria-invalid'?: true
  'aria-describedby'?: string
}) {
  const [abierto, abrir] = useState(false)
  const [consulta, buscar] = useState('')
  const boton = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const buscador = useRef<HTMLInputElement>(null)
  const lista = useRef<HTMLDivElement>(null)
  const palabras = normalizar(consulta).split(/\s+/)
  const visibles = items.filter(item => {
    const nombre = normalizar(item.nombre)
    return palabras.every(palabra => nombre.includes(palabra))
  })

  useLayoutEffect(() => {
    const desplegable = menu.current
    const disparador = boton.current
    if (!abierto || !desplegable || !disparador) return

    const viewport = window.visualViewport
    function ubicar(evento?: Event) {
      if (evento?.target instanceof Node && desplegable?.contains(evento.target)) return
      if (!desplegable || !disparador) return

      const margen = 8
      const separacion = 5
      const ancla = disparador.getBoundingClientRect()
      const arriba = viewport?.offsetTop ?? 0
      const izquierda = viewport?.offsetLeft ?? 0
      const alto = viewport?.height ?? document.documentElement.clientHeight
      const ancho = viewport?.width ?? document.documentElement.clientWidth
      if (ancla.bottom <= arriba || ancla.top >= arriba + alto) {
        abrir(false)
        return
      }
      const espacioArriba = ancla.top - arriba - margen - separacion
      const espacioAbajo = arriba + alto - ancla.bottom - margen - separacion
      const abreArriba = espacioAbajo < 290 && espacioArriba > espacioAbajo
      const anchoMenu = Math.min(Math.max(ancla.width, 245), ancho - margen * 2)
      desplegable.style.width = anchoMenu + 'px'
      desplegable.style.left = Math.max(izquierda + margen,
        Math.min(ancla.left, izquierda + ancho - anchoMenu - margen)) + 'px'
      desplegable.style.maxHeight = Math.max(0, Math.min(290, abreArriba ? espacioArriba : espacioAbajo)) + 'px'
      desplegable.style.top = abreArriba ? 'auto' : ancla.bottom + separacion + 'px'
      desplegable.style.bottom = abreArriba ? window.innerHeight - ancla.top + separacion + 'px' : 'auto'
    }

    function cerrarPorFuera(evento: PointerEvent) {
      if (evento.target instanceof Node &&
        !disparador?.contains(evento.target) && !desplegable?.contains(evento.target)) abrir(false)
    }

    ubicar()
    desplegable.showPopover?.()
    buscador.current?.focus({ preventScroll: true })
    document.addEventListener('pointerdown', cerrarPorFuera)
    window.addEventListener('scroll', ubicar, true)
    window.addEventListener('resize', ubicar)
    viewport?.addEventListener('resize', ubicar)
    viewport?.addEventListener('scroll', ubicar)
    return () => {
      if (desplegable.hidePopover && desplegable.matches(':popover-open')) desplegable.hidePopover()
      document.removeEventListener('pointerdown', cerrarPorFuera)
      window.removeEventListener('scroll', ubicar, true)
      window.removeEventListener('resize', ubicar)
      viewport?.removeEventListener('resize', ubicar)
      viewport?.removeEventListener('scroll', ubicar)
    }
  }, [abierto])

  function mostrar(texto = '') {
    buscar(texto)
    abrir(true)
  }

  function cerrar() {
    abrir(false)
    boton.current?.focus({ preventScroll: true })
  }

  return <div className="desplegable relative" onBlur={e => {
    if (!e.currentTarget.contains(e.relatedTarget)) abrir(false)
  }} onKeyDown={e => {
    if (e.key === 'Escape' && abierto) {
      e.preventDefault()
      e.stopPropagation()
      cerrar()
      return
    }
    const desdeBusqueda = e.target === buscador.current
    if (desdeBusqueda && e.key === 'Enter' && !e.nativeEvent.isComposing) {
      e.preventDefault()
      lista.current?.querySelector<HTMLButtonElement>('button')?.click()
      return
    }
    if (!desdeBusqueda && !disabled && e.key.length === 1 && e.key !== ' ' && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault()
      if (abierto) {
        buscar(consulta + e.key)
        buscador.current?.focus()
      } else mostrar(e.key)
      return
    }
    if (desdeBusqueda && (e.key === 'Home' || e.key === 'End')) return
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return
    e.preventDefault()
    if (!abierto) {
      if (!disabled) mostrar()
      return
    }
    const botones = Array.from(lista.current?.querySelectorAll('button') ?? [])
    const actual = botones.findIndex(elemento => elemento === document.activeElement)
    const siguiente = e.key === 'Home' ? 0 : e.key === 'End' ? botones.length - 1
      : actual < 0 && e.key === 'ArrowUp' ? botones.length - 1
        : Math.max(0, Math.min(botones.length - 1, actual + (e.key === 'ArrowDown' ? 1 : -1)))
    botones[siguiente]?.focus()
  }}>
    <button id={id} ref={boton} type="button" {...atributos} className="filtro-disparador" aria-label={etiqueta}
      aria-expanded={abierto} aria-controls={abierto ? id + '-opciones' : undefined} disabled={disabled}
      onClick={() => abierto ? cerrar() : mostrar()}>
      <span>{items.find(item => item.clave === valor)?.nombre ?? placeholder}</span>
    </button>
    {abierto && <div popover="manual" id={id + '-opciones'} ref={menu} className="filtro-opciones fixed inset-auto overflow-hidden flex-col gap-[5px]" role="group"
      aria-label={'Opciones de ' + etiqueta}>
      <input ref={buscador} type="search" className="buscar-opciones"
        placeholder="Buscar opciones…" aria-label={'Buscar en ' + etiqueta}
        value={consulta} onChange={e => buscar(e.target.value)} />
      <div ref={lista} className="lista-opciones min-h-0 overflow-y-auto">
        {visibles.map(item => <button type="button" key={item.clave} aria-pressed={valor === item.clave} onClick={() => {
          cambiar(item.clave)
          cerrar()
        }}>{item.nombre}</button>)}
        {visibles.length === 0 && <p role="status">No hay coincidencias.</p>}
      </div>
    </div>}
  </div>
}
