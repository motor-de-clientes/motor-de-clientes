#!/usr/bin/env node
// Panel local del Motor de Clientes. Sin dependencias: Node 18 o más nuevo.
//   node panel/servidor.mjs        (o `npm run panel`)  →  http://localhost:4747
// Escucha SOLO en 127.0.0.1. Las llaves viven en .env y esta API nunca las devuelve.

import http from 'node:http'
import { readFileSync, writeFileSync, existsSync, mkdirSync, renameSync, copyFileSync, chmodSync } from 'node:fs'
import { spawn } from 'node:child_process'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import * as crm from '../scripts/crm-lib.mjs'
import { PASOS } from './pasos.mjs'
import { calcularPanel } from './analisis.mjs'
import { ErrorHttp, mal, sinLlaves, errorDeRed, leerLeadsDe, leerLlamadas, ahoraDe, obtenerMeta, probarAds, leerCriterios, guardarCriterios } from './datos.mjs'

const AQUI = dirname(fileURLToPath(import.meta.url))
const RAIZ = crm.RAIZ
const PUERTO = Number(process.env.PANEL_PORT) || 4747
const LIMITE_CUERPO = 5 * 1024 * 1024
const ARCH_ENV = resolve(RAIZ, '.env')
const ARCH_PROGRESO = resolve(RAIZ, 'datos/progreso.json')

// ---------- Progreso (datos/progreso.json) ----------
const IDS = PASOS.map((p) => p.id)
// Casillas por paso: el índice de cada casilla cuenta todas las checklist del paso en orden.
const CASILLAS = Object.fromEntries(PASOS.map((p) => [p.id, p.bloques.filter((b) => b.tipo === 'checklist').reduce((s, b) => s + b.items.length, 0)]))
const progresoInicial = () => ({ pasoActual: IDS[0], completados: [], checks: {} })

function normalizarProgreso(x, estricto) {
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
  return { pasoActual: actual, completados, checks }
}

function leerProgreso() {
  try { return normalizarProgreso(JSON.parse(readFileSync(ARCH_PROGRESO, 'utf8')), false) } catch { return progresoInicial() }
}

function guardarProgreso(p) {
  mkdirSync(dirname(ARCH_PROGRESO), { recursive: true })
  const tmp = `${ARCH_PROGRESO}.tmp`
  writeFileSync(tmp, JSON.stringify({ ...p, actualizado: new Date().toISOString() }, null, 2) + '\n')
  renameSync(tmp, ARCH_PROGRESO)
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
function estadoEnv() {
  return {
    META_PIXEL_ID: marca('META_PIXEL_ID'), META_CAPI_TOKEN: marca('META_CAPI_TOKEN'), META_TEST_EVENT_CODE: marca('META_TEST_EVENT_CODE'),
    META_AD_ACCOUNT_ID: marca('META_AD_ACCOUNT_ID'), META_ADS_TOKEN: marca('META_ADS_TOKEN'), CAPI_LIVE: crm.enVivo(),
  }
}

function estadoPanel(ejemplo) {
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

// ---------- Escribir el .env sin tocar las demás líneas ----------
function actualizarEnv(cambios) {
  if (!existsSync(ARCH_ENV)) {
    const ejemplo = resolve(RAIZ, '.env.example')
    if (existsSync(ejemplo)) copyFileSync(ejemplo, ARCH_ENV)
    else writeFileSync(ARCH_ENV, '')
  }
  const lineas = readFileSync(ARCH_ENV, 'utf8').split('\n')
  for (const [clave, valor] of Object.entries(cambios)) {
    const i = lineas.findIndex((l) => new RegExp(`^\\s*${clave}\\s*=`).test(l))
    const fin = i >= 0 && lineas[i].endsWith('\r') ? '\r' : ''
    if (i >= 0) lineas[i] = `${clave}=${valor}${fin}`
    else {
      // Si el archivo termina en salto de línea, la última «línea» está vacía: se agrega antes de ella.
      const ultimaVacia = lineas.length && lineas[lineas.length - 1] === ''
      lineas.splice(ultimaVacia ? lineas.length - 1 : lineas.length, 0, `${clave}=${valor}`)
    }
  }
  writeFileSync(ARCH_ENV, lineas.join('\n'))
  try { chmodSync(ARCH_ENV, 0o600) } catch { /* Windows */ }
  crm.recargarEnv()
}

const CAMPOS = {
  META_PIXEL_ID: { ok: (v) => /^\d{5,25}$/.test(v), error: 'El ID del píxel son solo números (sin espacios ni letras). Cópialo de Administrador de eventos → tu conjunto de datos.' },
  META_CAPI_TOKEN: { ok: (v) => v.length > 20 && /^[\x21-\x7E]+$/.test(v) && !/["']/.test(v), error: 'La llave (token) parece incompleta o tiene espacios. Cópiala entera, sin comillas, desde «Generar token de acceso».' },
  META_TEST_EVENT_CODE: { ok: (v) => /^TEST[A-Za-z0-9_-]*$/.test(v), error: 'El código de prueba empieza con TEST (por ejemplo TEST12345). Lo ves en Administrador de eventos → Probar eventos.' },
  META_AD_ACCOUNT_ID: { ok: (v) => /^\d{5,25}$/.test(v), error: 'El ID de la cuenta publicitaria son solo números, sin «act_». Lo ves en el Administrador de anuncios, arriba a la izquierda.' },
  META_ADS_TOKEN: { ok: (v) => v.length > 20 && /^[\x21-\x7E]+$/.test(v) && !/["']/.test(v), error: 'La llave de lectura parece incompleta o tiene espacios. Cópiala entera, sin comillas.' },
}
// Estos tres se pueden borrar (null): el código de prueba, la cuenta de anuncios y la llave de lectura (que es opcional).
const SE_PUEDEN_QUITAR = new Set(['META_TEST_EVENT_CODE', 'META_AD_ACCOUNT_ID', 'META_ADS_TOKEN'])

function guardarCredenciales(body) {
  const cambios = {}
  for (const [clave, regla] of Object.entries(CAMPOS)) {
    const v = body[clave]
    if (v === undefined || v === '') continue
    if (v === null && SE_PUEDEN_QUITAR.has(clave)) { cambios[clave] = ''; continue }
    if (typeof v !== 'string') throw mal(regla.error)
    const limpio = clave === 'META_AD_ACCOUNT_ID' ? v.trim().replace(/^act_/i, '') : v.trim()
    if (!regla.ok(limpio)) throw mal(regla.error)
    cambios[clave] = limpio
  }
  if (!Object.keys(cambios).length) throw mal('No escribiste nada para guardar.')
  actualizarEnv(cambios)
  return { ok: true, env: estadoEnv() }
}

function cambiarModo(body) {
  if (typeof body.vivo !== 'boolean') throw mal('Falta indicar si el modo en vivo va activado o no.')
  if (body.vivo && (!crm.env('META_PIXEL_ID') || !crm.env('META_CAPI_TOKEN'))) throw mal('Antes de activar el modo en vivo guarda el ID del píxel y la llave en el paso «Conecta Meta con tus ventas».')
  actualizarEnv({ CAPI_LIVE: body.vivo ? 'true' : 'false' })
  return { ok: true, env: estadoEnv() }
}

// ---------- Hablar con Meta ----------
function ayudaMeta(e) {
  const c = e?.code
  if (c === 190) return 'Meta no aceptó tu llave: puede estar mal copiada o haber vencido. Genera una nueva en Administrador de eventos → Configuración → «Generar token de acceso» y guárdala de nuevo.'
  if (c === 100 || c === 803) return 'Meta no encontró ese ID de píxel, o tu llave no tiene permiso sobre él. Revisa que sea el ID del conjunto de datos y que la llave la generaste en ese mismo conjunto.'
  if (c === 200 || c === 10 || c === 283) return 'Tu llave no tiene permiso para este conjunto de datos. Genera la llave desde el mismo conjunto de datos (Configuración → API de conversiones).'
  if ([4, 17, 32, 613].includes(c)) return 'Meta pide esperar un momento. Prueba de nuevo en unos minutos.'
  return null
}

async function probarConexion() {
  const pixel = crm.env('META_PIXEL_ID'), token = crm.env('META_CAPI_TOKEN')
  if (!pixel || !token) throw mal('Primero guarda el ID del píxel y la llave.')
  let r, j
  try {
    r = await fetch(`https://graph.facebook.com/${crm.apiVersion()}/${encodeURIComponent(pixel)}?fields=name,last_fired_time&access_token=${encodeURIComponent(token)}`, { signal: AbortSignal.timeout(20000) })
    j = await r.json().catch(() => ({}))
  } catch (e) {
    throw mal(errorDeRed(e) || sinLlaves(e.message))
  }
  if (!r.ok || j.error) throw mal(sinLlaves(j.error?.message || `Meta respondió ${r.status}`), { codigo: j.error?.code ?? null, ayuda: ayudaMeta(j.error) })
  return { ok: true, nombre: j.name || '', ultimoEvento: j.last_fired_time || null }
}

async function eventoPrueba(body) {
  if (!crm.env('META_TEST_EVENT_CODE')) throw mal('Para mandar un evento de prueba primero guarda el código TEST (Administrador de eventos → Probar eventos).')
  if (!crm.env('META_PIXEL_ID') || !crm.env('META_CAPI_TOKEN')) throw mal('Primero guarda el ID del píxel y la llave.')
  const email = crm.normEmail(body.email) || 'prueba@ejemplo.com'
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw mal('Ese correo no parece un correo.')
  const evento = crm.armarEvento({ email }, 'nuevo')
  // Los eventos web exigen estos dos datos. El de prueba lleva un id propio para que Meta no lo junte con otro.
  Object.assign(evento, { event_id: `prueba-${Date.now()}`, event_source_url: crm.env('URL_SITIO') || 'https://example.com/prueba' })
  evento.user_data.client_user_agent = 'Motor de Clientes (panel)'
  try {
    const r = await crm.enviar(evento, { vivo: true, timeoutMs: 20000 })
    const meta = r.respuesta || {}
    return { ok: true, modo: r.modo, events_received: meta.events_received ?? 0, messages: meta.messages || [], fbtrace_id: meta.fbtrace_id || null, respuesta: meta }
  } catch (e) {
    const ayuda = /access token|oauth|session/i.test(e.message) ? ayudaMeta({ code: 190 }) : /does not exist|missing permission|unsupported post/i.test(e.message) ? ayudaMeta({ code: 100 }) : null
    throw mal(errorDeRed(e) || sinLlaves(e.message), ayuda ? { ayuda } : {})
  }
}

// ---------- Leads ----------
function importar(body) {
  if (typeof body.base64 !== 'string' || !body.base64) throw mal('No llegó ningún archivo.')
  const buf = Buffer.from(body.base64, 'base64')
  if (!buf.length) throw mal('El archivo está vacío.')
  const filas = crm.parsearCsv(crm.leerTexto(buf))
  if (!filas.length) throw mal('El archivo no tiene filas de leads. Descárgalo de nuevo desde Meta y súbelo tal cual.')
  const leads = filas.map(crm.desdeMeta)
  const validos = leads.filter((l) => l.lead_id || l.email).length
  if (!validos) throw mal('No encontré las columnas «id» ni «email». ¿Es la descarga de leads de Meta? Súbela sin abrirla ni guardarla desde Excel.')
  const r = crm.sumar(leads)
  return { ok: true, ...r, leidos: filas.length, repetidos: validos - r.agregados }
}

function listarLeads(ejemplo) {
  const lista = leerLeadsDe(ejemplo).map((l) => ({
    clave: l.lead_id || l.email || l.telefono || '',
    nombre: l.nombre, email: l.email, telefono: l.telefono, anuncio: l.anuncio, respuestas: l.respuestas,
    etapa: l.etapa || 'nuevo', valor: l.valor, nota: l.nota, fecha: l.fecha, cita: l.cita, noShow: l.no_show === 'sí',
  }))
  lista.sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)))
  return { ok: true, leads: lista }
}

async function moverLead(body) {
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

// Los cambios a la planilla van de a uno: dos clics seguidos no se pisan.
let cola = Promise.resolve()
const enSerie = (fn) => { const p = cola.then(fn); cola = p.catch(() => {}); return p }

// ---------- Rutas ----------
const flag = (url) => url.searchParams.get('ejemplo') === '1'
const diasDe = (url) => { const d = Number(url.searchParams.get('dias') || 30); if (![7, 30, 90].includes(d)) throw mal('El rango debe ser 7, 30 o 90 días.'); return d }

async function panelCompleto(url) {
  const ejemplo = flag(url), dias = diasDe(url), ahora = ahoraDe(ejemplo)
  const meta = await obtenerMeta(dias, ejemplo, ahora)
  const lls = leerLlamadas(ejemplo)
  const calculo = calcularPanel({ leads: leerLeadsDe(ejemplo), llamadas: lls.lista, meta: meta.estado === 'ok' ? meta : null, ahora, dias })
  const { actual, anterior, ...metaInfo } = meta
  return { ok: true, ejemplo, ...calculo, meta: { ...metaInfo, cuentaMeta: meta.cuenta || null }, erroresLlamadas: lls.errores }
}

const RUTAS = {
  'GET /api/estado': (_, url) => estadoPanel(flag(url)),
  'POST /api/progreso': (b) => { const p = normalizarProgreso(b, true); guardarProgreso(p); return { ok: true, progreso: p } },
  'POST /api/credenciales': (b) => guardarCredenciales(b),
  'POST /api/modo': (b) => cambiarModo(b),
  'POST /api/probar': () => probarConexion(),
  'POST /api/probar-ads': () => probarAds(),
  'POST /api/evento-prueba': (b) => eventoPrueba(b),
  'POST /api/importar': (b) => enSerie(() => importar(b)),
  'GET /api/leads': (_, url) => listarLeads(flag(url)),
  'POST /api/etapa': (b) => enSerie(() => moverLead(b)),
  'GET /api/panel': (_, url) => panelCompleto(url),
  'GET /api/meta': async (_, url) => {
    const dias = diasDe(url), ejemplo = flag(url), m = await obtenerMeta(dias, ejemplo, ahoraDe(ejemplo))
    if (m.estado === 'error') throw new ErrorHttp(400, m.error, { estado: 'error', codigo: m.codigo, ayuda: m.ayuda })
    if (m.estado === 'sin_conectar') return { ok: true, ...m }
    return { ok: true, estado: 'ok', fuente: m.fuente, cuenta: m.cuenta || null, dias, ...m.actual, anterior: m.anterior, cache: !!m.cache }
  },
  'GET /api/criterios': (_, url) => ({ ok: true, ...leerCriterios(flag(url)) }),
  'POST /api/criterios': (b) => { guardarCriterios(b.texto); return { ok: true } },
}
// Con datos de ejemplo a la vista no se escribe nada.
const ESCRIBEN = new Set(['POST /api/credenciales', 'POST /api/importar', 'POST /api/etapa', 'POST /api/criterios', 'POST /api/modo'])

const ARCHIVOS = Object.fromEntries([
  ['/', ['index.html', 'text/html; charset=utf-8']], ['/index.html', ['index.html', 'text/html; charset=utf-8']],
  ...['pasos', 'util', 'estado', 'widgets', 'vistas', 'config', 'app'].map((n) => [`/${n}.mjs`, [`${n}.mjs`, 'text/javascript; charset=utf-8']]),
])

// Solo páginas servidas por este mismo panel pueden llamarlo (una web cualquiera no).
function origenPermitido(req) {
  const hosts = new Set(['localhost', '127.0.0.1', '[::1]'])
  const nombre = (v) => { try { return new URL(v.includes('://') ? v : `http://${v}`).hostname } catch { return null } }
  if (!req.headers.host || !hosts.has(nombre(req.headers.host))) return false
  const origen = req.headers.origin
  if (origen === undefined) return true
  try { return hosts.has(new URL(origen).hostname) && new URL(origen).host === req.headers.host } catch { return false }
}

function leerCuerpo(req) {
  return new Promise((resolver, rechazar) => {
    const trozos = []
    let n = 0, fin = false
    req.on('data', (c) => {
      if (fin) return
      n += c.length
      if (n > LIMITE_CUERPO) { fin = true; rechazar(mal('El archivo es muy grande (máximo 5 MB).')); return }
      trozos.push(c)
    })
    req.on('end', () => {
      if (fin) return
      const texto = Buffer.concat(trozos).toString('utf8')
      if (!texto.trim()) return resolver({})
      try { resolver(JSON.parse(texto)) } catch { rechazar(mal('No pude leer lo que mandó la página.')) }
    })
    req.on('error', rechazar)
  })
}

function responder(res, status, cuerpo, tipo = 'application/json; charset=utf-8') {
  res.writeHead(status, {
    'content-type': tipo,
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
    'referrer-policy': 'no-referrer',
    'content-security-policy': "default-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data:; script-src 'self' 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
  })
  res.end(typeof cuerpo === 'string' ? cuerpo : JSON.stringify(cuerpo))
}

const servidor = http.createServer(async (req, res) => {
  const enviarError = (status, mensaje, extra = {}) => responder(res, status, { ok: false, error: mensaje, ...extra })
  try {
    if (!origenPermitido(req)) return enviarError(403, 'Este panel solo responde a tu propio computador.')
    const ruta = new URL(req.url, 'http://localhost').pathname
    if (ruta === '/favicon.ico') { res.writeHead(204); return res.end() }
    const archivo = req.method === 'GET' && ARCHIVOS[ruta]
    if (archivo) return responder(res, 200, readFileSync(resolve(AQUI, archivo[0]), 'utf8'), archivo[1])
    const nombreRuta = `${req.method} ${ruta}`
    const manejador = RUTAS[nombreRuta]
    if (!manejador) return enviarError(404, 'No existe.')
    let cuerpo = {}
    if (req.method === 'POST') {
      if (!String(req.headers['content-type'] || '').includes('application/json')) return enviarError(415, 'Formato no permitido.')
      cuerpo = await leerCuerpo(req)
      if (!cuerpo || typeof cuerpo !== 'object' || Array.isArray(cuerpo)) throw mal('No pude leer lo que mandó la página.')
    }
    if (cuerpo.ejemplo === true && ESCRIBEN.has(nombreRuta)) throw mal('Estás viendo datos de ejemplo: no se puede guardar nada. Cambia a «Mis datos» para trabajar con los tuyos.')
    crm.recargarEnv() // por si el .env cambió desde afuera (por ejemplo, tu Claude)
    responder(res, 200, await manejador(cuerpo, new URL(req.url, 'http://localhost')))
  } catch (e) {
    if (e instanceof ErrorHttp) enviarError(e.status, e.message, e.extra)
    else enviarError(500, sinLlaves(e?.message || 'Error inesperado'))
  }
})

servidor.on('error', (e) => {
  if (e.code === 'EADDRINUSE') console.error(`✗ El puerto ${PUERTO} ya está en uso. Si ya abriste el panel, entra a http://localhost:${PUERTO}. Para usar otro puerto: PANEL_PORT=4800 node panel/servidor.mjs`)
  else console.error(`✗ ${e.message}`)
  process.exit(1)
})

function abrirNavegador(url) {
  try {
    const [cmd, args] = process.platform === 'darwin' ? ['open', [url]] : process.platform === 'win32' ? ['cmd', ['/c', 'start', '', url]] : ['xdg-open', [url]]
    const p = spawn(cmd, args, { stdio: 'ignore', detached: true })
    p.on('error', () => {})
    p.unref()
  } catch { /* si no abre, el alumno entra a mano */ }
}

servidor.listen(PUERTO, '127.0.0.1', () => {
  const url = `http://localhost:${PUERTO}`
  console.log(`Panel del Motor de Clientes listo en ${url}\nCierra esta ventana o presiona Ctrl+C para apagarlo.`)
  if (!process.argv.includes('--no-abrir')) abrirNavegador(url)
})
