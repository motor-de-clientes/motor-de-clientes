#!/usr/bin/env node
// Conector MCP del Motor de Clientes: le da a tu Claude o a tu Codex las mismas manos que tiene el panel.
// Habla JSON-RPC 2.0 por entrada y salida estándar (una línea por mensaje). Sin dependencias: Node 18 o más nuevo.
// Regla de oro: por aquí nunca sale una llave. Del .env solo se informa «configurado» o «falta».
import { createInterface } from 'node:readline'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import * as crm from '../scripts/crm-lib.mjs'
import { PASOS } from '../panel/pasos.mjs'
import { ErrorHttp, sinLlaves } from '../panel/datos.mjs'
import { IDS, estadoPanel, marcarPaso, listarLeads, moverLead, panelCompleto, metricasMeta, guardarLlamada } from '../panel/nucleo.mjs'

const VERSION = (() => { try { return JSON.parse(readFileSync(resolve(crm.RAIZ, 'package.json'), 'utf8')).version } catch { return '1.0.0' } })()
const PROTOCOLO_POR_DEFECTO = '2025-06-18'

// ---------- Herramientas ----------
const dias = { type: 'integer', enum: [7, 30, 90], description: 'Cuántos días mirar: 7, 30 o 90 (por defecto 30).' }
const ejemplo = { type: 'boolean', description: 'true para leer los datos de ejemplo (Agentia) en vez de los tuyos. Solo lectura.' }
const objeto = (properties, required = []) => ({ type: 'object', properties, required, additionalProperties: false })
let cola = Promise.resolve() // los cambios a la planilla y al progreso van de a uno
const enSerie = (fn) => { const p = cola.then(fn); cola = p.catch(() => {}); return p }

function compacto(p) {
  const valor = (k) => ({ id: k.id, titulo: k.titulo, valor: k.valor, variacion: k.variacion ? { cambio: Math.round(k.variacion.delta * 10) / 10, unidad: k.variacion.unidad === 'pp' ? 'puntos' : '%', tono: k.variacion.tono } : null })
  return {
    ejemplo: p.ejemplo, dias: p.dias, periodo: p.periodo, meta: p.meta.estado,
    prioridadDelDia: p.hoy.prioridad, alertas: p.hoy.alertas.map((a) => ({ alerta: a.titulo, cantidad: a.cantidad })),
    kpis: p.kpis.map(valor),
    cuelloDeBotella: p.embudo.texto, embudo: p.embudo.etapas.map((e) => ({ etapa: e.nombre, valor: e.valor, pasaDeLaAnterior: e.paso })),
    anuncios: p.marketing.filas.map((f) => ({ anuncio: f.anuncio, gasto: f.gasto, leads: f.leads, calificados: f.calificados, ventas: f.ventas, costoPorCalificado: f.costoCalificado, trabajo: f.trabajo?.texto ?? null })),
    puedoGastarMas: { respuesta: p.gastar.titulo, detalle: p.gastar.texto },
    salud: { puntaje: p.salud.puntaje, mejorar: p.salud.mejorar },
    llamadas: p.llamadas.kpis,
  }
}

const HERRAMIENTAS = [
  { nombre: 'estado_panel', descripcion: 'Estado del curso y de las conexiones: paso actual, pasos completados, embudo elegido, qué llaves están «configurado» o «falta» (nunca su valor), si el modo en vivo está encendido, cuántos leads y llamadas hay.',
    esquema: objeto({ ejemplo }), correr: async (a) => { const e = estadoPanel(!!a.ejemplo); return { ...e, pasos: PASOS.map((p) => ({ id: p.id, titulo: p.titulo, completado: e.progreso.completados.includes(p.id) })) } } },
  { nombre: 'marcar_paso', descripcion: 'Marca un paso del curso como completado (o lo desmarca) y avanza al siguiente. Úsala solo cuando el alumno ya hizo el paso de verdad.',
    esquema: objeto({ id: { type: 'string', enum: IDS, description: 'Identificador del paso.' }, hecho: { type: 'boolean', description: 'true para completar (por defecto), false para desmarcar.' } }, ['id']),
    correr: (a) => enSerie(() => ({ ok: true, progreso: marcarPaso(a.id, a.hecho !== false) })) },
  { nombre: 'listar_leads', descripcion: 'Lista los leads de la planilla (más recientes primero), con su etapa, anuncio, respuestas y cita. Se puede filtrar por etapa.',
    esquema: objeto({ etapa: { type: 'string', enum: ['nuevo', 'calificado', 'agendado', 'venta', 'descartado'], description: 'Solo los leads en esta etapa.' }, limite: { type: 'integer', minimum: 1, maximum: 200, description: 'Cuántos devolver (por defecto 50).' }, ejemplo }),
    correr: async (a) => {
      const todos = listarLeads(!!a.ejemplo).leads.filter((l) => !a.etapa || l.etapa === a.etapa)
      const limite = a.limite ?? 50
      return { total: todos.length, mostrando: Math.min(limite, todos.length), leads: todos.slice(0, limite) }
    } },
  { nombre: 'mover_etapa', descripcion: 'Mueve un lead de etapa: calificado, agendado (con cita opcional), venta (exige monto), no_show (no asistió a su cita) o descartado. Igual que el panel: en simulación NO manda nada a Meta y solo muestra lo que mandaría; en vivo avisa de verdad a Meta (un aviso no se puede deshacer). Descartado y no_show nunca se avisan a Meta.',
    esquema: objeto({
      lead: { type: 'string', description: 'lead_id, correo, teléfono o nombre del lead (debe calzar con uno solo).' },
      etapa: { type: 'string', enum: ['calificado', 'agendado', 'venta', 'no_show', 'descartado'] },
      monto: { type: 'number', description: 'Monto de la venta (solo para etapa venta).' }, nota: { type: 'string', description: 'Nota opcional.' },
      cita: { type: 'string', description: 'Fecha de la cita, AAAA-MM-DD o AAAA-MM-DD HH:MM (solo para etapa agendado).' },
    }, ['lead', 'etapa']),
    correr: (a) => enSerie(() => moverLead(a)) },
  { nombre: 'resumen', descripcion: 'Resumen de la cabina comercial: KPI con su variación contra el período anterior, qué hacer hoy, cuello de botella del embudo, anuncios con su trabajo, si conviene gastar más, puntaje de salud y llamadas.',
    esquema: objeto({ dias, ejemplo }), correr: async (a) => compacto(await panelCompleto(a.dias ?? 30, !!a.ejemplo)) },
  { nombre: 'metricas_meta', descripcion: 'Lee de Meta (solo lectura) gasto, impresiones, CPM, frecuencia y leads por anuncio y el gasto diario. Usa la misma lectura y la misma caché de 10 minutos que el panel.',
    esquema: objeto({ dias, ejemplo }), correr: (a) => metricasMeta(a.dias ?? 30, !!a.ejemplo) },
  { nombre: 'puntaje_salud', descripcion: 'Puntaje de salud de la cuenta (0 a 100) con cada chequeo, su peso y su estado (ok, alerta, falla o sin dato), más la respuesta a «¿puedo gastar más mañana que ayer?».',
    esquema: objeto({ dias, ejemplo }), correr: async (a) => { const p = await panelCompleto(a.dias ?? 30, !!a.ejemplo); return { dias: p.dias, ejemplo: p.ejemplo, salud: p.salud, puedoGastarMas: p.gastar } } },
  { nombre: 'guardar_llamada', descripcion: 'Guarda una llamada de ventas ya puntuada en datos/llamadas/ para que aparezca en la pestaña Llamadas. Valida la forma exacta del agente puntuar-llamada: el score debe ser la suma de los subscores.',
    esquema: objeto({
      fecha: { type: 'string', description: 'Fecha y hora de la llamada, por ejemplo 2026-11-18T15:00:00-03:00.' }, prospecto: { type: 'string' }, lead: { type: 'string', description: 'Correo o lead_id.' }, closer: { type: 'string' },
      duracion_min: { type: ['number', 'null'] }, resultado: { type: 'string', enum: ['ganada', 'perdida', 'no_show', 'seguimiento'] }, score: { type: 'number', minimum: 0, maximum: 100 },
      subscores: { type: 'object', description: 'Un número por dimensión (contexto, presupuesto, timing, compromiso, fit).', additionalProperties: { type: 'number' } },
      gatillo: { type: 'string' }, objecion: { type: 'string' }, como_se_supero: { type: 'string' }, recomendacion: { type: 'string' },
    }, ['fecha', 'prospecto', 'resultado', 'score']),
    correr: (a) => enSerie(() => guardarLlamada(a)) },
]
const POR_NOMBRE = new Map(HERRAMIENTAS.map((h) => [h.nombre, h]))

// Revisa los argumentos contra el esquema (lo justo para dar errores claros; el detalle fino lo valida cada función).
function revisarArgumentos(esquema, a) {
  if (a === undefined) a = {}
  if (!a || typeof a !== 'object' || Array.isArray(a)) return 'Los argumentos deben ser un objeto.'
  for (const r of esquema.required) if (a[r] === undefined) return `Falta el argumento «${r}».`
  for (const [k, v] of Object.entries(a)) {
    const e = esquema.properties[k]
    if (!e) return `El argumento «${k}» no existe en esta herramienta.`
    const tipos = [].concat(e.type)
    const tipoDe = (x) => (x === null ? 'null' : Array.isArray(x) ? 'array' : Number.isInteger(x) ? 'integer' : typeof x)
    const t = tipoDe(v)
    if (!tipos.includes(t) && !(t === 'integer' && tipos.includes('number'))) return `«${k}» debe ser de tipo ${tipos.join(' o ')}.`
    if (e.enum && !e.enum.includes(v)) return `«${k}» debe ser uno de: ${e.enum.join(', ')}.`
    if (typeof v === 'number' && ((e.minimum !== undefined && v < e.minimum) || (e.maximum !== undefined && v > e.maximum))) return `«${k}» debe estar entre ${e.minimum ?? '-∞'} y ${e.maximum ?? '∞'}.`
  }
  return null
}

const aTexto = (x) => sinLlaves(JSON.stringify(x, null, 2))
async function llamarHerramienta(params) {
  const h = typeof params?.name === 'string' ? POR_NOMBRE.get(params.name) : null
  if (!h) return { error: { code: -32602, message: `No existe la herramienta «${params?.name}».` } }
  const mal = revisarArgumentos(h.esquema, params.arguments)
  if (mal) return { result: { isError: true, content: [{ type: 'text', text: mal }] } }
  try {
    return { result: { content: [{ type: 'text', text: aTexto(await h.correr(params.arguments || {})) }] } }
  } catch (e) {
    const extra = e instanceof ErrorHttp ? { ...(e.extra?.ayuda ? { ayuda: e.extra.ayuda } : {}) } : {}
    return { result: { isError: true, content: [{ type: 'text', text: sinLlaves(JSON.stringify({ error: e?.message || 'Error inesperado', ...extra })) }] } }
  }
}

// ---------- JSON-RPC ----------
const escribir = (obj) => process.stdout.write(`${JSON.stringify(obj)}\n`)
const ok = (id, result) => ({ jsonrpc: '2.0', id, result })
const fallo = (id, code, message) => ({ jsonrpc: '2.0', id, error: { code, message } })

async function atender(msg) {
  if (!msg || typeof msg !== 'object' || Array.isArray(msg) || msg.jsonrpc !== '2.0' || typeof msg.method !== 'string') return fallo(msg && msg.id !== undefined ? msg.id : null, -32600, 'Solicitud JSON-RPC inválida.')
  const { id, method, params } = msg
  const esNotificacion = id === undefined || id === null
  if (esNotificacion) return null // notifications/initialized, cancelaciones, etc.: no llevan respuesta
  switch (method) {
    case 'initialize': return ok(id, {
      protocolVersion: typeof params?.protocolVersion === 'string' ? params.protocolVersion : PROTOCOLO_POR_DEFECTO,
      capabilities: { tools: { listChanged: false } },
      serverInfo: { name: 'motor-de-clientes', title: 'Motor de Clientes', version: VERSION },
      instructions: 'Lee y escribe el panel del Motor de Clientes del alumno: estado, leads, etapas, resumen, métricas de Meta, puntaje de salud y llamadas. Nunca devuelve llaves.',
    })
    case 'ping': return ok(id, {})
    case 'tools/list': return ok(id, { tools: HERRAMIENTAS.map((h) => ({ name: h.nombre, description: h.descripcion, inputSchema: h.esquema })) })
    case 'tools/call': { const r = await llamarHerramienta(params); return r.error ? { jsonrpc: '2.0', id, error: r.error } : ok(id, r.result) }
    default: return fallo(id, -32601, `No conozco el método «${method}».`)
  }
}

async function procesarLinea(linea) {
  if (!linea.trim()) return
  let msg
  try { msg = JSON.parse(linea) } catch { return escribir(fallo(null, -32700, 'No pude leer el JSON.')) }
  try {
    if (Array.isArray(msg)) {
      if (!msg.length) return escribir(fallo(null, -32600, 'Lote vacío.'))
      const rs = (await Promise.all(msg.map(atender))).filter(Boolean)
      if (rs.length) escribir(rs)
    } else {
      const r = await atender(msg)
      if (r) escribir(r)
    }
  } catch (e) {
    escribir(fallo(msg?.id ?? null, -32603, sinLlaves(e?.message || 'Error interno')))
  }
}

const pendientes = new Set()
const entrada = createInterface({ input: process.stdin, crlfDelay: Infinity })
entrada.on('line', (l) => { const p = procesarLinea(l).finally(() => pendientes.delete(p)); pendientes.add(p) })
entrada.on('close', async () => { await Promise.all(pendientes); process.exit(0) })
process.on('uncaughtException', (e) => { console.error(`motor-de-clientes MCP: ${sinLlaves(e?.message)}`) })
