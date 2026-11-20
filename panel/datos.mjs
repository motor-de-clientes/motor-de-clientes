// Lectura de datos del panel: leads, llamadas, Meta (solo lectura) y criterios. Todo solo lee, salvo los criterios y la caché.
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync, renameSync } from 'node:fs'
import { resolve } from 'node:path'
import * as crm from '../scripts/crm-lib.mjs'
import { normalizarLlamada, periodo, parseFecha } from './analisis.mjs'

export class ErrorHttp extends Error {
  constructor(status, mensaje, extra = {}) { super(mensaje); this.status = status; this.extra = extra }
}
export const mal = (mensaje, extra) => new ErrorHttp(400, mensaje, extra)

const DIR_DATOS = resolve(crm.RAIZ, 'datos')
const DIR_EJEMPLO = resolve(crm.RAIZ, 'datos-ejemplo')
const ARCH_CACHE = resolve(DIR_DATOS, 'meta-cache.json')
const ARCH_CRITERIOS = resolve(DIR_DATOS, 'criterios-llamadas.md')
const TTL_CACHE = 10 * 60 * 1000

// Nunca dejamos pasar una llave en un mensaje.
export function sinLlaves(texto) {
  let t = String(texto ?? '')
  for (const k of ['META_CAPI_TOKEN', 'META_PAGE_TOKEN', 'META_ADS_TOKEN']) { const v = crm.env(k); if (v) t = t.split(v).join('***') }
  return t
}
const tokenAds = () => crm.env('META_ADS_TOKEN') || crm.env('META_CAPI_TOKEN')

// ---------- Datos locales (propios o de ejemplo) ----------
export function leerLeadsDe(ejemplo) {
  return crm.leerLeads(ejemplo ? resolve(DIR_EJEMPLO, 'leads.csv') : undefined)
}

export function leerLlamadas(ejemplo) {
  const dir = resolve(ejemplo ? DIR_EJEMPLO : DIR_DATOS, 'llamadas')
  const lista = []
  let errores = 0
  if (existsSync(dir)) {
    for (const f of readdirSync(dir).filter((x) => x.endsWith('.json')).sort()) {
      try { lista.push(normalizarLlamada(JSON.parse(readFileSync(resolve(dir, f), 'utf8')))) } catch { errores++ }
    }
  }
  return { lista, errores }
}

function metaEjemplo() {
  return JSON.parse(readFileSync(resolve(DIR_EJEMPLO, 'meta.json'), 'utf8'))
}
// «Ahora» del panel: en modo ejemplo es el día en que se generaron los datos, para que siempre se vean llenos.
export function ahoraDe(ejemplo) {
  return ejemplo ? parseFecha(metaEjemplo().ahora) : Date.now()
}

// ---------- Meta ----------
function juntarPorAnuncio(filas, p) {
  const por = new Map()
  const dias = new Map()
  for (const r of filas) {
    if (r.fecha < p.desde || r.fecha > p.hasta) continue
    const a = por.get(r.ad_id) || { id: r.ad_id, nombre: r.ad_name, gasto: 0, impresiones: 0, frecPond: 0, leads: 0, diasActivo: 0 }
    if (r.gasto > 0) a.diasActivo++
    a.gasto += r.gasto; a.impresiones += r.impresiones; a.frecPond += r.frecuencia * r.impresiones; a.leads += r.leads
    por.set(r.ad_id, a)
    dias.set(r.fecha, (dias.get(r.fecha) || 0) + r.gasto)
  }
  const ads = [...por.values()].map((a) => ({ id: a.id, nombre: a.nombre, gasto: a.gasto, impresiones: a.impresiones, cpm: a.impresiones ? (a.gasto / a.impresiones) * 1000 : 0, frecuencia: a.impresiones ? a.frecPond / a.impresiones : 0, leads: a.leads, diasActivo: a.diasActivo }))
  return { ads, diario: [...dias].map(([fecha, gasto]) => ({ fecha, gasto })) }
}
export function totalesMeta(ads) {
  const gasto = ads.reduce((s, a) => s + a.gasto, 0), impresiones = ads.reduce((s, a) => s + a.impresiones, 0)
  return { gasto, impresiones, leads: ads.reduce((s, a) => s + a.leads, 0), cpm: impresiones ? (gasto / impresiones) * 1000 : null, frecuencia: impresiones ? ads.reduce((s, a) => s + a.frecuencia * a.impresiones, 0) / impresiones : null }
}

function ayudaMeta(e) {
  const c = e?.code
  if (c === 190) return 'Meta no aceptó tu llave: puede estar mal copiada o haber vencido. Genera una nueva y guárdala de nuevo en Configuración.'
  if (c === 100 || c === 803) return 'Meta no encontró esa cuenta publicitaria, o tu llave no tiene permiso sobre ella. Revisa el ID (solo números, sin «act_») y que la llave tenga el permiso ads_read.'
  if (c === 200 || c === 10 || c === 283) return 'Tu llave no tiene el permiso ads_read para esa cuenta. Genera la llave de nuevo con ese permiso (puede ser la del usuario del sistema).'
  if ([4, 17, 32, 613].includes(c)) return 'Meta pide esperar un momento. Prueba de nuevo en unos minutos.'
  return null
}
export function errorDeRed(e) {
  if (e?.name === 'TimeoutError' || e?.name === 'AbortError') return 'Meta tardó demasiado en responder. Prueba de nuevo en un momento.'
  if (e?.message === 'fetch failed') return 'No pude conectarme a Meta. Revisa tu conexión a internet.'
  return null
}
// Lanza ErrorHttp con el mensaje de Meta (sin llaves).
async function pedir(url) {
  let r, j
  try {
    r = await fetch(url, { signal: AbortSignal.timeout(20000) })
    j = await r.json().catch(() => ({}))
  } catch (e) { throw mal(errorDeRed(e) || sinLlaves(e.message), { codigo: null }) }
  if (!r.ok || j.error) throw mal(sinLlaves(j.error?.message || `Meta respondió ${r.status}`), { codigo: j.error?.code ?? null, ayuda: ayudaMeta(j.error) })
  return j
}
async function paginar(url) {
  const filas = []
  for (let i = 0; url && i < 6; i++) { const j = await pedir(url); filas.push(...(j.data || [])); url = j.paging?.next }
  return filas
}
const leadsDe = (acts) => Number((acts || []).find((a) => a.action_type === 'lead')?.value ?? (acts || []).find((a) => a.action_type === 'onsite_conversion.lead_grouped')?.value ?? 0)

function leerCache() { try { return JSON.parse(readFileSync(ARCH_CACHE, 'utf8')) } catch { return { entradas: {} } } }
function guardarCache(c) {
  mkdirSync(DIR_DATOS, { recursive: true })
  const ahora = Date.now()
  for (const k of Object.keys(c.entradas)) if (ahora - c.entradas[k].t > 3600000) delete c.entradas[k]
  const tmp = `${ARCH_CACHE}.tmp`
  writeFileSync(tmp, JSON.stringify(c)); renameSync(tmp, ARCH_CACHE)
}

async function metaReal(dias, ahora) {
  const cuenta = crm.env('META_AD_ACCOUNT_ID'), token = tokenAds()
  const clave = `${cuenta}:${dias}`
  const cache = leerCache()
  if (cache.entradas[clave] && Date.now() - cache.entradas[clave].t < TTL_CACHE) return { ...cache.entradas[clave].datos, cache: true }
  const pA = periodo(ahora, dias, 0), pP = periodo(ahora, dias, 1)
  const base = `https://graph.facebook.com/${crm.apiVersion()}/act_${encodeURIComponent(cuenta)}/insights`
  const url = (p) => `${base}?${new URLSearchParams({ access_token: token, ...p })}`
  const rango = (p) => JSON.stringify({ since: p.desde, until: p.hasta })
  const [filasAds, filasPrev, filasDia] = await Promise.all([
    paginar(url({ level: 'ad', fields: 'ad_id,ad_name,spend,impressions,cpm,frequency,actions', time_range: rango(pA), limit: '200' })),
    paginar(url({ level: 'account', fields: 'spend,impressions,actions', time_range: rango(pP) })),
    paginar(url({ level: 'account', fields: 'spend', time_increment: '1', time_range: rango(pA), limit: '200' })),
  ])
  const ads = filasAds.map((r) => ({ id: r.ad_id, nombre: r.ad_name, gasto: Number(r.spend) || 0, impresiones: Number(r.impressions) || 0, cpm: Number(r.cpm) || 0, frecuencia: Number(r.frequency) || 0, leads: leadsDe(r.actions) }))
  const datos = {
    estado: 'ok', fuente: 'meta',
    actual: { ads, total: totalesMeta(ads), diario: filasDia.map((r) => ({ fecha: r.date_start, gasto: Number(r.spend) || 0 })) },
    anterior: { gasto: filasPrev.reduce((s, r) => s + (Number(r.spend) || 0), 0), impresiones: filasPrev.reduce((s, r) => s + (Number(r.impressions) || 0), 0), leads: filasPrev.reduce((s, r) => s + leadsDe(r.actions), 0) },
  }
  cache.entradas[clave] = { t: Date.now(), datos }
  try { guardarCache(cache) } catch { /* la caché es solo un atajo */ }
  return datos
}

// Devuelve { estado: 'ok' | 'sin_conectar' | 'error', ... }. Solo lectura.
export async function obtenerMeta(dias, ejemplo, ahora) {
  if (ejemplo) {
    const m = metaEjemplo()
    const a = juntarPorAnuncio(m.diario, periodo(ahora, dias, 0)), p = juntarPorAnuncio(m.diario, periodo(ahora, dias, 1))
    const totalPrev = totalesMeta(p.ads)
    return { estado: 'ok', fuente: 'ejemplo', cuenta: m.cuenta, actual: { ads: a.ads, total: totalesMeta(a.ads), diario: a.diario }, anterior: p.ads.length ? { gasto: totalPrev.gasto, impresiones: totalPrev.impresiones, leads: totalPrev.leads } : null }
  }
  if (!crm.env('META_AD_ACCOUNT_ID') || !tokenAds()) return { estado: 'sin_conectar', mensaje: 'Conecta tu cuenta en Configuración' }
  try { return await metaReal(dias, ahora) } catch (e) {
    if (e instanceof ErrorHttp) return { estado: 'error', error: e.message, ayuda: e.extra?.ayuda || null, codigo: e.extra?.codigo ?? null }
    return { estado: 'error', error: sinLlaves(e.message), ayuda: null, codigo: null }
  }
}

export async function probarAds() {
  const cuenta = crm.env('META_AD_ACCOUNT_ID'), token = tokenAds()
  if (!cuenta || !token) throw mal('Primero guarda el ID de tu cuenta publicitaria (y una llave, o usa la de eventos).')
  const j = await pedir(`https://graph.facebook.com/${crm.apiVersion()}/act_${encodeURIComponent(cuenta)}?${new URLSearchParams({ fields: 'name,currency,account_status', access_token: token })}`)
  return { ok: true, nombre: j.name || '', moneda: j.currency || '', activa: j.account_status === 1 }
}

// ---------- Criterios de puntaje de llamadas ----------
export const CRITERIOS_BASE = `# Criterios para puntuar llamadas

Puntúa cada llamada de 0 a 100 sumando estas cinco dimensiones. Cada una se califica con evidencia de la transcripción
(una frase textual del prospecto), nunca por impresión.

## Dimensiones
- **Contexto y dolor (25 puntos):** el prospecto explicó con sus palabras el problema, desde cuándo lo tiene y cuánto le cuesta.
- **Presupuesto (25 puntos):** se habló de plata de forma concreta y el prospecto no se sorprendió ni lo rechazó.
- **Timing (20 puntos):** dijo cuándo tomaría la decisión y cuándo quiere empezar. Menos de 30 días da el puntaje completo.
- **Compromiso (15 puntos):** hizo preguntas de compra, pidió próximos pasos o trajo a quien decide.
- **Fit (15 puntos):** calza con el cliente ideal definido en negocio/PERFIL.md (rubro, tamaño, ticket).

## Rangos
- **90 a 100:** llamada de alto potencial. Cerrar o dejar el pago agendado.
- **70 a 89:** buen prospecto al que le falta una o dos señales. Definir el siguiente paso con fecha.
- **Menos de 70:** hay mucho aire y poco compromiso. No invertir más tiempo sin una señal nueva.
`

export function leerCriterios(ejemplo) {
  if (ejemplo) return { texto: CRITERIOS_BASE, existe: false }
  mkdirSync(DIR_DATOS, { recursive: true })
  if (!existsSync(ARCH_CRITERIOS)) writeFileSync(ARCH_CRITERIOS, CRITERIOS_BASE)
  return { texto: readFileSync(ARCH_CRITERIOS, 'utf8'), existe: true }
}
export function guardarCriterios(texto) {
  if (typeof texto !== 'string' || !texto.trim()) throw mal('Los criterios no pueden quedar vacíos.')
  if (texto.length > 60000) throw mal('Los criterios son demasiado largos (máximo 60.000 caracteres).')
  mkdirSync(DIR_DATOS, { recursive: true })
  writeFileSync(ARCH_CRITERIOS, texto.endsWith('\n') ? texto : texto + '\n')
}
