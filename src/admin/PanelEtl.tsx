import { useEffect, useRef, useState, type DragEvent, type FormEvent } from 'react'
import { notificar } from '../avisos'
import { ErrorAdmin, obtenerCsrf, solicitarAdmin } from './apiAdmin'

interface ResumenLote {
  id_lote: number
  estado: string
  leidas: number
  nuevas: number
  vinculadas: number
  pendientes: number
  rechazadas: number
  sin_procesar: number
}

interface FilaConciliacion {
  anio: number | null
  grado: string
  filasExcel: number
  rechazadas: number
  titulacionesVigentes: number
  referenciaOds: number | null
  diferenciaOdsExcel: number | null
}

interface LoteImportado {
  nombre: string
  bytes: number
  resumen: ResumenLote
}

type ConsultaConciliacion =
  | { id: number; tipo: 'lista'; filas: FilaConciliacion[] }
  | { id: number; tipo: 'error'; mensaje: string }

const maximoArchivo = 20 * 1024 * 1024
const formatoNumero = new Intl.NumberFormat('es-CR')
const formatoTamano = new Intl.NumberFormat('es-CR', { maximumFractionDigits: 1 })

function numero(valor: number) {
  return formatoNumero.format(valor)
}

function tamano(bytes: number) {
  return bytes >= 1024 * 1024
    ? formatoTamano.format(bytes / 1024 / 1024) + ' MB'
    : Math.max(1, Math.round(bytes / 1024)) + ' KB'
}

function estadoDelLote(resumen: ResumenLote) {
  if (resumen.sin_procesar > 0) return { etiqueta: 'Incompleto', tono: 'error' }
  if (resumen.pendientes > 0) return { etiqueta: 'Procesado con pendientes', tono: 'pendiente' }
  if (resumen.rechazadas > 0) return { etiqueta: 'Procesado con rechazos', tono: 'rechazo' }
  return { etiqueta: 'Procesado', tono: 'listo' }
}

function mensajeDelLote(resumen: ResumenLote) {
  const detalles = [
    resumen.nuevas ? `${numero(resumen.nuevas)} nuevas` : '',
    resumen.vinculadas ? `${numero(resumen.vinculadas)} vinculadas` : '',
    resumen.pendientes ? `${numero(resumen.pendientes)} pendientes` : '',
    resumen.rechazadas ? `${numero(resumen.rechazadas)} rechazadas` : '',
    resumen.sin_procesar ? `${numero(resumen.sin_procesar)} sin procesar` : '',
  ].filter(Boolean)
  return `Se leyeron ${numero(resumen.leidas)} filas${detalles.length ? ': ' + detalles.join(', ') : ''}.`
}

function mensajeDeError(fallo: unknown) {
  if (!(fallo instanceof ErrorAdmin)) {
    return 'No se pudo procesar el archivo. Revisá la conexión e intentá de nuevo.'
  }
  if (fallo.status === 413) return 'El archivo supera el límite de 20 MB.'
  if (fallo.status === 503) {
    return fallo.problema.error ?? 'La importación no está configurada en el servidor.'
  }
  return fallo.problema.error ?? fallo.problema.title ?? 'No se pudo procesar el archivo.'
}

export default function PanelEtl({ alExpirar }: { alExpirar: () => void }) {
  const [archivo, elegirArchivo] = useState<File | null>(null)
  const [arrastrando, marcarArrastre] = useState(false)
  const [importando, marcarImportacion] = useState(false)
  const [errorArchivo, informarArchivo] = useState('')
  const [errorEnvio, informarEnvio] = useState('')
  const [lote, guardarLote] = useState<LoteImportado | null>(null)
  const [consultaConciliacion, guardarConsulta] = useState<ConsultaConciliacion | null>(null)
  const [descargando, marcarDescarga] = useState(false)
  const entrada = useRef<HTMLInputElement>(null)
  const botonArchivo = useRef<HTMLButtonElement>(null)
  const tituloResultado = useRef<HTMLHeadingElement>(null)
  const controlEnvio = useRef<AbortController | null>(null)
  const profundidadArrastre = useRef(0)

  useEffect(() => () => controlEnvio.current?.abort(), [])

  useEffect(() => {
    if (lote) tituloResultado.current?.focus()
  }, [lote])

  useEffect(() => {
    if (!lote) return
    const control = new AbortController()
    const id = lote.resumen.id_lote
    solicitarAdmin<FilaConciliacion[]>(
      '/api/importaciones/graduados/' + id + '/conciliacion',
      { signal: control.signal },
    ).then(filas => {
      if (!control.signal.aborted) guardarConsulta({ id, tipo: 'lista', filas })
    }).catch(fallo => {
      if (control.signal.aborted) return
      if (fallo instanceof ErrorAdmin && fallo.status === 401) {
        alExpirar()
      } else if (fallo instanceof ErrorAdmin && fallo.status === 404) {
        guardarConsulta({ id, tipo: 'error', mensaje: 'La conciliación no está disponible para este lote.' })
      } else {
        guardarConsulta({ id, tipo: 'error', mensaje: 'No se pudo cargar la conciliación del lote.' })
      }
    })
    return () => control.abort()
  }, [alExpirar, lote])

  function validar(nuevo: File | undefined) {
    informarArchivo('')
    informarEnvio('')
    if (!nuevo) return
    if (!nuevo.name.toLowerCase().endsWith('.xlsx')) {
      const mensaje = 'El archivo debe tener extensión .xlsx.'
      informarArchivo(mensaje)
      notificar({
        id: 'etl-archivo', tipo: 'aviso', titulo: 'Formato no admitido',
        mensaje: 'Elegí el Excel consolidado en formato XLSX.',
      })
      if (entrada.current) entrada.current.value = ''
      return
    }
    if (nuevo.size <= 0 || nuevo.size > maximoArchivo) {
      const mensaje = 'El archivo debe pesar entre 1 byte y 20 MB.'
      informarArchivo(mensaje)
      notificar({
        id: 'etl-archivo', tipo: 'aviso', titulo: 'Archivo fuera de rango',
        mensaje: 'El Excel debe pesar menos de 20 MB.',
      })
      if (entrada.current) entrada.current.value = ''
      return
    }
    elegirArchivo(nuevo)
  }

  function quitarArchivo() {
    elegirArchivo(null)
    informarArchivo('')
    informarEnvio('')
    if (entrada.current) entrada.current.value = ''
    botonArchivo.current?.focus()
  }

  function entrarArrastre(evento: DragEvent<HTMLDivElement>) {
    evento.preventDefault()
    if (importando) return
    profundidadArrastre.current += 1
    marcarArrastre(true)
  }

  function salirArrastre(evento: DragEvent<HTMLDivElement>) {
    evento.preventDefault()
    profundidadArrastre.current = Math.max(0, profundidadArrastre.current - 1)
    if (profundidadArrastre.current === 0) marcarArrastre(false)
  }

  function soltarArchivo(evento: DragEvent<HTMLDivElement>) {
    evento.preventDefault()
    profundidadArrastre.current = 0
    marcarArrastre(false)
    if (!importando) validar(evento.dataTransfer.files[0])
  }

  async function importar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    if (!archivo || importando) return
    marcarImportacion(true)
    informarEnvio('')
    controlEnvio.current?.abort()
    const control = new AbortController()
    controlEnvio.current = control
    try {
      const token = await obtenerCsrf(control.signal)
      const datos = new FormData()
      datos.append('archivo', archivo)
      const resumen = await solicitarAdmin<ResumenLote>('/api/importaciones/graduados', {
        method: 'POST', signal: control.signal, headers: { 'X-CSRF-TOKEN': token }, body: datos,
      })
      if (control.signal.aborted) return
      guardarLote({ nombre: archivo.name, bytes: archivo.size, resumen })
      elegirArchivo(null)
      if (entrada.current) entrada.current.value = ''
      const conObservaciones = resumen.pendientes > 0 || resumen.rechazadas > 0 || resumen.sin_procesar > 0
      notificar({
        id: 'etl',
        tipo: conObservaciones ? 'aviso' : 'exito',
        titulo: 'Lote importado',
        mensaje: mensajeDelLote(resumen),
      })
    } catch (fallo) {
      if (control.signal.aborted) return
      if (fallo instanceof ErrorAdmin && (fallo.status === 401 || fallo.status === 403)) {
        alExpirar()
        return
      }
      const mensaje = mensajeDeError(fallo)
      informarEnvio(mensaje)
      notificar({ id: 'etl', tipo: 'error', titulo: 'No se importó el archivo', mensaje })
    } finally {
      if (!control.signal.aborted) marcarImportacion(false)
      if (controlEnvio.current === control) controlEnvio.current = null
    }
  }

  async function descargarIncidencias() {
    if (!lote || descargando) return
    marcarDescarga(true)
    try {
      const respuesta = await fetch(
        '/api/importaciones/graduados/' + lote.resumen.id_lote + '/incidencias.xlsx',
        { cache: 'no-store' },
      )
      if (respuesta.status === 401 || respuesta.status === 403) {
        alExpirar()
        return
      }
      if (!respuesta.ok) throw new Error('Sin archivo')
      const url = URL.createObjectURL(await respuesta.blob())
      const enlace = document.createElement('a')
      enlace.href = url
      enlace.download = 'incidencias-lote-' + lote.resumen.id_lote + '.xlsx'
      document.body.append(enlace)
      enlace.click()
      enlace.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch {
      notificar({
        id: 'etl-descarga', tipo: 'error', titulo: 'No se descargaron las incidencias',
        mensaje: 'Intentá de nuevo en unos segundos.',
      })
    } finally {
      marcarDescarga(false)
    }
  }

  function importarOtro() {
    guardarLote(null)
    guardarConsulta(null)
    informarEnvio('')
    requestAnimationFrame(() => botonArchivo.current?.focus())
  }

  const resumen = lote?.resumen
  const estado = resumen ? estadoDelLote(resumen) : null
  const conciliacionActual = lote && consultaConciliacion?.id === lote.resumen.id_lote ? consultaConciliacion : null
  const conciliacion = conciliacionActual?.tipo === 'lista' ? conciliacionActual.filas : null
  const cargandoConciliacion = Boolean(lote) && !conciliacionActual
  const errorConciliacion = conciliacionActual?.tipo === 'error' ? conciliacionActual.mensaje : ''
  const partes = resumen ? [
    { clave: 'nuevas', etiqueta: 'Nuevas', valor: resumen.nuevas, tono: 'nuevas' },
    { clave: 'vinculadas', etiqueta: 'Vinculadas', valor: resumen.vinculadas, tono: 'vinculadas' },
    { clave: 'pendientes', etiqueta: 'Pendientes', valor: resumen.pendientes, tono: 'pendientes' },
    { clave: 'rechazadas', etiqueta: 'Rechazadas', valor: resumen.rechazadas, tono: 'rechazadas' },
    { clave: 'sin_procesar', etiqueta: 'Sin procesar', valor: resumen.sin_procesar, tono: 'sin-procesar' },
  ] : []
  const grupos = new Map<string, { anio: number | null; filas: FilaConciliacion[] }>()
  for (const fila of conciliacion ?? []) {
    const clave = fila.anio === null ? 'sin-anio' : String(fila.anio)
    const grupo = grupos.get(clave)
    if (grupo) grupo.filas.push(fila)
    else grupos.set(clave, { anio: fila.anio, filas: [fila] })
  }

  return <div className="etl-panel">
    <section className="etl-carga" aria-labelledby="titulo-carga-etl">
      <div className="etl-carga-texto">
        <h2 id="titulo-carga-etl">Seleccioná el archivo</h2>
        <p>El Excel consolidado se valida fila por fila y conserva el número original de cada registro para corregir los rechazos.</p>
        <dl className="etl-contrato">
          <div><dt>Hoja</dt><dd>Exportar Hoja de Trabajo</dd></div>
          <div><dt>Formato</dt><dd>XLSX de hasta 20 MB</dd></div>
          <div><dt>Reimportación</dt><dd>No duplica titulaciones ya confirmadas</dd></div>
        </dl>
      </div>

      <form className="etl-formulario" onSubmit={importar} aria-busy={importando}>
        <input ref={entrada} type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          hidden onChange={evento => validar(evento.target.files?.[0])}/>
        <div className="zona-etl" data-arrastrando={arrastrando}
          onDragEnter={entrarArrastre} onDragOver={evento => evento.preventDefault()}
          onDragLeave={salirArrastre} onDrop={soltarArchivo}>
          {archivo ? <div className="archivo-etl">
            <svg className="archivo-etl-icono size-7 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor"
              strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M14 3H6v18h12V7zM14 3v4h4M9 13h6M9 17h4"/>
            </svg>
            <div className="min-w-0">
              <p className="archivo-etl-nombre" title={archivo.name}>{archivo.name}</p>
              <p className="archivo-etl-meta">{tamano(archivo.size)} · Listo para procesar</p>
            </div>
            <button className="archivo-etl-quitar" type="button" onClick={quitarArchivo} disabled={importando}>
              Quitar
            </button>
          </div> : <button ref={botonArchivo} className="zona-etl-boton" type="button"
            aria-label="Elegir archivo XLSX" aria-describedby="ayuda-archivo-etl" disabled={importando}
            onClick={() => entrada.current?.click()}>
            <svg className="zona-etl-icono size-11" viewBox="0 0 48 48" fill="none" stroke="currentColor"
              strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M27 6H12v36h24V15zM27 6v9h9M24 34V21m-6 6 6-6 6 6"/>
            </svg>
            <span className="zona-etl-titulo">Arrastrá el archivo XLSX</span>
            <span className="zona-etl-ayuda" id="ayuda-archivo-etl">o elegí un archivo desde tu equipo · máximo 20 MB</span>
          </button>}
        </div>
        {errorArchivo && <p className="etl-error" role="alert">{errorArchivo}</p>}
        <div className="etl-envio">
          <button className="control-vino" type="submit" disabled={!archivo || importando}>
            {importando ? <><span className="etl-spinner" aria-hidden="true"/>Procesando…</> : 'Procesar archivo'}
          </button>
          <p className="etl-ayuda" role={importando ? 'status' : undefined}>
            {importando ? 'Leyendo y validando las filas del Excel.' : 'El proceso puede tardar unos segundos.'}
          </p>
        </div>
        {errorEnvio && <p className="etl-error" role="alert">{errorEnvio}</p>}
      </form>
    </section>

    {lote && resumen && estado && <section className="etl-resultado" aria-labelledby="titulo-resultado-etl">
      <header className="etl-resultado-cabecera">
        <div className="min-w-0">
          <h2 ref={tituloResultado} id="titulo-resultado-etl" tabIndex={-1}>Resultado de la importación</h2>
          <p className="etl-lote-meta">
            Lote #{resumen.id_lote} · <span title={lote.nombre}>{lote.nombre}</span> · {tamano(lote.bytes)}
          </p>
        </div>
        <span className="etl-estado" data-tono={estado.tono}>{estado.etiqueta}</span>
      </header>

      <div className="etl-composicion">
        <p className="etl-composicion-titulo">Composición de las {numero(resumen.leidas)} filas leídas</p>
        <div className="etl-barra" aria-hidden="true">
          {partes.map(parte => <span key={parte.clave} data-parte={parte.tono}
            style={{ flexGrow: parte.valor }}/>)}
        </div>
        <dl className="etl-cifras">
          <div><dt>Leídas</dt><dd>{numero(resumen.leidas)}</dd></div>
          {partes.map(parte => <div key={parte.clave} data-tono={parte.tono}>
            <dt>{parte.etiqueta}</dt><dd>{numero(parte.valor)}</dd>
          </div>)}
        </dl>
      </div>

      {resumen.pendientes > 0 && <p className="etl-nota">
        {numero(resumen.pendientes)} coincidencias quedaron pendientes de revisión y todavía no se sumaron al anuario.
      </p>}

      <div className="etl-acciones">
        {resumen.rechazadas > 0 && <button className="boton-registro-secundario" type="button"
          onClick={descargarIncidencias} disabled={descargando}>
          {descargando ? 'Preparando…' : 'Descargar incidencias'}
        </button>}
        <button className="boton-registro-secundario" type="button" onClick={importarOtro}>
          Importar otro archivo
        </button>
      </div>
    </section>}

    {lote && <section className="etl-conciliacion" aria-labelledby="titulo-conciliacion-etl">
      <header className="etl-conciliacion-cabecera">
        <div>
          <h2 id="titulo-conciliacion-etl">Conciliación del lote</h2>
          <p>Filas del Excel frente a las titulaciones vigentes y la referencia ODS, por año y grado.</p>
        </div>
      </header>
      {cargandoConciliacion && <p className="etl-vacio" role="status">Cargando la conciliación…</p>}
      {errorConciliacion && <p className="etl-vacio" role="alert">{errorConciliacion}</p>}
      {!cargandoConciliacion && !errorConciliacion && conciliacion?.length === 0 &&
        <p className="etl-vacio">Este lote no tiene filas para conciliar.</p>}
      {!cargandoConciliacion && !errorConciliacion && conciliacion && conciliacion.length > 0 &&
        <div className="tabla-etl-envoltura" role="region" aria-label="Conciliación del lote" tabIndex={0}>
          <table className="tabla-etl">
            <caption className="sr-only">Conciliación de filas del Excel, rechazos, titulaciones vigentes y referencia ODS por año y grado</caption>
            <thead>
              <tr>
                <th scope="col">Año</th>
                <th scope="col">Grado</th>
                <th scope="col">Filas Excel</th>
                <th scope="col">Rechazadas</th>
                <th scope="col">Títulos vigentes</th>
                <th scope="col">Referencia ODS</th>
                <th scope="col">Diferencia</th>
              </tr>
            </thead>
            {[...grupos.values()].map(grupo => <tbody key={grupo.anio ?? 'sin-anio'}>
              {grupo.filas.map((fila, indice) => <tr key={fila.grado + '-' + indice}>
                {indice === 0 && <th scope="rowgroup" rowSpan={grupo.filas.length}>{grupo.anio ?? 'Sin año'}</th>}
                <th scope="row">{fila.grado}</th>
                <td>{numero(fila.filasExcel)}</td>
                <td>{numero(fila.rechazadas)}</td>
                <td>{numero(fila.titulacionesVigentes)}</td>
                <td>{fila.referenciaOds === null ? '—' : numero(fila.referenciaOds)}</td>
                <td data-signo={fila.diferenciaOdsExcel === null ? undefined :
                  fila.diferenciaOdsExcel > 0 ? 'mas' : fila.diferenciaOdsExcel < 0 ? 'menos' : 'cero'}>
                  {fila.diferenciaOdsExcel === null ? '—' :
                    (fila.diferenciaOdsExcel > 0 ? '+' : '') + numero(fila.diferenciaOdsExcel)}
                </td>
              </tr>)}
            </tbody>)}
          </table>
        </div>}
      {!cargandoConciliacion && !errorConciliacion && conciliacion && conciliacion.length > 0 &&
        <p className="etl-desliza">Deslizá la tabla para ver todas las columnas.</p>}
    </section>}
  </div>
}
