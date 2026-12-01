import { useEffect, useState } from 'react'
import '@fontsource-variable/cormorant-garamond'
import '@fontsource-variable/cormorant-garamond/wght-italic.css'
import './App.css'
import Estadisticas from './Estadisticas'
import BuscadorGraduados from './BuscadorGraduados'
import EnlaceDorado from './EnlaceDorado'
import Login from './Login'
import PanelAdmin from './admin/PanelAdmin'

const fotos = [
  'graduacion-una-dainer-fonseca',
  'graduacion-chorotega-familia',
  'FB_IMG_1795992348263',
  'graduacion-chorotega-ceremonia',
  'FB_IMG_1795992385425',
]
const movimientoReducido = window.matchMedia('(prefers-reduced-motion: reduce)')

export default function App() {
  const [sesionAdmin, confirmarSesionAdmin] = useState(false)
  const pagina = window.location.pathname.replace(/\/$/, '')
  const buscando = pagina === '/buscar-graduado'
  const iniciandoSesion = pagina === '/login'
  const viendoCatalogos = pagina === '/admin/catalogos'
  const administrando = pagina === '/admin' || viendoCatalogos
  const esPortada = !buscando && !iniciandoSesion && !administrando
  return <>
    <header className="encabezado">
      <div className="certificado">
        <a className="marca" href="/" aria-label="Universidad Nacional de Costa Rica, inicio">
          <img src="/portada/una-graduados.png" alt="" />
        </a>
        <div className="sede">
          <span>Sede Regional</span>
          <strong>Chorotega</strong>
        </div>
        <div className="acciones-encabezado">
          <p className="campus">Liberia <span aria-hidden="true">·</span> Nicoya</p>
          <EnlaceDorado href={esPortada ? '/buscar-graduado' : '/'}>
            {esPortada ? 'Buscar graduado' : 'Volver al anuario'}
          </EnlaceDorado>
          {administrando && sesionAdmin && <EnlaceDorado href={viendoCatalogos ? '/admin' : '/admin/catalogos'}>
            {viendoCatalogos ? 'Registro' : 'Catálogos'}
          </EnlaceDorado>}
          {!iniciandoSesion && !administrando && <EnlaceDorado href="/login">Iniciar sesión</EnlaceDorado>}
        </div>
      </div>
    </header>
    {buscando && <BuscadorGraduados/>}
    {iniciandoSesion && <Login/>}
    {administrando && <PanelAdmin viendoCatalogos={viendoCatalogos} confirmarSesion={confirmarSesionAdmin}/>}
    {esPortada && <Portada/>}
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
      <section className="hero" aria-labelledby="titulo-graduacion">
        <div className="fotos" aria-hidden="true">
          {fotos.map((foto, i) => {
            const estado = i === indice ? ' activa' : i === anterior ? ' anterior' : ''
            return <img key={foto} className={`foto foto-${i}${estado}`}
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
