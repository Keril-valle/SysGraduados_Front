import { useCallback, useEffect, useState } from 'react'
import EnlaceDorado from '../EnlaceDorado'
import RegistroGraduados, { type CatalogosRegistro } from './RegistroGraduados'
import PanelCatalogos from './PanelCatalogos'
import { enviarAdmin, ErrorAdmin, solicitarAdmin, type SesionAdmin } from './apiAdmin'
import './PanelAdmin.css'

type EstadoPanel =
  | { tipo: 'cargando' }
  | { tipo: 'listo'; sesion: SesionAdmin; catalogos: CatalogosRegistro | null }
  | { tipo: 'sin-sesion'; mensaje: string }
  | { tipo: 'error'; mensaje: string }

export default function PanelAdmin({ viendoCatalogos, confirmarSesion }: {
  viendoCatalogos: boolean
  confirmarSesion: (activa: boolean) => void
}) {
  const [estado, mostrar] = useState<EstadoPanel>({ tipo: 'cargando' })
  const [intento, reintentar] = useState(0)
  const [cerrando, cerrar] = useState(false)
  const [errorCierre, informarCierre] = useState('')
  const tituloPanel = viendoCatalogos ? 'Catálogos académicos' : 'Registro de graduados'

  const sesionVencida = useCallback(() => {
    confirmarSesion(false)
    mostrar({ tipo: 'sin-sesion', mensaje: 'Iniciá sesión con una cuenta Admin para acceder al registro.' })
  }, [confirmarSesion])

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
          confirmarSesion(false)
          mostrar({ tipo: 'sin-sesion', mensaje: 'Esta sesión no tiene permiso para acceder al registro.' })
          return
        }
        confirmarSesion(true)
        const catalogos = viendoCatalogos ? null :
          await solicitarAdmin<CatalogosRegistro>('/api/admin/catalogos/registro', opciones)
        if (!control.signal.aborted) mostrar({ tipo: 'listo', sesion, catalogos })
      } catch (fallo) {
        if (control.signal.aborted) return
        if (fallo instanceof ErrorAdmin && fallo.status === 401) sesionVencida()
        else if (fallo instanceof ErrorAdmin && fallo.status === 403) {
          confirmarSesion(false)
          mostrar({ tipo: 'sin-sesion', mensaje: 'Esta sesión no tiene permiso para acceder al registro.' })
        } else mostrar({ tipo: 'error', mensaje: 'No se pudo cargar el panel administrativo.' })
      }
    }

    void abrirPanel()
    return () => control.abort()
  }, [intento, sesionVencida, viendoCatalogos, confirmarSesion])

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

  return <main className="panel-admin" aria-labelledby="titulo-panel-admin">
    <div className="interior-panel-admin">
      <header className="cabecera-panel-admin">
        <div>
          <h1 id="titulo-panel-admin">{tituloPanel}</h1>
          <p>{viendoCatalogos ? 'Gestioná las carreras, los grados y los códigos de oferta por sede.' :
            'Creá un expediente o agregá titulaciones a una persona registrada.'}</p>
        </div>
        {estado.tipo === 'listo' && <div className="sesion-panel-admin">
          <span>{estado.sesion.usuario}</span>
          <button className="boton-registro-secundario" type="button" disabled={cerrando} onClick={cerrarSesion}>
            {cerrando ? 'Cerrando…' : 'Cerrar sesión'}
          </button>
          {errorCierre && <p className="error-registro" role="alert">{errorCierre}</p>}
        </div>}
      </header>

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
      {estado.tipo === 'listo' && (viendoCatalogos ? <PanelCatalogos alExpirar={sesionVencida} /> :
        estado.catalogos && <RegistroGraduados catalogos={estado.catalogos} alExpirar={sesionVencida} />)}
    </div>
  </main>
}
