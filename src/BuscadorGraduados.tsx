import { useEffect, useRef, useState, type FormEvent } from 'react'
import './BuscadorGraduados.css'

interface Persona {
  id: number
  nombre: string
  titulaciones: { id: number; titulo: string; sede: string; fechaJuramentacion: string }[]
}
interface Resultado {
  personas: Persona[]
  hayMas: boolean
}

const fecha = new Intl.DateTimeFormat('es-CR', { dateStyle: 'long', timeZone: 'UTC' })

type Titulacion = Persona['titulaciones'][number]

export default function BuscadorGraduados() {
  const solicitud = useRef<AbortController>(null)
  const panel = useRef<HTMLDialogElement>(null)
  const [diploma, seleccionarDiploma] = useState<{ nombre: string; titulo: Titulacion } | null>(null)
  const [tipo, cambiarTipo] = useState('cedula')
  const [consulta, cambiarConsulta] = useState('')
  const [cargando, cargar] = useState(false)
  const [resultado, mostrar] = useState<Resultado | null>(null)
  const [error, informar] = useState('')
  useEffect(() => {
    const titulo = document.title
    document.title = 'Buscar titulaciones | UNA Chorotega'
    return () => {
      document.title = titulo
      solicitud.current?.abort()
    }
  }, [])

  function cerrarDiploma() {
    const ventana = panel.current
    if (!ventana?.open || ventana.dataset.cerrando) return
    ventana.dataset.cerrando = 'true'
    const salida = ventana.getAnimations().find(animacion =>
      animacion instanceof CSSAnimation && animacion.animationName === 'guardar-panel-diploma')
    function cerrar() {
      ventana?.close()
      if (ventana) delete ventana.dataset.cerrando
    }
    if (salida) void salida.finished.then(cerrar, cerrar)
    else cerrar()
  }

  async function buscar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    solicitud.current?.abort()
    const control = new AbortController()
    solicitud.current = control
    informar('')
    mostrar(null)
    cargar(true)
    try {
      const respuesta = await fetch('/api/graduados/buscar', {
        method: 'POST',
        signal: control.signal,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tipo, consulta: consulta.trim() }),
      })
      if (respuesta.status === 400) informar('Escribe una cédula con dígitos o un nombre de al menos tres letras.')
      else if (!respuesta.ok) informar('No se pudo completar la consulta. Intenta de nuevo.')
      else mostrar(await respuesta.json() as Resultado)
    } catch {
      if (!control.signal.aborted) informar('No se pudo conectar con la API de graduados.')
    } finally {
      if (!control.signal.aborted) cargar(false)
    }
  }

  return <main className="pagina-buscador" aria-labelledby="titulo-buscador">
    <div className="buscador-graduados">
      <header className="titulo-buscador">
        <h1 id="titulo-buscador">Buscar titulaciones</h1>
        <p>Consulta los títulos vigentes de una persona y la sede donde se registraron.</p>
      </header>
      <form onSubmit={buscar} className="formulario-buscador">
        <fieldset>
          <legend>Buscar por</legend>
          <label><input type="radio" name="tipo-busqueda" checked={tipo === 'cedula'} onChange={() => { cambiarTipo('cedula'); cambiarConsulta('') }}/> Cédula</label>
          <label><input type="radio" name="tipo-busqueda" checked={tipo === 'nombre'} onChange={() => { cambiarTipo('nombre'); cambiarConsulta('') }}/> Nombre</label>
        </fieldset>
        <label htmlFor="dato-graduado">{tipo === 'cedula' ? 'Número de cédula' : 'Nombre o apellidos'}</label>
        <input id="dato-graduado" required type="text" autoComplete="off" aria-describedby="ayuda-busqueda"
          inputMode={tipo === 'cedula' ? 'numeric' : 'text'} maxLength={tipo === 'cedula' ? 80 : 160}
          value={consulta} onChange={e => cambiarConsulta(e.target.value)}/>
        <small id="ayuda-busqueda">{tipo === 'cedula' ? 'Puedes escribirla con o sin guiones.' : 'Puedes combinar nombres y apellidos.'}</small>
        <button type="submit" className="control-vino enviar-buscador" disabled={cargando}>Buscar</button>
      </form>
      <div className="resultado-buscador" aria-busy={cargando}>
        {cargando && <p role="status">Buscando titulaciones…</p>}
        {error && <p role="alert">{error}</p>}
        {resultado && <><p role="status">
          {resultado.personas.length === 0 ? 'No se encontraron titulaciones vigentes.'
            : resultado.hayMas ? 'Se muestran 20 resultados. Agrega un apellido para acotar la búsqueda.'
            : resultado.personas.length === 1 ? '1 persona encontrada' : resultado.personas.length + ' personas encontradas'}
        </p>
        {resultado.personas.map(persona => <article key={persona.id}>
          <h2>{persona.nombre}</h2>
          <ul>{persona.titulaciones.map(titulo => <li key={titulo.id}>
            <div><strong>{titulo.titulo}</strong><span>{titulo.sede}</span></div>
            <button className="ver-diploma" type="button" aria-haspopup="dialog"
              aria-label={'Ver diploma de ' + titulo.titulo + ' de ' + persona.nombre}
              onClick={() => {
                seleccionarDiploma({ nombre: persona.nombre, titulo })
                panel.current?.showModal()
              }}>Ver diploma</button>
          </li>)}</ul>
        </article>)}</>}
      </div>
    </div>
    <dialog ref={panel} className="panel-diploma" aria-label="Diploma" onCancel={evento => {
      evento.preventDefault()
      cerrarDiploma()
    }}>
      <header className="barra-diploma">
        <button type="button" className="cerrar-diploma" onClick={cerrarDiploma} aria-label="Cerrar diploma">
          <span aria-hidden="true">×</span>
        </button>
      </header>
      {diploma && <div className="contenido-diploma">
        <article className="diploma-graduacion" aria-labelledby="nombre-diploma">
          <img src="/portada/una-graduados.png" alt="" width="108"/>
          <p className="universidad-diploma">Universidad Nacional</p>
          <p className="sede-diploma">Sede Regional Chorotega</p>
          <h2 id="nombre-diploma">{diploma.nombre}</h2>
          <p className="titulo-diploma">{diploma.titulo.titulo}</p>
          <dl>
            <div><dt>Sede registrada</dt><dd>{diploma.titulo.sede}</dd></div>
            <div><dt>Fecha de juramentación</dt><dd>
              <time dateTime={diploma.titulo.fechaJuramentacion}>{fecha.format(new Date(diploma.titulo.fechaJuramentacion))}</time>
            </dd></div>
          </dl>
          <div className="cubierta-diploma" aria-hidden="true">Universidad Nacional</div>
        </article>
        <p className="nota-diploma">Vista de consulta del registro académico.</p>
      </div>}
    </dialog>
  </main>
}
