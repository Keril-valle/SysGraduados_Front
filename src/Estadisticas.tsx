import { useEffect, useRef, useState, type ReactNode } from 'react'
import { nombreSexo, useConsulta, type Consulta, type Grupo, type Totales } from './datosEstadisticas'
import Desplegable from './Desplegable'
import { notificar } from './avisos'
import { useAlturaEstable } from './useAlturaEstable'

interface Anual { anio: number; personas: number; titulos: number }
type Escala = (n: number) => number

const formato = new Intl.NumberFormat('es-CR')
type Medida = 'personas' | 'titulos'
const medidas: Medida[] = ['personas', 'titulos']

function Emblema({ medida, x = 0, y = 0 }: { medida: Medida; x?: number; y?: number }) {
  return <svg aria-hidden="true" x={x} y={y} width="24" height="24" viewBox="0 0 24 24" className={medida}
    fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    {medida === 'personas' ? <path d="m2 9 10-5 10 5-10 5z M6 11v5q6 5 12 0v-5 M21 10v7l-1 2h2l-1-2"/> :
      <g transform="rotate(-26 12 12)"><path d="M4 8q-3 4 0 8h16q-3-4 0-8z M20 8q4 4 0 8 M11 8q-2 4 0 8m3-8q-2 4 0 8l1 4-3-2-2 2 1-4"/></g>}
  </svg>
}

function Resumen({ personasGraduadas: personas, titulaciones: titulos }: Totales) {
  const tarjeta = useRef<HTMLElement>(null)
  const [avance, actualizar] = useState(0)
  useEffect(() => {
    const el = tarjeta.current
    if (!el) return
    const movimiento = window.matchMedia('(prefers-reduced-motion: reduce)')
    let cuadro = 0
    let observador: IntersectionObserver | undefined
    function finalizar() {
      observador?.disconnect()
      cancelAnimationFrame(cuadro)
      actualizar(1)
    }
    function preferencia() {
      if (movimiento.matches) finalizar()
    }
    if (movimiento.matches || !('IntersectionObserver' in window)) finalizar()
    else {
      observador = new IntersectionObserver(([entrada]) => {
        if (!entrada.isIntersecting) return
        observador?.disconnect()
        const inicio = performance.now()
        function contar(ahora: number) {
          const t = Math.min(1, Math.max(0, (ahora - inicio) / 1350))
          actualizar(1 - (1 - t) ** 3)
          if (t < 1) cuadro = requestAnimationFrame(contar)
        }
        cuadro = requestAnimationFrame(contar)
      }, { threshold: 0.25 })
      observador.observe(el)
    }
    movimiento.addEventListener('change', preferencia)
    return () => {
      movimiento.removeEventListener('change', preferencia)
      observador?.disconnect()
      cancelAnimationFrame(cuadro)
    }
  }, [])
  return <article ref={tarjeta} className="resumen" data-visible={avance > 0} aria-labelledby="titulo-resumen">
    <h3 id="titulo-resumen">Resumen histórico</h3>
    <p className="nota">Cuenta a cada persona una vez en todo el histórico y suma todos sus títulos vigentes.</p>
    <dl>{medidas.map(m => {
      const cantidad = m === 'personas' ? personas : titulos
      return <div key={m} className={m}>
        <dt><Emblema medida={m}/>{m === 'personas' ? 'Personas graduadas' : 'Títulos otorgados'}</dt>
        <dd><span className="total-accesible">{formato.format(cantidad)}</span>
          <span aria-hidden="true">{formato.format(Math.round(cantidad * avance))}</span></dd>
      </div>
    })}</dl>
  </article>
}

function Lamina({ titulo, leyenda, children }: { titulo: string; leyenda: ReactNode; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (!('IntersectionObserver' in window)) {
      el.dataset.visible = 'true'
      return
    }
    const observer = new IntersectionObserver(([entry]) => {
      // Si el callback llega tarde y la tarjeta ya quedó arriba, mostrarla igual.
      if (!entry.isIntersecting && entry.boundingClientRect.top > 0) return
      el.dataset.visible = 'true'
      observer.disconnect()
    }, { threshold: 0.45, rootMargin: '0px 0px -10% 0px' })
    observer.observe(el)
    return () => observer.disconnect()
  }, [])
  return <article className="escena min-h-svh grid content-center" aria-label={titulo}>
    <div ref={ref} className="lamina grid grid-cols-[minmax(0,1fr)] items-center max-w-[970px]" data-visible="false">
      <header><h3>{titulo}</h3>{leyenda}</header>
      {children}
    </div>
  </article>
}

function ConsultaAnual({ anuario, x, y, paso, ancho }: { anuario: Anual[]; x: Escala; y: Escala; paso: number; ancho: number }) {
  const [activo, seleccionar] = useState(0)
  const [visible, mostrar] = useState(false)
  const ficha = useRef<SVGGElement>(null)
  const d = anuario[activo]
  function ubicar(i: number, px: number, py: number) {
    const izquierda = Math.min(ancho - 150, Math.max(4, px + 10))
    const arriba = Math.max(4, py - 78)
    ficha.current?.setAttribute('transform', `translate(${izquierda} ${arriba})`)
    seleccionar(i)
    mostrar(true)
  }
  function seguir(i: number, el: SVGRectElement, px: number, py: number) {
    const matriz = el.getScreenCTM()
    if (!matriz) return
    const punto = new DOMPoint(px, py).matrixTransform(matriz.inverse())
    ubicar(i, punto.x, punto.y)
  }
  return <g onPointerLeave={() => mostrar(false)} onPointerCancel={() => mostrar(false)}
    onBlur={() => mostrar(false)} onKeyDown={e => { if (e.key === 'Escape') mostrar(false) }}>
    {anuario.map((fila, i) => <rect key={fila.anio} className="banda-anual"
      x={x(i) - paso / 2} y="40" width={paso}
      height="166" fill="transparent" tabIndex={0} role="group"
      aria-label={fila.anio + ', ' + fila.personas + ' personas, ' + fila.titulos + ' títulos'}
      onPointerMove={e => seguir(i, e.currentTarget, e.clientX, e.clientY)}
      onPointerDown={e => seguir(i, e.currentTarget, e.clientX, e.clientY)}
      onFocus={e => { if (e.currentTarget.matches(':focus-visible')) ubicar(i, x(i), y(fila.titulos)) }} />)}
    <g className="detalle-anual" aria-hidden={!visible} pointerEvents="none">
      <line x1={x(activo)} x2={x(activo)} y1="40" y2={y(0)} stroke="#8e806c" strokeDasharray="3 3"/>
      {medidas.map(m => <circle key={m} className={m} cx={x(activo)} cy={y(d[m])} r="4"
        fill="currentColor" stroke="#fffaf0" strokeWidth="1.5"/>)}
      <g ref={ficha}><g className="ficha-anual">
        <rect width="146" height="69" rx="4" fill="#fffaf0" stroke="#b99b64"/>
        <text x="9" y="15" fontWeight="bold">Cohorte {d.anio}</text>
        <text x="9" y="31">Personas graduadas</text><text x="137" y="31" textAnchor="end">{formato.format(d.personas)}</text>
        <text x="9" y="47">Títulos otorgados</text><text x="137" y="47" textAnchor="end">{formato.format(d.titulos)}</text>
        <text x="9" y="62">Títulos por persona</text><text x="137" y="62" textAnchor="end">{d.personas ? (d.titulos / d.personas).toLocaleString('es-CR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '—'}</text>
      </g></g>
    </g>
  </g>
}
function GraficoAnual({ grupos, lineas = false }: { grupos: Grupo[]; lineas?: boolean }) {
  const filas = grupos.filter(g => g.clave !== null).map(g => ({
    anio: Number(g.clave), personas: g.personasGraduadas, titulos: g.titulaciones,
  })).sort((a,b) => a.anio - b.anio)
  if (!filas.length) return <Vacio/>
  const porAnio = new Map(filas.map(fila => [fila.anio, fila]))
  const primero = filas[0].anio
  const anuario = Array.from({length: filas[filas.length - 1].anio - primero + 1}, (_, i) =>
    porAnio.get(primero + i) ?? { anio: primero + i, personas: 0, titulos: 0 })
  const ultimo = anuario.length - 1
  const maximo = Math.max(1, ...anuario.map(d => Math.max(d.titulos, d.personas)))
  const unidad = 10 ** Math.floor(Math.log10(maximo))
  const intervalo = Math.max(1, Math.ceil(maximo / 4 / (unidad / 10)) * unidad / 10)
  const techo = intervalo * 4
  const paso = Math.min(68, Math.max(28, 300 / anuario.length))
  const ancho = Math.max(370, 75 + anuario.length * paso)
  const x = (i: number) => 41 + (i + .5) * paso
  const y = (n: number) => 202 - n / techo * 157
  const puntos = (m: Medida) => anuario.map((d, i) => x(i) + ',' + y(d[m])).join(' ')
  const descripcion = anuario.map(d => lineas ? d.anio + ': ' + d.personas + ' personas y ' + d.titulos + ' títulos' : d.anio + ': ' + d.titulos + ' títulos').join('. ')
  return <div className="marco-anual overflow-x-auto max-w-full" tabIndex={0} role="region" aria-label="Gráfico por año de juramentación"><svg className="grafico-anual block w-full max-h-110" style={{ minWidth: Math.min(ancho, anuario.length * 34) }} viewBox={`0 0 ${ancho} 234`} role={lineas ? 'group' : 'img'} aria-label={descripcion}>
    {[0, intervalo, intervalo * 2, intervalo * 3, techo].map(n => <g key={n}><path className="guia" d={'M39 ' + y(n) + 'H' + (ancho - 10)}/><text x="33" y={y(n) + 4} textAnchor="end">{formato.format(n)}</text></g>)}
    {anuario.map((d, i) => <g key={d.anio} className={lineas ? undefined : 'barra-consultable'}
      tabIndex={lineas ? undefined : 0} aria-label={lineas ? undefined : d.anio + ': ' + d.titulos + ' títulos'}>
      <text x={x(i)} y="224" textAnchor="middle">{d.anio}</text>
      {!lineas && <g><rect className="columna" x={x(i)-12} y={y(d.titulos)} width="24" height={202-y(d.titulos)}/>
        <text className="valor" x={x(i)} y={y(d.titulos)-7} textAnchor="middle">{formato.format(d.titulos)}</text></g>}
    </g>)}
    {lineas && <g className="areas-anuales" aria-hidden="true">
      {(['titulos', 'personas'] as const).map(m => <g key={m} className={m}>
        <defs><linearGradient id={'degradado-' + m} x2="0" y2="1">
          <stop stopColor="currentColor" stopOpacity=".30"/>
          <stop offset="1" stopColor="currentColor" stopOpacity=".015"/>
        </linearGradient></defs>
        <polygon points={puntos(m) + ' ' + x(anuario.length - 1) + ',' + y(0) + ' ' + x(0) + ',' + y(0)} fill={'url(#degradado-' + m + ')'}/>
      </g>)}
    </g>}
    {lineas && medidas.map(m => <g key={m} className={m}>
      <polyline className="trazo" pathLength="1" points={puntos(m)}/>
      {anuario.slice(0,-1).map((d,i) => <circle key={d.anio} cx={x(i)} cy={y(d[m])} r="3" fill="currentColor"/>)}
      <g className="remate"><Emblema medida={m} x={x(ultimo)-11} y={y(anuario[ultimo][m])-12}/></g>
    </g>)}
    {lineas && <ConsultaAnual anuario={anuario} x={x} y={y} ancho={ancho} paso={paso}/>}
  </svg></div>
}

const tintas = ['#977132', '#56756a', '#72677e']
function Reparto({ grupos, medida }: { grupos: Grupo[]; medida: keyof Totales }) {
  const total = grupos.reduce((s, g) => s + g[medida], 0)
  const unidad = medida === 'personasGraduadas' ? 'personas' : 'títulos'
  const categorias = grupos.map((g, i) => ({
    nombre: nombreSexo(g), porcentaje: total ? 100 * g[medida] / total : 0,
    cantidad: g[medida], color: g.clave === 'F' ? '#8b202e' : g.clave === 'M' ? '#263e51' : tintas[i % tintas.length],
  }))
  const [senalado, senalar] = useState<string | null>(null)
  const [seleccionado, seleccionar] = useState<string | null>(null)
  const activo = senalado ?? seleccionado
  const actual = categorias.find(c => c.nombre === activo)
  const alternar = (nombre: string) => seleccionar(anterior => anterior === nombre ? null : nombre)
  const interaccion = (nombre: string) => ({
    onPointerEnter: () => senalar(nombre),
    onPointerLeave: () => senalar(null),
    onClick: () => alternar(nombre),
  })
  if (!total) return <Vacio/>
  function punto(porcentaje: number) {
    const angulo = porcentaje * Math.PI / 50
    return (60 + 45 * Math.sin(angulo)) + ' ' + (60 - 45 * Math.cos(angulo))
  }
  const descripcion = categorias.map(c => `${c.nombre}: ${formato.format(c.cantidad)} ${unidad}, ${porcentaje(c.porcentaje)}.`).join(' ')
  const sectores = categorias.map((c, i) => ({
    ...c,
    inicio: categorias.slice(0, i).reduce((total, anterior) => total + anterior.porcentaje, 0),
  }))
  return <div className="reparto flex items-center justify-evenly gap-4">
    <svg viewBox="0 0 120 120" role="img" aria-label={descripcion}>
      <circle className="pista" cx="60" cy="60" r="45" fill="none" strokeWidth="16"/>
      {sectores.map(c => <path key={c.nombre} className="sector" stroke={c.color}
        d={`M ${punto(c.inicio)} A 45 45 0 0 1 ${punto(c.inicio + c.porcentaje / 2)} A 45 45 0 0 1 ${punto(c.inicio + c.porcentaje)}`}
        pathLength="100" fill="none" strokeWidth="16" strokeDasharray="100 100"
        data-activo={activo ? activo === c.nombre : undefined} {...interaccion(c.nombre)}/>)}
      <g className="centro" data-activo={!!actual}>
        <text className="unidad" x="60" y="47" textAnchor="middle">{actual?.nombre ?? 'Total'}</text>
        <text x="60" y="65" textAnchor="middle">{actual ? porcentaje(actual.porcentaje) : formato.format(total)}</text>
        <text className="unidad" x="60" y="77" textAnchor="middle">{actual ? formato.format(actual.cantidad) + ' ' + unidad : unidad}</text>
      </g>
    </svg>
    <ul>{categorias.map(c => <li key={c.nombre} style={{borderColor: c.color}} data-activo={activo === c.nombre}
      onPointerEnter={() => senalar(c.nombre)} onPointerLeave={() => senalar(null)}>
      <button type="button" aria-pressed={seleccionado === c.nombre} onClick={() => alternar(c.nombre)}
        onFocus={() => senalar(c.nombre)} onBlur={() => senalar(null)}>
        <span>{c.nombre}</span><b>{porcentaje(c.porcentaje)}</b><small>{formato.format(c.cantidad)} {unidad}</small>
      </button>
    </li>)}</ul>
  </div>
}


function porcentaje(valor: number) {
  return valor.toLocaleString('es-CR', { maximumFractionDigits: 1 }) + ' %'
}

function Vacio() {
  return <p className="mensaje-datos" role="status">No hay registros para esta selección.</p>
}

function Resultado<T>({ consulta, vista = null, mensaje, filtroAplicado = null, children }: {
  consulta: Consulta<T>; vista?: string | null; mensaje?: string; filtroAplicado?: string | null; children: (datos: T) => ReactNode
}) {
  const { marco, contenido } = useAlturaEstable(vista === null ? null : 'estadisticas')
  const [ultimo, guardar] = useState<{ datos: T; vista: string | null; version: number; dibujar: (datos: T) => ReactNode }>()
  const datos = consulta.datos
  const aviso = useRef({ filtro: filtroAplicado, pendiente: false })
  useEffect(() => {
    if (aviso.current.filtro !== filtroAplicado) {
      aviso.current = { filtro: filtroAplicado, pendiente: filtroAplicado !== null }
    }
    if (!aviso.current.pendiente || (datos === undefined && !consulta.error)) return
    aviso.current.pendiente = false
    notificar(consulta.error
      ? { id: 'filtros', tipo: 'error', titulo: 'Estadística sin actualizar', mensaje: 'Reintentá la consulta con los filtros seleccionados.' }
      : { id: 'filtros', tipo: 'exito', titulo: 'Filtros aplicados', mensaje: 'La vista estadística refleja la selección actual.' })
  }, [filtroAplicado, datos, consulta.error])
  if (datos !== undefined && (!ultimo || datos !== ultimo.datos || vista !== ultimo.vista)) {
    guardar({ datos, vista, version: (ultimo?.version ?? 0) + 1, dibujar: children })
  }
  const cargando = !mensaje && !consulta.error && datos === undefined
  const resultadoVisible = !mensaje && !consulta.error && (vista !== null || !cargando) ? ultimo : undefined
  let cuerpo: ReactNode
  if (mensaje) cuerpo = <p className="mensaje-datos" role="status">{mensaje}</p>
  else if (consulta.error) cuerpo = <div className="mensaje-datos" role="status">
    <p>No se pudieron cargar las estadísticas.</p><button onClick={consulta.reintentar}>Reintentar</button>
  </div>
  else if (resultadoVisible) cuerpo = <div className="resultado" key={resultadoVisible.version}>
    {Array.isArray(resultadoVisible.datos) && !resultadoVisible.datos.length ? <Vacio/> :
      (resultadoVisible.vista === vista ? children : resultadoVisible.dibujar)(resultadoVisible.datos)}
  </div>
  else cuerpo = <div className="esqueleto" role="status" aria-label="Cargando estadísticas"><i/><i/><i/></div>

  if (vista === null) return cuerpo
  return <div className="resultado-filtrable relative">
    {cargando && resultadoVisible && <span className="estado-estadisticas" role="status">Actualizando estadísticas…</span>}
    <div ref={marco} aria-busy={cargando}><div ref={contenido} className="contenido-estadisticas flow-root">{cuerpo}</div></div>
  </div>
}

type Campo = 'anio' | 'carrera' | 'sexo'
type Catalogos = Record<Campo, Consulta<Grupo[]>>
const etiquetas: Record<Campo, string> = { anio: 'Año', carrera: 'Carrera', sexo: 'Género registrado' }
const sinFiltros = { anio: '', carrera: '', sexo: '' }
const todas: Record<Campo, string> = { anio: 'Todos los años', carrera: 'Todas las carreras', sexo: 'Todos los géneros' }

function Filtro({ id, campo, opciones, valor, deshabilitado, cambiar }: {
  id: string; campo: Campo; opciones: Grupo[]; valor: string; deshabilitado: boolean; cambiar: (valor: string) => void
}) {
  const items = [{ clave: '', nombre: todas[campo] },
    ...opciones.map(g => ({ clave: g.clave!, nombre: campo === 'sexo' ? nombreSexo(g) : g.etiqueta }))]
  return <Desplegable id={id} etiqueta={etiquetas[campo]} opciones={items} valor={valor}
    placeholder={todas[campo]} disabled={deshabilitado} cambiar={cambiar} />
}

function Leyenda() {
  return <div className="claves"><p className="clave"><Emblema medida="personas"/> Personas graduadas</p>
    <p className="clave"><Emblema medida="titulos"/> Títulos otorgados</p></div>
}

function Desglose({ grupos, ambasMedidas = false }: { grupos: Grupo[]; ambasMedidas?: boolean }) {
  const maximo = Math.max(1, ...grupos.map(g => g.titulaciones))
  return <ul className="ranking">{grupos.map(g => <li key={g.clave ?? 'sin-clave'}>
    <span className="nombre-grupo">{g.etiqueta}</span>
    {ambasMedidas && <><strong className="personas"><Emblema medida="personas"/>{formato.format(g.personasGraduadas)}
      <span className="total-accesible"> personas graduadas</span></strong>
      <div className="riel personas"><i style={{ width: porcentajeCSS(g.personasGraduadas, maximo) }}/></div></>}
    <strong className="titulos">{ambasMedidas && <Emblema medida="titulos"/>}{formato.format(g.titulaciones)}
      <span className="total-accesible"> títulos</span></strong>
    <div className="riel"><i style={{ width: porcentajeCSS(g.titulaciones, maximo) }}/></div>
  </li>)}</ul>
}

function porcentajeCSS(cantidad: number, maximo: number) {
  return (100 * cantidad / maximo) + '%'
}

function SeccionFiltrable<T>({ titulo, descripcion, id, ruta, campos, catalogos, inicial, children }: {
  titulo: string; descripcion: ReactNode; id: string; ruta: string; campos: Campo[]
  catalogos: Catalogos; inicial?: Consulta<T>; children: (datos: T) => ReactNode
}) {
  const [filtros, cambiar] = useState(sinFiltros)
  const params = new URLSearchParams()
  if (filtros.anio) {
    params.set('anioDesde', filtros.anio)
    params.set('anioHasta', filtros.anio)
  }
  if (filtros.carrera) params.set('idCarrera', filtros.carrera)
  if (filtros.sexo) params.set('sexo', filtros.sexo)
  const query = params.toString()
  const base = !query ? inicial : undefined
  const consulta = useConsulta<T>(base ? null : ruta + (query ? '?' + query : ''))
  return <Lamina titulo={titulo} leyenda={descripcion}>
    <div className="consulta-seccion">
      <div className="filtros flex flex-wrap items-end" role="group" aria-label={'Filtros de ' + titulo}>
        {campos.map(campo => {
          const catalogo = catalogos[campo]
          const opciones = (catalogo.datos ?? []).filter(g => g.clave !== null)
          if (campo === 'carrera') opciones.sort((a,b) => a.etiqueta.localeCompare(b.etiqueta, 'es'))
          if (campo === 'anio') opciones.reverse()
          return <div className="campo-filtro grid min-w-0 gap-1.5" key={campo}><label htmlFor={id + '-' + campo}>{etiquetas[campo]}</label>
            <Filtro id={id + '-' + campo} campo={campo} opciones={opciones} valor={filtros[campo]}
              deshabilitado={!catalogo.datos} cambiar={valor => cambiar({ ...filtros, [campo]: valor })}/>
            {catalogo.error && <button type="button" onClick={catalogo.reintentar}>Recargar opciones</button>}
          </div>
        })}
        <button type="button" className="limpiar-filtros" disabled={!query} onClick={() => cambiar(sinFiltros)}>Limpiar filtros</button>
      </div>
      <Resultado consulta={base ?? consulta} vista={ruta} filtroAplicado={ruta + '?' + query}>{children}</Resultado>
    </div>
  </Lamina>
}

function SeccionGenero({ catalogos }: { catalogos: Catalogos }) {
  const [medida, cambiar] = useState<keyof Totales>('personasGraduadas')
  return <SeccionFiltrable titulo="Distribución por género" id="sexo" ruta="distribucion/sexo" inicial={catalogos.sexo} campos={['anio','carrera']} catalogos={catalogos}
    descripcion={<p className="nota">Muestra qué proporción de personas o títulos corresponde a cada categoría de sexo registrado.</p>}>
    {grupos => <><fieldset className="selector-medida"><legend className="total-accesible">Medida por género</legend>
    {(['personasGraduadas', 'titulaciones'] as const).map(m => <label key={m}>
      <input type="radio" name="medida-genero" checked={medida === m} onChange={() => cambiar(m)}/>
      {m === 'personasGraduadas' ? 'Personas graduadas' : 'Títulos otorgados'}
    </label>)}</fieldset><Reparto key={medida} grupos={grupos} medida={medida}/></>}
  </SeccionFiltrable>
}

interface Celda extends Totales {
  claveFila: string
  etiquetaFila: string
  claveColumna: string | null
  etiquetaColumna: string
}
interface Comparacion {
  inicioActual: string
  inicioAnterior: string
  corteActual: string
  corteAnterior: string
  actual: Totales
  anterior: Totales
  cambioPersonas: { diferencia: number; porcentaje: number | null }
  cambioTitulaciones: { diferencia: number; porcentaje: number | null }
}

function Matriz({ celdas, porGenero }: { celdas: Celda[]; porGenero: boolean }) {
  const columnas = new Map<string | null, string>()
  const filas = new Map<string, { nombre: string; valores: Map<string | null, number> }>()
  for (const celda of celdas) {
    const etiqueta = porGenero
      ? nombreSexo({ clave: celda.claveColumna, etiqueta: celda.etiquetaColumna })
      : celda.etiquetaColumna
    columnas.set(celda.claveColumna, etiqueta)
    const fila = filas.get(celda.claveFila) ?? { nombre: celda.etiquetaFila, valores: new Map() }
    fila.valores.set(celda.claveColumna, celda.titulaciones)
    filas.set(celda.claveFila, fila)
  }
  return <div className="tabla-anual" tabIndex={0} role="region" aria-label="Tabla de cruce de titulaciones">
    <table><caption className="total-accesible">Titulaciones vigentes por grupo</caption>
      <thead><tr><th scope="col">Grupo</th>{Array.from(columnas, ([clave, etiqueta]) =>
        <th scope="col" key={clave ?? 'sin-clave'}>{etiqueta}</th>)}</tr></thead>
      <tbody>{Array.from(filas, ([clave, fila]) => <tr key={clave}>
        <th scope="row">{fila.nombre}</th>{Array.from(columnas.keys(), columna =>
          <td key={columna ?? 'sin-clave'}>{formato.format(fila.valores.get(columna) ?? 0)}</td>)}</tr>)}</tbody>
    </table>
  </div>
}

function ComparacionInteranual() {
  const hoy = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Costa_Rica' }).format(new Date())
  const [inicio, cambiarInicio] = useState(hoy.slice(0, 4) + '-01-01')
  const [corte, cambiarCorte] = useState(hoy)
  const periodoValido = inicio >= '0002-01-01' && corte <= hoy && inicio <= corte &&
    inicio.slice(0, 4) === corte.slice(0, 4)
  const consulta = useConsulta<Comparacion>(periodoValido
    ? 'comparacion-anual?' + new URLSearchParams({ fechaInicio: inicio, fechaCorte: corte }) : null)
  const fecha = new Intl.DateTimeFormat('es-CR', { dateStyle: 'medium', timeZone: 'UTC' })
  const signo = new Intl.NumberFormat('es-CR', { signDisplay: 'exceptZero' })
  return <Lamina titulo="Comparación interanual" leyenda={<p className="nota">Elige un intervalo dentro de un mismo año. La tabla compara las personas y los títulos de ese período con las mismas fechas del año anterior. Se incluyen ambos días.</p>}>
    <div className="consulta-seccion">
      <div className="filtros flex flex-wrap items-end">
        <div className="campo-filtro campo-fecha grid min-w-0 gap-1.5">
          <label htmlFor="fecha-inicio">Fecha de inicio</label>
          <input id="fecha-inicio" type="date" min="0002-01-01" max={hoy} value={inicio}
            onChange={e => cambiarInicio(e.target.value)}/>
        </div>
        <div className="campo-filtro campo-fecha grid min-w-0 gap-1.5">
        <label htmlFor="fecha-corte">Fecha final</label>
        <input id="fecha-corte" type="date" min="0002-01-01" max={hoy} value={corte}
          onChange={e => {
            const nuevaFecha = e.target.value
            if (nuevaFecha && inicio === corte.slice(0, 4) + '-01-01') {
              cambiarInicio(nuevaFecha.slice(0, 4) + '-01-01')
            }
            cambiarCorte(nuevaFecha)
          }}/>
      </div></div>
      <Resultado consulta={consulta} vista="comparacion-anual"
        filtroAplicado={periodoValido && (!consulta.datos || consulta.datos.inicioActual && consulta.datos.inicioAnterior)
          ? inicio + '/' + corte : null}
        mensaje={periodoValido ? undefined : 'Elige dos fechas del mismo año, con el inicio igual o anterior al final.'}>{datos =>
        !datos.inicioActual || !datos.inicioAnterior ? <p className="mensaje-datos" role="status">
          La API no devolvió las fechas iniciales de la comparación.
        </p> :
        <div className="tabla-anual" tabIndex={0} role="region" aria-label="Tabla de comparación interanual">
          <table><thead><tr><th scope="col">Medida</th>
            <th scope="col">{fecha.format(new Date(datos.inicioAnterior))} al {fecha.format(new Date(datos.corteAnterior))}</th>
            <th scope="col">{fecha.format(new Date(datos.inicioActual))} al {fecha.format(new Date(datos.corteActual))}</th>
            <th scope="col">Variación</th></tr></thead>
            <tbody>{([
              ['personasGraduadas', 'Personas graduadas', datos.cambioPersonas],
              ['titulaciones', 'Títulos otorgados', datos.cambioTitulaciones],
            ] as const).map(([campo, etiqueta, cambio]) => <tr key={campo}>
              <th scope="row">{etiqueta}</th><td>{formato.format(datos.anterior[campo])}</td>
              <td>{formato.format(datos.actual[campo])}</td>
              <td>{signo.format(cambio.diferencia)}{cambio.porcentaje !== null
                ? ' (' + signo.format(cambio.porcentaje) + ' %)' : ' · Sin base porcentual'}</td>
            </tr>)}</tbody>
          </table>
        </div>}</Resultado>
    </div>
  </Lamina>
}

const desgloses = {
  carrera: 'Carrera',
  titulo: 'Título',
  pais: 'País registrado',
} as const
const cruces = {
  'anio-grado': 'Año y grado',
  'campus-sexo': 'Sede y género',
  'carrera-campus': 'Carrera y sede',
} as const

function EstadisticasComplementarias({ catalogos }: { catalogos: Catalogos }) {
  const [desglose, elegirDesglose] = useState<keyof typeof desgloses>('carrera')
  const [cruce, elegirCruce] = useState<keyof typeof cruces>('anio-grado')
  return <>
    <SeccionFiltrable<Grupo[]> titulo="Graduados y títulos por carrera, título o país" id="ranking"
      ruta={'distribucion/' + desglose} campos={['anio','sexo']} catalogos={catalogos}
      inicial={desglose === 'carrera' ? catalogos.carrera : undefined}
      descripcion={<><Leyenda/><p className="nota">Compara las personas distintas y los títulos vigentes de cada grupo según la categoría seleccionada.</p><fieldset className="selector-medida">
        <legend className="total-accesible">Agrupar por</legend>
        {(Object.keys(desgloses) as (keyof typeof desgloses)[]).map(d => <label key={d}>
          <input type="radio" name="tipo-desglose" checked={desglose === d} onChange={() => elegirDesglose(d)}/>
          {desgloses[d]}
        </label>)}
      </fieldset></>}>
      {grupos => <div className="tabla-anual ranking-extenso" tabIndex={0} role="region" aria-label={'Desglose por ' + desgloses[desglose]}>
        <Desglose grupos={grupos} ambasMedidas/>
      </div>}
    </SeccionFiltrable>
    <SeccionFiltrable<Celda[]> titulo="Cruces de titulaciones" id="cruces"
      ruta={'cruces/' + cruce} campos={['anio','carrera','sexo']} catalogos={catalogos}
      descripcion={<><p className="nota">Cada celda cuenta títulos vigentes en la combinación de su fila y columna.</p>
        <fieldset className="selector-medida"><legend className="total-accesible">Cruce</legend>
          {(Object.keys(cruces) as (keyof typeof cruces)[]).map(c => <label key={c}>
            <input type="radio" name="tipo-cruce" checked={cruce === c} onChange={() => elegirCruce(c)}/>
            {cruces[c]}
          </label>)}
        </fieldset></>}>
      {celdas => <Matriz celdas={celdas} porGenero={cruce === 'campus-sexo'}/>}
    </SeccionFiltrable>
    <ComparacionInteranual/>
    <SeccionFiltrable<{ titulacionesPorPersona: number; personasGraduadas: number }[]>
      titulo="Titulaciones por persona" id="titulaciones-persona" ruta="personas-por-titulaciones"
      campos={['anio','carrera','sexo']} catalogos={catalogos}
      descripcion={<p className="nota">Cuántas personas obtuvieron uno, dos o más títulos con los filtros seleccionados.</p>}>
      {grupos => {
        const maximo = Math.max(1, ...grupos.map(g => g.personasGraduadas))
        return <ul className="ranking">{grupos.map(g => <li key={g.titulacionesPorPersona}>
          <span>{formato.format(g.titulacionesPorPersona)} {g.titulacionesPorPersona === 1 ? 'título' : 'títulos'}</span>
          <strong className="personas">{formato.format(g.personasGraduadas)} personas</strong>
          <div className="riel personas"><i style={{ width: porcentajeCSS(g.personasGraduadas, maximo) }}/></div>
        </li>)}</ul>
      }}
    </SeccionFiltrable>
  </>
}

export default function Estadisticas() {
  const resumen = useConsulta<Totales>('resumen')
  const anio = useConsulta<Grupo[]>('distribucion/anio')
  const sexo = useConsulta<Grupo[]>('distribucion/sexo')
  const carrera = useConsulta<Grupo[]>('distribucion/carrera')
  const grado = useConsulta<Grupo[]>('distribucion/grado')
  const catalogos = { anio, sexo, carrera }
  return <section className="anuario" aria-labelledby="titulo-anuario">
    <div className="anuario-interior"><div className="anuario-cabecera flex items-baseline justify-between gap-3 flex-wrap">
      <h2 id="titulo-anuario">Anuario <em>de graduación</em></h2><p>Sede Regional Chorotega · Histórico de titulaciones vigentes</p>
    </div><Resultado consulta={resumen}>{total => <Resumen {...total}/>}</Resultado></div>
    <div className="laminas">
      <Lamina titulo="Títulos por año" leyenda={<p className="nota">Cada barra cuenta los títulos vigentes según su año de juramentación.</p>}>
        <Resultado consulta={anio}>{grupos => <GraficoAnual grupos={grupos}/>}</Resultado>
      </Lamina>
      <SeccionFiltrable<Grupo[]> titulo="Graduación por sede" id="campus" ruta="distribucion/campus" campos={['anio','carrera','sexo']} catalogos={catalogos}
        descripcion={<><Leyenda/><p className="nota">Las dos barras comparan personas y títulos en cada sede registrada. Una misma persona puede aparecer en más de una sede.</p></>}>
        {grupos => <Desglose grupos={grupos} ambasMedidas/>}
      </SeccionFiltrable>
      <SeccionGenero catalogos={catalogos}/>
      <SeccionFiltrable titulo="Evolución de personas y títulos" id="anio" ruta="distribucion/anio" inicial={anio} campos={['carrera','sexo']} catalogos={catalogos}
        descripcion={<><Leyenda/><p className="nota">Las líneas comparan las personas distintas y los títulos otorgados en cada año de juramentación.</p></>}>{grupos => <GraficoAnual grupos={grupos} lineas/>}
      </SeccionFiltrable>
      <Lamina titulo="Títulos por grado" leyenda={<p className="nota">Agrupa los títulos vigentes por grado académico, como Diplomado, Bachillerato o Licenciatura.</p>}>
        <Resultado consulta={grado}>{grupos => <Desglose grupos={grupos}/>}</Resultado>
      </Lamina>
      <EstadisticasComplementarias catalogos={catalogos}/>
    </div>
  </section>
}
