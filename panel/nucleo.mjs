// Lo que comparten el panel (HTTP) y el conector MCP: progreso del curso, estado, lectura del panel, leads y llamadas.
// Nada de aquí imprime ni devuelve llaves: del .env solo se informa «configurado» o «falta».
import { readFileSync, writeFileSync, existsSync, mkdirSync, renameSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import * as crm from '../scripts/crm-lib.mjs'
import { PASOS } from './pasos.mjs'
import { calcularPanel, parseFecha, diaLocal } from './analisis.mjs'
import { ErrorHttp, mal, sinLlaves, errorDeRed, leerLeadsDe, leerLlamadas, ahoraDe, obtenerMeta } from './datos.mjs'

const RAIZ = crm.RAIZ
// Módulos que el navegador pide al panel (el servidor los sirve y la demo estática los copia).
export const MODULOS_CLIENTE = ['pasos', 'util', 'estado', 'widgets', 'bloques', 'vistas', 'config', 'clases', 'app']
const ARCH_PROGRESO = resolve(RAIZ, 'datos/progreso.json')

// ---------- Progreso (datos/progreso.json) ----------
export const IDS = PASOS.map((p) => p.id)
// Casillas por paso: el índice de cada casilla cuenta todas las checklist del paso en orden.
const CASILLAS = Object.fromEntries(PASOS.map((p) => [p.id, p.bloques.filter((b) => b.tipo === 'checklist').reduce((s, b) => s + b.items.length, 0)]))
export const EMBUDOS = (PASOS.find((p) => p.id === 'embudo')?.bloques.find((b) => b.tipo === 'embudos')?.items || []).map((i) => i.id)
const CASILLA_EVENTO = (PASOS.find((p) => p.id === 'medicion')?.bloques.find((b) => b.tipo === 'checklist')?.items || []).findIndex((t) => /evento de prueba/i.test(t))
const progresoInicial = () => ({ pasoActual: IDS[0], completados: [], checks: {} })

// `previo` es el progreso ya guardado: si el cuerpo no trae `embudo` o `cpl_max`, se conservan (null los borra).
export function normalizarProgreso(x, estricto, previo = {}) {
  if (!x || typeof x !== 'object' || Array.isArray(x)) throw mal('El progreso debe ser un objeto.')
  let actual = x.pasoActual
  if (Number.isInteger(actual) && IDS[actual]) actual = IDS[actual]
  if (!IDS.includes(actual)) { if (estricto) throw mal(`pasoActual «${actual}» no existe.`); actual = IDS[0] }
  const comp = Array.isArray(x.completados) ? x.completados : []
  if (estricto && (!Array.isArray(x.completados) || comp.some((id) => !IDS.includes(id)))) throw mal('completados tiene un paso que no existe.')
  const completados = IDS.filter((id) => comp.includes(id))
  const checks = {}
  const crudo = x.checks && typeof x.checks === 'object' && !Array.isArray(x.checks) ? x.checks : {}
  if (estricto && x.checks !== undefined && crudo !== x.checks) throw mal('checks debe ser un objeto.')
  for (const [id, lista] of Object.entries(crudo)) {
    if (!IDS.includes(id)) { if (estricto) throw mal(`checks: el paso «${id}» no existe.`); continue }
    const arr = Array.isArray(lista) ? lista : []
    const validos = arr.filter((i) => Number.isInteger(i) && i >= 0 && i < CASILLAS[id])
    if (estricto && (!Array.isArray(lista) || validos.length !== arr.length)) throw mal(`checks: casillas inválidas en «${id}».`)
    if (validos.length) checks[id] = [...new Set(validos)].sort((a, b) => a - b)
  }
  const out = { pasoActual: actual, completados, checks }
  let embudo = x.embudo === undefined ? previo.embudo : x.embudo
  if (embudo !== null && embudo !== undefined && !EMBUDOS.includes(embudo)) { if (estricto) throw mal(`El embudo debe ser ${EMBUDOS.join(', ')}.`); embudo = undefined }
  if (embudo) out.embudo = embudo
  let cpl = x.cpl_max === undefined ? previo.cpl_max : x.cpl_max
  if (cpl === '') cpl = null
  if (cpl !== null && cpl !== undefined) {
    const n = typeof cpl === 'number' ? cpl : Number(String(cpl).replace(',', '.'))
    if (!Number.isFinite(n) || n <= 0 || n > 1e7) { if (estricto) throw mal('Lo que puedes pagar por un cliente calificado debe ser un número mayor que 0.'); cpl = undefined } else cpl = Math.round(n * 100) / 100
  }
  if (cpl) out.cpl_max = cpl
  return out
}

export function leerProgreso() {
  try { return normalizarProgreso(JSON.parse(readFileSync(ARCH_PROGRESO, 'utf8')), false) } catch { return progresoInicial() }
}

export function guardarProgreso(p) {
  mkdirSync(dirname(ARCH_PROGRESO), { recursive: true })
  const tmp = `${ARCH_PROGRESO}.tmp`
  writeFileSync(tmp, JSON.stringify({ ...p, actualizado: new Date().toISOString() }, null, 2) + '\n')
  renameSync(tmp, ARCH_PROGRESO)
}
export const guardarProgresoCliente = (cuerpo) => { const p = normalizarProgreso(cuerpo, true, leerProgreso()); guardarProgreso(p); return p }

export function marcarPaso(id, hecho = true) {
  if (!IDS.includes(id)) throw mal(`El paso «${id}» no existe. Los pasos son: ${IDS.join(', ')}.`)
  const p = leerProgreso()
  const lista = new Set(p.completados)
  hecho ? lista.add(id) : lista.delete(id)
  p.completados = IDS.filter((x) => lista.has(x))
  if (hecho && IDS.indexOf(id) < IDS.length - 1) p.pasoActual = IDS[IDS.indexOf(id) + 1]
  guardarProgreso(p)
  return p
}

// ---------- Negocio: cuántos campos de PERFIL.md y OFERTA.md están llenos ----------
function contarCampos(rel) {
  const ruta = resolve(RAIZ, rel)
  if (!existsSync(ruta)) return { llenos: 0, total: 0 }
  const lineas = readFileSync(ruta, 'utf8').split(/\r?\n/)
  let total = 0, llenos = 0, actual = null
  const cerrar = () => { if (actual) { total++; if (actual.lleno) llenos++ } }
  for (const l of lineas) {
    const m = l.match(/^\s*[-*]\s+\*\*(.+?)\*\*\s*(.*)$/)
    if (m) { cerrar(); actual = { lleno: m[2].replace(/^:\s*/, '').trim().length > 0 }; continue }
    if (!actual) continue
    if (/^#/.test(l)) { cerrar(); actual = null; continue }
    // Líneas de continuación (por ejemplo «1. …» bajo las preguntas filtro): cuentan si traen texto real.
    if (l.replace(/^\s*(\d+[.)]|[-*])?\s*/, '').trim()) actual.lleno = true
  }
  cerrar()
  return { llenos, total }
}

// ---------- Estado visible (sin valores de llaves) ----------
const marca = (k) => (crm.env(k) ? 'configurado' : 'falta')
export function estadoEnv() {
  return {
    META_PIXEL_ID: marca('META_PIXEL_ID'), META_CAPI_TOKEN: marca('META_CAPI_TOKEN'), META_TEST_EVENT_CODE: marca('META_TEST_EVENT_CODE'),
    META_AD_ACCOUNT_ID: marca('META_AD_ACCOUNT_ID'), META_ADS_TOKEN: marca('META_ADS_TOKEN'), CAPI_LIVE: crm.enVivo(),
    META_FORM_ID: marca('META_FORM_ID'), META_PAGE_TOKEN: marca('META_PAGE_TOKEN'),
  }
}

export function estadoPanel(ejemplo) {
  const propios = crm.leerLeads().length
  return {
    progreso: leerProgreso(),
    env: estadoEnv(),
    moneda: crm.env('MONEDA', 'USD'),
    negocio: { perfil: contarCampos('negocio/PERFIL.md'), oferta: contarCampos('negocio/OFERTA.md') },
    leads: crm.resumen(ejemplo ? leerLeadsDe(true) : undefined),
    // Por defecto el panel abre en ejemplo mientras no haya leads propios ni cuenta de anuncios conectada.
    ejemplo: { sugerido: propios === 0 && !crm.env('META_AD_ACCOUNT_ID') },
    conteos: { leads: propios, llamadas: leerLlamadas(false).lista.length },
  }
}

// ---------- Lectura completa del panel (la usan la pestaña, el MCP y la demo) ----------
// Con datos de ejemplo la salud se calcula con una situación inventada y coherente (Agentia): nunca con el progreso del alumno.
export const SALUD_EJEMPLO = { cplMax: 30, contexto: { medicion: true, eventoVisto: true, embudo: 'A' } }

export async function panelCompleto(dias, ejemplo) {
  if (![7, 30, 90].includes(dias)) throw mal('El rango debe ser 7, 30 o 90 días.')
  const ahora = ahoraDe(ejemplo)
  const meta = await obtenerMeta(dias, ejemplo, ahora)
  const lls = leerLlamadas(ejemplo)
  let cplMax, contexto
  if (ejemplo) ({ cplMax, contexto } = SALUD_EJEMPLO)
  else {
    const prog = leerProgreso()
    cplMax = prog.cpl_max ?? null
    contexto = { medicion: !!(crm.env('META_PIXEL_ID') && crm.env('META_CAPI_TOKEN')), eventoVisto: (prog.checks.medicion || []).includes(CASILLA_EVENTO), embudo: prog.embudo ?? null }
  }
  const calculo = calcularPanel({ leads: leerLeadsDe(ejemplo), llamadas: lls.lista, meta: meta.estado === 'ok' ? meta : null, ahora, dias, cplMax, contexto })
  const { actual, anterior, ...metaInfo } = meta
  return { ok: true, ejemplo, ...calculo, meta: { ...metaInfo, cuentaMeta: meta.cuenta || null }, erroresLlamadas: lls.errores }
}

// Lo mismo que devuelve GET /api/meta.
export async function metricasMeta(dias, ejemplo) {
  if (![7, 30, 90].includes(dias)) throw mal('El rango debe ser 7, 30 o 90 días.')
  const m = await obtenerMeta(dias, ejemplo, ahoraDe(ejemplo))
  if (m.estado === 'error') throw new ErrorHttp(400, m.error, { estado: 'error', codigo: m.codigo, ayuda: m.ayuda })
  if (m.estado === 'sin_conectar') return { ok: true, ...m }
  return { ok: true, estado: 'ok', fuente: m.fuente, cuenta: m.cuenta || null, dias, ...m.actual, anterior: m.anterior, cache: !!m.cache }
}

// ---------- Leads ----------
export function listarLeads(ejemplo) {
  const lista = leerLeadsDe(ejemplo).map((l) => ({
    clave: l.lead_id || l.email || l.telefono || '',
    nombre: l.nombre, email: l.email, telefono: l.telefono, anuncio: l.anuncio, respuestas: l.respuestas,
    etapa: l.etapa || 'nuevo', valor: l.valor, nota: l.nota, fecha: l.fecha, cita: l.cita, noShow: l.no_show === 'sí',
  }))
  lista.sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)))
  return { ok: true, leads: lista }
}

export async function moverLead(body) {
  const lead = typeof body.lead === 'string' ? body.lead.trim() : ''
  if (!lead) throw mal('Falta indicar a qué lead mover.')
  const nota = typeof body.nota === 'string' ? body.nota.trim().slice(0, 500) : ''
  try {
    if (body.etapa === 'descartado') return { ok: true, ...crm.descartar(lead, nota) }
    if (body.etapa === 'no_show') return { ok: true, ...crm.marcarNoShow(lead, nota) }
  } catch (e) { throw mal(e.message) }
  if (!['calificado', 'agendado', 'venta'].includes(body.etapa)) throw mal('Esa etapa no existe.')
  const cita = body.etapa === 'agendado' && typeof body.cita === 'string' && body.cita.trim() ? body.cita.trim() : ''
  let monto
  if (body.etapa === 'venta') {
    monto = Number(String(body.monto ?? '').replace(',', '.'))
    if (!Number.isFinite(monto) || monto <= 0) throw mal('Pon el monto de la venta (un número mayor que 0).')
  }
  try {
    return { ok: true, ...(await crm.moverEtapa(lead, body.etapa, monto, nota, { timeoutMs: 20000, cita })) }
  } catch (e) {
    throw mal(errorDeRed(e) || sinLlaves(e.message))
  }
}

// ---------- Llamadas puntuadas (datos/llamadas/*.json) ----------
const RESULTADOS = ['ganada', 'perdida', 'no_show', 'seguimiento']
const texto = (v, campo, max = 2000) => {
  if (v === undefined || v === null) return ''
  if (typeof v !== 'string') throw mal(`«${campo}» debe ser texto.`)
  if (v.length > max) throw mal(`«${campo}» es demasiado largo (máximo ${max} caracteres).`)
  return v.trim()
}
// Valida la forma que escribe el agente puntuar-llamada y devuelve el objeto limpio (solo los campos conocidos).
export function validarLlamada(x) {
  if (!x || typeof x !== 'object' || Array.isArray(x)) throw mal('La llamada debe ser un objeto.')
  const fecha = texto(x.fecha, 'fecha', 60)
  if (!fecha || parseFecha(fecha) == null) throw mal('«fecha» debe ser una fecha con hora, por ejemplo 2026-11-18T15:00:00-03:00.')
  const prospecto = texto(x.prospecto, 'prospecto', 200)
  if (!prospecto) throw mal('Falta el nombre del prospecto.')
  if (!RESULTADOS.includes(x.resultado)) throw mal(`«resultado» debe ser uno de: ${RESULTADOS.join(', ')}.`)
  const numero = (v, campo, min, max) => {
    if (v === undefined || v === null) return null
    if (typeof v !== 'number' || !Number.isFinite(v) || v < min || v > max) throw mal(`«${campo}» debe ser un número entre ${min} y ${max}.`)
    return v
  }
  const score = numero(x.score, 'score', 0, 100)
  if (score === null) throw mal('Falta el «score» (0 a 100).')
  const duracion = numero(x.duracion_min, 'duracion_min', 0, 1000)
  let subscores = {}
  if (x.subscores !== undefined) {
    if (!x.subscores || typeof x.subscores !== 'object' || Array.isArray(x.subscores)) throw mal('«subscores» debe ser un objeto con un número por dimensión.')
    for (const [k, v] of Object.entries(x.subscores)) {
      if (!/^[a-z][a-z0-9_]{0,30}$/.test(k)) throw mal(`La dimensión «${k}» debe ir en minúsculas, sin tildes ni espacios.`)
      subscores[k] = numero(v, `subscores.${k}`, 0, 100)
      if (subscores[k] === null) throw mal(`Falta el valor de «subscores.${k}».`)
    }
    const suma = Object.values(subscores).reduce((s, n) => s + n, 0)
    if (Object.keys(subscores).length && Math.abs(suma - score) > 0.001) throw mal(`El score (${score}) debe ser la suma de los subscores (${suma}).`)
  }
  return {
    fecha, prospecto, lead: texto(x.lead, 'lead', 200), closer: texto(x.closer, 'closer', 200), duracion_min: duracion, resultado: x.resultado, score, subscores,
    gatillo: texto(x.gatillo, 'gatillo'), objecion: texto(x.objecion, 'objecion'), como_se_supero: texto(x.como_se_supero, 'como_se_supero'), recomendacion: texto(x.recomendacion, 'recomendacion'),
  }
}

export function guardarLlamada(x) {
  const ll = validarLlamada(x)
  const dir = resolve(RAIZ, 'datos/llamadas')
  mkdirSync(dir, { recursive: true })
  const slug = ll.prospecto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'llamada'
  const base = `${diaLocal(parseFecha(ll.fecha))}-${slug}`
  for (let n = 1; n < 100; n++) {
    const archivo = resolve(dir, `${base}${n === 1 ? '' : `-${n}`}.json`)
    if (existsSync(archivo)) continue
    writeFileSync(archivo, JSON.stringify(ll, null, 2) + '\n', { flag: 'wx' })
    return { ok: true, archivo: `datos/llamadas/${archivo.split(/[\\/]/).pop()}`, score: ll.score, resultado: ll.resultado }
  }
  throw mal('Ya hay demasiadas llamadas con ese nombre y fecha.')
}

// Texto de un bloque «prompt» del curso (el único que el panel acepta abrir en un agente).
export function textoDePrompt(pasoId, indiceBloque) {
  const paso = PASOS.find((p) => p.id === pasoId)
  if (!paso) throw mal('Ese paso no existe.')
  const b = Number.isInteger(indiceBloque) ? paso.bloques[indiceBloque] : null
  if (!b || b.tipo !== 'prompt') throw mal('Ese bloque no es un prompt del curso.')
  return b.texto
}
