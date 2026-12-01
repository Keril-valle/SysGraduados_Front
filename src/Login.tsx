import { useEffect, useState, type FormEvent } from 'react'
import GraduadoVisibilidad from './GraduadoVisibilidad'
import { obtenerCsrf } from './admin/apiAdmin'
import './Login.css'

export default function Login() {
  const [visible, mostrar] = useState(false)
  const [enviando, enviar] = useState(false)
  const [error, informar] = useState('')

  useEffect(() => {
    const titulo = document.title
    const control = new AbortController()
    document.title = 'Iniciar sesión | UNA Chorotega'
    void fetch('/api/auth/sesion', { signal: control.signal, cache: 'no-store' })
      .then(respuesta => {
        if (respuesta.ok && !control.signal.aborted) window.location.replace('/admin')
      })
      .catch(() => {})
    return () => {
      control.abort()
      document.title = titulo
    }
  }, [])

  async function ingresar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    if (enviando) return
    const formulario = evento.currentTarget
    const datos = new FormData(formulario)
    enviar(true)
    informar('')
    try {
      const token = await obtenerCsrf()

      const respuesta = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-CSRF-TOKEN': token },
        body: JSON.stringify({ usuario: datos.get('correo'), contrasena: datos.get('contrasena') }),
      })
      const yaAutenticado = respuesta.status === 409 && (await fetch('/api/auth/sesion')).ok
      if (respuesta.ok || yaAutenticado) {
        formulario.reset()
        window.location.replace('/admin')
      } else if (respuesta.status === 401) {
        informar('Revisá el correo y la contraseña.')
      } else if (respuesta.status === 429) {
        informar('Hubo demasiados intentos. Esperá unos minutos antes de volver a ingresar.')
      } else {
        throw new Error()
      }
    } catch {
      informar('No pudimos iniciar sesión. Intentá de nuevo.')
    } finally {
      enviar(false)
    }
  }

  return <main className="pagina-login" aria-labelledby="titulo-login">
    <div className="fondo-login" aria-hidden="true">
      <img className="fondo-login__foto" src="/portada/graduacion-una-dainer-fonseca.jpg"
        alt="" fetchPriority="high" decoding="async" />
      <span className="anillo-login anillo-login--1" />
      <span className="anillo-login anillo-login--2" />
      <span className="anillo-login anillo-login--3" />
      <span className="anillo-login anillo-login--4" />
    </div>

    <section className="tarjeta-login">
      <div className="foto-login" aria-hidden="true">
        <img src="/portada/graduacion-chorotega-ceremonia.jpg" alt="" decoding="async" />
        <span>UNA Chorotega</span>
      </div>
      <div className="contenido-login">
        <h1 id="titulo-login">Iniciar sesión</h1>
        <p className="entrada-login">Acceso para el equipo administrativo del anuario de graduación.</p>
        <form className="formulario-login" onSubmit={ingresar} aria-busy={enviando}>
          <div className="campo-login">
            <label htmlFor="correo-login">Correo electrónico</label>
            <input id="correo-login" name="correo" type="email" autoComplete="username"
              spellCheck={false} placeholder="nombre@ejemplo.ac.cr" maxLength={128} required />
          </div>
          <div className="campo-login">
            <label htmlFor="contrasena-login">Contraseña</label>
            <div className="campo-contrasena">
              <input id="contrasena-login" name="contrasena" type={visible ? 'text' : 'password'}
                autoComplete="current-password" maxLength={256} required />
              <GraduadoVisibilidad visible={visible} alternar={() => mostrar(valor => !valor)} />
            </div>
          </div>
          {error && <p className="error-login" role="alert">{error}</p>}
          <button className="control-vino enviar-login" type="submit" disabled={enviando}>
            {enviando ? 'Ingresando…' : 'Ingresar'}
          </button>
        </form>
      </div>
    </section>
  </main>
}
