import { useEffect, useState } from 'react'

export interface Totales {
  personasGraduadas: number
  titulaciones: number
}
export interface Grupo extends Totales {
  clave: string | null
  etiqueta: string
}

export function useConsulta<T>(ruta: string | null) {
  const [intento, setIntento] = useState(0)
  const [respuesta, setRespuesta] = useState<{ ruta: string; intento: number; datos?: T; error?: boolean }>()
  useEffect(() => {
    const destino = ruta
    if (destino === null) return
    const control = new AbortController()
    async function cargar(ruta: string) {
      try {
        const base = (import.meta.env.VITE_ESTADISTICAS_API || '/api/estadisticas').replace(/\/$/, '')
        const res = await fetch(base + '/' + ruta, { signal: control.signal, headers: { Accept: 'application/json' } })
        if (!res.ok) throw new Error(String(res.status))
        const datos: T = await res.json()
        if (!control.signal.aborted) setRespuesta({ ruta, intento, datos })
      } catch {
        if (!control.signal.aborted) setRespuesta({ ruta, intento, error: true })
      }
    }
    // StrictMode desmonta el primer efecto de prueba antes de iniciar la consulta.
    queueMicrotask(() => {
      if (!control.signal.aborted) void cargar(destino)
    })
    return () => control.abort()
  }, [ruta, intento])
  const actual = respuesta?.ruta === ruta && respuesta.intento === intento ? respuesta : undefined
  return { datos: actual?.datos, error: actual?.error, reintentar: () => setIntento(i => i + 1) }
}

export type Consulta<T> = ReturnType<typeof useConsulta<T>>

export function nombreSexo(g: Pick<Grupo, 'clave' | 'etiqueta'>) {
  if (g.clave === 'F') return 'Femenino'
  if (g.clave === 'M') return 'Masculino'
  return g.etiqueta
}
