import { useLayoutEffect, useRef } from 'react'

export function useAlturaEstable(serie: string | null) {
  const marco = useRef<HTMLDivElement>(null)
  const contenido = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const exterior = marco.current
    const interior = contenido.current
    if (serie === null || !exterior || !interior) return

    let ancho = 0
    let altura = 0
    function reservar() {
      if (!exterior || !interior) return
      if (interior.offsetWidth !== ancho) {
        ancho = interior.offsetWidth
        altura = 0
      }
      altura = Math.max(altura, interior.offsetHeight)
      exterior.style.minBlockSize = altura + 'px'
    }
    reservar()
    const observador = new ResizeObserver(reservar)
    observador.observe(interior)
    return () => {
      observador.disconnect()
      exterior.style.removeProperty('min-block-size')
    }
  }, [serie])

  return { marco, contenido }
}
