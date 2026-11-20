// Estado compartido de la pantalla (un solo objeto, lo leen todas las vistas).
import { PASOS } from './pasos.mjs'

export const IDS = PASOS.map((p) => p.id)
export const ORDEN = ['nuevo', 'calificado', 'agendado', 'venta']
export const ETIQUETA = { nuevo: 'Nuevo', calificado: 'Calificado', agendado: 'Agendado', venta: 'Venta', descartado: 'Descartado' }
export const S = {
  estado: null, progreso: { pasoActual: IDS[0], completados: [], checks: {} }, sigProg: '', idx: 0,
  ejemplo: false, dias: 30, panel: null, pestana: 'hoy', leads: null, aviso: null, editando: null, ocupado: false, confirmandoVivo: false, msgSubida: null, vivos: [],
}
export const firma = (x) => JSON.stringify(x)
export const progresoLimpio = (p) => ({ pasoActual: p.pasoActual, completados: p.completados, checks: p.checks, ...(p.embudo ? { embudo: p.embudo } : {}), ...(p.cpl_max ? { cpl_max: p.cpl_max } : {}) })

export function aplicarEstado(j) {
  S.estado = j
  S.progreso = progresoLimpio(j.progreso)
}


// Los datos de ejemplo se piden con ?ejemplo=1. refrescar() lo registra app.mjs.
export const hooks = { refrescar: () => {}, recargar: async () => {}, irPestana: () => {}, vista: () => {}, guardarProgreso: async () => {}, paso: () => {}, irAlPaso: () => {} }
export const q = (extra = '') => { const p = new URLSearchParams(extra); if (S.ejemplo) p.set('ejemplo', '1'); const t = p.toString(); return t ? `?${t}` : '' }
