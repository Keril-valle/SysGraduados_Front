export interface SesionAdmin {
  idUsuario: number
  usuario: string
  rol: string
}

interface ProblemaApi {
  title?: string
  detail?: string
  error?: string
  codigo?: string
  campo?: string
  idPersona?: number
  errors?: Record<string, string[]>
}

export class ErrorAdmin extends Error {
  status: number
  problema: ProblemaApi

  constructor(status: number, problema: ProblemaApi) {
    super('No se pudo completar la solicitud administrativa.')
    this.status = status
    this.problema = problema
  }
}

export async function solicitarAdmin<T>(ruta: string, opciones?: RequestInit): Promise<T> {
  const respuesta = await fetch(ruta, { cache: 'no-store', ...opciones })
  if (!respuesta.ok) {
    const problema = await respuesta.json().catch(() => ({})) as ProblemaApi
    throw new ErrorAdmin(respuesta.status, problema ?? {})
  }
  if (respuesta.status === 204) return undefined as T
  return await respuesta.json() as T
}

export async function obtenerCsrf(signal?: AbortSignal): Promise<string> {
  const { token } = await solicitarAdmin<{ token?: string }>('/api/auth/csrf', { signal })
  if (!token) throw new Error('Falta la prueba antifalsificación.')
  return token
}

export async function enviarAdmin<T>(ruta: string, cuerpo?: object, signal?: AbortSignal): Promise<T> {
  const token = await obtenerCsrf(signal)
  return solicitarAdmin<T>(ruta, {
    method: 'POST',
    signal,
    headers: cuerpo ? { 'X-CSRF-TOKEN': token, 'Content-Type': 'application/json' } : { 'X-CSRF-TOKEN': token },
    body: cuerpo ? JSON.stringify(cuerpo) : undefined,
  })
}
