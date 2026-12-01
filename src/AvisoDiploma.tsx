
export type TipoAviso = 'exito' | 'error' | 'rechazo' | 'aviso'

const estados = {
  exito: { etiqueta: 'Listo', simbolo: 'm4.5 8.5 2.5 2.6 4.7-5.2' },
  error: { etiqueta: 'Error', simbolo: 'm5 5 6 6m0-6-6 6' },
  rechazo: { etiqueta: 'Rechazado', simbolo: 'M4.5 8h7' },
  aviso: { etiqueta: 'Atención', simbolo: 'M8 4.5v4m0 2.75v.25' },
} satisfies Record<TipoAviso, { etiqueta: string; simbolo: string }>

export default function AvisoDiploma({ tipo, titulo, mensaje, cerrar }: {
  tipo: TipoAviso
  titulo: string
  mensaje: string
  cerrar: () => void
}) {
  const estado = estados[tipo]
  return <div className="aviso-diploma relative w-full text-center" data-tipo={tipo}>
    <button className="aviso-diploma-borla absolute z-1 cursor-pointer" type="button"
      onClick={cerrar} aria-label="Cerrar aviso">
      <svg className="pointer-events-none block size-full" viewBox="0 0 36 78" aria-hidden="true">
        <path d="M18 10c-7 3-8 8 0 13" fill="none" stroke="#b5883e" strokeWidth="2.3" strokeLinecap="round"/>
        <g className="aviso-diploma-hebras">
          <path d="M18 13v18" stroke="#c99a42" strokeWidth="2.3" strokeLinecap="round"/>
          <path d="M15 32 11 68m7-36v39m3-39 4 36" stroke="#8d202f" strokeWidth="2" strokeLinecap="round"/>
          <path d="m16.5 32-2 38m5-38 2 38" stroke="#b5883e" strokeWidth="1.5" strokeLinecap="round"/>
          <rect x="13.5" y="28" width="9" height="5" rx="2" fill="#e4c16b" stroke="#926220"/>
        </g>
        <circle cx="18" cy="10" r="4.5" fill="#e4c16b" stroke="#926220"/>
        <circle cx="18" cy="10" r="1.7" fill="#8d202f"/>
      </svg>
    </button>
    <div className="aviso-diploma-cuerpo wrap-anywhere">
      <p className="aviso-diploma-titulo">{titulo}</p>
      <p className="aviso-diploma-mensaje">{mensaje}</p>
      <div className="aviso-diploma-firma inline-flex items-center gap-2">
        <span className="aviso-diploma-sello inline-grid size-5 shrink-0 place-items-center" aria-hidden="true">
          <svg viewBox="0 0 16 16" width="13" height="13">
            <path d={estado.simbolo} pathLength="1"/>
          </svg>
        </span>
        <span className="aviso-diploma-estado uppercase">{estado.etiqueta}</span>
      </div>
    </div>
  </div>
}
