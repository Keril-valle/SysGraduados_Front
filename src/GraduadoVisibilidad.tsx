interface GraduadoVisibilidadProps {
  visible: boolean
  alternar: () => void
}

export default function GraduadoVisibilidad({ visible, alternar }: GraduadoVisibilidadProps) {
  return <button className="graduado-visibilidad absolute grid place-items-center w-13.5 min-h-11" type="button" onClick={alternar}
    aria-label={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'} aria-controls="contrasena-login"
    aria-pressed={visible} data-visible={visible}>
    <svg viewBox="0 0 62 54" aria-hidden="true" focusable="false">
      <path fill="#792735" d="M13 53c.6-8.1 6.6-13 18-13s17.4 4.9 18 13z"/>
      <path fill="#e5b361" d="m25 41 6 7 6-7-2 12h-8z"/>
      <g className="rostro-visibilidad">
        <path fill="#ebbf8c" stroke="#602732" strokeWidth="1.5"
          d="M18 22c0-8 5.8-13 13-13s13 5 13 13v10c0 8-5.8 13-13 13s-13-5-13-13z"/>
        <path fill="#642b32" d="M18 24v-3c0-8 5.5-13 13-13s13 5 13 13v3c-5-.1-8.7-2.9-11.4-6.2-3 3.5-8.1 5.7-14.6 6.2Z"/>
        <circle cx="26" cy="28" r="1.65" fill="#42222a"/>
        <circle cx="36" cy="28" r="1.65" fill="#42222a"/>
        <path d="M28 36q3 2.5 6 0" fill="none" stroke="#713942" strokeLinecap="round" strokeWidth="1.4"/>
      </g>
      <path d="M20 49 9 42" fill="none" stroke="#792735" strokeWidth="7" strokeLinecap="round"/>
      <g className="antebrazo-visibilidad" fill="none" strokeLinecap="round">
        <path d="m9 42 4-25" stroke="#792735" strokeWidth="7"/>
        <path d="m12.3 22 1-5" stroke="#fff1da" strokeWidth="5"/>
      </g>
      <g className="birrete-visibilidad">
        <path fill="#6e2334" stroke="#4e1826" strokeLinejoin="round" strokeWidth="1.3"
          d="M17 13h28v9c-6.9 4.7-21 4.7-28 0z"/>
        <path fill="#8a3041" stroke="#4e1826" strokeLinejoin="round" strokeWidth="1.3"
          d="m6 12 25-9 25 9-25 9z"/>
        <path d="m31 12 20 2.5v12" fill="none" stroke="#f2c77a" strokeWidth="1.7" strokeLinecap="round"/>
        <path d="M49 31l2-6 2 6z" fill="#d49d49"/>
        <path fill="#ebbf8c" stroke="#713942" strokeWidth="1.15" strokeLinejoin="round"
          d="m10 18 .4-4.7c.1-1.4 1.1-2.3 2.4-2.1l4 .8a1.2 1.2 0 0 1-.3 2.4l-1.1-.1c.5 2-.6 3.4-2.2 4.2z"/>
        <path d="m12.8 14 .3-1.5" fill="none" stroke="#b07859" strokeWidth=".9" strokeLinecap="round"/>
      </g>
    </svg>
  </button>
}
