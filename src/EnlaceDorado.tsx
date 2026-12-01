import { useEffect, useRef, type ReactNode } from 'react'
import './EnlaceDorado.css'

export default function EnlaceDorado({ href, children }: { href: string; children: ReactNode }) {
  const texto = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    const etiqueta = texto.current
    if (!etiqueta) return

    const movimientoReducido = window.matchMedia('(prefers-reduced-motion: reduce)')
    let estabaVisible = false
    const actualizarBrillo = () => {
      const { top, bottom } = etiqueta.getBoundingClientRect()
      const visible = top >= 0 && bottom <= window.innerHeight
      if (visible && !estabaVisible && !movimientoReducido.matches) etiqueta.classList.add('brillo-al-desplazar')
      if (!visible) etiqueta.classList.remove('brillo-al-desplazar')
      estabaVisible = visible
    }

    window.addEventListener('scroll', actualizarBrillo, { passive: true })
    return () => window.removeEventListener('scroll', actualizarBrillo)
  }, [])

  return <a className="control-vino enlace-dorado" href={href}>
    <span ref={texto} className="texto-enlace-dorado"
      onAnimationEnd={evento => evento.currentTarget.classList.remove('brillo-al-desplazar')}>
      {children}
    </span>
  </a>
}
