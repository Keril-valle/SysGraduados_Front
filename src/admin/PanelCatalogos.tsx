import { useEffect, useRef, useState, type FormEvent } from 'react'
import Desplegable from '../Desplegable'
import { useAlturaEstable } from '../useAlturaEstable'
import { avisarCampoInvalido, notificar } from '../avisos'
import Campo from './CampoAdmin'
import { enviarAdmin, ErrorAdmin, solicitarAdmin } from './apiAdmin'

const categorias = {
  ofertas: { nombre: 'Ofertas', alta: 'Agregar oferta', guardado: 'Oferta guardada' },
  carreras: { nombre: 'Carreras', alta: 'Agregar carrera', guardado: 'Carrera guardada' },
  grados: { nombre: 'Grados', alta: 'Agregar grado', guardado: 'Grado guardado' },
} as const

type Categoria = keyof typeof categorias
type Filtro = { tipo: Categoria; pagina: number; buscar: string }
type Opcion = { clave: string; nombre: string }
type Opciones = { carreras: Opcion[]; grados: Opcion[]; sedes: Opcion[] }
type Fila = Opcion & { carrera: string | null; grado: string | null; sede: string | null }
type Pagina = { filas: Fila[]; total: number; tamanoPagina: number }
type Resultado = { filtro: Filtro; datos: Pagina }

const rutaCatalogos = '/api/admin/catalogos/'

export default function PanelCatalogos({ alExpirar }: { alExpirar: () => void }) {
  const [filtro, filtrar] = useState<Filtro>({ tipo: 'ofertas', pagina: 1, buscar: '' })
  const [texto, escribir] = useState('')
  const [resultado, mostrar] = useState<Resultado | null>(null)
  const [fallo, marcarFallo] = useState<Filtro | null>(null)
  const [agregando, agregar] = useState(false)
  const categoria = categorias[filtro.tipo]
  const viendoOfertas = filtro.tipo === 'ofertas'
  const ultimo = resultado?.filtro.tipo === filtro.tipo ? resultado : null
  const datos = ultimo?.datos
  const vigente = ultimo?.filtro === filtro
  const peticionFallida = fallo === filtro
  const cargando = !vigente && !peticionFallida
  const { marco, contenido } = useAlturaEstable(filtro.tipo + ':' + (ultimo?.filtro.buscar ?? filtro.buscar))

  useEffect(() => {
    const control = new AbortController()
    const parametros = new URLSearchParams({ pagina: String(filtro.pagina), buscar: filtro.buscar })
    solicitarAdmin<Pagina>(rutaCatalogos + filtro.tipo + '?' + parametros, { signal: control.signal })
      .then(datos => {
        if (!control.signal.aborted) mostrar({ filtro, datos })
      })
      .catch(fallo => {
        if (control.signal.aborted) return
        if (fallo instanceof ErrorAdmin && fallo.status === 401) alExpirar()
        else marcarFallo(filtro)
      })
    return () => control.abort()
  }, [filtro, alExpirar])

  function cambiarCategoria(tipo: Categoria) {
    if (tipo === filtro.tipo) return
    escribir('')
    filtrar({ tipo, pagina: 1, buscar: '' })
  }

  function buscar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    filtrar({ ...filtro, pagina: 1, buscar: texto.trim() })
  }

  function creado(clave: string) {
    agregar(false)
    notificar({ id: 'catalogo', tipo: 'exito', titulo: categoria.guardado, mensaje: 'El registro ya está disponible en el catálogo.' })
    escribir(clave)
    filtrar({ ...filtro, pagina: 1, buscar: clave })
  }

  const paginas = datos ? Math.ceil(datos.total / datos.tamanoPagina) : 0
  const paginaVisible = ultimo?.filtro.pagina ?? 1

  return <section className="catalogos-panel grid gap-4 min-w-0" aria-label="Catálogos">
    <div className="catalogos-barra">
      <div className="modos-registro categorias-catalogo" role="group" aria-label="Tipo de catálogo">
        {(Object.keys(categorias) as Categoria[]).map(tipo => <button key={tipo} type="button"
          disabled={agregando} aria-pressed={filtro.tipo === tipo} onClick={() => cambiarCategoria(tipo)}>
          {categorias[tipo].nombre}
        </button>)}
      </div>
      {!agregando && <button className="control-vino" type="button" onClick={() => agregar(true)}>
        {categoria.alta}
      </button>}
    </div>

    {agregando && <AltaCatalogo tipo={filtro.tipo} alExpirar={alExpirar} cancelar={() => agregar(false)} creado={creado} />}

    <div className="listado-catalogos">
      <form className="busqueda-catalogos flex items-end gap-2.5 flex-wrap" onSubmit={buscar}>
        <Campo etiqueta={'Buscar en ' + categoria.nombre.toLowerCase()}>
          {atributos => <input {...atributos} type="search" maxLength={256} value={texto}
            placeholder={viendoOfertas ? 'Código, título o sede' : 'Nombre'} onChange={evento => escribir(evento.target.value)} />}
        </Campo>
        <button className="boton-registro-secundario" type="submit">Buscar</button>
        {filtro.buscar && <button className="quitar-titulacion" type="button" onClick={() => {
          escribir('')
          filtrar({ ...filtro, pagina: 1, buscar: '' })
        }}>Limpiar búsqueda</button>}
      </form>

      {cargando && datos && <span className="total-accesible" role="status">Actualizando catálogo…</span>}
      <div ref={marco} className="resultados-catalogos relative" aria-busy={cargando} data-actualizando={cargando && !!datos}>
        <div ref={contenido}>
          {cargando && !datos && <div className="estado-catalogos" role="status">Cargando {categoria.nombre.toLowerCase()}…</div>}
          {peticionFallida && <div className="estado-catalogos">
            <p className="error-registro" role="alert">No se pudo cargar el catálogo.</p>
            <button type="button" className="boton-registro-secundario" onClick={() => filtrar({ ...filtro })}>Reintentar</button>
          </div>}
          {datos && datos.filas.length === 0 && <p className="estado-catalogos" role="status">
            {ultimo.filtro.buscar ? 'No hay coincidencias. Probá con otro término.' : 'Todavía no hay registros en este catálogo.'}
          </p>}
          {datos && datos.filas.length > 0 && <table className="tabla-catalogos w-full table-fixed border-collapse text-left" aria-label={categoria.nombre}>
            <thead><tr>
              <th scope="col">{viendoOfertas ? 'Código' : 'ID'}</th>
              <th scope="col">{viendoOfertas ? 'Título' : 'Nombre'}</th>
              {viendoOfertas && <th scope="col">Sede</th>}
            </tr></thead>
            <tbody key={paginaVisible + ':' + ultimo.filtro.buscar}>{datos.filas.map(fila => <tr key={fila.clave}>
              <td>{fila.clave}</td>
              <th scope="row">
                <span>{fila.nombre}</span>
                {viendoOfertas && <small>{fila.grado} · {fila.carrera}</small>}
              </th>
              {viendoOfertas && <td>{fila.sede}</td>}
            </tr>)}</tbody>
          </table>}
        </div>
      </div>
      {datos && datos.total > 0 && <div className="pie-catalogos">
        <p role="status">Página {paginaVisible} de {paginas} · {datos.total} {datos.total === 1 ? 'registro' : 'registros'}</p>
        {paginas > 1 && <nav aria-label="Paginación de catálogos">
          <button type="button" className="boton-registro-secundario" aria-disabled={!vigente || paginaVisible <= 1}
            onClick={() => { if (vigente && paginaVisible > 1) filtrar({ ...filtro, pagina: paginaVisible - 1 }) }}>Anterior</button>
          <button type="button" className="boton-registro-secundario" aria-disabled={!vigente || paginaVisible >= paginas}
            onClick={() => { if (vigente && paginaVisible < paginas) filtrar({ ...filtro, pagina: paginaVisible + 1 }) }}>Siguiente</button>
        </nav>}
      </div>}
    </div>
  </section>
}

function AltaCatalogo({ tipo, alExpirar, cancelar, creado }: {
  tipo: Categoria
  alExpirar: () => void
  cancelar: () => void
  creado: (clave: string) => void
}) {
  const ofertas = tipo === 'ofertas'
  const [nombre, nombrar] = useState('')
  const [codigoTitulo, codificar] = useState('')
  const [carrera, elegirCarrera] = useState('')
  const [grado, elegirGrado] = useState('')
  const [codigoUnidad, elegirUnidad] = useState('')
  const [opciones, cargar] = useState<Opciones | null>(null)
  const [errorOpciones, informarOpciones] = useState(false)
  const [intento, intentar] = useState(0)
  const [guardando, guardar] = useState(false)
  const [error, informar] = useState('')
  const primerCampo = useRef<HTMLInputElement>(null)

  useEffect(() => { primerCampo.current?.focus() }, [])

  useEffect(() => {
    if (!ofertas) return
    const control = new AbortController()
    solicitarAdmin<Opciones>(rutaCatalogos + 'opciones', { signal: control.signal })
      .then(datos => { if (!control.signal.aborted) cargar(datos) })
      .catch(fallo => {
        if (control.signal.aborted) return
        if (fallo instanceof ErrorAdmin && fallo.status === 401) alExpirar()
        else informarOpciones(true)
      })
    return () => control.abort()
  }, [ofertas, alExpirar, intento])

  async function guardarCatalogo(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    if (guardando) return
    const limpio = nombre.trim()
    const codigo = codigoTitulo.trim()
    if (!limpio || /[<>\p{Cc}]/u.test(limpio)) {
      avisarDatos('Escribí un nombre sin signos de ángulo ni caracteres de control.')
      return
    }
    if (ofertas && !/^[a-z0-9][a-z0-9._/-]{0,63}$/i.test(codigo)) {
      avisarDatos('El código debe empezar con una letra o un número. Puede contener puntos, guiones, barras y guiones bajos.')
      return
    }
    if (ofertas && (!carrera || !grado || !codigoUnidad)) {
      avisarDatos('Seleccioná la carrera, el grado y la sede de la oferta.', 'Faltan datos de la oferta')
      return
    }
    guardar(true)
    informar('')
    try {
      await enviarAdmin(rutaCatalogos + tipo, ofertas ? {
        codigoTitulo: codigo, titulo: limpio, idCarrera: Number(carrera), idGrado: Number(grado), codigoUnidad,
      } : { nombre: limpio })
      creado(ofertas ? codigo : limpio)
    } catch (fallo) {
      if (fallo instanceof ErrorAdmin && fallo.status === 401) alExpirar()
      else if (fallo instanceof ErrorAdmin && fallo.status === 400) {
        avisarDatos(fallo.problema.title ?? 'Revisá los datos antes de guardar.')
      } else if (fallo instanceof ErrorAdmin && fallo.status === 409) {
        const mensaje = fallo.problema.title ?? 'Ya existe un registro con esos datos.'
        informar(mensaje)
        notificar({ id: 'catalogo', tipo: 'rechazo', titulo: 'Registro duplicado', mensaje })
      } else {
        informar('No se pudo guardar el registro. Intentá de nuevo.')
        notificar({ id: 'catalogo', tipo: 'error', titulo: 'No se guardó el registro', mensaje: 'Intentá guardarlo de nuevo.' })
      }
    } finally {
      guardar(false)
    }
  }

  function avisarDatos(mensaje: string, titulo = 'Revisá el formulario') {
    informar(mensaje)
    notificar({ id: 'catalogo', tipo: 'aviso', titulo, mensaje })
  }

  const sinOpciones = opciones && (!opciones.carreras.length || !opciones.grados.length || !opciones.sedes.length)

  return <form className="alta-catalogos" onSubmit={guardarCatalogo} onInvalidCapture={evento => avisarCampoInvalido(evento, 'catalogo')} aria-busy={guardando}>
    <fieldset disabled={guardando}>
      <legend>{categorias[tipo].alta}</legend>
      <div className="campos-registro">
        <Campo etiqueta={ofertas ? 'Nombre oficial del título' : 'Nombre'}>
          {atributos => <input {...atributos} ref={primerCampo} value={nombre} maxLength={256} required
            onChange={evento => nombrar(evento.target.value)} />}
        </Campo>
        {ofertas && <Campo etiqueta="Código de oferta">
          {atributos => <input {...atributos} value={codigoTitulo} maxLength={64} required autoCapitalize="off"
            onChange={evento => codificar(evento.target.value)} />}
        </Campo>}
        {ofertas && opciones && <>
          <Campo etiqueta="Carrera">
            {atributos => <Desplegable {...atributos} etiqueta="Carrera" valor={carrera} placeholder="Seleccioná una carrera"
              opciones={opciones.carreras} cambiar={elegirCarrera} disabled={guardando || !opciones.carreras.length} />}
          </Campo>
          <Campo etiqueta="Grado académico">
            {atributos => <Desplegable {...atributos} etiqueta="Grado académico" valor={grado} placeholder="Seleccioná un grado"
              opciones={opciones.grados} cambiar={elegirGrado} disabled={guardando || !opciones.grados.length} />}
          </Campo>
          <Campo etiqueta="Sede">
            {atributos => <Desplegable {...atributos} etiqueta="Sede" valor={codigoUnidad} placeholder="Seleccioná una sede"
              opciones={opciones.sedes} cambiar={elegirUnidad} disabled={guardando || !opciones.sedes.length} />}
          </Campo>
        </>}
      </div>
      {ofertas && !opciones && !errorOpciones && <p role="status">Cargando opciones para la oferta…</p>}
      {errorOpciones && <p role="alert" className="error-registro">
        No se pudieron cargar las opciones. <button type="button" className="quitar-titulacion" onClick={() => {
          informarOpciones(false)
          intentar(valor => valor + 1)
        }}>Reintentar</button>
      </p>}
      {sinOpciones && <p className="error-registro">Verificá que haya carreras, grados y sedes disponibles antes de crear la oferta.</p>}
      {error && <p className="error-registro" role="alert">{error}</p>}
      <div className="acciones-alta-catalogos">
        <button type="button" className="boton-registro-secundario" onClick={cancelar}>Cancelar</button>
        <button type="submit" className="control-vino" disabled={ofertas && (!opciones || !!sinOpciones)}>
          {guardando ? 'Guardando…' : 'Guardar'}
        </button>
      </div>
    </fieldset>
  </form>
}
