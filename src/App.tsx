import { useEffect, useState } from 'react'
import { Toaster } from 'sonner'
import '@fontsource-variable/cormorant-garamond'
import '@fontsource-variable/cormorant-garamond/wght-italic.css'
import Estadisticas from './Estadisticas'
import BuscadorGraduados from './BuscadorGraduados'
import EnlaceDorado from './EnlaceDorado'
import Login from './Login'
import PanelAdmin from './admin/PanelAdmin'
import { cerrarAvisoConEscape } from './avisos'

const fotos = [
  'graduacion-una-dainer-fonseca',
  'graduacion-chorotega-familia',
  'FB_IMG_1795992348263',
  'graduacion-chorotega-ceremonia',
  'FB_IMG_1795992385425',
]
const movimientoReducido = window.matchMedia('(prefers-reduced-motion: reduce)')

export default function App() {
  useEffect(() => {
    document.addEventListener('keydown', cerrarAvisoConEscape)
    return () => document.removeEventListener('keydown', cerrarAvisoConEscape)
  }, [])
  const pagina = window.location.pathname.replace(/\/$/, '')
  const buscando = pagina === '/buscar-graduado'
  const iniciandoSesion = pagina === '/login'
  const viendoCatalogos = pagina === '/admin/catalogos'
  const viendoEtl = pagina === '/admin/etl'
  const administrando = pagina === '/admin' || viendoCatalogos || viendoEtl
  const esPortada = !buscando && !iniciandoSesion && !administrando
  return <>
    {!administrando && <header className="encabezado">
      <div className="certificado relative grid grid-cols-[auto_auto_1fr] items-center min-h-22 overflow-hidden">
        <a className="marca block" href="/" aria-label="Universidad Nacional de Costa Rica, inicio">
          <img src="/portada/una-graduados.png" alt="" />
        </a>
        <div className="sede grid gap-0.5">
          <span>Sede Regional</span>
          <strong>Chorotega</strong>
        </div>
        <div className="acciones-encabezado justify-self-end flex items-center gap-4.5">
          <EnlaceDorado href={esPortada ? '/buscar-graduado' : '/'}>
            {esPortada ? 'Buscar graduado' : 'Volver al anuario'}
          </EnlaceDorado>
          {!iniciandoSesion && <EnlaceDorado href="/login">Iniciar sesión</EnlaceDorado>}
        </div>
      </div>
    </header>}
    {buscando && <BuscadorGraduados/>}
    {iniciandoSesion && <Login/>}
    {administrando && <PanelAdmin vista={viendoCatalogos ? 'catalogos' : viendoEtl ? 'etl' : 'registro'}/>}
    {esPortada && <Portada/>}
    <Toaster className={administrando ? 'avisos-app avisos-admin' : 'avisos-app'} position="top-right"
      visibleToasts={2} gap={9} containerAriaLabel="Notificaciones"
      offset={{ top: administrando ? 'var(--distancia-aviso-admin, 80px)' : '102px', right: '24px' }}
      mobileOffset={{ top: `calc(${administrando ? 'var(--distancia-aviso-admin, 184px)' : '126px'} + env(safe-area-inset-top))`,
        left: '12px', right: '12px' }}
      toastOptions={{ className: 'aviso-item', unstyled: true }} />
  </>
}

function Portada() {
  const [{ indice, anterior }, cambiar] = useState({ indice: 0, anterior: -1 })
  const [reducido, reducir] = useState(movimientoReducido.matches)
  const [oculta, ocultar] = useState(document.hidden)
  useEffect(() => {
    const visibilidad = () => ocultar(document.hidden)
    const movimiento = () => {
      reducir(movimientoReducido.matches)
      if (movimientoReducido.matches) cambiar({ indice: 0, anterior: -1 })
    }
    document.addEventListener('visibilitychange', visibilidad)
    movimientoReducido.addEventListener('change', movimiento)
    return () => {
      document.removeEventListener('visibilitychange', visibilidad)
      movimientoReducido.removeEventListener('change', movimiento)
    }
  }, [])
  useEffect(() => {
    if (reducido || oculta) return
    const reloj = window.setTimeout(() => cambiar({ indice: (indice + 1) % fotos.length, anterior: indice }), 6000)
    return () => window.clearTimeout(reloj)
  }, [indice, reducido, oculta])

  return <main>
      <section className="hero relative isolate grid items-end" aria-labelledby="titulo-graduacion">
        <div className="fotos absolute inset-0 -z-2 overflow-hidden" aria-hidden="true">
          {fotos.map((foto, i) => {
            const estado = i === indice ? ' activa' : i === anterior ? ' anterior' : ''
            return <img key={foto} className={`foto absolute inset-0 w-full h-full object-cover foto-${i}${estado}`}
              src={`/portada/${foto}.jpg`} alt="" fetchPriority={i === 0 ? 'high' : 'low'} />
          })}
        </div>
        <div className="titulo">
          <h1 id="titulo-graduacion">Estadísticas <em>de graduación</em></h1>
        </div>
      </section>
      <Estadisticas/>
  </main>
}
