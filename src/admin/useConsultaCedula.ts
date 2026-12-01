import { useEffect, useState } from 'react'
import { enviarAdmin, ErrorAdmin } from './apiAdmin'

interface DatosCedula {
  nombre: string
  primerApellido: string
  segundoApellido: string
}

type Estado = 'inactiva' | 'buscando' | 'encontrada' | 'no-encontrada' | 'error'

export function normalizarCedula(valor: string) {
  return /^[0-9 -]*$/.test(valor) ? valor.replace(/[ -]/g, '') : ''
}

export function useConsultaCedula(cedula: string, completar: (cedula: string, datos: DatosCedula) => void, alExpirar: () => void) {
  const [consulta, registrar] = useState<{ cedula: string; estado: Estado }>({ cedula: '', estado: 'inactiva' })
  const [intento, repetir] = useState(0)

  useEffect(() => {
    if (cedula.length !== 9) return
    const control = new AbortController()

    async function consultar() {
      registrar({ cedula, estado: 'buscando' })
      try {
        const datos = await enviarAdmin<DatosCedula>('/api/admin/personas/consultar-cedula', { cedula }, control.signal)
        if (control.signal.aborted) return
        completar(cedula, datos)
        registrar({ cedula, estado: 'encontrada' })
      } catch (fallo) {
        if (control.signal.aborted) return
        if (fallo instanceof ErrorAdmin && fallo.status === 401) {
          alExpirar()
          return
        }
        registrar({ cedula, estado: fallo instanceof ErrorAdmin && fallo.status === 404 ? 'no-encontrada' : 'error' })
      }
    }

    const temporizador = window.setTimeout(() => { void consultar() }, 320)
    return () => {
      window.clearTimeout(temporizador)
      control.abort()
    }
  }, [cedula, completar, alExpirar, intento])

  return {
    estado: consulta.cedula === cedula ? consulta.estado : 'inactiva',
    reintentar: () => repetir(valor => valor + 1),
  }
}
