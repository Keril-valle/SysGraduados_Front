import { useCallback, useEffect, useState } from 'react'
import EnlaceDorado from '../EnlaceDorado'
import RegistroGraduados, { type CatalogosRegistro } from './RegistroGraduados'
import PanelCatalogos from './PanelCatalogos'
import PanelEtl from './PanelEtl'
import { enviarAdmin, ErrorAdmin, solicitarAdmin, type SesionAdmin } from './apiAdmin'

export type VistaAdmin = 'registro' | 'catalogos' | 'etl'

type EstadoPanel =
  | { tipo: 'cargando' }
  | { tipo: 'listo'; sesion: SesionAdmin; catalogos: CatalogosRegistro | null }
  | { tipo: 'sin-sesion'; mensaje: string }
  | { tipo: 'error'; mensaje: string }

const vistas = {
  registro: {
    titulo: 'Registro de graduados',
    descripcion: 'Creá un expediente o agregá titulaciones a una persona registrada.',
    ruta: '/admin',
  },
  catalogos: {
    titulo: 'Catálogos académicos',
    descripcion: 'Gestioná las carreras, los grados y los códigos de oferta por sede.',
    ruta: '/admin/catalogos',
  },
  etl: {
    titulo: 'Importación de graduados',
    descripcion: 'Cargá el histórico de titulaciones desde el Excel consolidado y revisá el resultado del lote.',
    ruta: '/admin/etl',
  },
} satisfies Record<VistaAdmin, { titulo: string; descripcion: string; ruta: string }>

const secciones = [
  { ruta: '/admin', nombre: 'Registro', icono: 'registro' },
  { ruta: '/admin/catalogos', nombre: 'Catálogos', icono: 'catalogos' },
  { ruta: '/admin/etl', nombre: 'Importar Excel', icono: 'etl' },
] as const

const trazos = {
  registro: 'M8 6H5v15h14V6h-3M9 4h6v4H9zM8 12h8m-8 4h5',
  catalogos: 'M5 4h14v16H5zm0 5h14M5 14h14M9 4v16',
  etl: 'M14 4H6v16h12V8zm0 0v4h4M12 17v-6m-2.5 2.5L12 11l2.5 2.5',
  anuario: 'M13 6h6m0 0v6m0-6-8 8m7-1v6H5V7h6',
}

function IconoPanel({ icono }: { icono: keyof typeof trazos }) {
  return <svg className="size-5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"
    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={trazos[icono]}/></svg>
}

export default function PanelAdmin({ vista }: { vista: VistaAdmin }) {
  const [estado, mostrar] = useState<EstadoPanel>({ tipo: 'cargando' })
  const [intento, reintentar] = useState(0)
  const [cerrando, cerrar] = useState(false)
  const [errorCierre, informarCierre] = useState('')
  const { titulo: tituloPanel, descripcion } = vistas[vista]

  const sesionVencida = useCallback(() => {
    mostrar({ tipo: 'sin-sesion', mensaje: 'Iniciá sesión con una cuenta Admin para acceder al panel.' })
  }, [])

  useEffect(() => {
    const titulo = document.title
    document.title = tituloPanel + ' | UNA Chorotega'
    return () => { document.title = titulo }
  }, [tituloPanel])

  useEffect(() => {
    const control = new AbortController()
    const opciones = { signal: control.signal }

    async function abrirPanel() {
      try {
        const sesion = await solicitarAdmin<SesionAdmin>('/api/auth/sesion', opciones)
        if (control.signal.aborted) return
        if (sesion.rol !== 'Admin') {
          mostrar({ tipo: 'sin-sesion', mensaje: 'Esta sesión no tiene permiso para acceder al registro.' })
          return
        }
        const catalogos = vista === 'registro' ?
          await solicitarAdmin<CatalogosRegistro>('/api/admin/catalogos/registro', opciones) : null
        if (!control.signal.aborted) mostrar({ tipo: 'listo', sesion, catalogos })
      } catch (fallo) {
        if (control.signal.aborted) return
        if (fallo instanceof ErrorAdmin && fallo.status === 401) sesionVencida()
        else if (fallo instanceof ErrorAdmin && fallo.status === 403) {
          mostrar({ tipo: 'sin-sesion', mensaje: 'Esta sesión no tiene permiso para acceder al panel.' })
        } else mostrar({ tipo: 'error', mensaje: 'No se pudo cargar el panel administrativo.' })
      }
    }

    void abrirPanel()
    return () => control.abort()
  }, [intento, sesionVencida, vista])

  async function cerrarSesion() {
    cerrar(true)
    informarCierre('')
    try {
      await enviarAdmin<void>('/api/auth/logout')
      window.location.replace('/login')
    } catch (fallo) {
      if (fallo instanceof ErrorAdmin && fallo.status === 401) window.location.replace('/login')
      else informarCierre('No se pudo cerrar la sesión. Intentá de nuevo.')
    } finally {
      cerrar(false)
    }
  }

  const rutaActiva = vistas[vista].ruta

  return <div className="panel-admin">
    <aside className="navegacion-panel">
      <a className="marca-panel" href="/" aria-label="Universidad Nacional de Costa Rica, inicio">
        <img src="/portada/una-graduados.png" alt="" />
        <span>Graduados UNA</span>
      </a>
      <nav className="secciones-panel" aria-label="Menú del panel administrativo">
        {secciones.map(({ ruta, nombre, icono }) => <a key={ruta} className="enlace-panel" href={ruta}
          aria-current={rutaActiva === ruta ? 'page' : undefined}>
          <IconoPanel icono={icono}/>
          {nombre}
        </a>)}
      </nav>
      <a className="enlace-panel anuario-panel" href="/">
        <IconoPanel icono="anuario"/>
        <span>Ver anuario</span>
      </a>
    </aside>

    <div className="espacio-panel min-w-0">
      <header className="barra-panel">
        <div className="interior-panel-admin barra-panel-interior mx-auto flex items-center justify-between gap-3">
          <span className="nombre-panel">Administración</span>
          {estado.tipo === 'listo' && <div className="sesion-panel-admin flex min-w-0 items-center gap-3">
            <span className="cuenta-panel" title={estado.sesion.usuario}>{estado.sesion.usuario}</span>
            <button className="boton-registro-secundario salida-panel" type="button" disabled={cerrando} onClick={cerrarSesion}>
              {cerrando ? 'Cerrando…' : 'Cerrar sesión'}
            </button>
          </div>}
        </div>
      </header>

      <main className="interior-panel-admin contenido-panel mx-auto" aria-labelledby="titulo-panel-admin">
        <div className="cabecera-panel-admin">
          <h1 id="titulo-panel-admin">{tituloPanel}</h1>
          <p>{descripcion}</p>
        </div>
        {errorCierre && <p className="error-registro" role="alert">{errorCierre}</p>}

        {estado.tipo === 'cargando' && <p role="status">Cargando el panel administrativo…</p>}
        {estado.tipo === 'sin-sesion' && <div className="registro-confirmado">
          <p role="status">{estado.mensaje}</p>
          <EnlaceDorado href="/login">Iniciar sesión</EnlaceDorado>
        </div>}
        {estado.tipo === 'error' && <div className="registro-confirmado">
          <p role="alert">{estado.mensaje}</p>
          <button className="control-vino" type="button" onClick={() => {
            mostrar({ tipo: 'cargando' })
            reintentar(valor => valor + 1)
          }}>Reintentar</button>
        </div>}
        {estado.tipo === 'listo' && (vista === 'catalogos' ? <PanelCatalogos alExpirar={sesionVencida} /> :
          vista === 'etl' ? <PanelEtl alExpirar={sesionVencida} /> :
            estado.catalogos && <RegistroGraduados catalogos={estado.catalogos} alExpirar={sesionVencida} />)}
      </main>
    </div>
  </div>
}
