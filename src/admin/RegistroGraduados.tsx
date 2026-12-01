import { useCallback, useRef, useState, type FormEvent } from 'react'
import Desplegable from '../Desplegable'
import { avisarCampoInvalido, notificar } from '../avisos'
import Campo from './CampoAdmin'
import { enviarAdmin, ErrorAdmin, solicitarAdmin } from './apiAdmin'
import { normalizarCedula, useConsultaCedula } from './useConsultaCedula'

export interface CatalogosRegistro {
  ofertas: { codigoTitulo: string; titulo: string; sede: string; idGrado: number; grado: string }[]
  paises: { codigoPais: string; nombre: string }[]
}

interface PersonaRegistro {
  idPersona: number
  tipoIdentificacion: string
  nombre: string
}

interface AltaConfirmada {
  idPersona: number
  personaCreada: boolean
  idsTitulaciones: number[]
}

type Errores = Record<string, string[]>

const personaVacia = {
  cedula: '', nombre: '', primerApellido: '', segundoApellido: '', correoElectronico: '',
  telefono1: '', telefono2: '', telefono3: '', carnet: '', sexoRegistrado: '', codigoPais: '',
}
const sedes = ['Nicoya', 'Liberia'] as const
type Sede = typeof sedes[number]
interface TitulacionEnEdicion {
  id: number
  sede: Sede | ''
  grado: string
  codigoTitulo: string
  fechaJuramentacion: string
}
const primeraTitulacion: TitulacionEnEdicion = { id: 0, sede: '', grado: '', codigoTitulo: '', fechaJuramentacion: '' }

function fechaCostaRica() {
  const partes = new Intl.DateTimeFormat('es-CR', {
    timeZone: 'America/Costa_Rica', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts()
  return ['year', 'month', 'day'].map(tipo => partes.find(parte => parte.type === tipo)?.value).join('-')
}

export default function RegistroGraduados({ catalogos, alExpirar }: {
  catalogos: CatalogosRegistro
  alExpirar: () => void
}) {
  const [modo, cambiarModo] = useState<'nueva' | 'existente'>('nueva')
  const [persona, actualizarPersona] = useState(personaVacia)
  const [titulaciones, actualizarTitulos] = useState([primeraTitulacion])
  const siguienteId = useRef(1)
  const datosAdicionales = useRef<HTMLDetailsElement>(null)
  const [cedulaBusqueda, escribirCedula] = useState('')
  const [coincidencias, mostrarCoincidencias] = useState<PersonaRegistro[] | null>(null)
  const [seleccion, seleccionar] = useState<PersonaRegistro | null>(null)
  const [buscando, buscar] = useState(false)
  const [errorBusqueda, informarBusqueda] = useState('')
  const [guardando, guardar] = useState(false)
  const [errores, mostrarErrores] = useState<Errores>({})
  const [error, informar] = useState('')
  const [duplicada, mostrarDuplicada] = useState<number | null>(null)
  const [resultado, confirmar] = useState<AltaConfirmada | null>(null)
  const completarNombre = useCallback((cedula: string, datos: Pick<typeof personaVacia, 'nombre' | 'primerApellido' | 'segundoApellido'>) => {
    actualizarPersona(actual => normalizarCedula(actual.cedula) !== cedula ? actual : {
      ...actual,
      nombre: actual.nombre.trim() ? actual.nombre : datos.nombre,
      primerApellido: actual.primerApellido.trim() ? actual.primerApellido : datos.primerApellido,
      segundoApellido: actual.segundoApellido.trim() ? actual.segundoApellido : datos.segundoApellido,
    })
  }, [])
  const { estado: estadoCedula, reintentar: reintentarCedula } = useConsultaCedula(
    resultado ? '' : normalizarCedula(persona.cedula), completarNombre, alExpirar,
  )
  const consultandoPersonaNueva = modo === 'nueva' && estadoCedula === 'buscando'

  function cambiarCampo(campo: keyof typeof persona, valor: string) {
    actualizarPersona(actual => {
      if (campo === 'cedula' && estadoCedula === 'encontrada' &&
        normalizarCedula(valor) !== normalizarCedula(actual.cedula)) {
        return { ...actual, cedula: valor, nombre: '', primerApellido: '', segundoApellido: '' }
      }
      return { ...actual, [campo]: valor }
    })
  }

  function campoPersona(campo: keyof typeof persona, etiqueta: string, opciones: {
    requerido?: boolean; tipo?: 'email' | 'tel' | 'text'; maximo?: number; claveError?: string
  } = {}) {
    const mensajes = errores[opciones.claveError ?? 'persona.' + campo]
    return <Campo etiqueta={etiqueta} error={mensajes}>
      {atributos => {
        const entrada = <input {...atributos} type={opciones.tipo ?? 'text'} value={persona[campo]} required={opciones.requerido}
          maxLength={opciones.maximo ?? 256}
          inputMode={campo === 'cedula' ? 'numeric' : undefined}
          onChange={evento => cambiarCampo(campo, evento.target.value)} />
        if (campo !== 'cedula') return entrada

        return <>
          <div className="entrada-cedula-registro relative" data-buscando={estadoCedula === 'buscando'}>
            {entrada}
            {estadoCedula === 'buscando' && <span className="spinner-cedula absolute size-4" aria-hidden="true" />}
          </div>
          {estadoCedula === 'buscando' && <small role="status">Consultando cédula…</small>}
          {estadoCedula === 'encontrada' && <small role="status">Revisá que el nombre y los apellidos sean correctos.</small>}
          {estadoCedula === 'no-encontrada' && <small role="status">Cédula sin coincidencias. Podés completar los datos a mano.</small>}
          {estadoCedula === 'error' && <div className="aviso-cedula" role="status">
            No se pudo consultar la cédula. Podés completar los datos a mano.
            <button className="quitar-titulacion" type="button" onClick={reintentarCedula}>Reintentar consulta</button>
          </div>}
        </>
      }}
    </Campo>
  }

  function actualizarTitulacion(id: number, cambios: Partial<Omit<TitulacionEnEdicion, 'id'>>) {
    actualizarTitulos(actual => actual.map(titulo => titulo.id === id ? { ...titulo, ...cambios } : titulo))
  }

  async function buscarExpediente() {
    if (buscando) return
    buscar(true)
    informarBusqueda('')
    seleccionar(null)
    mostrarCoincidencias(null)
    try {
      const personas = await enviarAdmin<PersonaRegistro[]>('/api/admin/personas/buscar', { cedula: cedulaBusqueda.trim() })
      mostrarCoincidencias(personas)
    } catch (fallo) {
      if (fallo instanceof ErrorAdmin && fallo.status === 401) alExpirar()
      else informarBusqueda(fallo instanceof ErrorAdmin && fallo.status === 400
        ? 'Escribí una cédula de nueve dígitos.' : 'No se pudo consultar el expediente. Intentá de nuevo.')
    } finally {
      buscar(false)
    }
  }

  async function abrirDuplicada(id: number) {
    buscar(true)
    informar('')
    try {
      const expediente = await solicitarAdmin<PersonaRegistro & {
        primerApellido: string; segundoApellido: string | null; cedula: string
      }>('/api/admin/personas/' + id)
      const nombre = [expediente.nombre, expediente.primerApellido, expediente.segundoApellido].filter(Boolean).join(' ')
      escribirCedula(expediente.cedula)
      seleccionar({ idPersona: expediente.idPersona, tipoIdentificacion: expediente.tipoIdentificacion, nombre })
      mostrarCoincidencias(null)
      informarBusqueda('')
      cambiarModo('existente')
      mostrarDuplicada(null)
    } catch (fallo) {
      if (fallo instanceof ErrorAdmin && fallo.status === 401) alExpirar()
      else informar('No se pudo abrir el expediente existente.')
    } finally {
      buscar(false)
    }
  }

  async function registrar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    if (guardando || resultado || (modo === 'existente' && !seleccion)) return
    const ofertasFaltantes: Errores = {}
    titulaciones.forEach((titulo, indice) => {
      if (!titulo.codigoTitulo) ofertasFaltantes['titulaciones[' + indice + '].codigoTitulo'] = ['Seleccioná una oferta académica.']
    })
    if (Object.keys(ofertasFaltantes).length) {
      mostrarErrores(ofertasFaltantes)
      const mensaje = 'Seleccioná una oferta académica para cada titulación.'
      informar(mensaje)
      notificar({ id: 'registro', tipo: 'aviso', titulo: 'Faltan datos de la titulación', mensaje })
      return
    }
    guardar(true)
    informar('')
    mostrarDuplicada(null)
    mostrarErrores({})
    const eventos = titulaciones.map(({ codigoTitulo, fechaJuramentacion }) => ({ codigoTitulo, fechaJuramentacion }))
    const { telefono1, telefono2, telefono3, ...datos } = persona
    const telefonos = [telefono1, telefono2, telefono3].map((valor, indice) => ({ valor: valor.trim(), indice }))
      .filter(telefono => telefono.valor)
    const cuerpo = modo === 'nueva'
      ? { persona: { ...datos, telefonos: telefonos.map(telefono => telefono.valor) }, titulaciones: eventos }
      : { idPersona: seleccion!.idPersona, titulaciones: eventos }

    try {
      const alta = await enviarAdmin<AltaConfirmada>('/api/graduados', cuerpo)
      confirmar(alta)
      notificar({
        id: 'registro', tipo: 'exito',
        titulo: alta.personaCreada ? 'Expediente creado' : 'Titulaciones guardadas',
        mensaje: 'Ya podés consultar las titulaciones en el expediente.',
      })
    } catch (fallo) {
      if (fallo instanceof ErrorAdmin) {
        if (fallo.status === 401) {
          alExpirar()
          return
        }

        const problema = fallo.problema
        if (fallo.status === 400 && problema.errors) {
          const erroresCampos = Object.fromEntries(Object.entries(problema.errors).map(([campo, mensajes]) => {
            const telefono = /^persona\.telefonos\[(\d+)\]$/.exec(campo)
            const indice = telefono ? telefonos[Number(telefono[1])]?.indice : undefined
            return [indice === undefined ? campo : 'persona.telefonos[' + indice + ']', mensajes]
          }))
          if (datosAdicionales.current && Object.keys(erroresCampos)
            .some(campo => /^persona\.(correoElectronico|carnet|sexoRegistrado|codigoPais|telefonos)/.test(campo)))
            datosAdicionales.current.open = true
          mostrarErrores(erroresCampos)
          informar('Revisá los campos indicados antes de guardar.')
          notificar({ id: 'registro', tipo: 'aviso', titulo: 'Revisá el registro', mensaje: 'Corregí los campos marcados para continuar.' })
          return
        }

        if (problema.codigo === 'persona_existente') {
          mostrarDuplicada(problema.idPersona ?? null)
          informar('Ya existe una persona con esta cédula. Podés anexar los títulos a su expediente.')
          notificar({ id: 'registro', tipo: 'rechazo', titulo: 'Expediente duplicado', mensaje: 'Usá el expediente existente para anexar los títulos.' })
          return
        }

        if (problema.codigo === 'titulacion_existente') {
          const mensaje = 'Ya existe una titulación con la misma oferta y fecha.'
          if (problema.campo) mostrarErrores({ [problema.campo]: [mensaje] })
          informar(mensaje)
          notificar({ id: 'registro', tipo: 'rechazo', titulo: 'Titulación duplicada', mensaje })
          return
        }
      }

      informar('No se pudo confirmar el registro. Revisá el expediente antes de volver a guardar.')
      notificar({ id: 'registro', tipo: 'error', titulo: 'Registro sin confirmar', mensaje: 'Revisá el expediente antes de volver a guardar.' })
    } finally {
      guardar(false)
    }
  }

  function reiniciar() {
    actualizarPersona(personaVacia)
    actualizarTitulos([primeraTitulacion])
    cambiarModo('nueva')
    escribirCedula('')
    seleccionar(null)
    mostrarCoincidencias(null)
    informarBusqueda('')
    informar('')
    mostrarErrores({})
    confirmar(null)
  }

  if (resultado) {
    const total = resultado.idsTitulaciones.length
    return <section className="registro-confirmado">
      <h2 tabIndex={-1} ref={elemento => { elemento?.focus() }}>
        {resultado.personaCreada ? 'Persona registrada' : 'Expediente actualizado'}
      </h2>
      <p role="status">{total === 1 ? 'Se guardó una titulación' : 'Se guardaron ' + total + ' titulaciones'} en el expediente {resultado.idPersona}.</p>
      <button className="control-vino" type="button" onClick={reiniciar}>Registrar otro</button>
    </section>
  }

  const maximoFecha = fechaCostaRica()
  const ofertasPorSede = {
    Nicoya: catalogos.ofertas.filter(oferta => /\bnicoya\b/i.test(oferta.sede)),
    Liberia: catalogos.ofertas.filter(oferta => /\bliberia\b/i.test(oferta.sede)),
  }
  const sinOfertas = sedes.every(sede => ofertasPorSede[sede].length === 0)
  const nombreResumen = modo === 'nueva'
    ? [persona.nombre, persona.primerApellido].map(valor => valor.trim()).filter(Boolean).join(' ')
    : seleccion?.nombre

  return <form className="formulario-registro grid grid-cols-[minmax(0,1fr)_minmax(230px,28%)] items-start" onSubmit={registrar}
    onInvalidCapture={evento => avisarCampoInvalido(evento, 'registro')} aria-busy={guardando}>
    <div className="grupos-registro grid min-w-0 gap-5.5">
      <fieldset className="grupo-registro" disabled={guardando || buscando}>
        <legend>Expediente</legend>
        <div className="modos-registro" role="group" aria-label="Tipo de expediente">
          <button type="button" aria-pressed={modo === 'nueva'} onClick={() => { cambiarModo('nueva'); informar(''); mostrarErrores({}); mostrarDuplicada(null) }}>Persona nueva</button>
          <button type="button" aria-pressed={modo === 'existente'} onClick={() => { cambiarModo('existente'); informar(''); mostrarErrores({}); mostrarDuplicada(null) }}>Persona existente</button>
        </div>

        {modo === 'nueva' ? <>
          <div className="campos-registro">
            {campoPersona('cedula', 'Cédula', { requerido: true, maximo: 64 })}
            {campoPersona('nombre', 'Nombre', { requerido: true })}
            {campoPersona('primerApellido', 'Primer apellido', { requerido: true })}
            {campoPersona('segundoApellido', 'Segundo apellido')}
          </div>
          <details ref={datosAdicionales} className="datos-opcionales-registro"
            onInvalidCapture={evento => { evento.currentTarget.open = true }}>
            <summary>Datos adicionales</summary>
            <div className="campos-registro">
              {campoPersona('correoElectronico', 'Correo electrónico', { tipo: 'email' })}
              {campoPersona('carnet', 'Carné')}
              {([1, 2, 3] as const).map((numero) =>
                <div key={numero}>{campoPersona('telefono' + numero as 'telefono1' | 'telefono2' | 'telefono3',
                  'Teléfono ' + numero, { tipo: 'tel', maximo: 64, claveError: 'persona.telefonos[' + (numero - 1) + ']' })}</div>)}
              <Campo etiqueta="Sexo registrado" error={errores['persona.sexoRegistrado']}>
                {atributos => <Desplegable {...atributos} etiqueta="Sexo registrado" valor={persona.sexoRegistrado}
                  placeholder="Sin especificar" cambiar={valor => cambiarCampo('sexoRegistrado', valor)}
                  opciones={[{ clave: '', nombre: 'Sin especificar' }, { clave: 'F', nombre: 'Femenino' }, { clave: 'M', nombre: 'Masculino' }]} />}
              </Campo>
              <Campo etiqueta="País" error={errores['persona.codigoPais']}>
                {atributos => <Desplegable {...atributos} etiqueta="País" valor={persona.codigoPais}
                  placeholder="Sin especificar" cambiar={valor => cambiarCampo('codigoPais', valor)}
                  opciones={[{ clave: '', nombre: 'Sin especificar' },
                    ...catalogos.paises.map(pais => ({ clave: pais.codigoPais, nombre: pais.nombre }))]} />}
              </Campo>
            </div>
          </details>
        </> : <>
          <div className="buscar-expediente">
            <Campo etiqueta="Cédula de la persona">
              {atributos => <input {...atributos} value={cedulaBusqueda} inputMode="numeric" maxLength={64}
                onChange={evento => {
                  escribirCedula(evento.target.value)
                  seleccionar(null)
                  mostrarCoincidencias(null)
                  informarBusqueda('')
                }}
                onKeyDown={evento => {
                  if (evento.key === 'Enter') {
                    evento.preventDefault()
                    if (cedulaBusqueda.trim()) void buscarExpediente()
                  }
                }} />}
            </Campo>
            <button className="boton-registro-secundario" type="button" disabled={!cedulaBusqueda.trim()} onClick={buscarExpediente}>
              {buscando ? 'Buscando…' : 'Buscar expediente'}
            </button>
          </div>
          {errorBusqueda && <p className="error-registro" role="alert">{errorBusqueda}</p>}
          {coincidencias?.length === 0 && <p role="status">No hay expedientes con esa cédula.</p>}
          {coincidencias && coincidencias.length > 0 && <fieldset className="resultados-expediente">
            <legend>Seleccioná el expediente</legend>
            {coincidencias.map(candidato => <label key={candidato.idPersona}>
              <input type="radio" name="expediente" checked={seleccion?.idPersona === candidato.idPersona}
                onChange={() => seleccionar(candidato)} />
              <span><strong>{candidato.nombre}</strong><small>{candidato.tipoIdentificacion} · Expediente {candidato.idPersona}</small></span>
            </label>)}
          </fieldset>}
          {seleccion && !coincidencias && <p className="expediente-seleccionado">
            <strong>{seleccion.nombre}</strong> · Expediente {seleccion.idPersona}
          </p>}
        </>}
      </fieldset>

      <fieldset className="grupo-registro" disabled={guardando || sinOfertas}>
        <legend>Titulaciones</legend>
        {titulaciones.map((titulo, indice) => {
          const clave = 'titulaciones[' + indice + ']'
          const erroresOferta = errores[clave + '.codigoTitulo']
          const erroresFecha = errores[clave + '.fechaJuramentacion']
          const etiquetaOferta = titulaciones.length > 1 ? 'Oferta académica ' + (indice + 1) : 'Oferta académica'
          const ofertasSede = titulo.sede ? ofertasPorSede[titulo.sede] : []
          const grados = Array.from(new Map(ofertasSede.map(oferta => [String(oferta.idGrado), oferta.grado])),
            ([clave, nombre]) => ({ clave, nombre })).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
          const ofertas = ofertasSede.filter(oferta => String(oferta.idGrado) === titulo.grado)
          return <div className="fila-titulacion" key={titulo.id}>
            <fieldset className="sedes-titulacion">
              <legend>{titulaciones.length > 1 ? 'Sede de la titulación ' + (indice + 1) : 'Sede'}</legend>
              <div className="opciones-sede-registro flex flex-wrap">
                {sedes.map(sede => <label key={sede}>
                  <input type="radio" name={'sede-titulacion-' + titulo.id} value={sede} required
                    checked={titulo.sede === sede} disabled={ofertasPorSede[sede].length === 0}
                    onChange={() => actualizarTitulacion(titulo.id, { sede, grado: '', codigoTitulo: '' })} />
                  {sede}
                </label>)}
              </div>
            </fieldset>
            <div className="campos-titulacion">
              <Campo etiqueta="Grado académico">
                {atributos => <Desplegable {...atributos} etiqueta="Grado académico" valor={titulo.grado}
                  placeholder={titulo.sede ? 'Seleccioná un grado' : 'Elegí primero una sede'}
                  disabled={!titulo.sede} cambiar={grado => actualizarTitulacion(titulo.id, { grado, codigoTitulo: '' })}
                  opciones={grados} />}
              </Campo>
              <Campo etiqueta={etiquetaOferta} error={erroresOferta}>
                {atributos => <Desplegable {...atributos} etiqueta={etiquetaOferta} valor={titulo.codigoTitulo}
                  placeholder={titulo.grado ? 'Seleccioná un título' : 'Elegí primero un grado'}
                  disabled={!titulo.grado} cambiar={codigoTitulo => actualizarTitulacion(titulo.id, { codigoTitulo })}
                  opciones={ofertas.map(oferta => ({
                    clave: oferta.codigoTitulo, nombre: [oferta.titulo, oferta.codigoTitulo].join(' · '),
                  }))} />}
              </Campo>
              <Campo etiqueta="Fecha de juramentación" error={erroresFecha}>
                {atributos => <input {...atributos} type="date" value={titulo.fechaJuramentacion} max={maximoFecha} required
                  onChange={evento => actualizarTitulacion(titulo.id, { fechaJuramentacion: evento.target.value })} />}
              </Campo>
            </div>
            {errores[clave] && <p className="error-registro">{errores[clave].join(' ')}</p>}
            {titulaciones.length > 1 && <button className="quitar-titulacion" type="button"
              aria-label={'Quitar titulación ' + (indice + 1)}
              onClick={() => actualizarTitulos(actual => actual.filter(item => item.id !== titulo.id))}>Quitar</button>}
          </div>
        })}
        <button className="boton-registro-secundario" type="button" disabled={titulaciones.length >= 20}
          onClick={() => {
            const id = siguienteId.current++
            actualizarTitulos(actual => [...actual, { ...primeraTitulacion, id }])
          }}>Agregar titulación</button>
      </fieldset>
    </div>

    <aside className="resumen-registro" aria-labelledby="titulo-resumen-registro">
      <h2 id="titulo-resumen-registro">Resumen del registro</h2>
      <dl>
        <div><dt>Expediente</dt><dd>{modo === 'nueva' ? 'Persona nueva' : 'Persona existente'}</dd></div>
        <div><dt>Persona</dt><dd>{nombreResumen || 'Por indicar'}</dd></div>
        <div><dt>Titulaciones</dt><dd>{titulaciones.length}</dd></div>
      </dl>
      {sinOfertas && <p role="alert" className="error-registro">No hay ofertas académicas para Nicoya o Liberia.</p>}
      {error && <div role="alert" className="error-guardado-registro">
        <p>{error}</p>
        {duplicada !== null && <button type="button" disabled={buscando} className="boton-registro-secundario"
          onClick={() => abrirDuplicada(duplicada)}>Usar el expediente existente</button>}
      </div>}
      <button className="control-vino guardar-registro" type="submit"
        disabled={guardando || buscando || consultandoPersonaNueva || sinOfertas || (modo === 'existente' && !seleccion)}>
        {guardando ? 'Guardando…' : 'Guardar registro'}
      </button>
    </aside>
  </form>
}
